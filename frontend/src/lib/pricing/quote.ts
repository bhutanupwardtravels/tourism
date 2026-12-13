import { Cost } from "@/app/admin/settings/schema";
import { DayItinerary } from "@/app/admin/tour-requests/types";

/**
 * Trip quote maths.
 *
 * This lives outside the builder component so the browser (which renders the
 * estimate live) and `submitTourRequest` (which stores the authoritative
 * figures) run the exact same arithmetic and can never drift. The server always
 * recomputes from its own copy of the catalogue — a client-supplied total is
 * never trusted.
 */

/**
 * Currency of every figure the builder produces. The fees, hotel and
 * experience prices come from tables with a single number each and no currency
 * column, so USD is the working assumption (the fee form is labelled USD)
 * until BUT approves a currency and basis for hotels and experiences
 * (docs/release-notes.md, "Hotel and experience prices"). One place, so a
 * different approved currency is a one-line change.
 */
export const QUOTE_CURRENCY = "USD";

// Only the fields the maths needs. Experiences and hotels have much wider
// shapes; structural typing keeps this module free of those imports.
export interface PricedItem {
    _id?: string;
    slug?: string;
    price?: number;
}

export interface QuoteLine {
    label: string;
    price: number;
    /** SDF or visa fee: charged on to the government, so no discount applies (T02, Q8). */
    government?: boolean;
}

export interface FeesResult {
    total: number;
    /** The part of `total` that is SDF or visa fee. */
    governmentTotal: number;
    breakdown: QuoteLine[];
}

export interface FeesInput {
    costs: Cost[];
    country?: string;
    adults?: number;
    children_6_12?: number;
    children_under_6?: number;
    arrivalDate?: string;
    departureDate?: string;
    /**
     * Days built. Daily fees follow the travel DATES; the days built are only
     * used for the number of nights when no valid dates are given (T02, Q2).
     */
    customItinerary?: DayItinerary[];
}

export interface QuoteInput extends FeesInput {
    experiences?: PricedItem[];
    hotels?: PricedItem[];
}

export interface Quote {
    subtotal: number;
    fees: number;
    /** SDF and visa fee inside `fees`. Not discounted. */
    governmentFees: number;
    itineraryTotal: number;
    /** What a discount applies to: our own charges (guide, hotels, experiences, other lines). */
    discountable: number;
    breakdown: QuoteLine[];
}

export interface DiscountResult {
    discountPercent: number;
    discountAmount: number;
    total: number;
}

/**
 * Which nationalities a cost is charged to. `appliesTo` is authoritative;
 * `isIndianNational` is only read for rows written before that column existed.
 */
export function costAppliesTo(cost: Cost): "everyone" | "indian" | "international" {
    if (cost.appliesTo) return cost.appliesTo;
    return cost.isIndianNational ? "indian" : "international";
}

/**
 * Cases the builder does not price (T02.5). Each returns the reason so the
 * screen and the staff note can say why, or null when an estimate is fine.
 *
 *  - mixed: one nationality prices the whole party, but the SDF and the visa
 *    fee are charged per person by passport (bhutan.travel/faqs, 13 Dec 2026),
 *    so a mixed group cannot be priced from one country.
 *  - unpriced_nationality: Bangladeshi and Maldivian nationals pay their own
 *    rates, which the official pages do not set out (sources disagree), so no
 *    figure is invented for them.
 *  - no_nationality: the SDF depends on nationality, so with none chosen the
 *    estimate would be a guess. It is not treated as international.
 *  - zero_nights: arrival and departure on the same day (or a one-day itinerary
 *    with no dates). No night is spent in Bhutan, so there is no standard SDF;
 *    the 24-hour waiver is only for border towns. Approved 13 Dec 2026 (Q9).
 *    A trip with a night in it, even one night, is priced as before.
 *
 * Nationality is checked first, so those three reasons keep their wording.
 */
export const UNPRICED_NATIONALITIES = ["BD", "MV"] as const;
export type ManualQuoteReason = "mixed" | "unpriced_nationality" | "no_nationality" | "zero_nights";

export function manualQuoteReason({
    country,
    mixedNationality,
    arrivalDate,
    departureDate,
    customItinerary,
}: {
    country?: string | null;
    mixedNationality?: boolean;
} & Pick<FeesInput, "arrivalDate" | "departureDate" | "customItinerary">): ManualQuoteReason | null {
    if (mixedNationality) return "mixed";
    if (!country) return "no_nationality";
    if ((UNPRICED_NATIONALITIES as readonly string[]).includes(country.toUpperCase())) return "unpriced_nationality";
    if (stayNights({ arrivalDate, departureDate, customItinerary }) === 0) return "zero_nights";
    return null;
}

