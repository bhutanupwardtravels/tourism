import { supabaseAdmin } from "../supabase/admin";
import { rowToDoc, rowsToDocs, docToRow, pageRange } from "../supabase/mapping";
import { EmailDeliveryStatus, RequestStatus, TourRequest } from "@/app/admin/tour-requests/types";
import { findEarlierRequest, repeatWindowStart, type RepeatCandidate } from "@/lib/repeat-enquiry";

const TABLE = "tour_requests";

const COLUMNS = [
    "first_name",
    "last_name",
    "email",
    "phone",
    "destination",
    "travel_date",
    "travelers",
    "message",
    "country",
    "tour_id",
    "tour_name",
    "status",
    "custom_itinerary",
    "adults",
    "children_6_12",
    "children_under_6",
    "arrival_date",
    "departure_date",
    "quote_subtotal",
    "quote_total",
    "quote_currency",
    "discount_kind",
    "discount_percent",
    "discount_amount",
    "coupon_code",
    "prior_trip_count",
    "reference",
    "submission_id",
    "chat_transcript",
    "manual_quote_reason",
];

type EmailSlot = "customer" | "operator";

/**
 * Which current statuses a webhook event may overwrite. Resend can deliver
 * events out of order, so a late "delayed" must not undo "delivered".
 */
const WEBHOOK_TRANSITIONS: Record<string, { status: EmailDeliveryStatus; from: EmailDeliveryStatus[] | null }> = {
    "email.delivered": { status: "delivered", from: ["sent", "delayed"] },
    "email.delivery_delayed": { status: "delayed", from: ["sent"] },
    "email.bounced": { status: "bounced", from: null }, // always wins
    "email.complained": { status: "complained", from: null },
};

