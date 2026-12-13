/**
 * Phone numbers are entered as a national number next to a separate dial-code
 * picker, then stored as "<dialCode> <number>". Nothing validated the number
 * itself, so "abcdefg" was a perfectly acceptable way to be contacted.
 *
 * No zod here: the browser forms import this file, and zod is kept out of the
 * browser bundle (see lib/chat-limits.ts). The server schema is in phone-schema.ts.
 */

/** Everything a phone number may legitimately contain: digits and grouping punctuation. */
export const ALLOWED_PHONE_CHARS = /^[\d\s()+.\-]*$/;
const DISALLOWED_PHONE_CHARS = /[^\d\s()+.\-]/g;

/** Shortest/longest national number we accept (dial code excluded). */
export const MIN_PHONE_DIGITS = 6;
export const MAX_PHONE_DIGITS = 15;

/** Strips anything that isn't a digit or grouping punctuation. Applied on every
 *  keystroke, so letters simply never appear rather than failing on submit. */
export function sanitizePhoneInput(value: string): string {
    return value.replace(DISALLOWED_PHONE_CHARS, "");
}

export function countPhoneDigits(value: string): number {
    return (value.match(/\d/g) ?? []).length;
}

/**
 * The stored "<dialCode> <number>" form, or "" when no number was typed:
 * a dial code on its own is not a way to reach anyone.
 */
export function joinPhone(dialCode: string, number: string): string {
    const national = number.trim();
    return national ? `${dialCode} ${national}`.trim() : "";
}

/**
 * Validates the national number typed alongside a dial code.
 * Returns an error message, or null when the number is acceptable.
 *
 * Phone is optional on every public form (BUT confirmed, T01.6): an empty
 * number is accepted, but anything typed must still be a real number.
 */
export function validatePhoneNumber(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!ALLOWED_PHONE_CHARS.test(trimmed)) {
        return "Phone numbers can only contain digits.";
    }
    const digits = countPhoneDigits(trimmed);
    if (digits < MIN_PHONE_DIGITS) {
        return `Please enter a valid phone number (at least ${MIN_PHONE_DIGITS} digits).`;
    }
    if (digits > MAX_PHONE_DIGITS) {
        return "That phone number looks too long.";
    }
    return null;
}
