# Staging: how to set it up and use it

Draft of 13 Dec 2026. **Nothing described here has been created yet.** No
staging project, account or key exists. This page is a copy-and-follow guide
for a person who has the access. Anything that needs a sign-up, a key or a
payment method is done by that person, not by the developer's tools.

Items marked **[BUT to confirm]** are decisions for Bhutan Upward Travels.
**No passwords, keys or customer data go in this file**, in chat or in email.

The letter asks to "preserve current production, URLs, enquiry records and
backups; use staging". The rules below follow from that. Staging is a second
copy of the site with its own database, its own email and its own keys, so
nothing done on it can reach production.

## 1. What staging is for

- Trying a change before it goes live, with a checklist, and showing it to BUT.
- The demonstrations the letter asks for (section 8).
- Practising a rollback without risk.

It is **not** for real travellers, real enquiries or real prices. Use made-up
people and addresses only.

## 2. The layout (no cost on free plans)

| Part | Staging | Production (today) |
|---|---|---|
| Code | Git branch `staging`, made from `main` | Branch `main` |
| Hosting | The **same Vercel project**, as a Preview deployment of the `staging` branch, at Vercel's own address for that branch (ends `.vercel.app`). **No custom domain** | The live domain |
| Database, images, admin logins | A **second Supabase project** on the Free plan | The live Supabase project (`pcncvchytbcwcedihlnf`) |
| Email | A **separate Resend account** with no verified domain. Mail comes from `onboarding@resend.dev` | Resend with `bhutanupwardtravels.bt` verified |
| Spam check | Cloudflare Turnstile **test keys** (section 5). No Cloudflare setup needed | Real Turnstile keys |
| Staff address | A different `OPERATOR_EMAIL` (section 5) | The staff mailbox |
| Chat | A separate Gemini key (recommended) | The live key |

Why these choices:

- **Email cannot reach a real traveller.** Resend says `onboarding@resend.dev`
  can only send to the email address of the Resend account itself. The test
  addresses `delivered@resend.dev`, `bounced@resend.dev` and
  `complained@resend.dev` also work. Resend's own wording is in its "Send test
  emails" and error pages. Check it again on the first test (section 7).
  This only holds if the staging Resend account has **no verified domain**. A
  production key with `EMAIL_FROM` on the `.bt` domain could email anyone.
- **Turnstile test keys** are published by Cloudflare, so there is no secret to
  protect. A test-key token is refused by the real production secret, so a
  mix-up fails closed.
- **A Preview of the same project** keeps staging at no cost. A separate Vercel
  project is possible, but its main `.vercel.app` address counts as a
  production address for that project: Vercel does not add its "do not index"
  header there, and Standard Protection does not cover it. It would also need a
  code change to `robots.ts` (section 6). Not recommended.
- The Hobby plan already shows "Exceeded free resources" (old preview
  deployments, 13 Dec). Delete old previews now and then (section 9).
- Supabase Free projects can pause after a period of no use, and the Free plan
  has no restorable backups. Neither matters for staging, which can be rebuilt
  from this page. Check the plan's current limits when you create the project.

## 3. Before you start

You need, at the same time:

- [ ] Owner or admin rights on the **Vercel** project (to set variables and
      deployment protection).
- [ ] A person able to create a **Supabase** project in the same organisation
      (the Free plan allows two active projects. Check the organisation has
      room).
- [ ] A person able to sign up for **Resend** with a mailbox that is not the
      staff mailbox. Its address is where staging mail will arrive.
- [ ] Git access to push a branch to the repository.
- [ ] Node.js 22 or newer on the computer used for seeding (README section 2).
- [ ] BUT's written yes to the **Vercel settings check in step 6**, because it
      touches production's settings page (it changes no production value).

## 4. Step by step

Do the steps in this order. The order matters: the staging site is built when
the branch is first pushed, and the build reads the database. Its variables
must be right before that.

