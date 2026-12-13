"use server";

import * as tourDb from "@/lib/data/tours";
import { isCurrencyCode, isPriceBasis } from "@/lib/pricing/tour-display";
import { Tour, PaginatedTours, tourEditorialDetailsSchema } from "./schema";
import { revalidatePath } from "next/cache";
import { uploadImage } from "@/lib/upload";
import { getAdminUser as auth } from "@/lib/supabase/server";
import * as experienceDb from "@/lib/data/experiences";
import * as hotelDb from "@/lib/data/hotels";
import * as destinationDb from "@/lib/data/destinations";
import * as experienceTypeDb from "@/lib/data/experience-types";
import type { ActionState } from "@/lib/action-state";

export async function getTours(page: number = 1, pageSize: number = 10, category?: string | string[], search?: string): Promise<PaginatedTours> {
    try {
        const data = await tourDb.listTours(page, pageSize, category, search);
        const tours = data.items as Tour[];

        // Resolve category titles in one batch instead of per-row lookups.
        // A failed lookup must not blank the tour list — cells fall back to the raw id.
        try {
            const categoryIds = [...new Set(tours.map((t) => t.category).filter((c): c is string => !!c))];
            if (categoryIds.length > 0) {
                const titles = await experienceTypeDb.getExperienceTypeTitlesByIds(categoryIds);
                tours.forEach((tour) => {
                    if (tour.category) {
                        tour.categoryTitle = titles[tour.category];
                    }
                });
            }
        } catch {
            // Tours render with the raw category value instead
        }

        return data as PaginatedTours;
    } catch {
        return {
            items: [],
            page,
            page_size: pageSize,
            total_pages: 0,
            has_next: false,
            has_prev: false,
        };
    }
}

export async function getTourBySlug(slug: string): Promise<Tour | null> {
    try {
        const tour = await tourDb.getTourBySlug(slug);
        return tour as Tour | null;
    } catch {
        return null;
    }
}

export async function getRelatedTours(slug: string): Promise<Tour[]> {
    try {
        const tours = await tourDb.getRelatedTours(slug);
        return tours as Tour[];
    } catch {
        return [];
    }
}


export async function getTourById(id: string): Promise<Tour | null> {
    try {
        const tour = await tourDb.getTourById(id);
        return tour as Tour | null;
    } catch {
        return null;
    }
}

/**
 * Price currency and basis (T09.3) as sent by the tour form. The form leaves
 * both out until an editor sets them, and then this returns {} so the save
 * writes exactly the columns it always has. An empty value clears the field.
 */
function readPriceTerms(formData: FormData): { value: Pick<Tour, "priceCurrency" | "priceBasis"> } | { error: string } {
    const value: Pick<Tour, "priceCurrency" | "priceBasis"> = {};
    if (formData.has("priceCurrency")) {
        const raw = String(formData.get("priceCurrency") ?? "").trim().toUpperCase();
        if (raw && !isCurrencyCode(raw)) return { error: "Price currency must be a three-letter code such as USD" };
        value.priceCurrency = raw || null;
    }
    if (formData.has("priceBasis")) {
        const raw = String(formData.get("priceBasis") ?? "").trim();
        if (raw && !isPriceBasis(raw)) return { error: "Price basis must be per person or per group" };
        value.priceBasis = raw ? (raw as "per_person" | "per_group") : null;
    }
    return { value };
}

function saveErrorMessage(error: unknown, fallback: string): string {
    return error instanceof tourDb.TourMigrationMissingError ? error.message : fallback;
}

function readEditorialDetails(formData: FormData) {
    return tourEditorialDetailsSchema.safeParse({
        routeSummary: formData.get("routeSummary") ?? undefined,
        hotelStatus: formData.get("hotelStatus") ?? undefined,
        seoTitle: formData.get("seoTitle") ?? undefined,
        seoDescription: formData.get("seoDescription") ?? undefined,
    });
}

function revalidatePublicTourPages() {
    revalidatePath("/");
    revalidatePath("/tours");
    revalidatePath("/tours/[slug]", "page");
    revalidatePath("/plan-my-trip");
    revalidatePath("/llms.txt");
}

