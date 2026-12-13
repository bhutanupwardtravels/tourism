import { z } from "@/lib/zod";
import { ALLOWED_PHONE_CHARS, countPhoneDigits } from "./phone";

/**
 * Server-side check for the stored "<dialCode> <number>" form. Deliberately
 * looser than the client rule — the dial code adds up to four digits, and this
 * only has to stop junk from non-browser submissions.
 */
export const phoneSchema = z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .max(40)
    .regex(ALLOWED_PHONE_CHARS, "Phone number can only contain digits")
    .refine((value) => {
        const digits = countPhoneDigits(value);
        return digits >= 7 && digits <= 20;
    }, "Please enter a valid phone number");
