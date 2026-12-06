import { randomInt } from "crypto";

// No 0/O, 1/I/L: the reference is read aloud on the phone and typed from emails.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/**
 * Enquiry reference, e.g. "BUT-261204-7KQ3": prefix, submission date (UTC,
 * YYMMDD) and four random characters. ~800k combinations per day, so a
 * collision is rare; the caller still retries on the unique index.
 */
export function generateEnquiryReference(now = new Date()): string {
    const yymmdd = now.toISOString().slice(2, 10).replace(/-/g, "");
    let suffix = "";
    for (let i = 0; i < 4; i++) suffix += ALPHABET[randomInt(ALPHABET.length)];
    return `BUT-${yymmdd}-${suffix}`;
}