### Step 1. Create the staging Supabase project

1. Supabase dashboard → **New project**. Name it `but-staging`. Choose the Free
   plan. Put the database password in the company password manager. Do not
   write it anywhere else.
2. Open **Project Settings → API**. Note three things: the **Project URL**, the
   **anon** key and the **service_role** key. If the dashboard shows both
   "legacy" and newer key styles, use the legacy `anon` and `service_role`
   keys, because those are the names this code reads (section 5).
3. Check that the project reference in the URL is **not**
   `pcncvchytbcwcedihlnf`. That is production.

### Step 2. Build the database

In **SQL Editor → New query**, run the 21 files in
`frontend/supabase/migrations/` **one at a time, in this order**. For each: open
the file in the repository, copy the **whole** contents, paste, **Run**. Each
should say "Success. No rows returned". If one fails, stop and send the error
text (no keys) to the developer. Do not run the next one.

| # | File | Done |
|---|---|---|
| 1 | `20260707000000_init.sql` | |
| 2 | `20260709000000_grants.sql` | |
| 3 | `20260713000000_site_contact.sql` | |
| 4 | `20260713000001_perf_indexes.sql` | |
| 5 | `20260713000002_rate_limits.sql` | |
| 6 | `20260713000003_tour_request_itinerary.sql` | |
| 7 | `20260713000004_tour_request_read.sql` | |
| 8 | `20260722000000_site_faq.sql` | |
| 9 | `20260805000000_site_operator_emails.sql` | |
| 10 | `20260806000000_tour_request_country.sql` | |
| 11 | `20260806000001_tour_request_travelers.sql` | |
| 12 | `20260806000002_testimonials.sql` | |
| 13 | `20260817000000_promotions.sql` | |
| 14 | `20260817000001_tour_request_quote.sql` | |
| 15 | `20260821000000_cost_applies_to_charge_basis.sql` | |
| 16 | `20261206000000_tour_request_reference_delivery.sql` | |
| 17 | `20261212000000_tour_request_chat_transcript.sql` | |
| 18 | `20261212000001_tour_price_terms.sql` | |
| 19 | `20261213000000_official_age_bands_and_child_visa_fee.sql` | |
| 20 | `20261214000000_rules_register.sql` | |
| 21 | `20261214000002_tour_request_manual_quote.sql` | |

There is no `...000001` file between numbers 20 and 21. That is not an error.
If the folder ever gains a file that is not in this table, run it in filename
order and add it here.

Then check, in a new query:

```sql
select count(*) from information_schema.tables
 where table_schema = 'public' and table_type = 'BASE TABLE';   -- 18 expected
select count(*) from rules;                                       -- 5 expected
select id, public from storage.buckets;                           -- one row: images
```

The 18 is counted from the `create table` lines in the migration files. If you
see a different number, stop and ask the developer.

### Step 3. Put sample data in (synthetic only)

Two scripts in `frontend/scripts/` do this. **Both write to whichever project
the settings point at.** `npm run seed:dummy` first **deletes every row** in
`tour_requests`, `tours`, `hotels`, `experiences`, `experience_types`,
`destinations`, `global_costs` and `testimonials`, then adds sample content and
eight sample enquiries with `example.com` addresses. Run it only against the
staging project.

**Safety check first.** The scripts read `frontend/.env.local`, then
`frontend/.env`. Values already set in the terminal win over both files.

