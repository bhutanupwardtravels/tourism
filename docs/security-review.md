# Defensive security review (T07.4)

Reviewed 12 Dec 2026 against the live site and the repository. This is a
defensive review of current settings, not a penetration test. Older automated
diagnostics are not taken as proof of a current problem.

## 1. Security headers

| Header | Before (live, 12 Dec) | After this change |
|---|---|---|
| Strict-Transport-Security | `max-age=63072000` (added by Vercel) | unchanged |
| X-Frame-Options / CSP `frame-ancestors` | missing | `SAMEORIGIN` / `'self'` |
| X-Content-Type-Options | missing | `nosniff` |
| Referrer-Policy | missing (browser default) | `strict-origin-when-cross-origin` |
| Permissions-Policy | missing | camera, microphone, geolocation, payment and USB off |
| X-Powered-By | not sent | turned off in config as well |

Set in `frontend/next.config.ts`.

**Content-Security-Policy, in report-only mode (added 12 Dec, b9ca549).** A
full policy is sent as `Content-Security-Policy-Report-Only` (production builds
only). It allows the site's own address plus Cloudflare Turnstile, Supabase
(images and API), the image hosts (Unsplash, imgbb, loremflickr) and Vercel
analytics, and forbids plugins, outside form targets and changes to the base
address. Browsers report what it *would* block to `/api/csp-report` and block
nothing. Scripts still need `'unsafe-inline'` because Next.js inlines its own
start-up scripts and the pages are pre-built (per-request nonces would make
every page dynamic). The enforced header keeps only `frame-ancestors 'self'`.

Checked 12 Dec: no reports from a local production build across 11 pages and
the chat panel, or from the live homepage, Classic tour, planner and enquiry
page (Turnstile loading and rendering; no challenge completed and nothing
submitted). **Next:** watch the Vercel logs for `[csp]` lines for a week of
normal traffic, then rename the header to `Content-Security-Policy` to
enforce it. Note: one `[csp] img-src … example.com/probe-…` line in the logs
on 12 Dec was a deliberate test.

**`script-src eval` reports (found and fixed 12 Dec).** A later live check found
a `script-src` / `eval` report on every page with the chat (homepage, /tours,
tour pages, /enquire, /destinations). Cause: the chat widget imported its two
size limits from the chat API's zod schema file, which pulled zod into the
browser; creating a zod object schema runs a `Function("")` probe to decide
whether it may compile fast validators. Zod catches the failure, so nothing
would break under enforcement, but every page load would log an error and send
a report. Fix: the limits live in `src/lib/chat-limits.ts` (no zod), the
server-only phone schema moved to `src/lib/validation/phone-schema.ts`, and
every file imports zod through `src/lib/zod.ts`, which sets
`z.config({ jitless: true })` so the probe never runs (the admin forms still
use zod in the browser). An ESLint rule rejects direct `import … from "zod"`.
Checked on a local production build: 13 public pages at 390 and 1280 px send
no reports, and a Node test counts 0 `Function` calls through `src/lib/zod.ts`
against 2 with plain zod. Public pages no longer download zod (homepage about
23 KB less compressed JavaScript). Admin pages need signing in, so they were
not loaded in a browser.

## 2. Software updates

`npm audit --omit=dev` on 12 Dec found four advisories in production
dependencies, all fixed within existing version ranges:

| Package | Was | Now | Advisory |
|---|---|---|---|
| next | 16.4.3 | 16.4.6 | moderate: cache information disclosure with `use cache` (the site doesn't use it, but builds were refusing to finish on the affected version) |
| ws | 8.21.1 | 8.23.2 | high: memory exhaustion via pong responses |
| fast-xml-parser | 5.11.2 | 5.12.1 | moderate: CPU denial of service on crafted XML |
| protobufjs | 7.6.5 | 7.6.6 | moderate: unbounded recursion on crafted input |

After the update: `npm audit --omit=dev` reports 0 vulnerabilities.

Known, unchanged: `react-day-picker` 8 declares support only for `date-fns` 2–3,
while the site uses `date-fns` 4. Installs therefore need `--legacy-peer-deps`.
Upgrading to `react-day-picker` 9 would remove this but changes its API, so it's
a separate task.

## 3. Access controls

- `/admin/*` is guarded in `frontend/src/proxy.ts`. Every request validates the
  Supabase session with `getUser()` and requires the `admin` role, read from
  `app_metadata`, which users can't set themselves. Signed-out visitors are
  redirected to `/login`. Confirmed live: `/admin` returns a 307 to `/login`.
- The database is accessed only from the server with the service-role key, which
  is never sent to the browser.
- Public forms are protected by a honeypot, a per-IP rate limit and Cloudflare
  Turnstile, in that order.
- The Resend webhook rejects requests without a valid signature (checked live on
  12 Dec).
- Who holds accounts on each service (Vercel, Supabase, GitHub, Resend, domain)
  is covered by the access inventory (T07.1).

## 4. Personal data: what is collected and where it goes

| Data | Collected by | Stored or processed by |
|---|---|---|
| Name, email, phone, country, travel dates, party size, notes | Enquiry forms | Supabase (database), Resend (sends the receipt and staff email) |
| Email address | Coupon claim and returning-traveller lookup | Supabase |
| Chat messages | Chat widget | Sent to Google Gemini to generate replies. The site does not save them |
| IP address | Rate limit and Turnstile | Supabase rate-limit table (rows deleted once the window passes); Cloudflare (Turnstile check) |
| Page views | Vercel Analytics and Speed Insights | Vercel (no cookies) |
| Page address and blocked address in a policy report | Content-Security-Policy reports (`/api/csp-report`) | Vercel function logs only, with query strings removed so no form values are kept; nothing stored in the database |

Points to raise with BUT:
- The chat sends whatever visitors type to Google. A short notice under the chat
  box asking people not to share passport numbers or payment details would help.
  The wording is BUT's to approve (relates to T06.3/T06.4).
- No retention period is set for enquiries. BUT should decide how long to keep
  them (relates to T07.3).
