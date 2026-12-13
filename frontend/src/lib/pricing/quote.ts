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
}

export interface FeesResult {
    total: number;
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
    /** Days actually built. Daily fees follow this, not the date range. */
    customItinerary?: DayItinerary[];
}

export interface QuoteInput extends FeesInput {
    experiences?: PricedItem[];
    hotels?: PricedItem[];
}

export interface Quote {
    subtotal: number;
    fees: number;
    itineraryTotal: number;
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
 */
export const UNPRICED_NATIONALITIES = ["BD", "MV"] as const;
export type ManualQuoteReason = "mixed" | "unpriced_nationality" | "no_nationality";

export function manualQuoteReason({
    country,
    mixedNationality,
}: {
    country?: string | null;
    mixedNationality?: boolean;
}): ManualQuoteReason | null {
    if (mixedNationality) return "mixed";
    if (!country) return "no_nationality";
    if ((UNPRICED_NATIONALITIES as readonly string[]).includes(country.toUpperCase())) return "unpriced_nationality";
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

/**
 * Daily fees follow the days built, not the travel dates (T02.4, D1/D2). When
 * the two disagree this says by how much, so the builder can tell the traveller
 * which one the estimate used. Returns null when they agree or there is nothing
 * to compare yet.
 */
export function dateNightsMismatch({
    arrivalDate,
    departureDate,
    customItinerary,
}: Pick<FeesInput, "arrivalDate" | "departureDate" | "customItinerary">): { dateNights: number; builtNights: number } | null {
    const built = customItinerary?.length ?? 0;
    const dateNights = nightsBetween(arrivalDate, departureDate);
    if (built < 1 || dateNights < 1) return null;
    const builtNights = Math.max(1, built - 1);
    return dateNights === builtNights ? null : { dateNights, builtNights };
}

/**
 * Government / operator fees from `global_costs`.
 *
 * Three rules decide a line:
 *  - nationality: Indian nationals pay a different SDF schedule, but a cost
 *    marked "everyone" (a guide, say) is charged either way;
 *  - charge basis: per-group costs are charged once for the whole party, so a
 *    single guide doesn't multiply by head count;
 *  - `daily` costs multiply by the number of NIGHTS (days built minus one,
 *    or the date range when there is no itinerary yet), matching the official
 *    per-night SDF and the admin package price.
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
    const itineraryDays = customItinerary?.length ?? 0;
    if (itineraryDays === 0 && (!arrivalDate || !departureDate)) {
        return { total: 0, breakdown: [] };
    }

    // "Daily" fees are charged per NIGHT. The SDF is officially "USD 100 per
    // night" (bhutan.travel/faqs, checked 6 Dec 2026), and the admin tour form
    // already prices packages per night — charging per day here quoted a
    // 7-day/6-night custom trip one extra night of SDF. Minimum one night so a
    // single-day itinerary is never quoted with no fees at all.
    let nightsCount: number;
    if (itineraryDays > 0) {
        nightsCount = itineraryDays - 1;
    } else {
        nightsCount = nightsBetween(arrivalDate as string, departureDate as string);
    }
    nightsCount = Math.max(1, nightsCount);

    const isIndian = country === "IN";
    const partySize = adults + children_6_12 + children_under_6;

    let total = 0;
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
        total += lineTotal;
        breakdown.push({
            label: perGroup ? `${cost.title} (per group)` : `${cost.title} (${count}x)`,
            price: lineTotal,
        });
    });

    return { total, breakdown };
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
    const { total: fees, breakdown } = computeFees(input);
    const itineraryTotal = computeItineraryTotal(input);

    return {
        subtotal: fees + itineraryTotal,
        fees,
        itineraryTotal,
        breakdown,
    };
}

/**
 * Apply a percentage discount, rounded to whole currency units so the figure
 * quoted on screen, stored in the DB and printed in the email always agree.
 */
export function applyDiscount(subtotal: number, percent: number): DiscountResult {
    const safePercent = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
    if (safePercent === 0 || subtotal <= 0) {
        return { discountPercent: 0, discountAmount: 0, total: Math.round(subtotal) };
    }

    const discountAmount = Math.round((subtotal * safePercent) / 100);
    return {
        discountPercent: safePercent,
        discountAmount,
        total: Math.round(subtotal) - discountAmount,
    };
}
