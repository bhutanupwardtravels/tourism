/**
 * Chat greeting and human handoff (T06.4), edited in Admin → Contact and
 * stored with the contact details. The wording and the handoff destination are
 * BUT's to supply: nothing here invents copy. While a field is empty the chat
 * keeps its built-in welcome line and shows no handoff link.
 *
 * Shared by the admin form, the save action and the chat widget, so it must
 * stay free of server-only imports.
 */

export interface ChatSettings {
    /** Replaces the chat's built-in welcome line when set. */
    greeting: string;
    /** Text of the handoff link, e.g. what BUT approves for "talk to a person". */
    handoffLabel: string;
    /** Where the handoff link goes: https://, mailto:, tel: or a site path like /enquire. */
    handoffUrl: string;
}

export const CHAT_GREETING_MAX = 300;
export const CHAT_HANDOFF_LABEL_MAX = 40;
export const CHAT_HANDOFF_URL_MAX = 500;

export function emptyChatSettings(): ChatSettings {
    return { greeting: "", handoffLabel: "", handoffUrl: "" };
}

/**
 * The handoff link as an href, or null when it is empty or not one of the
 * allowed kinds. Blocks javascript:, data: and protocol-relative links.
 */
export function safeHandoffHref(url: string | undefined | null): string | null {
    const value = (url ?? "").trim();
    if (!value || value.length > CHAT_HANDOFF_URL_MAX) return null;
    if (value.startsWith("/") && !value.startsWith("//")) return value;
    try {
        const parsed = new URL(value);
        if (["https:", "http:"].includes(parsed.protocol)) return parsed.href;
        if (["mailto:", "tel:"].includes(parsed.protocol)) return value;
    } catch {
        // not a URL
    }
    return null;
}

/** True when the link opens outside the site (new tab). */
export function isExternalHref(href: string): boolean {
    return /^https?:\/\//i.test(href);
}

/**
 * Validates and trims chat settings before saving. Returns the cleaned
 * settings, or an error message for the admin.
 */
export function cleanChatSettings(
    input: Partial<ChatSettings> | undefined
): { ok: true; value: ChatSettings } | { ok: false; message: string } {
    const greeting = (input?.greeting ?? "").trim();
    const handoffLabel = (input?.handoffLabel ?? "").trim();
    const handoffUrl = (input?.handoffUrl ?? "").trim();

    if (greeting.length > CHAT_GREETING_MAX) {
        return { ok: false, message: `Chat greeting must be ${CHAT_GREETING_MAX} characters or fewer` };
    }
    if (handoffLabel.length > CHAT_HANDOFF_LABEL_MAX) {
        return { ok: false, message: `Handoff label must be ${CHAT_HANDOFF_LABEL_MAX} characters or fewer` };
    }
    if (handoffUrl && !safeHandoffHref(handoffUrl)) {
        return {
            ok: false,
            message: "Handoff link must start with https://, mailto:, tel: or / (a page on this site)",
        };
    }
    if (Boolean(handoffLabel) !== Boolean(handoffUrl)) {
        return { ok: false, message: "Fill in both the handoff label and the handoff link, or leave both empty" };
    }
    return { ok: true, value: { greeting, handoffLabel, handoffUrl } };
}
