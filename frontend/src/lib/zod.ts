import { z, ZodError } from "zod";

/**
 * Import zod from here, not from "zod".
 *
 * Zod compiles fast validators with `new Function`, after first probing with
 * `Function("")`. The site's Content-Security-Policy forbids eval, so in the
 * browser (the admin forms) that probe is reported as a violation on every
 * page load, and blocked once the policy is enforced. Zod falls back either
 * way; `jitless` just skips the probe. This must run before any schema is
 * created, which module order guarantees when every file imports from here.
 */
z.config({ jitless: true });

export { z, ZodError };
