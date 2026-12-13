/**
 * Price cases (T02.4, rules approved 13 Dec 2026). Runs named trip cases through
 * the site's REAL pricing function (`priceTrip` in src/lib/pricing/quote.ts, the
 * same function the builder and `submitTourRequest` call) with the live fee rows
 * and prints every component of the ACTUAL result next to the EXPECTED value
 * worked out independently from the approved rules.
 *
 *   npm run test:pricing                  table, live fee rows
 *   npm run test:pricing -- --md          the same as markdown tables (for docs/price-test-cases.md)
 *   npm run test:pricing -- --documented-rates   do not touch the database; use the
 *                                         fee rows documented on 13 Dec 2026
 *   npm run test:pricing -- --case A7     only the cases whose id starts with this
 *
 * READ-ONLY. The only database call is `getAllCosts()`, a select on the
 * `global_costs` table, the same read the site does when it quotes. Nothing is
 * written, no email is sent. Settings come from the environment or
 * frontend/.env.local (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).
 *
 * The EXPECTED column holds the values Tenzin approved on behalf of Bhutan
 * Upward Travels on 13 Dec 2026 (docs/price-test-cases.md section 5). It is
 * deliberately NOT computed by calling `computeFees` again (that would compare
 * the code with itself); see `expected()` below, which is written from the
 * official figures and the approved rules. Hotel and experience prices are SAMPLE
 * figures, not catalogue prices, and Q3 (what a hotel or experience price means)
 * and Q4 (Indian figures in INR) are NOT answered yet, so the cases that depend
 * on them are marked OPEN and their expected value is provisional.
 *
 * It also renders the customer and staff emails from the figures the server
 * would store and checks they show the expected total ("Email check").
 *
 * Exit code: 0 when every case is MATCH or OPEN (equal, but depends on an
 * unanswered question); 1 when any case is a MISMATCH or the harness itself fails.
 */
import path from "node:path";
import dotenv from "dotenv";
import type { Cost } from "../src/app/admin/settings/schema";
import type { DayItinerary, TourRequest } from "../src/app/admin/tour-requests/types";
import {
    computeFees,
    computeItineraryTotal,
    dateNightsMismatch,
    isGovernmentFee,
    nightsBetween,
    priceTrip,
    type ManualQuoteReason,
    type PricedItem,
} from "../src/lib/pricing/quote";

dotenv.config({
    path: [path.join(__dirname, "../.env.local"), path.join(__dirname, "../.env")],
    quiet: true,
});

// ---------------------------------------------------------------------------
// Fee rows
// ---------------------------------------------------------------------------

/** The eight rows in production on 13 Dec 2026 (docs/staging-setup.md, pending-database-changes.md). */
const DOCUMENTED_COSTS: Cost[] = [
    { title: "Guide Fee", price: 45, type: "daily", appliesTo: "everyone", chargeBasis: "per_group", travelerCategory: "adult" },
    { title: "SDF - Adult (Indian)", price: 14, type: "daily", appliesTo: "indian", chargeBasis: "per_person", travelerCategory: "adult" },
    { title: "SDF - Adult (International)", price: 100, type: "daily", appliesTo: "international", chargeBasis: "per_person", travelerCategory: "adult" },
    { title: "SDF - Child (6-11)", price: 50, type: "daily", appliesTo: "international", chargeBasis: "per_person", travelerCategory: "child_6_12" },
    { title: "SDF - Child (6-11) (Indian)", price: 7, type: "daily", appliesTo: "indian", chargeBasis: "per_person", travelerCategory: "child_6_12" },
    { title: "Visa Processing", price: 40, type: "fixed", appliesTo: "international", chargeBasis: "per_person", travelerCategory: "adult" },
    { title: "Visa Processing (Child 6-11)", price: 40, type: "fixed", appliesTo: "international", chargeBasis: "per_person", travelerCategory: "child_6_12" },
    { title: "Visa Processing (Under 6)", price: 40, type: "fixed", appliesTo: "international", chargeBasis: "per_person", travelerCategory: "child_under_6" },
];

/**
 * Official and BUT-supplied figures the EXPECTED column is built from. Kept
 * separate from the live rows on purpose: if someone edits a fee in the admin
 * the ACTUAL column moves and this one does not, which shows as a mismatch.
 *  - SDF international 100 / 50 / 0 per night: bhutan.travel/faqs and the
 *    Department of Tourism press release of 1 Nov 2026 (USD 100 until 31 Dec 2029).
 *  - SDF Indian: official rate is Nu/INR 1,200 adult and 600 child per night.
 *    The site stores USD 14 and 7 (an approximation, question Q4).
 *  - Visa 40: bhutan.travel/visa (one-off, per applicant). Not stated for
 *    children; BUT approved USD 40 for every child (Q6).
 *  - Guide 45 per group per night: Bhutan Upward Travels' own price, not official.
 */
