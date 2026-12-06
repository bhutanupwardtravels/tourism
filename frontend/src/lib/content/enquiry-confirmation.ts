/**
 * Wording shown to a traveller after they submit any enquiry form, and in the
 * confirmation email. Kept in one place so BUT's content lead can supply the
 * approved text and it changes everywhere at once.
 *
 * PLACEHOLDER — pending BUT-approved copy (T03). The only intended change from
 * the previous wording is that nothing here implies a booking is confirmed.
 */
export const ENQUIRY_CONFIRMATION = {
    eyebrow: "Request received",
    notABooking: "This is an enquiry, not a booking. Nothing is reserved or charged until you accept a quote.",
    referenceLabel: "Your reference",
    referenceHint: "Quote this reference if you contact us about this request.",
} as const;