/** Whole nights between two YYYY-MM-DD dates (0 when either is missing or invalid). */
export function nightsBetween(arrivalDate?: string, departureDate?: string): number {
    if (!arrivalDate || !departureDate) return 0;
    const start = new Date(arrivalDate);
    const end = new Date(departureDate);
    const nights = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return Number.isFinite(nights) ? nights : 0;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (value?: string): value is string => !!value && DAY_RE.test(value) && Number.isFinite(new Date(value).getTime());

/**
 * Nights the daily fees are charged for (T02, Q2: DATES WIN).
 *
 * The travel dates decide. The days built in the itinerary are only used when
 * there are no valid dates (then nights = days built minus one). Returns null
 * when neither exists, 0 for a same-day (or reversed) pair of dates or a
 * one-day itinerary with no dates: those go to a manual quote, see
 * `manualQuoteReason`. The builder, `submitTourRequest` and the price-case
 * harness all call this, so the three cannot disagree.
 */
export function stayNights({
    arrivalDate,
    departureDate,
    customItinerary,
}: Pick<FeesInput, "arrivalDate" | "departureDate" | "customItinerary">): number | null {
    if (isDay(arrivalDate) && isDay(departureDate)) return Math.max(0, nightsBetween(arrivalDate, departureDate));
    const built = customItinerary?.length ?? 0;
    return built > 0 ? built - 1 : null;
}

/**
 * When the travel dates and the days built disagree, says by how much. The
 * estimate charges the dates (Q2); this lets the builder tell the traveller so.
 * Returns null when they agree or there is nothing to compare yet.
 */
export function dateNightsMismatch({
    arrivalDate,
    departureDate,
    customItinerary,
}: Pick<FeesInput, "arrivalDate" | "departureDate" | "customItinerary">): { dateNights: number; builtNights: number } | null {
    const built = customItinerary?.length ?? 0;
    const dateNights = isDay(arrivalDate) && isDay(departureDate) ? nightsBetween(arrivalDate, departureDate) : 0;
    if (built < 1 || dateNights < 1) return null;
    const builtNights = Math.max(1, built - 1);
    return dateNights === builtNights ? null : { dateNights, builtNights };
}

/**
 * Whether a fee row is a government charge, passed on at cost: the Sustainable
 * Development Fee and the visa fee. Approved 13 Dec 2026 (Q8): a discount
 * applies only to our own charges, never to these. `global_costs` has no
 * category column (and no migration was made), so this reads the row title; a
 * new government row must keep "SDF", "Sustainable Development" or "Visa" in
 * its title to be left out of the discount. The harness prints the
 * classification of every live row.
 */
export function isGovernmentFee(cost: Pick<Cost, "title">): boolean {
    return /\b(sdf|sustainable development|visa)\b/i.test(cost.title ?? "");
}

/**
 * Government / operator fees from `global_costs`.
 *
 * Three rules decide a line:
 *  - nationality: Indian nationals pay a different SDF schedule, but a cost
 *    marked "everyone" (a guide, say) is charged either way;
 *  - charge basis: per-group costs are charged once for the whole party, so a
 *    single guide doesn't multiply by head count;
 *  - `daily` costs multiply by the number of NIGHTS the traveller's DATES
 *    cover (Q2, approved 13 Dec 2026), matching the official per-night SDF and
 *    the admin package price. The guide fee is per night too (Q7): 5 days is
 *    4 nights, USD 180 at USD 45. With no valid dates the nights are the days
 *    built minus one.
 *
 * A stay of no night returns no fees; callers send it to a manual quote first
 * (`manualQuoteReason`).
 */
export function computeFees({
    costs,
    country,
    adults = 0,
    children_6_12 = 0,
    children_under_6 = 0,
    arrivalDate,
    departureDate,
    customItinerary,
}: FeesInput): FeesResult {
    const nightsCount = stayNights({ arrivalDate, departureDate, customItinerary });
    if (nightsCount === null || nightsCount < 1) {
        return { total: 0, governmentTotal: 0, breakdown: [] };
    }

    const isIndian = country === "IN";
    const partySize = adults + children_6_12 + children_under_6;

    let total = 0;
    let governmentTotal = 0;
    const breakdown: QuoteLine[] = [];

    (costs || []).forEach((cost) => {
        const applies = costAppliesTo(cost);
        if (applies !== "everyone" && (applies === "indian") !== isIndian) return;

        // A per-group cost ignores the traveller category it was filed under:
        // one guide covers the party, whoever is in it.
        const perGroup = cost.chargeBasis === "per_group";

        let count = 0;
        if (perGroup) count = partySize > 0 ? 1 : 0;
        else if (cost.travelerCategory === "adult") count = adults;
        else if (cost.travelerCategory === "child_6_12") count = children_6_12;
        else if (cost.travelerCategory === "child_under_6") count = children_under_6;

        if (count <= 0) return;

        const base = (cost.price || 0) * count;
        const lineTotal = cost.type === "daily" ? base * nightsCount : base;
        const government = isGovernmentFee(cost);
        total += lineTotal;
        if (government) governmentTotal += lineTotal;
        breakdown.push({
            label: perGroup ? `${cost.title} (per group)` : `${cost.title} (${count}x)`,
            price: lineTotal,
            government,
        });
    });

    return { total, governmentTotal, breakdown };
}

/** Sum of every experience and hotel placed on the itinerary, charged once per placement. */
export function computeItineraryTotal({
    customItinerary = [],
    experiences = [],
    hotels = [],
}: Pick<QuoteInput, "customItinerary" | "experiences" | "hotels">): number {
    let total = 0;

    (customItinerary || []).forEach((day) => {
        (day?.items || []).forEach((item) => {
            if (item.experienceId) {
                const match = experiences.find(
                    (e) => e._id === item.experienceId || e.slug === item.experienceId
                );
                total += match?.price || 0;
            }
            if (item.hotelId) {
                const match = hotels.find(
                    (h) => h._id === item.hotelId || h.slug === item.hotelId
                );
                total += match?.price || 0;
            }
        });
    });

    return total;
}

/** Full pre-discount quote: fees plus everything on the itinerary. */
export function buildQuote(input: QuoteInput): Quote {
    const { total: fees, governmentTotal, breakdown } = computeFees(input);
    const itineraryTotal = computeItineraryTotal(input);

    return {
        subtotal: fees + itineraryTotal,
        fees,
        governmentFees: governmentTotal,
        itineraryTotal,
        discountable: fees - governmentTotal + itineraryTotal,
        breakdown,
    };
}

/**
 * Apply a percentage discount to an amount, rounded to whole currency units so
 * the figure quoted on screen, stored in the DB and printed in the email always
 * agree. This is only the rounding step: for a trip quote use
 * `applyQuoteDiscount`, which keeps the SDF and visa fee out of the base.
 */
export function applyDiscount(subtotal: number, percent: number, nonDiscountable = 0): DiscountResult {
    const safePercent = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
    if (safePercent === 0 || subtotal <= 0) {
        return { discountPercent: 0, discountAmount: 0, total: Math.round(subtotal) };
    }

    // Q8 (approved 13 Dec 2026): only the part that is ours is discounted.
    const base = Math.max(0, subtotal - Math.max(0, nonDiscountable));
    const discountAmount = Math.round((base * safePercent) / 100);
    return {
        discountPercent: safePercent,
        discountAmount,
        total: Math.round(subtotal) - discountAmount,
    };
}

/** A trip quote less its discount. SDF and visa fee are never discounted (Q8). */
export function applyQuoteDiscount(quote: Pick<Quote, "subtotal" | "governmentFees">, percent: number): DiscountResult {
    return applyDiscount(quote.subtotal, percent, quote.governmentFees);
}

/**
 * True for a stored quote discounted the OLD way (percentage of the whole
 * subtotal, SDF and visa fee included), which every enquiry sent before 13 Dec
 * 2026's Q8 change is. The stored row has no flag for this, so it is read from
 * the figures: the old amount was exactly round(subtotal x percent). Used only
 * to word the staff view and the emails correctly for old records.
 */
export function discountWasOnWholeSubtotal(subtotal: number, percent: number, amount: number): boolean {
    return amount === Math.round((subtotal * percent) / 100);
}

export interface TripPrice {
    /** Why the trip is not priced automatically, or null when it is. */
    manualReason: ManualQuoteReason | null;
    /** Nights the daily fees were charged for (0 when none or unknown). */
    nights: number;
    quote: Quote;
    discount: DiscountResult;
}

/**
 * The one entry point for pricing a bespoke trip. The builder (live estimate),
 * `submitTourRequest` (the figures stored and emailed) and the price-case
 * harness all call this, so the three agree by construction. When `manualReason`
 * is set no figure is shown or stored; `quote` and `discount` are still filled
 * in for callers that want to display the pieces.
 */
export function priceTrip(
    input: QuoteInput & { mixedNationality?: boolean; discountPercent?: number }
): TripPrice {
    const manualReason = manualQuoteReason({
        country: input.country,
        mixedNationality: input.mixedNationality,
        arrivalDate: input.arrivalDate,
        departureDate: input.departureDate,
        customItinerary: input.customItinerary,
    });
    const quote = buildQuote(input);
    return {
        manualReason,
        nights: stayNights(input) ?? 0,
        quote,
        discount: applyQuoteDiscount(quote, input.discountPercent ?? 0),
    };
}
