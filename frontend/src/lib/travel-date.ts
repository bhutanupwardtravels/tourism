import { format, isValid, parseISO } from "date-fns";

/**
 * Stored as the enquiry's travel date when the visitor picks "flexible"
 * instead of a month. Plain text on purpose: the travel date column is free
 * text ("March 2027", or this), so staff and emails show it as written.
 * Wording is a placeholder until BUT approves it.
 */
export const FLEXIBLE_TRAVEL_DATE = "Flexible / not sure yet";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

/**
 * How staff see an enquiry's travel timing. The quote and enquiry forms store
 * a month ("March 2027") or FLEXIBLE_TRAVEL_DATE, never a day, so those are
 * shown as written; parsing "March 2027" as a date would invent "1 March".
 * Bespoke-builder requests carry real arrival/departure days instead.
 */
export function formatTravelDate(request: {
    travelDate?: string | null;
    arrivalDate?: string | null;
    departureDate?: string | null;
}): string {
    if (request.arrivalDate || request.departureDate) {
        return [request.arrivalDate, request.departureDate].map((d) => formatDay(d) ?? "?").join(" → ");
    }
    const value = request.travelDate?.trim();
    if (!value) return "Not specified";
    return formatDay(value) ?? value;
}

function formatDay(value: string | null | undefined): string | null {
    if (!value || !ISO_DAY.test(value)) return null;
    const date = parseISO(value);
    return isValid(date) ? format(date, "MMM d, yyyy") : null;
}
