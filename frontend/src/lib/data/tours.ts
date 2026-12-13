import { cache } from "react";
import { supabaseAdmin } from "../supabase/admin";
import { rowToDoc, docToRow, paginate, pageRange, type Row } from "../supabase/mapping";
import { summarizeTourPricing, type HotelRateIndex } from "../pricing/tour-tier";
import { Tour } from "@/app/admin/tours/schema";

const TABLE = "tours";

const COLUMNS = [
    "slug",
    "title",
    "description",
    "image",
    "duration",
    "price",
    "priority",
    "category",
    "highlights",
    "days",
    "selected_cost_ids",
    // T09.3 (migration 20261212000001_tour_price_terms). Only written when the
    // admin has set them, so saves keep working before that migration runs.
    "price_currency",
    "price_basis",
    "route_summary",
    "hotel_status",
    "seo_title",
    "seo_description",
];

/**
 * PostgREST's error when a write names a column the table doesn't have. Here
 * that means an optional tour field's migration hasn't been applied yet.
 */
function explainWriteError(error: { code?: string; message?: string }): Error {
    if (error.code === "PGRST204") {
        if (/price_(currency|basis)/.test(error.message ?? "")) {
            return new TourMigrationMissingError("20261212000001_tour_price_terms");
        }
        if (/route_summary|hotel_status|seo_title|seo_description/.test(error.message ?? "")) {
            return new TourMigrationMissingError("20261214000001_tour_editorial_details");
        }
    }
    return error as Error;
}

export class TourMigrationMissingError extends Error {
    constructor(migration: string) {
        super(`Tour details cannot be saved until database migration ${migration} is applied.`);
        this.name = "TourMigrationMissingError";
    }
}

/**
 * Hotel rates keyed by id. Every tour read joins against this to derive its
 * comfort tier, so cache() collapses the whole render down to one extra query.
 */
const hotelRates = cache(async (): Promise<HotelRateIndex> => {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase.from("hotels").select("id, name, price");
    // Tier is an enrichment on top of a price the row already carries — if the
    // rates are unavailable the tour still renders, just without the badge.
    if (error) {
        console.error("Failed to load hotel rates for tour tiers:", error);
        return new Map();
    }
    return new Map(
        (data ?? []).map((hotel) => [
            hotel.id as string,
            { name: (hotel.name as string) ?? "", price: Number(hotel.price) || 0 },
        ])
    );
});

/** Row -> document, with the derived pricing summary attached. */
async function toPricedDoc(row: Row | null) {
    const doc = rowToDoc<Tour>(row);
    if (!doc) return doc;
    return { ...doc, pricing: summarizeTourPricing(doc, await hotelRates()) };
}

async function toPricedDocs(rows: Row[] | null) {
    const rates = await hotelRates();
    return (rows ?? []).map((row) => {
        const doc = rowToDoc<Tour>(row);
        return { ...doc, pricing: summarizeTourPricing(doc, rates) };
    });
}

export async function listTours(page: number = 1, pageSize: number = 10, category?: string | string[], search?: string) {
    const supabase = supabaseAdmin();

    let query = supabase.from(TABLE).select("*", { count: "exact" });
    if (category) {
        query = Array.isArray(category)
            ? query.in("category", category)
            : query.eq("category", category);
    }
    if (search) {
        query = query.ilike("title", `%${search}%`);
    }

    const [from, to] = pageRange(page, pageSize);
    const { data, count, error } = await query
        .order("priority", { ascending: false })
        .order("title")
        .range(from, to);
    if (error) throw error;

    return {
        items: await toPricedDocs(data ?? []),
        ...paginate(count ?? 0, page, pageSize),
    };
}

// cache() dedupes identical calls within a single request render, so the
// double-fetch from generateMetadata + the page body collapses into one query.
export const getTourBySlug = cache(async (slug: string) => {
    const supabase = supabaseAdmin();
    const { data } = await supabase.from(TABLE).select("*").eq("slug", slug).maybeSingle();
    return toPricedDoc(data);
});

export const getTourById = cache(async (id: string) => {
    try {
        const supabase = supabaseAdmin();
        const { data } = await supabase.from(TABLE).select("*").eq("id", id).maybeSingle();
        return toPricedDoc(data);
    } catch {
        return null;
    }
});

export const getAllTours = cache(async () => {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase
        .from(TABLE)
        .select("*")
        .order("priority", { ascending: false })
        .order("title");
    if (error) throw error;
    return toPricedDocs(data ?? []);
});

// Top-N by priority, computed in Postgres instead of fetching the whole table
// and slicing in memory (homepage featured itinerary).
export async function getTopTours(limit: number = 5) {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase
        .from(TABLE)
        .select("*")
        .order("priority", { ascending: false })
        .order("title")
        .limit(limit);
    if (error) throw error;
    return toPricedDocs(data ?? []);
}

export async function getRelatedTours(slug: string, limit: number = 3) {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase
        .from(TABLE)
        .select("*")
        .neq("slug", slug)
        .limit(limit);
    if (error) throw error;
    return toPricedDocs(data ?? []);
}

export async function createTour(data: Partial<Tour>) {
    const supabase = supabaseAdmin();
    const { data: inserted, error } = await supabase
        .from(TABLE)
        .insert(docToRow(data, COLUMNS))
        .select("id")
        .single();
    if (error) throw explainWriteError(error);
    return inserted.id;
}

export async function updateTour(id: string, data: Partial<Tour>) {
    const supabase = supabaseAdmin();
    const { error } = await supabase
        .from(TABLE)
        .update({ ...docToRow(data, COLUMNS), updated_at: new Date().toISOString() })
        .eq("id", id);
    if (error) throw explainWriteError(error);
    return { acknowledged: true };
}

export async function deleteTour(id: string) {
    const supabase = supabaseAdmin();
    const { error } = await supabase.from(TABLE).delete().eq("id", id);
    if (error) throw error;
    return { acknowledged: true };
}

export async function listCategories() {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase.from(TABLE).select("category");
    if (error) throw error;
    const categories = [...new Set((data ?? []).map((r) => r.category).filter(Boolean))].sort();
    return categories.map((cat) => ({ id: cat, name: cat }));
}