1. On the seeding computer, `frontend/.env.local` must hold **only staging
   values** for `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
   Production values live in Vercel only. Do not keep them on this computer.
2. From `frontend/`, run these. Each must show the result in the right-hand
   column:

   | Command | Must show |
   |---|---|
   | `grep -c pcncvchytbcwcedihlnf .env.local .env` | `0` for each file that exists (or "No such file") |
   | `env \| grep -c SUPABASE` | `0` (nothing preset in the terminal) |
   | `node -e "require('dotenv').config({path:'.env.local'});console.log(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host)"` | The staging project's address, **not** `pcncvchytbcwcedihlnf.supabase.co` |

   These read only local files. They print the address, never a key.
3. Only if all three pass:

   ```bash
   cd frontend
   npm ci
   npm run seed:dummy
   npm run seed:admin -- <your own email> <a one-time password>
   ```

   Use your own email and a one-time password. The script prints the password
   to the terminal once. Change it after the first sign-in. The built-in
   defaults in the script are placeholders. Do not use them.

**What the sample data does not give you.** Fix these by hand in the staging
admin (they are not copied from production):

- **Fee rows differ from production.** The script adds 4 fee rows with the
  older names and settings. Production has 8: Guide Fee 45, SDF Adult (Indian)
  14, SDF Adult (International) 100, SDF Child (6-11) 50, SDF Child (6-11)
  (Indian) 7, Visa Processing 40, Visa Processing (Child 6-11) 40, Visa
  Processing (Under 6) 40 (from `docs/pending-database-changes.md`). In
  **Admin → Fee Settings** make staging match what production's Fee Settings page
  shows (a read-only look): names, prices, who each applies to, and the guide
  fee as one charge per group. Without this, staging quotes will not match
  live quotes.
- **No "Mindful" tour and no tour without a price.** The script adds a Classic
  tour (Classic Western Bhutan 7D/6N) and a short break, both priced. Create the
  others in **Admin → Tours** when you reach section 8 (case T09-6).
- **The FAQ is empty**, so the chat uses the built-in FAQ. Add two or three
  question and answer pairs in **Admin → FAQ** if you want the chat to quote
  them.
- **The five starting rules are drafts** (the migration creates them). Approving
  one on staging changes nothing on the live site, because it is a different
  database.

### Step 4. Email, spam check and chat keys

1. **Resend.** Sign up with the mailbox chosen in section 3. Do **not** add a
   domain. Create an API key named `staging`. It is the staging `RESEND_API_KEY`.
2. **Webhook (optional).** Delivery statuses only move past "sent" if Resend can
   call the staging site. In Resend, **Webhooks → Add endpoint**:
   `https://<staging address>/api/webhooks/resend`, with the delivered, delayed,
   bounced and complained events. Copy its signing secret into
   `RESEND_WEBHOOK_SECRET`. If deployment protection is on (step 6), Resend
   cannot get through. See the note there.
3. **Turnstile.** Nothing to create. Use Cloudflare's test keys (section 5).
4. **Gemini.** Create a separate key in Google AI Studio (free tier) so staging
   tests do not use the live key's quota. **[BUT to confirm]** if BUT prefers
   to share the live key. Sharing means staging chat tests count against the
   live chat's limit.

### Step 5. Branch

```bash
git checkout main && git pull
git checkout -b staging
```

Do **not** push yet. (Step 7 does that, after the variables are set.)

### Step 6. Vercel settings (the production-safety check)

This is the most important step. Open **Vercel → Project → Settings →
Environment Variables**.

1. **Look first.** Each variable shows which environments it applies to:
   Production, Preview, Development. Where a variable applies to **Preview** and
   holds a production value, every preview build, including this one, talks to
   the live database. `docs/chat-operations.md` already warns that previews
   share the live database unless this is changed.
2. Take a screenshot of the list as it is (values hidden). Keep it with the
   release record.
3. For every variable in section 5 that "must differ": edit it so that the
   production value is ticked for **Production only** (untick Preview and
   Development). This changes no production value and needs no redeploy of
   production. It needs BUT's written yes (section 3).
4. **Add** the staging values from section 5 as new variables, ticked for
   **Preview** only, and limited to the Git branch `staging`. (Vercel offers a
   branch choice for Preview variables.) Mark every key as **Sensitive** where
   Vercel offers it.
5. Check the list again. For each variable name there must now be one
   production entry (Production only) and one staging entry (Preview, branch
   `staging`). Nothing may be ticked for "All environments".
