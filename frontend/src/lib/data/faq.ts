import { supabaseAdmin } from "../supabase/admin";
import { bhutanFaqs, homeFaqs } from "@/lib/content/bhutan-faq";
import { omit } from "@/lib/utils";
import { getLiveAnswers } from "./rules";
import { applyLiveRules } from "../rules/logic";

const TABLE = "site_faq";

export interface FaqEntry {
    question: string;
    answer: string;
    homepage: boolean;
    /**
     * Key of a rule in Admin → Rules. When set and the rule has live wording,
     * that wording is shown instead of `answer`; `answer` stays as the
     * fallback for when the rule has nothing live.
     */
    ruleKey?: string;
}

export interface FaqContent {
    items: FaqEntry[];
    updatedAt?: string;
}

function defaultFaqContent(): FaqContent {
    const homepageQuestions = new Set(homeFaqs.map((item) => item.question));
    return {
        items: bhutanFaqs.map((item) => ({
            ...item,
            homepage: homepageQuestions.has(item.question),
        })),
    };
}

/**
 * The FAQ as stored, with each item's own answer. The admin editor works on
 * this; visitors and the chat get `getFaqContent`.
 */
export async function getRawFaqContent(): Promise<FaqContent> {
    const supabase = supabaseAdmin();
    const { data: row } = await supabase
        .from(TABLE)
        .select("content, updated_at")
        .eq("id", 1)
        .maybeSingle();

    if (!row) return defaultFaqContent();

    const doc = row.content as Partial<FaqContent>;
    if (!doc.items || doc.items.length === 0) return defaultFaqContent();

    return {
        items: doc.items,
        updatedAt: row.updated_at,
    };
}

/**
 * The FAQ as visitors, search engines and the chat see it: items linked to a
 * rule carry that rule's live wording (T10.2).
 */
export async function getFaqContent(): Promise<FaqContent> {
    const content = await getRawFaqContent();
    const keys = content.items.map((item) => item.ruleKey).filter((k): k is string => !!k);
    if (keys.length === 0) return content;
    const live = await getLiveAnswers(keys);
    return { ...content, items: applyLiveRules(content.items, live) };
}

export async function updateFaqContent(data: FaqContent) {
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