export const tourRequestDb = {
    async getAllTourRequests(page = 1, limit = 10, status?: RequestStatus | RequestStatus[], search?: string, unreadOnly?: boolean, manualQuoteOnly?: boolean) {
        const supabase = supabaseAdmin();

        // `estimated` returns an exact count for small tables and a fast planner
        // estimate once the table grows, avoiding a full count scan per page load.
        let query = supabase.from(TABLE).select("*", { count: "estimated" });
        if (status) {
            query = Array.isArray(status)
                ? query.in("status", status)
                : query.eq("status", status);
        }
        if (search) {
            query = query.ilike("email", `%${search}%`);
        }
        if (unreadOnly) {
            query = query.is("read_at", null);
        }
        if (manualQuoteOnly) {
            query = query.not("manual_quote_reason", "is", null);
        }

        const [from, to] = pageRange(page, limit);
        const { data, count, error } = await query
            .order("created_at", { ascending: false })
            .range(from, to);
        if (error) throw error;

        const total = count ?? 0;
        return {
            items: rowsToDocs<TourRequest>(data),
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    },

    async getTourRequestById(id: string) {
        const supabase = supabaseAdmin();
        const { data } = await supabase.from(TABLE).select("*").eq("id", id).maybeSingle();
        return rowToDoc<TourRequest>(data);
    },

    async createTourRequest(data: Omit<TourRequest, "_id" | "createdAt" | "updatedAt" | "status">) {
        const supabase = supabaseAdmin();
        const { data: inserted, error } = await supabase
            .from(TABLE)
            .insert({ ...docToRow(data, COLUMNS), status: RequestStatus.PENDING })
            .select("*")
            .single();
        if (error) throw error;
        return rowToDoc<TourRequest>(inserted) as TourRequest;
    },

    /** The request a given browser submission already created, if any (safe retry). */
    async getBySubmissionId(submissionId: string) {
        const supabase = supabaseAdmin();
        const { data } = await supabase
            .from(TABLE)
            .select("*")
            .eq("submission_id", submissionId)
            .maybeSingle();
        return rowToDoc<TourRequest>(data);
    },

    /** Requests from these emails created since `sinceIso` (repeat check). */
    async getRecentByEmails(emails: string[], sinceIso: string): Promise<RepeatCandidate[]> {
        // Exact and lower-case forms: emails are stored as typed.
        const variants = [...new Set(emails.flatMap((e) => [e.trim(), e.trim().toLowerCase()]).filter(Boolean))];
        if (variants.length === 0) return [];
        const supabase = supabaseAdmin();
        const { data, error } = await supabase
            .from(TABLE)
            .select("id, email, reference, created_at")
            .in("email", variants)
            .gte("created_at", sinceIso)
            .order("created_at", { ascending: false })
            .limit(500);
        if (error) throw error;
        return (data ?? []).map((r) => ({
            id: String(r.id),
            email: String(r.email ?? ""),
            reference: (r.reference as string | null) ?? null,
            createdAt: String(r.created_at),
        }));
    },

    /**
     * Adds `earlierRequest` to each request. Best effort: a failed lookup
     * leaves the requests as they are rather than breaking the admin.
     */
    async withEarlierRequests<T extends TourRequest>(requests: T[]): Promise<T[]> {
        if (requests.length === 0) return requests;
        try {
            const candidates = await this.getRecentByEmails(
                requests.map((r) => r.email),
                repeatWindowStart(requests.map((r) => r.createdAt))
            );
            return requests.map((r) => ({ ...r, earlierRequest: findEarlierRequest(r, candidates) }));
        } catch (error) {
            console.error("Repeat-enquiry lookup failed:", error);
            return requests;
        }
    },

    /** Store the outcome of the two notification sends on the request. */
    async recordEmailResults(
        id: string,
        results: Record<EmailSlot, { id?: string; status: EmailDeliveryStatus; error?: string }>
    ) {
        const supabase = supabaseAdmin();
        const errors = (["customer", "operator"] as const)
            .filter((slot) => results[slot].error)
            .map((slot) => `${slot}: ${results[slot].error}`);
        const { error } = await supabase
            .from(TABLE)
            .update({
                customer_email_id: results.customer.id ?? null,
                customer_email_status: results.customer.status,
                operator_email_id: results.operator.id ?? null,
                operator_email_status: results.operator.status,
                email_error: errors.length ? errors.join(" | ").slice(0, 500) : null,
            })
            .eq("id", id);
        if (error) throw error;
    },

    /**
     * Apply a Resend webhook event to whichever request sent that message.
     * Returns false when the event type is ignored or no request matches.
     */
    async applyEmailEvent(eventType: string, messageId: string) {
        const transition = WEBHOOK_TRANSITIONS[eventType];
        if (!transition || !messageId) return false;

        const supabase = supabaseAdmin();
        let matched = false;
        for (const slot of ["customer", "operator"] as const) {
            let query = supabase
                .from(TABLE)
                .update({ [`${slot}_email_status`]: transition.status })
                .eq(`${slot}_email_id`, messageId);
            if (transition.from) query = query.in(`${slot}_email_status`, transition.from);
            const { data, error } = await query.select("id");
            if (error) throw error;
            if ((data ?? []).length > 0) matched = true;
        }
        return matched;
    },

    async updateTourRequestStatus(id: string, status: RequestStatus) {
        const supabase = supabaseAdmin();
        const { data, error } = await supabase
            .from(TABLE)
            .update({ status, updated_at: new Date().toISOString() })
            .eq("id", id)
            .select("id");
        if (error) throw error;
        return (data ?? []).length > 0;
    },

    async deleteTourRequest(id: string) {
        const supabase = supabaseAdmin();
        const { data, error } = await supabase
            .from(TABLE)
            .delete()
            .eq("id", id)
            .select("id");
        if (error) throw error;
        return (data ?? []).length > 0;
    },

    // ---- Notifications (read/unread) ----------------------------------------

    async getUnreadCount(): Promise<number> {
        const supabase = supabaseAdmin();
        const { count, error } = await supabase
            .from(TABLE)
            .select("id", { count: "exact", head: true })
            .is("read_at", null);
        if (error) throw error;
        return count ?? 0;
    },

    // Latest requests for the notification dropdown, newest first.
    async getRecentRequests(limit = 10) {
        const supabase = supabaseAdmin();
        const { data, error } = await supabase
            .from(TABLE)
            .select("*")
            .order("created_at", { ascending: false })
            .limit(limit);
        if (error) throw error;
        return rowsToDocs<TourRequest>(data);
    },

    // Mark a single request read (no-op if already read).
    async markRead(id: string) {
        const supabase = supabaseAdmin();
        const { error } = await supabase
            .from(TABLE)
            .update({ read_at: new Date().toISOString() })
            .eq("id", id)
            .is("read_at", null);
        if (error) throw error;
        return true;
    },

    async markAllRead() {
        const supabase = supabaseAdmin();
        const { error } = await supabase
            .from(TABLE)
            .update({ read_at: new Date().toISOString() })
            .is("read_at", null);
        if (error) throw error;
        return true;
    },

    // Mark a request unread again (clears read_at).
    async markUnread(id: string) {
        const supabase = supabaseAdmin();
        const { error } = await supabase
            .from(TABLE)
            .update({ read_at: null })
            .eq("id", id);
        if (error) throw error;
        return true;
    },
};
