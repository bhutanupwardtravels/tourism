import type { TourPricing } from "@/lib/pricing/tour-tier";

/**
 * How a tour's headline details are worded wherever they appear: the tour card,
 * the tour page hero and the planner's package panel (T09.1, T09.5). Keeping the
 * wording here means the three can't drift apart.
 */

/** Shown when the amount, currency or basis has not been set. */
export const QUOTE_FALLBACK = "Request an itemised quote";

/**
 * Currency and basis of a tour's headline price (T02.3, T09.3), read from the
 * tour's own fields. The admin retains legacy defaults while an editor sets
 * the terms. Public surfaces use publishedTourPrice instead.
 */
export const PRICE_BASES = ["per_person", "per_group"] as const;
export type PriceBasis = (typeof PRICE_BASES)[number];

/** Currencies offered in the admin form. The database accepts any ISO 4217 code. */
export const PRICE_CURRENCIES = ["USD", "EUR", "GBP", "INR", "BTN"] as const;

const LEGACY_CURRENCY = "USD";
const LEGACY_BASIS: PriceBasis = "per_person";

export interface TourPriceTerms {
    currency: string;
    basis: PriceBasis;
    /** True when both values come from the tour, not the legacy defaults. */
    approved: boolean;
}

export interface TourPriceFields {
    priceCurrency?: string | null;
    priceBasis?: string | null;
}

/** A three-letter code that Intl.NumberFormat accepts as a currency. */
export function isCurrencyCode(value: unknown): value is string {
    if (typeof value !== "string" || !/^[A-Z]{3}$/.test(value)) return false;
    try {
        new Intl.NumberFormat("en-US", { style: "currency", currency: value });
        return true;
    } catch {
        return false;
    }
}

export function isPriceBasis(value: unknown): value is PriceBasis {
    return typeof value === "string" && (PRICE_BASES as readonly string[]).includes(value);
}

export function tourPriceTerms(tour: TourPriceFields | null | undefined): TourPriceTerms {
    const currency = isCurrencyCode(tour?.priceCurrency) ? tour.priceCurrency : null;
    const basis = isPriceBasis(tour?.priceBasis) ? tour.priceBasis : null;
    return {
        currency: currency ?? LEGACY_CURRENCY,
        basis: basis ?? LEGACY_BASIS,
        approved: currency !== null && basis !== null,
    };
}

const BASIS_WORDS: Record<PriceBasis, { long: string; short: string }> = {
    per_person: { long: "per person", short: "pp" },
    per_group: { long: "per group", short: "per group" },
};

/** "per person" / "per group", or "pp" / "per group" when short. */
export function priceBasisWords(basis: PriceBasis, short = false): string {
    return short ? BASIS_WORDS[basis].short : BASIS_WORDS[basis].long;
}

/** The line under a price on cards and the planner: "USD per person · SDF incl." */
export function priceBasisLabel(terms: Pick<TourPriceTerms, "currency" | "basis">): string {
    return `${terms.currency} ${priceBasisWords(terms.basis)} · SDF incl.`;
}

/** Publish only a positive amount with an explicitly set currency and basis. */
export function publishedTourPrice(price: number | null | undefined, fields?: TourPriceFields | null) {
    const currency = fields?.priceCurrency;
    const basis = fields?.priceBasis;
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0 || !isCurrencyCode(currency) || !isPriceBasis(basis)) {
        return null;
    }

    return { amount: price, currency, basis };
}

export function formatTourPrice(price: number, currency: string = LEGACY_CURRENCY): string {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: isCurrencyCode(currency) ? currency : LEGACY_CURRENCY,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(price);
}

/**
 * An amount from a stored quote snapshot, in the currency stored with it: "$2,425 USD".
 * A snapshot without a currency shows the bare figure rather than assuming one.
 */
export function formatQuoteAmount(amount: number, currency?: string | null): string {
    const whole = Math.round(amount).toLocaleString("en-US");
    if (!currency) return whole;
    return currency === "USD" ? `$${whole} USD` : `${currency} ${whole}`;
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

/**
 * A tour's title without a trailing "7D/6N", which repeats the length shown
 * beside it. Display only: the stored title and search titles are unchanged.
 */
export function tourDisplayTitle(title: string): string {
    return title.replace(/[\s,(\u2013\u2014-]*\d+\s*D\s*\/\s*\d+\s*N\)?\s*$/i, "") || title;
}

export function tourHotelLabel(name?: string | null, status?: string | null): string | undefined {
    if (!name) return undefined;
    return status ? `${name} · ${status}` : name;
}