const OFFICIAL = {
    sdf: {
        international: { adult: 100, child: 50, infant: 0 },
        indian: { adult: 14, child: 7, infant: 0 },
    },
    visa: 40,
    guidePerGroupPerNight: 45,
};

// ---------------------------------------------------------------------------
// Cases
// ---------------------------------------------------------------------------

/** Questions still unanswered. Q1, Q2, Q5 to Q10 were approved on 13 Dec 2026. */
type Open = "Q3" | "Q4";

interface Case {
    id: string;
    label: string;
    /** ISO2, or "" for none chosen. */
    country: string;
    mixed?: boolean;
    /**
     * The party as it is ENTERED in the builder. Under the approved rule (Q1) each
     * traveller is counted by their age on the ARRIVAL date. The site stores no
     * ages, so it cannot check the entry; the cases below enter it correctly.
     */
    adults: number;
    kids: number; // children 6-11
    infants: number; // under 6
    arrival?: string;
    departure?: string;
    /** Days built in the itinerary. Nights charged follow the DATES (Q2); days built only count with no dates. */
    daysBuilt?: number;
    hotelDays?: number;
    experiences?: number;
    discountPercent?: number;
    /** Occupancy label. The code has no occupancy input; this is only printed. */
    occupancy?: string;
    /** Open questions that can still change this case's expected figure. */
    open?: Open[];
    note?: string;
}

const START = "2027-03-01";
function addDays(iso: string, n: number): string {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}
/** A matching pair of travel dates `nights` apart. */
const dates = (nights: number, from = START) => ({ arrival: from, departure: addDays(from, nights) });