6. **Protection.** Open **Settings → Deployment Protection**. Keep Vercel
   Authentication on for previews, so only signed-in team members can open
   staging. **[BUT to confirm]** Who needs to open staging. A named BUT editor
   needs a Vercel team seat or another way in (for example a shared
   protection bypass), or they cannot see it. Also: with protection on, Resend's
   webhook cannot reach staging unless Vercel's "protection bypass for
   automation" is used. Check whether the plan offers it. If not, staging's
   email statuses stay "sent", and delivery is checked in the Resend dashboard
   instead.

### Step 7. Push the branch

```bash
git push -u origin staging
```

Vercel builds a Preview. Its address is in **Deployments**, filtered to branch
`staging` (the stable one contains `-git-staging-`). Set
`NEXT_PUBLIC_SITE_URL` to that address (section 5), then **redeploy** staging.
Any change to a variable only takes effect after a new deployment.
(`NEXT_PUBLIC_SITE_URL` is the one variable that cannot be set before the
branch exists, because its address is not known until then. It only affects
links and search tags.)

### Step 8. Make the staging admin

Sign in at `<staging address>/login` with the account from step 3. Then, for
each named person who will take part in the demonstrations, open **Admin → User
Management** and create their own account. Use the role **admin**. The role
`user` is offered in that form, but the site's guard (`frontend/src/proxy.ts`)
only lets `admin` into `/admin`. One named person per account. No shared
logins.

### Step 9. Do the checks in section 7, then the demonstrations in section 8

## 5. Every setting, and what staging uses

Production keeps its own values in Vercel. **Never copy a production value into
a staging field.** Names and use are checked against `frontend/.env.example`
and the code (`src/lib`, `src/app`, `scripts`).

| Variable | What it does | Staging value comes from | Must differ from production? |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Which database the site reads and writes | Step 1: the staging project's URL | **Yes. Critical.** The wrong value here lets staging write to production |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public key for the sign-in check in `src/proxy.ts` | Step 1: staging `anon` key | **Yes** |
| `SUPABASE_SERVICE_ROLE_KEY` | Full-access server key (all data access) | Step 1: staging `service_role` key | **Yes. Critical.** Server only, never in browser code |
| `RESEND_API_KEY` | Sends email | Step 4: the staging account's `staging` key | **Yes** |
| `EMAIL_FROM` | Sender. Only its domain is used | Type `BUT Staging <onboarding@resend.dev>`. The code then sends every email from `onboarding@resend.dev` | **Yes.** Never the `.bt` domain on staging |
| `OPERATOR_EMAIL` | Staff address, used while Admin → Notification Emails is empty | The staging Resend account's own mailbox, or `delivered@resend.dev` | **Yes.** Not the live staff mailbox |
| `RESEND_WEBHOOK_SECRET` | Checks delivery reports from Resend | Step 4: signing secret of the staging webhook. Leave unset if no webhook (the webhook then answers "not configured" and statuses stay "sent") | **Yes** |
| `NEXT_PUBLIC_SITE_URL` | Address used in the sitemap, search tags and email links | The staging branch address from step 7, no trailing slash | **Yes.** If unset, the code falls back to the production address, so staging email links and tags would point at the live site |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Shows the spam check | Cloudflare test key `1x00000000000000000000AA` (always passes). For a failure test use `2x00000000000000000000AB` (always fails) | **Yes** |
| `TURNSTILE_SECRET_KEY` | Checks the spam-check token | Cloudflare test secret `1x0000000000000000000000000000000AA` (always passes). Failure test: `2x0000000000000000000000000000000AA` (always fails). Use the matching pair | **Yes.** If left unset, the check is **skipped** (`src/lib/security/turnstile.ts`), so set it on staging to prove the form still works with the check on |
| `GEMINI_API_KEY` | Website chat | Step 4: a separate free key | **Yes** (recommended) |
| `RULES_REQUIRE_SECOND_APPROVER` | Not in `.env.example`. If `true`, the person who wrote a rule version cannot approve it | Leave unset to match production (one approver, decided 13 Dec) | No. Set `true` on staging only to try the two-person rule |
| `VERCEL_PROJECT_PRODUCTION_URL` | Set by Vercel. Fallback for the site address | Do not set | n/a |
| `NODE_ENV` | Set by the build. Turns on the report-only security policy in production builds | Do not set | n/a |
| `NEXT_OUTPUT` | Used only by the Docker build (`standalone`) | Do not set on Vercel | n/a |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Only read by `scripts/seed-admin-user.js` as alternatives to its two arguments | Never put these in Vercel | n/a |
| `CHAT_BASE_URL` | Only read by `scripts/chat-acceptance.mjs` (`npm run test:chat`) | Never in Vercel. Set in the terminal when running the script | n/a |

