# Enquiry email: operations note (T03.5)

How enquiry notifications are sent, watched and recovered. Items marked
**[BUT to confirm]** are decisions for Bhutan Upward Travels, not for the developer.

## 1. What happens when someone sends an enquiry

1. The enquiry is saved to the database first (Supabase, table `tour_requests`)
   with a reference such as `BUT-261212-7KQ3`. A lead is never lost because an
   email failed.
2. Two emails are sent through **Resend**, at the same time:

   | Email | To | From | Reply goes to |
   |---|---|---|---|
   | Traveller receipt | the traveller | `confirmation@bhutanupwardtravels.bt` | the staff recipients |
   | Staff notification | the staff recipients | `notifications@bhutanupwardtravels.bt` | the traveller |

   Each is retried once after 1.5 s if Resend is busy or unreachable. The retry
   carries an idempotency key, so it can't arrive twice.
3. The outcome of each email is stored on the enquiry: `sent`, `failed` or
   `skipped` (no staff recipients configured).
4. Resend then reports back through the webhook at `/api/webhooks/resend`, which
   moves the status to `delivered`, `delayed`, `bounced` or `complained`.

Paths that use this flow: `/enquire`, the planner's package form, the custom trip
builder (the homepage "Start Your Discovery" button leads to the planner).

## 2. Who receives staff notifications

- **Admin → Notification Emails** holds the staff recipient list. If it is empty, the
  server setting `OPERATOR_EMAIL` is used instead.
- If both are empty, no staff email is sent and the enquiry is marked `skipped`.
  There is deliberately no hidden fallback address. (Until 6 Dec 2026 the code
  fell back to an `info@` address on the `.com` domain, which cannot receive mail.)
- **[BUT to confirm]** The staff inboxes that should be on the list, and a
  second, separate inbox to add as a fallback in case the main one fails.

## 3. Monitoring: how a missed notification is noticed

- **Admin → Trip Requests:** a red warning triangle appears next to any enquiry
  where either email is `failed`, `skipped`, `bounced` or `complained`. Opening
  the enquiry shows both statuses and the last error. The error never includes
  message content.
- **Resend dashboard → Emails:** a log of every send and its delivery events.
- **Vercel logs:** failures are also logged, as
  `Email (operator notification) failed for BUT-…`.
- **[BUT to confirm]** The named person who checks Admin → Trip Requests for
  warnings, and how often (suggested: every working morning).

## 4. Recovery: what to do when a notification was missed

1. Open the enquiry in Admin → Trip Requests. It is complete, whatever happened
   to the email.
2. Reply to the traveller from the staff inbox, quoting the reference.
3. Find the cause:
   - `skipped`: add recipients in Admin → Notification Emails.
   - `failed` with an API or key error: check `RESEND_API_KEY` in Vercel and the
     Resend account status.
   - `bounced`: the staff address is wrong or full. Correct it in
     Admin → Notification Emails.
   - `complained`: the inbox marked it as spam. Whitelist
     `notifications@bhutanupwardtravels.bt`.
4. If many enquiries are affected, list the ones with a warning triangle and
   work through them by reference.

## 5. Settings this depends on

All are set in Vercel → Project → Settings → Environment Variables. Never email
or paste their values.

| Setting | Purpose |
|---|---|
| `RESEND_API_KEY` | Sends the emails |
| `EMAIL_FROM` | Its domain (`bhutanupwardtravels.bt`) must stay verified in Resend |
| `OPERATOR_EMAIL` | Staff recipients, used only when Admin → Notification Emails is empty |
| `RESEND_WEBHOOK_SECRET` | Verifies delivery reports from Resend |

Resend dashboard → Webhooks must have an endpoint for
`https://bhutanupwardtravels.bt/api/webhooks/resend`, subscribed to the
delivered, delivery delayed, bounced and complained events.

## 6. Status checks

| Check | Result | Date |
|---|---|---|
| Live webhook rejects unsigned requests (signing secret set in production) | Yes: returns "Invalid signature" | 12 Dec 2026 |
| Webhook endpoint registered in Resend with the four events | Not yet checked: needs the Resend dashboard | |
| Sending domain verified in Resend | Not yet checked: needs the Resend dashboard | |
| Migration `20261206000000` applied in production | Yes: the reference and email-status columns exist | 12 Dec 2026 |
| Enquiries saved with a reference so far | None yet (no enquiries since the change went live) | 12 Dec 2026 |
| Staff recipients in Admin → Notification Emails | None saved: staff mail goes to `OPERATOR_EMAIL` in Vercel. Check that page shows a recipient; if it says none are configured, staff emails are being skipped | 12 Dec 2026 |
| Staging run of every enquiry path (T03.6) | Not yet done: needs a staging setup and BUT's approval | |