const CASES: Case[] = [
    // --- The 16 cases already in the tracker's "Price tests" sheet (same ids) ---
    { id: "A1", label: "1 international adult, 5 days / 4 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4), daysBuilt: 5 },
    { id: "A2", label: "1 international adult, 7 days / 6 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 7 },
    { id: "A3", label: "Child aged 5 (under 6, no SDF)", country: "US", adults: 2, kids: 0, infants: 1, ...dates(6), daysBuilt: 7 },
    { id: "A4", label: "Child aged 6 (child band)", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7 },
    { id: "A5", label: "Child aged 11 (still child band)", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7 },
    { id: "A6", label: "Child aged 12 (adult band)", country: "US", adults: 3, kids: 0, infants: 0, ...dates(6), daysBuilt: 7 },
    {
        id: "A7a", label: "Child aged 11 on arrival, turns 12 on night 4: counted as a child", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7,
        note: "Q1: age on the arrival date (11), so child 6-11 for the whole trip.",
    },
    {
        id: "A7b", label: "Same child, counted by the arrival-date rule (was: entered as adult)", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7,
        note: "Before Q1 this case typed the child in the adult box (USD 2,190). Under the rule that is a wrong entry; the correct entry is child 6-11. The site stores no ages, so it cannot catch the wrong one.",
    },
    { id: "N1", label: "Indian party, 4 nights", country: "IN", adults: 2, kids: 1, infants: 0, ...dates(4), daysBuilt: 5, open: ["Q4"] },
    { id: "N2", label: "1 Indian + 1 US adult, lead nationality India", country: "IN", mixed: true, adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5 },
    { id: "N3", label: "1 Indian + 1 US adult, lead nationality US", country: "US", mixed: true, adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5 },
    { id: "N4", label: "No nationality chosen", country: "", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 7 },
    {
        id: "D1", label: "Dates span 4 nights, 7 days built", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4), daysBuilt: 7,
        note: "Q2: dates win. Charged 4 nights; the builder keeps the 7 days and shows the mismatch notice.",
    },
    {
        id: "D2", label: "Dates span 6 nights, 5 days built", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 5,
        note: "Q2: dates win. Charged 6 nights; the builder keeps the 5 days and shows the mismatch notice.",
    },
    { id: "O1", label: "1 adult, sample hotel all 6 nights + 3 sample experiences", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, experiences: 3, open: ["Q3"] },
    { id: "O2", label: "4 adults, same hotel and experiences", country: "US", adults: 4, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, experiences: 3, open: ["Q3"] },

    // --- Birthdays during travel (the code holds no birth dates): Q1, age on the ARRIVAL date ---
    {
        id: "B1a", label: "Aged 5 on arrival, turns 6 on night 3: counted under 6", country: "US", adults: 2, kids: 0, infants: 1, ...dates(6), daysBuilt: 7,
        note: "Q1: under 6 on arrival, so infant (no SDF) for the whole trip.",
    },
    {
        id: "B1b", label: "Same child, counted by the arrival-date rule (was: entered as 6-11)", country: "US", adults: 2, kids: 0, infants: 1, ...dates(6), daysBuilt: 7,
        note: "Before Q1 this case typed the child as 6-11 (USD 1,890). Under the rule the correct entry is under 6. The site stores no ages, so it cannot catch the wrong one.",
    },
    {
        id: "B2", label: "12th birthday ON the arrival date, entered as adult", country: "US", adults: 3, kids: 0, infants: 0, ...dates(6), daysBuilt: 7,
        note: "Aged 12 on arrival, so adult.",
    },
    {
        id: "B3", label: "12th birthday ON the departure date, entered as child", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7,
        note: "Aged 11 on arrival, so child for the whole trip.",
    },

    // --- Nationalities ---
    { id: "G1", label: "Bangladeshi party", country: "BD", adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5 },
    { id: "G2", label: "Maldivian party", country: "MV", adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5 },
    { id: "G3", label: "Other nationality (UK), 4 nights", country: "GB", adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5 },
    { id: "G4", label: "Other nationality (Japan) family, 6 nights", country: "JP", adults: 2, kids: 2, infants: 1, ...dates(6), daysBuilt: 7 },
    { id: "N5", label: "Indian adults, 6 nights", country: "IN", adults: 2, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, open: ["Q4"] },
    { id: "N6", label: "Indian couple + under-6 infant, 4 nights", country: "IN", adults: 2, kids: 0, infants: 1, ...dates(4), daysBuilt: 5, open: ["Q4"] },
    { id: "N7", label: "Mixed group with a Bangladeshi member", country: "BD", mixed: true, adults: 3, kids: 0, infants: 0, ...dates(4), daysBuilt: 5 },

    // --- Date changes ---
    {
        id: "DC1", label: "Same 5-day itinerary, dates moved a week later", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4, addDays(START, 7)), daysBuilt: 5,
        note: "Same price as A1: only the length counts, not which dates.",
    },
    { id: "DC2", label: "Dates only (no days built), 4 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4), note: "No itinerary yet: nights come from the dates." },
    { id: "DC3", label: "Dates only (no days built), changed to 6 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), note: "As DC2 with the departure moved two days later." },
    {
        id: "DC4", label: "Itinerary built for 5 days, dates then changed to 6 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 5,
        note: "Q2: dates win, so the estimate moves when the dates change (same as D2).",
    },
    {
        id: "DC5", label: "Days built only (no dates), 5 days", country: "US", adults: 1, kids: 0, infants: 0, daysBuilt: 5,
        note: "No valid dates: nights fall back to days built minus one. The builder always has dates; this is the server's fallback.",
    },
    {
        id: "D3", label: "Dates span 3 nights, only the starting day built", country: "US", adults: 1, kids: 0, infants: 0, ...dates(3), daysBuilt: 1,
        note: "Q2: dates win. Charged 3 nights from the first screen, before any days are added.",
    },

    // --- Occupancy (not modelled: the party is a head count only) ---
    { id: "OC1", label: "Single room, 1 adult, sample hotel 6 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, occupancy: "single", open: ["Q3"] },
    { id: "OC2", label: "Double room, 2 adults, sample hotel 6 nights", country: "US", adults: 2, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, occupancy: "double", open: ["Q3"] },
    { id: "OC3", label: "Triple/twin, 3 adults, sample hotel 6 nights", country: "US", adults: 3, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, occupancy: "triple or twin + single", open: ["Q3"] },
    { id: "OC4", label: "Family room, 2 adults + 2 children, sample hotel 6 nights", country: "US", adults: 2, kids: 2, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, occupancy: "family", open: ["Q3"] },

    // --- Discount (Q8: only our own charges; SDF and visa fee are not discounted) ---
    {
        id: "P1", label: "2 adults + 1 child, 6 nights, sample hotel, 10% discount", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, discountPercent: 10,
        note: "Approved: 2,673. Discount base = guide 270 + hotel 900 = 1,170, so 117 off (was 279 off the whole 2,790). The hotel line is the sample once-per-placement amount (Q3 is separate).",
    },
    {
        id: "P2", label: "1 adult, 4 nights, 7% discount (rounding)", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4), daysBuilt: 5, discountPercent: 7,
        note: "Discount base = guide 180 only; 12.60 rounds to 13.",
    },
    {
        id: "P3", label: "2 adults + 1 child, 6 nights, 10% discount, no hotel", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7, discountPercent: 10,
        note: "No sample hotel, so no Q3 dependence: SDF 1,500 and visa 120 are not discounted; the guide 270 is. 27 off.",
    },
    {
        id: "P4", label: "1 adult, 4 nights, 100% discount", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4), daysBuilt: 5, discountPercent: 100,
        note: "Even a full discount leaves the SDF and visa fee: only the guide 180 comes off.",
    },

    // --- Edges: no night spent (Q9) and the one-night minimum ---
    {
        id: "M1", label: "1-day itinerary, arrive and leave the same day", country: "US", adults: 1, kids: 0, infants: 0, arrival: START, departure: START, daysBuilt: 1,
        note: "Q9: no night in Bhutan, so manual quote (no standard SDF; the 24-hour waiver is for border towns only).",
    },
    { id: "M2", label: "2-day itinerary, 1 night", country: "US", adults: 1, kids: 0, infants: 0, ...dates(1), daysBuilt: 2 },
    {
        id: "M3", label: "Same-day dates, 4 days built", country: "US", adults: 2, kids: 0, infants: 0, arrival: START, departure: START, daysBuilt: 4,
        note: "Q2 and Q9: dates win, and the dates cover no night, so manual quote even though 4 days are built.",
    },
    {
        id: "M4", label: "One day built, no dates", country: "US", adults: 1, kids: 0, infants: 0, daysBuilt: 1,
        note: "No dates and a one-day itinerary: zero nights, manual quote (the server's fallback; the builder always has dates).",
    },
    {
        id: "M5", label: "Indian party, same-day dates", country: "IN", adults: 2, kids: 0, infants: 0, arrival: START, departure: START, daysBuilt: 1,
        note: "Q9 applies to every priceable nationality.",
    },
];

// ---------------------------------------------------------------------------
// Sample catalogue (SAMPLE figures, not real prices; same as the tracker sheet)
// ---------------------------------------------------------------------------

const SAMPLE_HOTEL_PRICE = 150;
const SAMPLE_EXPERIENCE_PRICE = 80;
const HOTELS: PricedItem[] = [{ _id: "sample-hotel", price: SAMPLE_HOTEL_PRICE }];
const EXPERIENCES: PricedItem[] = [{ _id: "sample-exp", price: SAMPLE_EXPERIENCE_PRICE }];

function buildItinerary(c: Case, kinds: "hotels" | "experiences" | "both" = "both"): DayItinerary[] {
    const days = c.daysBuilt ?? 0;
    return Array.from({ length: days }, (_, i) => {
        const items: DayItinerary["items"] = [];
        if ((kinds === "hotels" || kinds === "both") && i < (c.hotelDays ?? 0)) {
            items.push({ id: `h${i}`, type: "experience", order: items.length, hotelId: "sample-hotel" });
        }
        if ((kinds === "experiences" || kinds === "both") && i < (c.experiences ?? 0)) {
            items.push({ id: `e${i}`, type: "experience", order: items.length, experienceId: "sample-exp" });
        }
        return { day: i + 1, items };
    });
}

// ---------------------------------------------------------------------------
// ACTUAL: the real functions
// ---------------------------------------------------------------------------

interface Actual {
    manual: ManualQuoteReason | null;
    nights: number;
    sdfAdult: number;
    sdfChild: number;
    visa: number;
    guide: number;
    otherFees: number;
    fees: number;
    hotels: number;
    experiences: number;
    subtotal: number;
    discountAmount: number;
    total: number;
    mismatch: { dateNights: number; builtNights: number } | null;
    lines: string[];
}

/** What the builder holds and what `submitTourRequest` receives, as one pricing input. */
function inputFor(c: Case, costs: Cost[]) {
    return {
        costs,
        country: c.country,
        mixedNationality: c.mixed,
        adults: c.adults,
        children_6_12: c.kids,
        children_under_6: c.infants,
        arrivalDate: c.arrival,
        departureDate: c.departure,
        customItinerary: buildItinerary(c),
        experiences: EXPERIENCES,
        hotels: HOTELS,
        discountPercent: c.discountPercent ?? 0,
    };
}

function runActual(c: Case, costs: Cost[]): Actual {
    const input = inputFor(c, costs);
    const trip = priceTrip(input); // the same call the builder and submitTourRequest make
    const mismatch = dateNightsMismatch(input);
    const base = { manual: trip.manualReason, mismatch };
    if (trip.manualReason) {
        // The site shows "Request an itemised quote" and stores no figures.
        return { ...base, nights: 0, sdfAdult: 0, sdfChild: 0, visa: 0, guide: 0, otherFees: 0, fees: 0, hotels: 0, experiences: 0, subtotal: 0, discountAmount: 0, total: 0, lines: [] };
    }
    const fees = computeFees(input);
    const sum = (re: RegExp, not?: RegExp) =>
        fees.breakdown.filter((l) => re.test(l.label) && !(not && not.test(l.label))).reduce((n, l) => n + l.price, 0);
    const sdfAdult = sum(/sdf/i, /child/i);
    const sdfChild = sum(/sdf.*child/i);
    const visa = sum(/visa/i);
    const guide = sum(/guide/i);
    const otherFees = fees.total - sdfAdult - sdfChild - visa - guide;
    const hotels = computeItineraryTotal({ customItinerary: buildItinerary(c, "hotels"), hotels: HOTELS, experiences: EXPERIENCES });
    const experiences = computeItineraryTotal({ customItinerary: buildItinerary(c, "experiences"), hotels: HOTELS, experiences: EXPERIENCES });
    return {
        ...base,
        nights: trip.nights, sdfAdult, sdfChild, visa, guide, otherFees, fees: fees.total, hotels, experiences,
        subtotal: trip.quote.subtotal, discountAmount: trip.discount.discountAmount, total: trip.discount.total,
        lines: fees.breakdown.map((l) => `${l.label} = ${l.price}`),
    };
}

// ---------------------------------------------------------------------------
// EXPECTED: written from the official figures and the approved rules, NOT by
// calling computeFees or priceTrip. The rules (Approved by Tenzin on behalf of
// Bhutan Upward Travels, 13 Dec 2026, docs/price-test-cases.md section 5):
//  Q1 a traveller's band is their age on the ARRIVAL date (the entry in each case
//     already follows it: the site holds counts, not ages)
//  Q2 nights = the travel dates (days built count only when there are no dates)
//  Q5 Q10 mixed nationality, no nationality, Bangladeshi and Maldivian: manual quote
//  Q6 every child pays the USD 40 visa fee (Indian nationals pay none)
//  Q7 the guide fee is per group per NIGHT (5 days = 4 nights = USD 180)
//  Q8 a discount applies to our own charges only: guide, hotels, experiences.
//     Not to the SDF or the visa fee.
//  Q9 no night spent (same-day dates, or a one-day itinerary with no dates):
//     manual quote. Two days is one night and is priced.
//  Q3 hotels and experiences once per placement is NOT approved yet (sample
//     figures; cases that use them are OPEN).
// ---------------------------------------------------------------------------

interface Expected {
    manual: ManualQuoteReason | null;
    nights: number;
    sdf: number;
    visa: number;
    guide: number;
    hotels: number;
    experiences: number;
    subtotal: number;
    discountAmount: number;
    total: number;
}

function expected(c: Case): Expected {
    const empty = { nights: 0, sdf: 0, visa: 0, guide: 0, hotels: 0, experiences: 0, subtotal: 0, discountAmount: 0, total: 0 };
    const cc = c.country.toUpperCase();
    // Nights of the stay: the travel dates when given, otherwise the days built less one.
    const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
    const nights =
        c.arrival && c.departure ? Math.round((utc(c.departure) - utc(c.arrival)) / 86_400_000) : (c.daysBuilt ?? 0) - 1;
    const stayKnown = !!(c.arrival && c.departure) || (c.daysBuilt ?? 0) > 0;

    if (c.mixed) return { manual: "mixed", ...empty };
    if (!c.country) return { manual: "no_nationality", ...empty };
    if (cc === "BD" || cc === "MV") return { manual: "unpriced_nationality", ...empty };
    if (stayKnown && nights <= 0) return { manual: "zero_nights", ...empty };

    const heads = c.adults + c.kids + c.infants;
    const rate = cc === "IN" ? OFFICIAL.sdf.indian : OFFICIAL.sdf.international;
    const sdf = (c.adults * rate.adult + c.kids * rate.child + c.infants * rate.infant) * nights;
    const visa = cc === "IN" ? 0 : OFFICIAL.visa * heads; // Indian nationals hold a permit, not a visa
    const guide = OFFICIAL.guidePerGroupPerNight * nights;
    const hotels = (c.hotelDays ?? 0) * SAMPLE_HOTEL_PRICE;
    const experiences = (c.experiences ?? 0) * SAMPLE_EXPERIENCE_PRICE;
    const subtotal = sdf + visa + guide + hotels + experiences;
    const pct = c.discountPercent ?? 0;
    // Q8: only our own charges are discounted.
    const discountAmount = pct > 0 ? Math.round(((guide + hotels + experiences) * pct) / 100) : 0;
    return { manual: null, nights, sdf, visa, guide, hotels, experiences, subtotal, discountAmount, total: subtotal - discountAmount };
}

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

type Status = "MATCH" | "OPEN" | "MISMATCH";

/**
 * MATCH: actual equals the approved expected value.
 * OPEN: actual equals the expected value, but the case depends on a question that
 *   is not answered yet (Q3 or Q4), so the expected value is provisional.
 * MISMATCH: actual differs from the expected value. A failure.
 */
function status(c: Case, a: Actual, e: Expected): Status {
    const equal = e.manual ? a.manual === e.manual : !a.manual && a.total === e.total && a.nights === e.nights && a.discountAmount === e.discountAmount;
    if (!equal) return "MISMATCH";
    return (c.open ?? []).length > 0 ? "OPEN" : "MATCH";
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

const usd = (n: number) => n.toLocaleString("en-US");
function party(c: Case): string {
    const parts = [`${c.adults} adult${c.adults === 1 ? "" : "s"}`];
    if (c.kids) parts.push(`${c.kids} child 6-11`);
    if (c.infants) parts.push(`${c.infants} under 6`);
    return `${parts.join(" + ")} · ${c.country || "(none)"}${c.mixed ? " · mixed" : ""}`;
}
function dateText(c: Case): string {
    const d = c.arrival && c.departure ? `${c.arrival} to ${c.departure} (${nightsBetween(c.arrival, c.departure)} n)` : "no dates";
    return `${d}; ${c.daysBuilt ?? 0} days built`;
}

async function loadCosts(documented: boolean): Promise<{ costs: Cost[]; source: string }> {
    if (documented) return { costs: DOCUMENTED_COSTS, source: "documented rows of 13 Dec 2026 (no database read)" };
    // Imported late so --documented-rates never needs credentials.
    const { getAllCosts } = await import("../src/lib/data/settings");
    return { costs: (await getAllCosts()) as Cost[], source: "live global_costs rows (read-only select)" };
}

function rateDrift(costs: Cost[]): string[] {
    const find = (re: RegExp, cat: string, applies: string) =>
        costs.find((r) => re.test(r.title) && r.travelerCategory === cat && r.appliesTo === applies)?.price;
    const checks: [string, number | undefined, number][] = [
        ["SDF adult international", find(/sdf/i, "adult", "international"), OFFICIAL.sdf.international.adult],
        ["SDF child international", find(/sdf/i, "child_6_12", "international"), OFFICIAL.sdf.international.child],
        ["SDF adult Indian", find(/sdf/i, "adult", "indian"), OFFICIAL.sdf.indian.adult],
        ["SDF child Indian", find(/sdf/i, "child_6_12", "indian"), OFFICIAL.sdf.indian.child],
        ["Visa adult", find(/visa/i, "adult", "international"), OFFICIAL.visa],
        ["Visa child 6-11", find(/visa/i, "child_6_12", "international"), OFFICIAL.visa],
        ["Visa under 6", find(/visa/i, "child_under_6", "international"), OFFICIAL.visa],
        ["Guide per group per night", find(/guide/i, "adult", "everyone"), OFFICIAL.guidePerGroupPerNight],
    ];
    return checks
        .filter(([, live, want]) => live !== want)
        .map(([name, live, want]) => `${name}: live ${live ?? "missing"}, expected rows use ${want}`);
}

/**
 * Q8 depends on telling a government fee from our own by its title (the table has
 * no category column). Every live row must classify as expected: the guide is
 * ours, everything else is SDF or visa. A row that does not is listed.
 */
function classificationProblems(costs: Cost[]): string[] {
    return costs.flatMap((r) => {
        const wantGovernment = !/guide/i.test(r.title);
        return isGovernmentFee(r) === wantGovernment
            ? []
            : [`"${r.title}" is treated as ${isGovernmentFee(r) ? "a government fee (not discounted)" : "our own charge (discounted)"}, expected ${wantGovernment ? "government fee" : "our own charge"}`];
    });
}

/**
 * The traveller's confirmation email and the staff email read the figures
 * `submitTourRequest` stores. Build that stored record from the real result
 * (same field names and rounding as actions.ts), render both emails and check
 * that each shows the EXPECTED total (and discount line, when there is one) and
 * that the discount line says it excludes the SDF and visa fee. Manual-quote
 * cases store no figures, so there is nothing to show; they must show none.
 */
async function emailProblems(rows: { c: Case; a: Actual; e: Expected }[], costs: Cost[]): Promise<{ checked: number; problems: string[] }> {
    const { emailTemplates } = await import("../src/lib/email/templates");
    const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
    const problems: string[] = [];
    let checked = 0;
    for (const { c, e } of rows) {
        const trip = priceTrip(inputFor(c, costs));
        const stored = trip.manualReason
            ? {}
            : { quoteSubtotal: Math.round(trip.quote.subtotal), discountAmount: trip.discount.discountAmount, quoteTotal: trip.discount.total, quoteCurrency: "USD" };
        const request = {
            _id: "harness", reference: "HARNESS", firstName: "Test", lastName: "Case", email: "test@example.com", phone: "+10000000000",
            country: c.country, adults: c.adults, children_6_12: c.kids, children_under_6: c.infants,
            arrivalDate: c.arrival, departureDate: c.departure,
            discountPercent: c.discountPercent ?? 0, discountKind: c.discountPercent ? "coupon" : "none", couponCode: "TEST",
            status: "pending", createdAt: "2027-01-01T00:00:00Z", updatedAt: "2027-01-01T00:00:00Z",
            ...stored,
        } as unknown as TourRequest;
        for (const [who, html] of [["customer", emailTemplates.userConfirmation(request)], ["staff", emailTemplates.operatorNotification(request)]] as const) {
            const t = text(html);
            checked++;
            if (e.manual) {
                if (t.includes("Estimated total")) problems.push(`${c.id} ${who} email shows a total for a manual quote`);
                continue;
            }
            if (!t.includes(`Estimated total $${usd(e.total)}`)) problems.push(`${c.id} ${who} email does not show the expected total $${usd(e.total)}`);
            if (e.discountAmount > 0 && !t.includes(`- $${usd(e.discountAmount)}`)) problems.push(`${c.id} ${who} email does not show the discount $${usd(e.discountAmount)}`);
            if (e.discountAmount > 0 && !t.includes("not the SDF or visa fee")) problems.push(`${c.id} ${who} email discount line lacks the SDF/visa note`);
        }
    }
    return { checked, problems };
}

async function main() {
    const argv = process.argv.slice(2);
    const md = argv.includes("--md");
    const documented = argv.includes("--documented-rates");
    const onlyIdx = argv.indexOf("--case");
    const only = onlyIdx >= 0 ? argv[onlyIdx + 1] : undefined;

    const { costs, source } = await loadCosts(documented);
    const drift = rateDrift(costs);
    const classification = classificationProblems(costs);
    const cases = CASES.filter((c) => !only || c.id.startsWith(only));
    const rows = cases.map((c) => {
        const a = runActual(c, costs);
        const e = expected(c);
        return { c, a, e, s: status(c, a, e) };
    });

    const actualText = (a: Actual) => (a.manual ? `Manual quote (${a.manual})` : `$${usd(a.total)}`);
    const expText = (c: Case, e: Expected) => {
        const base = e.manual ? `Manual quote (${e.manual})` : `$${usd(e.total)}`;
        return (c.open ?? []).length ? `${base} (provisional, ${(c.open ?? []).join(", ")})` : base;
    };

    if (md) {
        console.log(`Fee rows: ${source}. EXPECTED values are the ones approved by Tenzin on behalf of Bhutan Upward Travels on 13 Dec 2026, except where marked provisional (Q3, Q4 not answered).\n`);
        if (drift.length) console.log(`Rate drift: ${drift.join("; ")}\n`);
        if (classification.length) console.log(`Fee classification problem: ${classification.join("; ")}\n`);
        console.log("| ID | Case | Party · nationality | Dates; days built | Nights | SDF adult | SDF child | Visa | Guide | Hotels | Exp. | Subtotal | Discount | ACTUAL total | EXPECTED total | Status | Open |");
        console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
        for (const { c, a, e, s } of rows) {
            const n = (v: number) => (a.manual ? "-" : usd(v));
            console.log(
                `| ${c.id} | ${c.label} | ${party(c)} | ${dateText(c)} | ${a.manual ? "-" : a.nights} | ${n(a.sdfAdult)} | ${n(a.sdfChild)} | ${n(a.visa)} | ${n(a.guide)} | ${n(a.hotels)} | ${n(a.experiences)} | ${n(a.subtotal)} | ${a.manual ? "-" : usd(a.discountAmount)} | ${actualText(a)} | ${expText(c, e)} | ${s} | ${(c.open ?? []).join(", ") || "-"} |`
            );
        }
        const mailMd = await emailProblems(rows, costs);
        console.log(`\nEmail check: ${mailMd.checked} emails rendered from the stored figures; ${mailMd.problems.length ? mailMd.problems.join("; ") : "each shows the expected total, and the discount line where there is one"}.`);
        return finish(rows.map((r) => r.s), classification, mailMd.problems);
    }

    console.log(`Price cases. Fee rows: ${source}.`);
    console.log("EXPECTED values are the approved rules of 13 Dec 2026 (Tenzin, on behalf of BUT). Hotel/experience prices are SAMPLE figures; Q3 and Q4 are still open.");
    if (drift.length) console.log(`RATE DRIFT (live rows differ from the figures the expected values use): ${drift.join("; ")}`);
    if (classification.length) console.log(`FEE CLASSIFICATION PROBLEM (Q8 reads the row title): ${classification.join("; ")}`);
    console.log("");
    for (const { c, a, e, s } of rows) {
        console.log(`[${c.id}] ${c.label}`);
        console.log(`    input   : ${party(c)} | ${dateText(c)}${c.occupancy ? ` | occupancy: ${c.occupancy} (not modelled)` : ""}${c.discountPercent ? ` | discount ${c.discountPercent}%` : ""}`);
        if (a.manual) {
            console.log(`    ACTUAL  : Manual quote, reason "${a.manual}" (no figures shown or stored)`);
        } else {
            console.log(
                `    ACTUAL  : ${a.nights} night(s) | SDF adult ${usd(a.sdfAdult)} | SDF child ${usd(a.sdfChild)} | visa ${usd(a.visa)} | guide/per-group ${usd(a.guide)}${a.otherFees ? ` | other ${usd(a.otherFees)}` : ""} | fees ${usd(a.fees)} | hotels ${usd(a.hotels)} | experiences ${usd(a.experiences)} | subtotal ${usd(a.subtotal)} | discount ${usd(a.discountAmount)} | TOTAL ${usd(a.total)}`
            );
            if (a.mismatch) console.log(`    notice  : dates cover ${a.mismatch.dateNights} night(s) but ${a.mismatch.builtNights} built; the estimate charges ${a.mismatch.dateNights} and the builder says so`);
        }
        console.log(
            `    EXPECTED: ${e.manual ? `Manual quote (${e.manual})` : `${e.nights} night(s) | SDF ${usd(e.sdf)} | visa ${usd(e.visa)} | guide ${usd(e.guide)} | hotels ${usd(e.hotels)} | experiences ${usd(e.experiences)} | discount ${usd(e.discountAmount)} | TOTAL ${usd(e.total)}`}`
        );
        if (c.note) console.log(`    note    : ${c.note}`);
        console.log(`    STATUS  : ${s}${c.open?.length ? ` (open: ${c.open.join(", ")})` : ""}   actual ${actualText(a)} vs expected ${expText(c, e)}`);
        console.log("");
    }

    const counts = rows.reduce<Record<string, number>>((m, r) => ((m[r.s] = (m[r.s] ?? 0) + 1), m), {});
    console.log(`Cases: ${rows.length}. ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}.`);
    const mail = await emailProblems(rows, costs);
    console.log(`Email check: ${mail.checked} emails rendered from the stored figures; ${mail.problems.length ? mail.problems.join("; ") : "each shows the expected total, and the discount line where there is one"}.`);
    finish(rows.map((r) => r.s), classification, mail.problems);
}

function finish(statuses: Status[], classification: string[], emailProblemsFound: string[]) {
    const failed = statuses.includes("MISMATCH") || classification.length > 0 || emailProblemsFound.length > 0;
    if (failed) {
        console.error("\nFAILED: a case is a MISMATCH, a fee row is misclassified or an email shows a different figure. See above.");
        process.exitCode = 1;
    }
}

main().catch((error) => {
    console.error("price-cases failed:", error instanceof Error ? error.message : error);
    process.exit(1);
});