export async function createTourAction(prevState: ActionState, formData: FormData) {
    const session = await auth();
    if (!session) return { success: false, message: "Unauthorized" };

    try {
        const priceTerms = readPriceTerms(formData);
        if ("error" in priceTerms) return { success: false, message: priceTerms.error };
        const details = readEditorialDetails(formData);
        if (!details.success) return { success: false, message: "Check the tour details and search metadata fields." };

        const title = formData.get("title") as string;
        const slug = formData.get("slug") as string;
        const category = formData.get("category") as string;
        const description = formData.get("description") as string;
        const duration = formData.get("duration") as string;
        const price = parseFloat(formData.get("price") as string || "0");
        const priority = parseInt(formData.get("priority") as string || "0");
        const highlightsStr = formData.get("highlights") as string;
        const highlights = JSON.parse(highlightsStr || "[]");

        const daysStr = formData.get("days") as string;
        const days = JSON.parse(daysStr || "[]");

        let imageUrl = formData.get("image") as string;
        const imageFile = formData.get("imageFile") as File;

        if (imageFile && imageFile.size > 0) {
            const uploadedPath = await uploadImage(imageFile);
            if (uploadedPath) imageUrl = uploadedPath;
        }

        // Handle day images
        for (let i = 0; i < days.length; i++) {
            const dayImageFile = formData.get(`dayImage_${i}`) as File;
            if (dayImageFile && dayImageFile.size > 0) {
                const uploadedPath = await uploadImage(dayImageFile);
                if (uploadedPath) {
                    days[i].image = uploadedPath;
                }
            }
        }

        const selectedCostIdsStr = formData.get("selectedCostIds") as string;
        const selectedCostIds = JSON.parse(selectedCostIdsStr || "[]");

        const tourData: Partial<Tour> = {
            title,
            slug,
            category,
            description,
            duration,
            price,
            priority,
            highlights,
            days,
            selectedCostIds,
            image: imageUrl,
            ...priceTerms.value,
            ...details.data,
        };

        const id = await tourDb.createTour(tourData);
        revalidatePath("/admin/tours");
        revalidatePublicTourPages();
        return { success: true, message: "Tour created successfully", id: String(id) };
    } catch (error) {
        return { success: false, message: saveErrorMessage(error, "Failed to create tour") };
    }
}

export async function updateTourAction(id: string, prevState: ActionState, formData: FormData) {
    const session = await auth();
    if (!session) return { success: false, message: "Unauthorized" };

    try {
        const priceTerms = readPriceTerms(formData);
        if ("error" in priceTerms) return { success: false, message: priceTerms.error };
        const details = readEditorialDetails(formData);
        if (!details.success) return { success: false, message: "Check the tour details and search metadata fields." };

        const title = formData.get("title") as string;
        const category = formData.get("category") as string;
        const description = formData.get("description") as string;
        const duration = formData.get("duration") as string;
        const price = parseFloat(formData.get("price") as string || "0");
        const priority = parseInt(formData.get("priority") as string || "0");
        const highlightsStr = formData.get("highlights") as string;
        const highlights = JSON.parse(highlightsStr || "[]");

        const daysStr = formData.get("days") as string;
        const days = JSON.parse(daysStr || "[]");

        let imageUrl = formData.get("image") as string;
        const imageFile = formData.get("imageFile") as File;

        if (imageFile && imageFile.size > 0) {
            const uploadedPath = await uploadImage(imageFile);
            if (uploadedPath) imageUrl = uploadedPath;
        }

        // Handle day images
        for (let i = 0; i < days.length; i++) {
            const dayImageFile = formData.get(`dayImage_${i}`) as File;
            if (dayImageFile && dayImageFile.size > 0) {
                const uploadedPath = await uploadImage(dayImageFile);
                if (uploadedPath) {
                    days[i].image = uploadedPath;
                }
            }
        }

        const selectedCostIdsStr = formData.get("selectedCostIds") as string;
        const selectedCostIds = JSON.parse(selectedCostIdsStr || "[]");

        // An edit must preserve the URL travellers and search engines already use.
        const tourData: Partial<Tour> = {
            title,
            category,
            description,
            duration,
            price,
            priority,
            highlights,
            days,
            selectedCostIds,
            image: imageUrl,
            ...priceTerms.value,
            ...details.data,
        };

        await tourDb.updateTour(id, tourData);
        revalidatePath("/admin/tours");
        revalidatePath(`/admin/tours/${id}`);
        revalidatePath(`/admin/tours/${id}/edit`);
        revalidatePublicTourPages();
        return { success: true, message: "Tour updated successfully" };
    } catch (error) {
        return { success: false, message: saveErrorMessage(error, "Failed to update tour") };
    }
}

