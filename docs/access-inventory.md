# Access inventory (T07.1)

Every service the website depends on, where to sign in, and what it controls.
**No passwords, keys or recovery codes belong in this file**, or in email. Share
access only through each service's own invitation feature.

Columns marked **[BUT]** are for Bhutan Upward Travels to fill in: the company
account that should own the service, and the named people with access.

Checked 12 Dec 2026 from the repository, the live site and public DNS records.

## 1. Services

| Service | What it does for the site | Sign-in | Setting(s) in Vercel | Company owner account [BUT] | Admins / backup admin [BUT] |
|---|---|---|---|---|---|
| **Vercel** | Hosting, deployments and rollback, environment settings, analytics. **Also hosts the domain's DNS** (nameservers `ns1/ns2.vercel-dns.com`) | https://vercel.com/login | n/a | | |
| **Domain registration (.bt)** | Registration and renewal of `bhutanupwardtravels.bt` | NIC Bhutan registry or the registrar used: **[BUT to confirm which]** | n/a | | |
| **GitHub** | Source code, repository `bhutanupwardtravels/tourism`. Pushing to `main` deploys the live site | https://github.com/login | n/a | | |
| **Supabase** | Database (tours, enquiries, settings), image storage, admin logins | https://supabase.com/dashboard | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | | |
| **Site admin (CMS)** | Editing tours, FAQ, contact details, notification recipients; reading enquiries | https://bhutanupwardtravels.bt/login | Admin users live in Supabase Auth with the `admin` role | n/a | Named editors and staff: |
| **Resend** | Sends enquiry receipts and staff notifications from `@bhutanupwardtravels.bt` (domain signing records are in place) | https://resend.com/login | `RESEND_API_KEY`, `EMAIL_FROM`, `RESEND_WEBHOOK_SECRET` | | |
| **Staff mailbox (Outlook)** | Receives staff notifications (`OPERATOR_EMAIL`, or Admin → Notification Emails) and traveller replies | https://outlook.live.com | `OPERATOR_EMAIL` | | |
| **Google AI Studio (Gemini)** | Powers the website chat | https://aistudio.google.com | `GEMINI_API_KEY` | | |
| **Cloudflare Turnstile** | Spam check on public forms | https://dash.cloudflare.com | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | | |
| **Google Search Console** | Search indexing reports. A Google verification record already exists on the domain, so a property has been set up by someone: **[BUT to confirm whose account]** | https://search.google.com/search-console | n/a | | |
| **Bing Webmaster Tools** | Search indexing reports for Bing | https://www.bing.com/webmasters | n/a | | |
| **Analytics** | Vercel Web Analytics and Speed Insights (no separate Google Analytics found) | inside Vercel | n/a | as Vercel | as Vercel |

## 2. Things worth knowing

- **The `.bt` domain has no mail (MX) records.** The site sends *from*
  `@bhutanupwardtravels.bt` addresses through Resend, but nothing can be
  *received* at them. That's why replies are routed to the staff mailbox. If BUT
  wants `hello@bhutanupwardtravels.bt` to receive mail, a mail host must be set
  up and its records added in Vercel DNS.
- **DNS lives in Vercel**, so whoever controls the Vercel team controls the
  domain's records, including email signing and Search Console verification.
- The `.com` domain (`bhutanupwardtravels.com`) does not resolve and has no
  records. It is not used by the site.

## 3. To be documented by BUT for each service

- [ ] Company account that owns it (not a personal account)
- [ ] Named webmaster and at least one backup administrator
- [ ] Two-factor authentication on for every admin
- [ ] Recovery email and phone are company-controlled
- [ ] Billing owner and renewal date (domain, Vercel, Supabase, Resend plans)

## 4. Handover order

1. BUT creates or chooses its company accounts.
2. The developer sends invitations from each service to those accounts.
3. BUT confirms it can sign in and has owner rights.
4. Only then: rotate keys and remove developer access (T07.5).
