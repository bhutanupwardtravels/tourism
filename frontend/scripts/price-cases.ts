/**
 * Price cases (T02.4). Runs named trip cases through the site's REAL pricing
 * functions (src/lib/pricing/quote.ts) with the live fee rows and prints every
 * component of the ACTUAL result next to a PROPOSED expected value worked out
 * independently from the official figures.
 *
 *   npm run test:pricing                  table, live fee rows
 *   npm run test:pricing -- --md          the same as markdown tables (for docs/price-test-cases.md)
 *   npm run test:pricing -- --documented-rates   do not touch the database; use the
 *                                         fee rows documented on 13 Dec 2026
 *   npm run test:pricing -- --case A7a    only the cases whose id starts with this
 *
 * READ-ONLY. The only database call is `getAllCosts()`, a select on the
 * `global_costs` table, the same read the site does when it quotes. Nothing is
 * written, no email is sent. Settings come from the environment or
 * frontend/.env.local (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).
 *
 * The PROPOSED column is NOT approved by Bhutan Upward Travels. It is what the
 * official pages and the recommendations in docs/price-test-cases.md imply, so
 * the owner can answer yes or no. It is deliberately NOT computed by calling
 * `computeFees` again (that would compare the code with itself); see
 * `proposed()` below. Hotel and experience prices are labelled SAMPLE figures,
 * not catalogue prices.
 *
 * Exit code: 0 when it ran, even if some cases are MISMATCH or NEEDS-DECISION
 * (they are findings, printed and counted). 1 only if the harness itself fails.
 */
