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

**Recommended next step (not done):** a full Content-Security-Policy. The site
loads Cloudflare Turnstile, Supabase Storage images, map tiles and Vercel
Analytics, and each needs an allowance. Trial it as
`Content-Security-Policy-Report-Only` on a preview deployment before enforcing it.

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

Points to raise with BUT:
- The chat sends whatever visitors type to Google. A short notice under the chat
  box asking people not to share passport numbers or payment details would help.
  The wording is BUT's to approve (relates to T06.3/T06.4).
- No retention period is set for enquiries. BUT should decide how long to keep
  them (relates to T07.3).
