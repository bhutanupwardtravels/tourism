/**
 * Chat size limits, shared by the browser widget and the API's zod schema.
 *
 * Kept in their own zod-free file on purpose: the widget is on every page,
 * and importing the schema module pulled zod into the browser. Creating a zod
 * object schema runs a `Function("")` probe, which the Content-Security-Policy
 * reports as `eval` on every page load (and blocks once enforced).
 */
export const CHAT_MAX_MESSAGE_LENGTH = 2000;
export const CHAT_MAX_HISTORY = 20;
