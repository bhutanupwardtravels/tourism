import { supabaseAdmin } from "../supabase/admin";

const TABLE = "site_operator_emails";

export interface OperatorEmailsContent {
    emails: string[];
    updatedAt?: string;
    /** Where the effective list came from: the admin page, the server setting, or nowhere. */
    source?: "admin" | "env" | "none";
}

function envOperatorEmails(): string[] {
    return (process.env.OPERATOR_EMAIL || "")
        .split(",")
        .map((e) => e.trim())
        .filter(Boolean);
}

export async function getOperatorEmailsContent(): Promise<OperatorEmailsContent> {
    const supabase = supabaseAdmin();
    const { data: row } = await supabase
        .from(TABLE)
        .select("content, updated_at")
        .eq("id", 1)
        .maybeSingle();

    if (!row) {
        const env = envOperatorEmails();
        return { emails: env, source: env.length ? "env" : "none" };
    }

    const doc = row.content as Partial<OperatorEmailsContent>;
    const emails = Array.isArray(doc.emails) ? doc.emails.filter(Boolean) : [];
    const effective = emails.length > 0 ? emails : envOperatorEmails();
    return {
        emails: effective,
        updatedAt: row.updated_at,
        source: emails.length > 0 ? "admin" : effective.length ? "env" : "none",
    };
}

export async function updateOperatorEmailsContent(data: { emails: string[] }) {
    const supabase = supabaseAdmin();
    const emails = data.emails.map((e) => e.trim()).filter(Boolean);

    const { error } = await supabase.from(TABLE).upsert({
        id: 1,
        content: { emails },
        updated_at: new Date().toISOString(),
    });
    if (error) throw error;

    return { acknowledged: true };
}

// Resolves the operator recipient list used when sending mail: the
// admin-managed list (Admin → Notification Emails) if set, otherwise OPERATOR_EMAIL.
//
// Deliberately no hard-coded fallback. A guessed address (previously a .com
// domain the company does not use) can silently swallow leads; an empty list
// instead marks the request "skipped" so it shows up as a problem in the admin.
export async function getOperatorEmails(): Promise<string[]> {
    const { emails } = await getOperatorEmailsContent();
    return emails;
}
