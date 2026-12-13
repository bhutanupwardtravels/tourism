import type { ManualQuoteReason } from "@/lib/pricing/quote";

export enum RequestStatus {
    PENDING = "pending",
    APPROVED = "approved",
    REJECTED = "rejected",
    ARCHIVED = "archived",
}

export type EmailDeliveryStatus =
    | "sent" // accepted by the mail provider
    | "failed" // provider rejected it or the send threw
    | "skipped" // not attempted (no recipients / mail not configured)
    | "delivered"
    | "delayed"
    | "bounced"
    | "complained";

/** Statuses that mean staff may never have seen the notification. */
export const EMAIL_PROBLEM_STATUSES: EmailDeliveryStatus[] = ["failed", "skipped", "bounced", "complained"];

export interface TourRequest {
    _id?: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    country?: string; // ISO2 country code, e.g. "IN" — captured via the bespoke planner
    destination?: string;
    // Like `message`, both are optional on the way in (the bespoke builder
    // sends arrival/departure dates and traveller counts instead) and their
    // columns default to ''.
    travelDate?: string;
    travelers?: string;
    // Optional on the way in: the public plan-my-trip form allows an empty
    // note and the column defaults to ''.
    message?: string;
    // Bespoke builder fields — only present for custom itinerary submissions.
    adults?: number;
    children_6_12?: number;
    children_under_6?: number;
    arrivalDate?: string;
    departureDate?: string;
    tourId?: string; // Optional: If they selected a specific package
    tourName?: string; // Optional: Denormalized name for easier display
    status: RequestStatus;
    // Quote snapshot, always recomputed server-side at submit — the client's
    // figures are never trusted. Only the bespoke builder produces a subtotal
    // and total; the package and general-enquiry flows have no computed cost,
    // so they store the discount percent alone for the operator to apply.
    quoteSubtotal?: number | null;
    quoteTotal?: number | null;
    quoteCurrency?: string | null;
    discountKind?: "none" | "loyalty" | "coupon" | null;
    discountPercent?: number | null;
    discountAmount?: number | null;
    couponCode?: string | null;
    priorTripCount?: number | null;
    // Human-readable reference shown to traveller and staff (e.g. BUT-261204-7KQ3).
    // Null on requests created before references existed.
    reference?: string | null;
    // Per-form id from the browser; a retried submit with the same id is not duplicated.
    submissionId?: string | null;
    // Derived when loaded, not a column: an earlier request from the same email
    // within lib/repeat-enquiry's window, so staff notice a repeat send.
    earlierRequest?: import("@/lib/repeat-enquiry").EarlierRequest | null;
    // Delivery tracking. Ids are Resend message ids; statuses are updated by the Resend webhook.
    customerEmailId?: string | null;
    customerEmailStatus?: EmailDeliveryStatus | null;
    operatorEmailId?: string | null;
    operatorEmailStatus?: EmailDeliveryStatus | null;
    emailError?: string | null;
    createdAt: string;
    updatedAt: string;
    readAt?: string | null; // null/undefined => unread (notification bell)
    customItinerary?: DayItinerary[];
    // The website chat conversation, when the visitor sent it with their
    // enquiry ("Send this chat to our team"). Null for every other form.
    chatTranscript?: ChatTranscriptEntry[] | null;
    // Why a bespoke itinerary was not priced (see lib/pricing/quote
    // manualQuoteReason). Null/undefined when it was priced or is not bespoke.
    manualQuoteReason?: ManualQuoteReason | null;
}

/** Wording for staff, shown next to the manual-quote flag. */
export const MANUAL_QUOTE_LABELS: Record<ManualQuoteReason, string> = {
    mixed: "More than one nationality in the group",
    unpriced_nationality: "Nationality is not priced automatically",
    no_nationality: "No nationality was given",
    zero_nights: "Arrival and departure on the same day (no night in Bhutan)",
};

export interface ChatTranscriptEntry {
    role: "user" | "model";
    content: string;
}

export interface DayItinerary {
    day: number;
    title?: string;
    items: ItineraryItem[];
}

export type ItineraryItemType = "experience" | "travel";

export interface ItineraryItem {
    id: string; // Unique ID for drag/drop
    type: ItineraryItemType;
    order: number;
    experienceId?: string;
    experience?: {
        title: string;
        duration: string;
        image?: string;
    }; // Denormalized for display
    destinationId?: string; // MongoDB ObjectId of destination (deprecated - use destinationFromId/ToId)
    destination?: {
        name: string;
        image?: string;
    }; // Denormalized for display
    destinationFromId?: string; // MongoDB ObjectId of "from" destination
    destinationToId?: string; // MongoDB ObjectId of "to" destination
    hotelId?: string; // MongoDB ObjectId of hotel
    hotel?: {
        name: string;
        image?: string;
    }; // Denormalized for display
    travel?: {
        from: string;
        to: string;
        duration: number; // in hours
    };
}

