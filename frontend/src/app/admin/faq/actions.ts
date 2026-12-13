"use server";

import { revalidatePath } from "next/cache";
import { getRawFaqContent, updateFaqContent, FaqContent } from "@/lib/data/faq";
import { revalidateFaqPages } from "@/lib/revalidate-faq";
import { getAdminUser as auth } from "@/lib/supabase/server";

export async function getFaqContentAction(): Promise<FaqContent> {
    try {
        // Raw, not resolved: the editor shows each item's own stored answer.
        const content = await getRawFaqContent();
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
        revalidateFaqPages();

        return { success: true, message: "FAQ content updated successfully" };
    } catch {
        return { success: false, message: "Failed to update FAQ content" };
    }
}
