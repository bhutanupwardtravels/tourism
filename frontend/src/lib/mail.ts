import { Resend } from "resend";

export interface MailOptions {
    to: string | string[];
    subject: string;
    html: string;
    from?: string;
    replyTo?: string | string[];
    /**
     * Resend de-duplicates sends with the same key for 24h, so a retry after a
     * timeout cannot deliver the same notification twice.
     */
    idempotencyKey?: string;
}

export type MailResult =
    | { success: true; messageId?: string }
    | { success: false; error: unknown; retryable: boolean };

/** Short, content-free description of a send error for storage/admin display. */
export function describeMailError(error: unknown): string {
    if (!error) return "unknown error";
    if (typeof error === "string") return error.slice(0, 200);
    const e = error as { name?: string; message?: string; statusCode?: number };
    return [e.statusCode, e.name, e.message].filter(Boolean).join(" ").slice(0, 200) || "unknown error";
}

// EMAIL_FROM's domain (e.g. "hello@bhutanupwardtravels.bt" -> "bhutanupwardtravels.bt")
// is verified in Resend for the whole domain, so any local part works without
// further DNS setup. Falls back to onboarding@resend.dev (only address that
// works without a verified domain) if EMAIL_FROM isn't configured.
function fromAddress(localPart: string, displayName = "Bhutan Upward Travels") {
    const domain = process.env.EMAIL_FROM?.match(/@([^\s>]+)/)?.[1];
    if (!domain || domain === "resend.dev") {
        return `${displayName} <onboarding@resend.dev>`;
    }
    return `${displayName} <${localPart}@${domain}>`;
}

// Per-email-type sender addresses, so recipients can filter/recognize the
// purpose of an email at a glance and inbox rules can route accordingly.
export const senders = {
    confirmation: () => fromAddress("confirmation"),
    approved: () => fromAddress("reservations"),
    rejected: () => fromAddress("support"),
    operatorNotification: () => fromAddress("notifications"),
    coupon: () => fromAddress("offers"),
};

export async function sendMail({ to, subject, html, from, replyTo, idempotencyKey }: MailOptions): Promise<MailResult> {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
        console.error("RESEND_API_KEY is not configured; skipping email send");
        return { success: false, error: "RESEND_API_KEY not configured", retryable: false };
    }

    try {
        const resend = new Resend(apiKey);
        const { data, error } = await resend.emails.send(
            {
                from: from || process.env.EMAIL_FROM || "Bhutan Upward Travels <onboarding@resend.dev>",
                to,
                subject,
                html,
                // An empty list (no operator recipients configured) is omitted, not sent.
                ...(replyTo && replyTo.length > 0 ? { replyTo } : {}),
            },
            idempotencyKey ? { idempotencyKey } : undefined
        );

        if (error) {
            console.error("Error sending email:", error);
            // Rate limits and provider-side errors are worth one more try;
            // validation errors (bad address, unverified domain) are not.
            const status = (error as { statusCode?: number | null }).statusCode ?? 0;
            return { success: false, error, retryable: status === 429 || status >= 500 || status === 0 };
        }

        console.log("Email sent: %s", data?.id);
        return { success: true, messageId: data?.id };
    } catch (error) {
        // Network failure / timeout: retryable, and the idempotency key makes that safe.
        console.error("Error sending email:", error);
        return { success: false, error, retryable: true };
    }
}

/** sendMail with one retry for transient failures. */
export async function sendMailWithRetry(options: MailOptions, retryDelayMs = 1500): Promise<MailResult> {
    const first = await sendMail(options);
    if (first.success || !first.retryable) return first;
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    return sendMail(options);
}