The Cloudflare keys above come from Cloudflare's published Turnstile testing
page ("dummy sitekeys and secret keys"). Check that page again before use, in
case it changed. They are public by design.

`NEXT_PUBLIC_*` values are built into the browser code. Change one, then
redeploy.

## 6. Keep staging out of search engines

Do these in order. Each is a layer.

1. **Use Vercel's own branch address, with no custom domain.** Vercel adds an
   `X-Robots-Tag: noindex` header to preview deployments. It does **not** add
   it to a custom domain assigned to a branch, such as `staging.example.com`.
2. **Keep Deployment Protection on** (step 6). Signed-out visitors and
   crawlers then get a sign-in page, not the site.
3. **Check it.** Run `curl -I https://<staging address>/`. You should see
   either a `401` (protection is working) or an `x-robots-tag: noindex` line.
   If you see a plain `200` and neither, stop: turn protection on before
   anything else.
4. **Know what the code does not do.** `frontend/src/app/robots.ts` allows all
   public pages and lists the sitemap, on every environment. `sitemap.ts` lists
   pages at `NEXT_PUBLIC_SITE_URL`. Nothing in the code is staging-aware, so the
   header and protection above are the only blocks. A small code change would
   add a second one (for example, disallow everything when Vercel's `VERCEL_ENV`
   is not `production`). **That change has not been made.** It is a suggestion
   for the developer.
5. Never submit the staging address to Search Console or Bing.

## 7. Checks before first use: staging cannot write to production

Tick all of these. Do not start section 8 until every box is ticked.

- [ ] **Variable scopes** (step 6): no variable that holds a production value
      applies to Preview. The screenshot from step 6 shows it.
- [ ] **The staging Vercel variables** hold the staging Supabase URL. Its
      project reference is not `pcncvchytbcwcedihlnf`.
- [ ] **The seeding computer** passed the three commands in step 3, and its
      `.env.local` holds staging values only.
- [ ] **Staging `EMAIL_FROM`** is the `resend.dev` address, and the staging
      Resend account has no domain.
- [ ] **Staging sign-in is separate.** A production admin login does **not**
      work on staging (try it with your own production account, once). Staging
      has its own Supabase Auth.
- [ ] **Turnstile** test keys are set as a matching pair.
- [ ] **Staging is blocked from search** (section 6, `curl -I` check).
- [ ] **The canary test.** On staging, send one enquiry from `/enquire` with the
      name `ZZ STAGING CANARY` and the traveller email
      `delivered+canary@resend.dev`. Then confirm all of this:
  - [ ] It shows in staging **Admin → Trip Requests** and in the staging Supabase
        Table Editor.
  - [ ] It does **not** show in production **Admin → Trip Requests**, and
        production's count did not change. (Look only. Click nothing else on
        production.)
  - [ ] Both emails appear in the **staging** Resend account's Emails log, and
        none in the **production** Resend log at that time.
  - [ ] No email reached any traveller or the live staff mailbox.