export async function deleteTourAction(id: string) {
    const session = await auth();
    if (!session) throw new Error("Unauthorized");

    try {
        await tourDb.deleteTour(id);
        revalidatePath("/admin/tours");
        revalidatePublicTourPages();
        return { success: true, message: "Tour deleted successfully" };
    } catch {
        return { success: false, message: "Failed to delete tour" };
    }
}

export async function getCategoriesForDropdown(): Promise<{ value: string; label: string }[]> {
    try {
        const categories = await experienceTypeDb.getAllExperienceTypes();
        return categories.map((cat) => ({
            value: cat._id || cat.id || cat.title,
            label: cat.title,
        }));
    } catch {
        return [];
    }
}

export async function getExperiencesForDropdown(): Promise<{ value: string; label: string; price?: number; duration?: string; image?: string; destinationIds?: string[]; destinationSlug?: string }[]> {
    try {
        const experiences = await experienceDb.getAllExperiences();
        return experiences.map((exp) => ({
            value: exp._id || exp.id || "",
            label: exp.title,
            price: exp.price != null ? Number(exp.price) : 0,
            duration: exp.duration || "2 Hours",
            image: exp.image || "",
            // resolved IDs from pipeline, fallback to raw array
            destinationIds: exp.destinationIds || exp.destinations || [],
            destinationSlug: exp.destinationSlug || (exp.resolvedDestinations?.[0] ?? ""),
        }));
    } catch {
        return [];
    }
}

export async function getHotelsForDropdown(): Promise<{ value: string; label: string; price?: number; image?: string; destinationId?: string; destinationSlug?: string }[]> {
    try {
        const hotels = await hotelDb.getAllHotels();
        return hotels.map((hotel) => ({
            value: hotel._id || hotel.id || "",
            label: hotel.name,
            price: hotel.price != null ? Number(hotel.price) : 0,
            image: hotel.image || "",
            // resolved by pipeline
            destinationId: hotel.destinationId || hotel.destination || "",
            destinationSlug: hotel.resolvedDestinationSlug || hotel.destinationSlug || "",
        }));
    } catch {
        return [];
    }
}

export async function getDestinationsForDropdown(): Promise<{ value: string; label: string }[]> {
    try {
        const destinations = await destinationDb.getAllDestinations();
        return destinations.map((dest) => ({
            value: dest._id || dest.id || "",
            label: dest.name,
        }));
    } catch {
        return [];
    }
}

export async function getAllDestinationObjects(): Promise<{ _id: string; name: string; image?: string; slug?: string }[]> {
    try {
        const destinations = await destinationDb.getAllDestinations();
        return destinations.map((dest) => ({
            _id: dest._id || dest.id || "",
            name: dest.name,
            image: dest.image || "",
            slug: dest.slug || "",
        }));
    } catch {
        return [];
    }
}

export async function getEntryPointDestinationObjects(): Promise<{ _id: string; name: string; image?: string; slug?: string }[]> {
    try {
        const destinations = await destinationDb.getEntryPointDestinations();
        return destinations.map((dest) => ({
            _id: dest._id || dest.id || "",
            name: dest.name,
            image: dest.image || "",
            slug: dest.slug || "",
        }));
    } catch {
        return [];
    }
}
