"use server";

import { revalidatePath } from "next/cache";
import { getFaqContent, updateFaqContent, FaqContent } from "@/lib/data/faq";
import { getAdminUser as auth } from "@/lib/supabase/server";

export async function getFaqContentAction(): Promise<FaqContent> {
    try {
        const content = await getFaqContent();
        return JSON.parse(JSON.stringify(content));
    } catch {
        throw new Error("Failed to fetch FAQ content");
    }
}

export async function updateFaqContentAction(data: FaqContent) {
    const session = await auth();
    if (!session) return { success: false, message: "Unauthorized" };

    try {
        await updateFaqContent(data);

        revalidatePath("/admin/faq");
        revalidatePath("/");
        revalidatePath("/bhutan-travel-guide");
        revalidatePath("/llms.txt");
        // Every tour page renders the FAQ too. They're pre-built, so without
        // this an edit (e.g. a new SDF date) stayed stale there until the next
        // deploy while the homepage and chat already showed the new answer.
        revalidatePath("/tours/[slug]", "page");

        return { success: true, message: "FAQ content updated successfully" };
    } catch {
        return { success: false, message: "Failed to update FAQ content" };
    }
}
