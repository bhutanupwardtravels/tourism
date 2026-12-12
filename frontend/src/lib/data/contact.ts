import { supabaseAdmin } from "../supabase/admin";
import { omit } from "@/lib/utils";
import { emptyChatSettings, type ChatSettings } from "@/lib/content/chat-settings";

const TABLE = "site_contact";

export interface SocialLinks {
    facebook: string;
    instagram: string;
    twitter: string;
    youtube: string;
    tiktok: string;
    reddit: string;
}

export interface ContactContent {
    email: string;
    phone: string;
    whatsapp: string;
    address: string;
    socials: SocialLinks;
    /** Chat greeting and human handoff (T06.4). */
    chat: ChatSettings;
    updatedAt?: string;
}

function defaultContactContent(): ContactContent {
    return {
        email: "",
        phone: "",
        whatsapp: "",
        address: "",
        socials: {
            facebook: "",
            instagram: "",
            twitter: "",
            youtube: "",
            tiktok: "",
            reddit: "",
        },
        chat: emptyChatSettings(),
    };
}

export async function getContactContent(): Promise<ContactContent> {
    const supabase = supabaseAdmin();
    const { data: row } = await supabase
        .from(TABLE)
        .select("content, updated_at")
        .eq("id", 1)
        .maybeSingle();

    const defaults = defaultContactContent();
    if (!row) return defaults;

    const doc = row.content as Partial<ContactContent>;
    return {
        ...defaults,
        ...doc,
        socials: { ...defaults.socials, ...doc.socials },
        chat: { ...defaults.chat, ...doc.chat },
        updatedAt: row.updated_at,
    };
}

export async function updateContactContent(data: ContactContent) {
    const supabase = supabaseAdmin();
    const content = omit(data, "updatedAt");

    const { error } = await supabase.from(TABLE).upsert({
        id: 1,
        content,
        updated_at: new Date().toISOString(),
    });
    if (error) throw error;

    return { acknowledged: true };
}
