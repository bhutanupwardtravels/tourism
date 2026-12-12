import type { TourPricing } from "@/lib/pricing/tour-tier";

/**
 * How a tour's headline details are worded wherever they appear: the tour card,
 * the tour page hero and the planner's package panel (T09.1, T09.5). Keeping the
 * wording here means the three can't drift apart.
 */

/** Shown in place of a price when a tour has no approved starting price. */
export const QUOTE_FALLBACK = "Request an itemised quote";

/** Currency and basis of the headline price (T02.3, T09.3). */
export const PRICE_BASIS = "USD per person · SDF incl.";

/** A price of 0 or a missing price means there is no approved starting price. */
export function hasApprovedPrice(price: number | null | undefined): price is number {
    return typeof price === "number" && Number.isFinite(price) && price > 0;
}

export function formatTourPrice(price: number): string {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(price);
}

// Non-breaking space between number and word, so a narrow column wraps
// at the dot ("7 days ·" / "6 nights"), never "6" / "nights".
const plural = (n: number, word: string) => `${n}\u00a0${word}${n === 1 ? "" : "s"}`;

/** "7 days · 6 nights" when known, else the tour's own duration text. */
export function tourLengthLabel(pricing: TourPricing | null | undefined, duration?: string): string | undefined {
    if (pricing?.days && pricing.nights) {
        return `${plural(pricing.days, "day")} · ${plural(pricing.nights, "night")}`;
    }
    return duration || undefined;
}