- [ ] **Rate limit noted.** Enquiry forms allow 5 sends per 10 minutes from one
      internet address (`tour_request:<address>` in `src/app/(portal)/plan-my-trip/actions.ts`).
      The chat handoff uses the same route. A demonstration from one office
      address will hit it. Space the sends out, or in the **staging** SQL Editor
      only, run `delete from rate_limit_hits;`. **Never run that on production.**

If any box cannot be ticked, staging is not safe. Stop and fix it first.

## 8. Demonstrations

Run these on staging, with a named BUT person watching. Use made-up travellers
with `delivered+<label>@resend.dev` addresses, one label per send, so each can
be found by email. Save a screenshot or a note for each result. Record the date,
who did it, and the Vercel deployment address.

The letter's items **G5** and **G7** are general "show it on staging" items.
Their exact wording is not in the repository, so the developer matches them to
the rows below when sending the evidence.

### T03-3: enquiry paths (receipt, staff record, common reference, retry)

Do this on each path: `/enquire`, the planner's package form and the custom trip
builder (both under `/plan-my-trip`).

| Check | Expected | Evidence |
|---|---|---|
| Send an enquiry | The confirmation screen shows a reference like `BUT-261213-7KQ3` | Screenshot with the reference |
| Traveller receipt | In the staging Resend log: one email to the traveller, sent from `onboarding@resend.dev`, carrying **the same reference** | Resend log entry |
| Staff record | **Admin → Trip Requests** has the enquiry with the **same reference**. Search by the traveller's email (the filter box is "Filter emails" and does not search by reference) | Admin screenshot |
| Staff email | One email to `OPERATOR_EMAIL`, carrying the **same reference** | Resend log entry |
| Common reference | The reference is identical on the screen, both emails and the admin record | The four items above |
| Retry, double send | Click **Send** twice quickly (or send again right after a slow screen). There is **one** record, not two (`submission_id`, migration `20261206000000`) | Admin list shows one row |
| Saved even if email fails | On staging only, set `RESEND_API_KEY` to a wrong value and redeploy. Send an enquiry. It is still saved, with a red warning triangle and the email status `failed`. Put the right key back, redeploy, then follow `docs/email-operations.md` section 4 | Admin row with the triangle |
| Delivery status | With the webhook reachable: status moves from `sent` to `delivered`. Send one to `bounced+x@resend.dev` to see `bounced` | Admin row, or Resend log if the webhook is blocked |

Note: the automatic retry in `src/lib/mail.ts` (one more try after 1.5 s, with an
idempotency key) only fires for rate-limit, server and network errors. It
cannot be triggered on demand, so the demonstration shows the double send and
the saved-even-if-email-fails case, and the code is shown for the rest.

### T06-5: chat handoff and update

| Check | Expected | Evidence |
|---|---|---|
| Open the chat, ask two questions | It answers. It says it is automated | Screenshot |
| Send it to the team | **Send this chat to our team**, fill the short form, send | Confirmation with a reference |
| Staff see it | In **Admin → Trip Requests** it appears as a "Chat Enquiry" with the whole conversation. The staff email carries it too | Admin screenshot, Resend log |
| Update an answer | In **Admin → FAQ** change one answer. Ask the chat the same question in your own words. It uses the new wording from the next message | Before and after screenshots |
| Update the greeting | In **Admin → Contact & Socials, Website Chat** set a greeting. It shows when the chat opens | Screenshot |
| Optional: acceptance run | From `frontend/`, `CHAT_BASE_URL=<staging address> npm run test:chat`. It cannot get past Vercel protection unless a bypass is set up | Report file |

### T09-6: Classic and Mindful tours, price and quote-only cases

In **Admin → Tours** make four sample tours (the live Classic and Mindful tours
are not copied to staging): a Classic and a Mindful tour **with** a price, with
price currency and basis set, and a Classic and a Mindful tour **without** a
price (leave it empty).

