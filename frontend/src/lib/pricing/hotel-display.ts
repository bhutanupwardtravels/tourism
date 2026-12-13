import { formatTourPrice, isCurrencyCode } from "@/lib/pricing/tour-display";

/**
 * How a hotel's stored rate may be shown (T02.3, T09.2).
 *
 * The hotels table has one number, `price`, and no currency or basis column,
 * so nothing in the data says whether it is per room or per person, or in
 * which currency. Until the owner approves the terms below the rate is not
 * published anywhere (hotel cards, hotel pages, the chat assistant); the
 * hotel's price range label ("Luxury", "Mid" ...) is shown instead.
 *
 * To publish, replace the null with the approved terms, for example
 * `{ currency: "USD", basis: { long: "per room per night", short: "/room/night" } }`.
 * One site-wide statement applies to every hotel until a per-hotel field
 * exists (see docs/release-notes.md, "Hotel and experience prices").
 */
export interface HotelRateTerms {
    currency: string;
    basis: { long: string; short: string };
}

/**
 * Approved 13 Dec 2026 by Tenzin on behalf of BUT: one site-wide statement,
 * USD per room per night for hotels. Experiences are USD per person.
 */
export const APPROVED_HOTEL_RATE_TERMS: HotelRateTerms | null = {
    currency: "USD",
    basis: { long: "per room per night", short: "/room/night" },
};

/** The approved sentence shown next to hotel and experience amounts in the planner. */
export const HOTEL_EXPERIENCE_PRICE_NOTE =
    "Hotel rates are indicative, in US dollars (USD) per room per night. Experience prices are indicative, in US dollars (USD) per person.";

export interface PublishedHotelRate {
    amount: number;
    currency: string;
    basisLong: string;
    basisShort: string;
}

/** The hotel's rate with its approved currency and basis, or null. */
export function publishedHotelRate(
    price: number | null | undefined,
    terms: HotelRateTerms | null = APPROVED_HOTEL_RATE_TERMS,
): PublishedHotelRate | null {
    if (!terms || !isCurrencyCode(terms.currency)) return null;
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) return null;
    return { amount: price, currency: terms.currency, basisLong: terms.basis.long, basisShort: terms.basis.short };
}

/** "$450/room/night", the short form for a hotel card. */
export function hotelRateShortLabel(rate: PublishedHotelRate): string {
    return `${formatTourPrice(rate.amount, rate.currency)}${rate.basisShort}`;
}
