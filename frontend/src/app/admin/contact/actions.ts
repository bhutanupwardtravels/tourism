"use server";

import { revalidatePath } from "next/cache";
import { getContactContent, updateContactContent, ContactContent } from "@/lib/data/contact";
import { getAdminUser as auth } from "@/lib/supabase/server";
import { cleanChatSettings } from "@/lib/content/chat-settings";

export async function getContactContentAction(): Promise<ContactContent> {
    try {
        const content = await getContactContent();
        return JSON.parse(JSON.stringify(content));
    } catch {
        throw new Error("Failed to fetch contact content");
    }
}

export async function updateContactContentAction(data: ContactContent) {
    const session = await auth();
    if (!session) return { success: false, message: "Unauthorized" };

    const chat = cleanChatSettings(data.chat);
    if (!chat.ok) return { success: false, message: chat.message };

    try {
        await updateContactContent({ ...data, chat: chat.value });

        revalidatePath("/admin/contact");
        // Header/footer render the contact data on every public page
        revalidatePath("/", "layout");

        return { success: true, message: "Contact details updated successfully" };
    } catch {
        return { success: false, message: "Failed to update contact details" };
    }
}