import path from "node:path";
import dotenv from "dotenv";
import type { Cost } from "../src/app/admin/settings/schema";
import type { DayItinerary } from "../src/app/admin/tour-requests/types";
import {
    applyDiscount,
    computeFees,
    computeItineraryTotal,
    dateNightsMismatch,
    manualQuoteReason,
    nightsBetween,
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
 * Official and BUT-supplied figures the PROPOSED column is built from. Kept
 * separate from the live rows on purpose: if someone edits a fee in the admin
 * the ACTUAL column moves and this one does not, which shows as a mismatch.
 *  - SDF international 100 / 50 / 0 per night: bhutan.travel/faqs and the
 *    Department of Tourism press release of 1 Nov 2026 (USD 100 until 31 Dec 2029).
 *  - SDF Indian: official rate is Nu/INR 1,200 adult and 600 child per night.
 *    The site stores USD 14 and 7 (an approximation, question Q4).
 *  - Visa 40: bhutan.travel/visa (one-off, per applicant). Not stated for
 *    children, so the child figure is question Q6.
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

type Open = "Q1" | "Q2" | "Q3" | "Q4" | "Q5" | "Q6" | "Q8" | "Q9" | "Q10";

interface Case {
    id: string;
    label: string;
    /** ISO2, or "" for none chosen. */
    country: string;
    mixed?: boolean;
    /** The party AS ENTERED in the builder (the only age input the code has). */
    adults: number;
    kids: number; // children 6-11
    infants: number; // under 6
    arrival?: string;
    departure?: string;
    /** Days built in the itinerary (nights charged = days - 1, minimum 1). */
    daysBuilt?: number;
    hotelDays?: number;
    experiences?: number;
    discountPercent?: number;
    /** Occupancy label. The code has no occupancy input; this is only printed. */
    occupancy?: string;
    /** Party on the ARRIVAL date, when it differs from the entry (birthday cases). */
    partyAtArrival?: { adults: number; kids: number; infants: number };
    /** A child changes band on this night (1 = first night), for the per-night option. */
    turns?: { from: "infant" | "kid"; to: "kid" | "adult"; onNight: number; count: number };
    /** Open questions that can change this case's proposed figure. */
    open?: Open[];
    /** Replace the computed proposal with a stated one (cases the proposal cannot price). */
    proposedText?: string;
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
    { id: "A3", label: "Child aged 5 (under 6, no SDF)", country: "US", adults: 2, kids: 0, infants: 1, ...dates(6), daysBuilt: 7, open: ["Q6"] },
    { id: "A4", label: "Child aged 6 (child band)", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7, open: ["Q6"] },
    { id: "A5", label: "Child aged 11 (still child band)", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7, open: ["Q6"] },
    { id: "A6", label: "Child aged 12 (adult band)", country: "US", adults: 3, kids: 0, infants: 0, ...dates(6), daysBuilt: 7 },
    {
        id: "A7a", label: "Child turns 12 during the trip, entered as child", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7,
        partyAtArrival: { adults: 2, kids: 1, infants: 0 }, turns: { from: "kid", to: "adult", onNight: 4, count: 1 }, open: ["Q1", "Q6"],
        note: "Aged 11 on arrival, 12th birthday on night 4.",
    },
    {
        id: "A7b", label: "Same child entered as adult", country: "US", adults: 3, kids: 0, infants: 0, ...dates(6), daysBuilt: 7,
        partyAtArrival: { adults: 2, kids: 1, infants: 0 }, turns: { from: "kid", to: "adult", onNight: 4, count: 1 }, open: ["Q1", "Q6"],
        note: "Same child as A7a, entered in the adult box.",
    },
    { id: "N1", label: "Indian party, 4 nights", country: "IN", adults: 2, kids: 1, infants: 0, ...dates(4), daysBuilt: 5, open: ["Q4"] },
    { id: "N2", label: "1 Indian + 1 US adult, lead nationality India", country: "IN", mixed: true, adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5, open: ["Q5"] },
    { id: "N3", label: "1 Indian + 1 US adult, lead nationality US", country: "US", mixed: true, adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5, open: ["Q5"] },
    { id: "N4", label: "No nationality chosen", country: "", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 7 },
    {
        id: "D1", label: "Dates span 4 nights, 7 days built", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4), daysBuilt: 7, open: ["Q2"],
        note: "Charged 6 nights (days built - 1); the dates say 4.",
    },
    {
        id: "D2", label: "Dates span 6 nights, 5 days built", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 5, open: ["Q2"],
        note: "Charged 4 nights (days built - 1); the dates say 6.",
    },
    { id: "O1", label: "1 adult, sample hotel all 6 nights + 3 sample experiences", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, experiences: 3, open: ["Q3"] },
    { id: "O2", label: "4 adults, same hotel and experiences", country: "US", adults: 4, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, experiences: 3, open: ["Q3"] },

    // --- Birthdays during travel (the code holds no birth dates) ---
    {
        id: "B1a", label: "Aged 5 on arrival, turns 6 on night 3, entered under 6", country: "US", adults: 2, kids: 0, infants: 1, ...dates(6), daysBuilt: 7,
        partyAtArrival: { adults: 2, kids: 0, infants: 1 }, turns: { from: "infant", to: "kid", onNight: 3, count: 1 }, open: ["Q1", "Q6"],
    },
    {
        id: "B1b", label: "Same child entered as 6-11", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7,
        partyAtArrival: { adults: 2, kids: 0, infants: 1 }, turns: { from: "infant", to: "kid", onNight: 3, count: 1 }, open: ["Q1", "Q6"],
    },
    {
        id: "B2", label: "12th birthday ON the arrival date, entered as adult", country: "US", adults: 3, kids: 0, infants: 0, ...dates(6), daysBuilt: 7,
        partyAtArrival: { adults: 3, kids: 0, infants: 0 }, open: ["Q1"],
        note: "Aged 12 from the first night, so adult under every option.",
    },
    {
        id: "B3", label: "12th birthday ON the departure date, entered as child", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7,
        partyAtArrival: { adults: 2, kids: 1, infants: 0 }, open: ["Q1", "Q6"],
        note: "Aged 11 on every night slept; turns 12 on the day of departure. Child under arrival-date and per-night options; adult if age is read on departure.",
    },

    // --- Nationalities ---
    { id: "G1", label: "Bangladeshi party", country: "BD", adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5, open: ["Q10"] },
    { id: "G2", label: "Maldivian party", country: "MV", adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5, open: ["Q10"] },
    { id: "G3", label: "Other nationality (UK), 4 nights", country: "GB", adults: 2, kids: 0, infants: 0, ...dates(4), daysBuilt: 5 },
    { id: "G4", label: "Other nationality (Japan) family, 6 nights", country: "JP", adults: 2, kids: 2, infants: 1, ...dates(6), daysBuilt: 7, open: ["Q6"] },
    { id: "N5", label: "Indian adults, 6 nights", country: "IN", adults: 2, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, open: ["Q4"] },
    { id: "N6", label: "Indian couple + under-6 infant, 4 nights", country: "IN", adults: 2, kids: 0, infants: 1, ...dates(4), daysBuilt: 5, open: ["Q4"] },
    { id: "N7", label: "Mixed group with a Bangladeshi member", country: "BD", mixed: true, adults: 3, kids: 0, infants: 0, ...dates(4), daysBuilt: 5, open: ["Q5"] },

    // --- Date changes ---
    {
        id: "DC1", label: "Same 5-day itinerary, dates moved a week later", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4, addDays(START, 7)), daysBuilt: 5,
        note: "Same price as A1: only the length counts, not which dates.",
    },
    { id: "DC2", label: "Dates only (no days built), 4 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4), note: "No itinerary yet: nights come from the dates." },
    { id: "DC3", label: "Dates only (no days built), changed to 6 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), note: "As DC2 with the departure moved two days later." },
    {
        id: "DC4", label: "Itinerary built for 5 days, dates then changed to 6 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 5, open: ["Q2"],
        note: "Same as D2; the estimate does not move when the dates change.",
    },

    // --- Occupancy (not modelled: the party is a head count only) ---
    { id: "OC1", label: "Single room, 1 adult, sample hotel 6 nights", country: "US", adults: 1, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, occupancy: "single", open: ["Q3"] },
    { id: "OC2", label: "Double room, 2 adults, sample hotel 6 nights", country: "US", adults: 2, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, occupancy: "double", open: ["Q3"] },
    { id: "OC3", label: "Triple/twin, 3 adults, sample hotel 6 nights", country: "US", adults: 3, kids: 0, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, occupancy: "triple or twin + single", open: ["Q3"] },
    { id: "OC4", label: "Family room, 2 adults + 2 children, sample hotel 6 nights", country: "US", adults: 2, kids: 2, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, occupancy: "family", open: ["Q3", "Q6"] },

    // --- Discount ---
    { id: "P1", label: "2 adults + 1 child, 6 nights, sample hotel, 10% discount", country: "US", adults: 2, kids: 1, infants: 0, ...dates(6), daysBuilt: 7, hotelDays: 6, discountPercent: 10, open: ["Q3", "Q6", "Q8"] },
    { id: "P2", label: "1 adult, 4 nights, 7% discount (rounding)", country: "US", adults: 1, kids: 0, infants: 0, ...dates(4), daysBuilt: 5, discountPercent: 7, open: ["Q8"] },

    // --- Edges ---
    {
        id: "M1", label: "1-day itinerary, arrive and leave the same day", country: "US", adults: 1, kids: 0, infants: 0, arrival: START, departure: START, daysBuilt: 1, open: ["Q9"],
        proposedText: "No standard price: no night spent. 24-hour waiver only for border towns",
        note: "The code charges one night of SDF and guide (minimum 1 night).",
    },
    { id: "M2", label: "2-day itinerary, 1 night", country: "US", adults: 1, kids: 0, infants: 0, ...dates(1), daysBuilt: 2 },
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
    manual: string | null;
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

function runActual(c: Case, costs: Cost[]): Actual {
    const manual = manualQuoteReason({ country: c.country, mixedNationality: c.mixed });
    const itinerary = buildItinerary(c);
    const input = {
        costs,
        country: c.country,
        adults: c.adults,
        children_6_12: c.kids,
        children_under_6: c.infants,
        arrivalDate: c.arrival,
        departureDate: c.departure,
        customItinerary: itinerary,
        experiences: EXPERIENCES,
        hotels: HOTELS,
    };
    const mismatch = dateNightsMismatch(input);
    const base = { manual, mismatch };
    if (manual) {
        // The site shows "Request an itemised quote" and stores no figures.
        return { ...base, nights: 0, sdfAdult: 0, sdfChild: 0, visa: 0, guide: 0, otherFees: 0, fees: 0, hotels: 0, experiences: 0, subtotal: 0, discountAmount: 0, total: 0, lines: [] };
    }
    const fees = computeFees(input);
    const sum = (re: RegExp, not?: RegExp) =>
        fees.breakdown.filter((l) => re.test(l.label) && !(not && not.test(l.label))).reduce((s, l) => s + l.price, 0);
    const sdfAdult = sum(/sdf/i, /child/i);
    const sdfChild = sum(/sdf.*child/i);
    const visa = sum(/visa/i);
    const guide = sum(/guide/i);
    const otherFees = fees.total - sdfAdult - sdfChild - visa - guide;
    const hotels = computeItineraryTotal({ customItinerary: buildItinerary(c, "hotels"), hotels: HOTELS, experiences: EXPERIENCES });
    const experiences = computeItineraryTotal({ customItinerary: buildItinerary(c, "experiences"), hotels: HOTELS, experiences: EXPERIENCES });
    const subtotal = fees.total + hotels + experiences;
    const priced = applyDiscount(subtotal, c.discountPercent ?? 0);
    const itineraryDays = itinerary.length;
    const nights = Math.max(1, itineraryDays > 0 ? itineraryDays - 1 : nightsBetween(c.arrival, c.departure));
    return {
        ...base,
        nights, sdfAdult, sdfChild, visa, guide, otherFees, fees: fees.total, hotels, experiences,
        subtotal, discountAmount: priced.discountAmount, total: priced.total,
        lines: fees.breakdown.map((l) => `${l.label} = ${l.price}`),
    };
}

// ---------------------------------------------------------------------------
// PROPOSED: written from the official figures, NOT by calling computeFees.
// Assumes the recommended answer to each open question in
// docs/price-test-cases.md (so it can change when the owner answers):
//  Q1 band by age on the ARRIVAL date, Q2 nights = the travel dates,
//  Q3 hotels and experiences once per placement (undecided; sample only),
//  Q6 children pay the visa fee, Q8 discount on the whole subtotal.
// ---------------------------------------------------------------------------

interface Proposed {
    text: string | null; // set when no figure is proposed
    nights: number;
    sdf: number;
    visa: number;
    guide: number;
    hotels: number;
    experiences: number;
    subtotal: number;
    discountAmount: number;
    total: number;
    /** Same total if each night used the child's age that night (Q1 option C). */
    perNightTotal: number | null;
    /** Total if the discount only applied to the operator's own charges (Q8 option). */
    discountOperatorOnlyTotal: number | null;
    /** Hotel line if the sample price were per person per night (Q3 option). */
    hotelsPerPerson: number | null;
}

function proposed(c: Case): Proposed {
    const empty = { nights: 0, sdf: 0, visa: 0, guide: 0, hotels: 0, experiences: 0, subtotal: 0, discountAmount: 0, total: 0, perNightTotal: null, discountOperatorOnlyTotal: null, hotelsPerPerson: null };
    // Manual quote: more than one nationality, no nationality, Bangladeshi or Maldivian.
    const cc = c.country.toUpperCase();
    if (c.mixed || !c.country || cc === "BD" || cc === "MV") return { text: "Manual quote", ...empty };
    if (c.proposedText) return { text: c.proposedText, ...empty };

    const party = c.partyAtArrival ?? { adults: c.adults, kids: c.kids, infants: c.infants };
    const heads = party.adults + party.kids + party.infants;
    // Nights of the stay: the travel dates when given, otherwise the days built less one.
    const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
    const nights =
        c.arrival && c.departure ? Math.round((utc(c.departure) - utc(c.arrival)) / 86_400_000) : Math.max(1, (c.daysBuilt ?? 1) - 1);

    const rate = cc === "IN" ? OFFICIAL.sdf.indian : OFFICIAL.sdf.international;
    const sdfPerNight = party.adults * rate.adult + party.kids * rate.child + party.infants * rate.infant;
    const sdf = sdfPerNight * nights;
    const visa = cc === "IN" ? 0 : OFFICIAL.visa * heads; // Indian nationals hold a permit, not a visa
    const guide = OFFICIAL.guidePerGroupPerNight * nights;
    const hotels = (c.hotelDays ?? 0) * SAMPLE_HOTEL_PRICE;
    const experiences = (c.experiences ?? 0) * SAMPLE_EXPERIENCE_PRICE;
    const subtotal = sdf + visa + guide + hotels + experiences;
    const pct = c.discountPercent ?? 0;
    const discountAmount = pct > 0 ? Math.round((subtotal * pct) / 100) : 0;
    const total = Math.round(subtotal) - discountAmount;

    let perNightTotal: number | null = null;
    if (c.turns) {
        const r = (b: "infant" | "kid" | "adult") => (b === "adult" ? rate.adult : b === "kid" ? rate.child : rate.infant);
        // Nights from the birthday on are charged at the new band.
        const laterNights = nights - c.turns.onNight + 1;
        perNightTotal = total + (r(c.turns.to) - r(c.turns.from)) * c.turns.count * laterNights;
    }
    const operatorOnly = guide + hotels + experiences;
    const discountOperatorOnlyTotal = pct > 0 ? subtotal - Math.round((operatorOnly * pct) / 100) : null;
    const hotelsPerPerson = c.hotelDays ? hotels * heads : null;
    return { text: null, nights, sdf, visa, guide, hotels, experiences, subtotal, discountAmount, total, perNightTotal, discountOperatorOnlyTotal, hotelsPerPerson };
}

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

type Status = "MATCH" | "MISMATCH" | "NEEDS-DECISION";

/**
 * MATCH: actual equals the proposal and no open question can change it.
 * MISMATCH: they differ and no open question explains it (a code problem).
 * NEEDS-DECISION: an open question (Q1-Q10) can change the figure, whether or
 * not the two agree today.
 */
function status(c: Case, a: Actual, p: Proposed): Status {
    if ((c.open ?? []).length > 0) return "NEEDS-DECISION";
    if (p.text === "Manual quote") return a.manual ? "MATCH" : "MISMATCH";
    if (a.manual) return "MISMATCH";
    return a.total === p.total ? "MATCH" : "MISMATCH";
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

/** Whether the code's figure equals the proposal (a yes/no for the owner). */
function same(a: Actual, p: Proposed): string {
    if (p.text === "Manual quote") return a.manual ? "yes" : "no";
    if (p.text) return "no";
    return !a.manual && a.total === p.total ? "yes" : "no";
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
        .map(([name, live, want]) => `${name}: live ${live ?? "missing"}, proposal uses ${want}`);
}

async function main() {
    const argv = process.argv.slice(2);
    const md = argv.includes("--md");
    const documented = argv.includes("--documented-rates");
    const onlyIdx = argv.indexOf("--case");
    const only = onlyIdx >= 0 ? argv[onlyIdx + 1] : undefined;

    const { costs, source } = await loadCosts(documented);
    const drift = rateDrift(costs);
    const cases = CASES.filter((c) => !only || c.id.startsWith(only));
    const rows = cases.map((c) => {
        const a = runActual(c, costs);
        const p = proposed(c);
        return { c, a, p, s: status(c, a, p) };
    });

    const actualText = (a: Actual) => (a.manual ? `Manual quote (${a.manual})` : `$${usd(a.total)}`);
    const propText = (p: Proposed) => (p.text ?? `$${usd(p.total)}`);

    if (md) {
        console.log(`Fee rows: ${source}. PROPOSED expected values are NOT approved by Bhutan Upward Travels.\n`);
        if (drift.length) console.log(`Rate drift: ${drift.join("; ")}\n`);
        console.log("| ID | Case | Party · nationality | Dates; days built | Nights | SDF adult | SDF child | Visa | Guide | Hotels | Exp. | Subtotal | Discount | ACTUAL total | PROPOSED total (not approved) | Same? | Status | Open |");
        console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
        for (const { c, a, p, s } of rows) {
            const n = (v: number) => (a.manual ? "-" : usd(v));
            console.log(
                `| ${c.id} | ${c.label} | ${party(c)} | ${dateText(c)} | ${a.manual ? "-" : a.nights} | ${n(a.sdfAdult)} | ${n(a.sdfChild)} | ${n(a.visa)} | ${n(a.guide)} | ${n(a.hotels)} | ${n(a.experiences)} | ${n(a.subtotal)} | ${a.manual ? "-" : usd(a.discountAmount)} | ${actualText(a)} | ${propText(p)} | ${same(a, p)} | ${s} | ${(c.open ?? []).join(", ") || "-"} |`
            );
        }
        return finish(rows.map((r) => r.s));
    }

    console.log(`Price cases. Fee rows: ${source}.`);
    console.log("PROPOSED values are NOT approved by Bhutan Upward Travels. Hotel/experience prices are SAMPLE figures.");
    if (drift.length) console.log(`RATE DRIFT (live rows differ from the figures the proposal uses): ${drift.join("; ")}`);
    console.log("");
    for (const { c, a, p, s } of rows) {
        console.log(`[${c.id}] ${c.label}`);
        console.log(`    input   : ${party(c)} | ${dateText(c)}${c.occupancy ? ` | occupancy: ${c.occupancy} (not modelled)` : ""}${c.discountPercent ? ` | discount ${c.discountPercent}%` : ""}`);
        if (a.manual) {
            console.log(`    ACTUAL  : Manual quote, reason "${a.manual}" (no figures shown or stored)`);
        } else {
            console.log(
                `    ACTUAL  : ${a.nights} night(s) | SDF adult ${usd(a.sdfAdult)} | SDF child ${usd(a.sdfChild)} | visa ${usd(a.visa)} | guide/per-group ${usd(a.guide)}${a.otherFees ? ` | other ${usd(a.otherFees)}` : ""} | fees ${usd(a.fees)} | hotels ${usd(a.hotels)} | experiences ${usd(a.experiences)} | subtotal ${usd(a.subtotal)} | discount ${usd(a.discountAmount)} | TOTAL ${usd(a.total)}`
            );
            if (a.mismatch) console.log(`    notice  : dates cover ${a.mismatch.dateNights} night(s) but ${a.mismatch.builtNights} built; builder warns and charges ${a.mismatch.builtNights}`);
        }
        console.log(
            `    PROPOSED: ${p.text ?? `${p.nights} night(s) | SDF ${usd(p.sdf)} | visa ${usd(p.visa)} | guide ${usd(p.guide)} | hotels ${usd(p.hotels)} | experiences ${usd(p.experiences)} | discount ${usd(p.discountAmount)} | TOTAL ${usd(p.total)}`} (not approved)`
        );
        const alts: string[] = [];
        if (p.perNightTotal !== null && p.perNightTotal !== p.total) alts.push(`per-night age bands: $${usd(p.perNightTotal)}`);
        if (p.discountOperatorOnlyTotal !== null) alts.push(`discount on operator charges only: $${usd(p.discountOperatorOnlyTotal)}`);
        if (p.hotelsPerPerson !== null && p.hotelsPerPerson !== p.hotels) alts.push(`hotel line if per person: $${usd(p.hotelsPerPerson)}`);
        if (alts.length) console.log(`    options : ${alts.join(" | ")}`);
        if (c.note) console.log(`    note    : ${c.note}`);
        console.log(`    STATUS  : ${s}${c.open?.length ? ` (open: ${c.open.join(", ")})` : ""}   actual ${actualText(a)} vs proposed ${propText(p)}`);
        console.log("");
    }

    const counts = rows.reduce<Record<string, number>>((m, r) => ((m[r.s] = (m[r.s] ?? 0) + 1), m), {});
    console.log(`Cases: ${rows.length}. ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}.`);
    finish(rows.map((r) => r.s));
}

function finish(statuses: Status[]) {
    // A MISMATCH is a finding, not a harness failure; it is printed above and in the count.
    if (statuses.includes("MISMATCH")) console.error("\nAt least one case is a MISMATCH: see above.");
}

main().catch((error) => {
    console.error("price-cases failed:", error instanceof Error ? error.message : error);
    process.exit(1);
});