| Check | Expected | Evidence |
|---|---|---|
| Card on `/tours` (priced) | Name, days and nights, accommodation line, named hotel, then "From $X ... SDF incl." using the tour's own currency and per person or per group | Screenshot |
| Card (no price) | "Request an itemised quote", never "$0" | Screenshot |
| Tour page and planner | Same wording as the card, for each of the four tours | Screenshots |
| No per-day price | Not shown anywhere | Screenshot |
| Quote-only enquiry | Send an enquiry for a no-price tour. In **Admin → Trip Requests** it can carry a "Manual quote" badge, and the "manual quote" filter finds it | Admin screenshot |
| Fee lines | With the fee rows matched to production (step 3), the SDF, visa and guide lines on a staging quote use the live rates | Fee Settings screenshot beside production's |

### T10-3: rule changes (future date, unapproved, rollback)

First, in **Admin → Rules** approve version 1 of one rule (for example SDF) as
"as soon as I approve". In **Admin → FAQ**, add an item and set it to **Follow a
rule**, linked to that rule. A new staging FAQ has no such item, and the public
pages only show a rule through an FAQ item. Then:

| Check | Expected | Evidence |
|---|---|---|
| Future-dated change | Start a draft (version 2), edit the wording, send for approval, approve **at a set time** about 20 minutes ahead (Bhutan time). The old wording stays live until then. After that time, and within about 15 minutes, the public FAQ shows the new wording | Screenshots before and after, with times |
| Unapproved change stays private | Start another draft (version 3) and send it for approval. **Do not approve.** In a signed-out private window, the public FAQ, the page that shows the rule, `/llms.txt` and the chat still show the live wording | Private-window screenshot |
| Rollback | In the rule's history press **Roll back to this** on version 1. Its wording goes live as a **new version** ("Rolled back to version 1"). Earlier versions stay in the history | History screenshot |

Details of the flow are in `docs/rules-register.md`.

### T08-1: a named BUT editor and a named staff member

| Check | Expected | Evidence |
|---|---|---|
| Editor signs in | Their **own** admin account (step 8) | Name and time |
| Edit a tour | In **Admin → Tours** change something small (the description, or the price) and save | Screenshot of the form after saving |
| Preview | The admin has no separate preview screen. Open the saved tour on its public page on staging to see the result | Screenshot of the public page |
| Staff find an enquiry | The named staff member opens **Admin → Trip Requests**, finds a sample enquiry by the traveller's email, and opens it | Screenshot |
| Staff reply | They reply from the staff mailbox, quoting the reference (`docs/email-operations.md` section 4). On staging, the mailbox is the staging address only. Changing the status to approved or rejected also emails the traveller. On staging that goes only to a test address | Reply copy, status change |

### Record of runs

| Date | Item | Who ran it | Staging deployment | Result |
|---|---|---|---|---|
| | | | | |

## 9. Taking staging down

Staging can be kept between releases, and it should be if releases continue.
Take it down when it is no longer wanted, or at the end of the handover if BUT
prefers.

1. **Check which project you are deleting.** Supabase project name `but-staging`
   and a reference that is **not** `pcncvchytbcwcedihlnf`. Deleting the wrong
   one destroys production. This cannot be undone.
2. Supabase: delete the staging project. This also removes its images and its
   admin logins.
3. Vercel: delete the staging-only variables (Preview, branch `staging`). Delete
   old preview deployments for the branch (this also helps the plan's storage
   limit). Do **not** touch the Production entries.
4. Git: `git push origin --delete staging`, and `git branch -d staging`.
5. Resend: delete the `staging` key, then the account if it was created for
   this. Gemini: delete the staging key.
6. The seeding computer: delete `frontend/.env.local` or restore it to what it
   was. No production value should have been in it.
7. Check production once more, read-only: the live site loads and Admin → Trip
   Requests looks as before.

To start again later, repeat sections 4 and 7.
