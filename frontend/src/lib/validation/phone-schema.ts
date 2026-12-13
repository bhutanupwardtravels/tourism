import { z } from "@/lib/zod";
import { ALLOWED_PHONE_CHARS, countPhoneDigits } from "./phone";

/**
 * Server-side check for the stored "<dialCode> <number>" form. Deliberately
 * looser than the client rule — the dial code adds up to four digits, and this
 * only has to stop junk from non-browser submissions.
 *
 * Optional (BUT confirmed, T01.6): missing, empty or a bare dial code ("+975",
 * as an older open page may still send) is stored as "". Anything else must
 * look like a real number.
 */
const BARE_DIAL_CODE = /^\+?\d{1,4}$/;

const filledPhoneSchema = z
    .string()
    .max(40)
    .regex(ALLOWED_PHONE_CHARS, "Phone number can only contain digits")
    .refine((value) => {
        const digits = countPhoneDigits(value);
        return digits >= 7 && digits <= 20;
    }, "Please enter a valid phone number");

export const phoneSchema = z.preprocess(
    (value) => {
        if (value === undefined || value === null) return "";
        if (typeof value !== "string") return value;
        const trimmed = value.trim();
        return BARE_DIAL_CODE.test(trimmed) ? "" : trimmed;
    },
    z.union([z.literal(""), filledPhoneSchema])
);
