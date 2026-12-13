# Release notes: technical corrections T01–T10

For Bhutan Upward Travels. Covers the changes made in response to the
technical corrections and handover letter, released to
https://bhutanupwardtravels.bt between 6 and 12 Dec 2026.

This is a draft for review. It is not a statement of acceptance: items marked
**needs retest** are released but still need BUT's retest, and items under
"Waiting on BUT" need a decision, content or access from BUT before they can be
finished. The live status of every item is in the corrections tracker.

Each release went out as its own change, so any one of them can be rolled back
on its own (see `docs/backup-and-rollback.md`). Reference codes in brackets are
the release identifiers in the code history.

## 1. Released

### T01: Mobile quote flow (12 Dec, bfff3b1) — needs retest

- The "get a quote" button on every tour page now opens the enquiry form with
  that tour already selected, instead of asking the traveller to pick the
  same tour again. A "Your itinerary" picker in the form changes the tour in
  place, and typed details are kept when changing it.
- No sideways scrolling on phones: the shared tour card (price, per-day line
  and title) used to push the page to 495 px wide on a 390 px screen, and the
  form header now stacks on small screens so the back link ("Browse all
  itineraries") stays visible at 320 px. Checked at 320, 390 and 430 px and on
  desktop; a retest on a real phone is still to do.
- After a failed send, the spam-check box now resets, so trying again works.
  Before, the retry was rejected with "Verification failed" while the box
  still looked ticked, leaving the traveller stuck with a full form.
- Applies to the enquiry page, the package form, the trip builder and the
  coupon dialog. The coupon button no longer stays on "submitting" after a
  network error.
- A retry still cannot create a duplicate enquiry.
- **Flexible dates (T01.5, 13 Dec):** the travel month picker on the package
  form and the enquiry page now starts with "Flexible / not sure yet", above
  the months. Staff see that wording, or the chosen month, in Admin → Tour
  Requests and in both emails. Admin used to show a chosen month as an exact
  day ("March 2027" appeared as "Mon, Mar 01, 2027"); it now shows the month
  as the traveller chose it, and builder requests show their arrival →
  departure days. The wording is a placeholder for BUT to approve. The trip
  builder still asks for exact arrival and departure days.
- **Phone optional (T01.6, 13 Dec, confirmed by BUT):** the package form,
  enquiry page, trip builder, chat handoff and coupon dialog no longer require
  a phone number; the field is labelled "(optional)". A number that is typed
  must still be valid. With no number, nothing is stored for it (not a bare
  dial code) and the staff email says "Phone: Not provided".
- **Repeat enquiries noticed (T01.7, 13 Dec):** a double click or a resend
  from the same form was already merged into one enquiry. Two gaps closed:
  the trip builder now keeps its send id in the saved draft, so reloading and
  sending again after a lost response no longer creates a second enquiry
  ("Start over" gives a new trip a new id); and a genuine second enquiry from
  the same email within 7 days is kept but marked. The staff email opens
  with "Possible repeat: same email as BUT-…, sent 3 hours earlier", and
  Admin → Tour Requests shows a "Repeat" tag and a notice linking to the
  earlier enquiry.
- **Pickers on iPhone (T01.8, 13 Dec):** found in real Mobile Safari (iOS
  26 simulator). Opening the month, group-size, country or phone-code picker
  raised the on-screen keyboard at once, and the keyboard covered most of the
  list (only "Flexible" and two months stayed visible). On touch screens the
  list now opens without the keyboard; tapping the search box still brings it
  up. Computers are unchanged (the search box is focused, typing and arrow
  keys work as before). Also, any field smaller than 16 px made Safari zoom
  the page when tapped; the picker search boxes, the chat message and
  handoff fields, the builder's discount code and origin/destination menus,
  and the /tours sort menu are now 16 px on phones and unchanged from tablet
  width up.
- **Chat on iPhone (T01.8, 13 Dec):** found in real Mobile Safari. Opening
  the chat raised the keyboard straight away, and the keyboard then covered
  the message box and send button, so a visitor typed without seeing the text.
  The same happened under the "Talk to our team" form (the note field and the
  send button were hidden). On phones the chat panel now fits the space above
  the keyboard, and opening the chat or the form no longer raises the keyboard
  by itself. On computers the message box is still focused on open, as before.
- **Empty date fields on iPhone (T01.8, 13 Dec):** in the trip builder, an
  empty arrival or departure date showed as a blank line on iPhone Safari, so
  nothing said it could be tapped. It now reads "Select a date" until a date is
  chosen. Computers already show their own date hint and are unchanged.

### T02.5: Manual-quote flag (13 Dec evening, migration applied)

- When a bespoke trip is not priced (more than one nationality, a nationality we
  do not price, or none given), the enquiry now also carries a
  `manual_quote_reason` instead of only a note in the message text.
- Admin → Tour Requests: a blue "Manual quote" badge on the row, the reason at
  the top of the request, and a "Manual quote only" filter next to "Unread only".
- The note at the top of the message and the emails to staff are unchanged.
- Needs the migration `20261214000002_tour_request_manual_quote.sql`; see
  `docs/pending-database-changes.md`. Checked: type check, lint and build pass.

### T02.4: Approved estimator rules (13 Dec 2026) — NOT RELEASED

**Status: built and tested on the unreleased branch
`feat/t02-estimator-approved-rules`. Not merged, not on the website.** Nothing
below changes what travellers see until that branch is released. The rules were
approved by Tenzin on behalf of BUT on 13 Dec 2026; the full wording, the 46 test
cases and the results are in `docs/price-test-cases.md`.

What changes for travellers once released:

- **Ages are counted on the arrival date.** The trip planner's first step and the
  package and enquiry forms say "Count each traveller by their age on the day
  you arrive." The site still does not check ages; the traveller counts them.
- **The travel dates decide the nights.** Daily fees (SDF and guide) are charged
  for the nights between arrival and departure. If the days built in the planner
  are a different number, the traveller keeps their days, the estimate still
  charges the nights in their dates, and the details step says so ("Your dates
  cover 4 nights, but you have built 6 nights. Daily fees in this estimate use
  the 4 from your dates..."). The price box states "Daily fees are for N nights,
  from your dates." The estimate on the planner no longer grows day by day: the
  fees are fixed by the dates from the first screen, and hotels and activities
  are added as they are placed. The server re-quote uses the same function, so
  the stored enquiry and the emails match the screen.
- **A discount code or returning-traveller discount takes money off our own
  charges only** (guide, hotels, activities), not the SDF or the visa fee. The
  price box, the details step, both emails and Admin → Tour Requests → Quote at
  Submission say so. Example: 2 adults and 1 child, 6 nights, USD 1,890 before a
  10% code: USD 27 off (was USD 189). A 100% code still leaves the SDF and visa fee.
- **A trip with no night in it** (same-day arrival and departure, or one day
  built with no dates) goes to a manual quote: "Request an itemised quote", no
  figure stored, and Admin shows "Arrival and departure on the same day (no
  night in Bhutan)". A 2-day itinerary is still one night and is priced. The
  planner and the server still refuse same-day dates, so the planner does not
  reach this case today (open question for BUT).
- No change: guide fee per night (USD 45), mixed nationality, Bangladeshi and
  Maldivian nationals still a manual quote, USD 40 visa for every child.
- Not decided yet (Q3, Q4): what a hotel or experience price means, and Indian
  rates in rupees. Those labels are not touched here.

Effect on what already exists:

- Enquiries already sent keep their stored figures. Those with a discount were
  taken off the whole subtotal; Admin and the emails recognise that and word the
  discount line accordingly. Saved planner drafts hold days and counts only, so
  they re-price under the new rules when reopened (a draft whose days and dates
  differ now shows the dates-based total).
- The package form still shows a discounted headline price taken off the whole
  package price (it says "SDF incl." and cannot be split). Left as is; see
  `docs/price-test-cases.md` section 6.
- No database change and no migration. The new manual-quote reason `zero_nights`
  is stored in the existing text column `manual_quote_reason`.

Tests: `npm run test:pricing` (from `frontend/`) runs 46 cases against the live
fee rows, read-only: 37 MATCH, 9 OPEN (Q3, Q4), 0 MISMATCH. Type check, lint
and build pass.

To revert: while the branch is unmerged there is nothing to undo; delete or
ignore it. After a merge, revert the merge commit
(`git revert -m 1 <merge commit>`) and redeploy; no data needs restoring.
Enquiries stored while it was live keep their figures, and any `zero_nights`
manual-quote flag left in the column is harmless to the older code, but Admin
would show a blank reason for those few enquiries.

### T02: Trip estimator (6 and 12 Dec, f2cd9e3, 010ba30) — needs retest

- Daily fees (including the Sustainable Development Fee) are charged per
  night, not per day: a 7-day custom trip no longer pays for 7 nights. The SDF
  end date is updated to 31 Dec 2029, following the Department of Tourism
  announcement of 1 Nov 2026.
- Age bands read "Children 6–11" and "Adults 12+" everywhere: builder,
  summary, emails and admin. Before, both bands claimed age 12. The
  calculation is unchanged. (13 Dec: corrected from "6–12 / 13+" to the
  Department of Tourism's wording, "aged between 6 years and who have not yet
  turned 12", so a 12-year-old is an adult.)
- One step count only ("Step n of 4"); the conflicting "Step 1 of 2" is gone.
- Package price reads "Price from $2,425, USD per person" (was "Investment
  $2,425"), and is no longer cut off on mid-size screens.
- Builder totals state USD. They do not yet say per person or per group:
  fees scale with the party, but hotels and experiences are added once, so
  the basis needs BUT's approval first.
- Builder totals now also say who they were worked out for (13 Dec), for
  example "For 2 Adults (12+), 1 Child (6–11)", under the total in the price
  box and on the details step. It is read from the traveller counts, so it
  changes when they do. It states the party, not a per-person or per-group
  basis, which is still BUT's call.
- When the travel dates cover a different number of nights from the days
  built (13 Dec), the details step now says so, for example "Your dates cover
  7 nights, but you have built 4 nights. Daily fees in this estimate use the 4
  you built." The estimate itself is unchanged: daily fees still follow the
  days built. Which one should win, or whether to block the mismatch, is
  question 4 for BUT.
- Groups with more than one nationality go to a manual quote (13 Dec). The
  builder's first step has a box under Nationality: "Our group has more than
  one nationality." When ticked, the price box and the details step say
  "Request an itemised quote" instead of a total, and the server stores no
  estimate. Staff see "[Manual quote needed: ...]" at the top of the message
  in the email and the admin. Before this, one nationality priced the whole
  party (the same two travellers were quoted USD 438 or 1,550). No database
  change: a proper "manual quote" field in the admin would need a migration.
  Other cases still need BUT's list (question 2 and the rest of the sheet).
- More cases go to a manual quote (13 Dec): Bangladeshi and Maldivian
  nationals (the official FAQ gives Bangladeshi guests US$15 a night only for
  the first 15,000, and gives no Maldivian rate) and any estimate with no
  nationality chosen, which used to be
  priced as international. The SDF and the visa fee are charged per person by
  passport, so the mixed-group rule above matches the official basis.
- Database change applied (13 Dec, see `docs/pending-database-changes.md`):
  the child fee rows are renamed to "6–11", and children (including under 6)
  are now charged the USD 40 visa fee that every visitor pays. Estimates for
  parties with children are USD 40 higher per child than before. The quoting
  code needed no change.
- The planner now refreshes when an editor changes a fee, tour, hotel or
  experience in the admin. Before, the public planner page was cached and kept
  showing the old fees and prices until the next release, so the estimate on
  screen could differ from the one stored with the enquiry.
- A table of 16 test cases with the site's actual totals is in the tracker
  ("Price tests") for BUT to fill in the expected figures. It lists six
  questions about cases the calculator does not handle yet.

### T03: Enquiry reliability and email (6 and 12 Dec, 664500f, a6c7db7) — needs retest

- Every enquiry gets a reference (BUT-YYMMDD-XXXX), shown on the success
  screen, in both emails and in the admin.
- The admin shows whether each email was delivered, delayed or bounced, and
  flags enquiries whose staff notification failed or was not sent.
- Sending the same form twice returns the original enquiry instead of a
  duplicate.
- The made-up fallback staff address is removed. With no recipients set, the
  notification is marked "skipped" and the admin warns about it.
- "Request Confirmed" is replaced with wording that doesn't suggest a booking.
- `docs/email-operations.md`: how enquiry email works, who receives it, how a
  missed notification is noticed and recovered.

### T04: Performance and accessibility (12 Dec) — needs retest

- **Hero video on phones** (580e99e, 58f75a3): phones get a 2.5 MB version
  cropped to what a phone shows, instead of the 6.2 MB original (59% less).
  Same framing; tablets and desktop are unchanged.
- **Planner layout shift** (f57a50f): the footer no longer jumps down as the
  planner loads (measured shift 0.14 → 0).
- **Carousels** (57b8bdc): all nine carousels have a Pause/Play button. They
  stop under the pointer or keyboard focus, and don't move when the visitor
  has asked for reduced motion.
- **Focus and labels** (57b8bdc): the country, dialling-code, month and
  option dropdowns now show a focus ring when reached with the keyboard (it
  never drew before). The discount-code field's label is linked to it, and
  its error is announced to screen readers.
- **Text contrast** (efc948d, 72eaf8f): brand orange deepened slightly
  (#e17100 → #c25400) so small orange text and white text on orange buttons
  meet the WCAG AA level. Light grey text, footer text and form placeholders
  darkened. Automated contrast checks now pass on the homepage, Classic tour
  and the planner. The one remaining flag, on the Mindful tour, is most
  likely a false positive (text over a photo).
- **Speed, measured 12 Dec** (live site, mobile lab test, Lighthouse):
  - With Lighthouse's standard simulated slow mobile network, performance is
    84–91 and the largest content appears after 3.1–4.1 s. Run with real
    network throttling, it is 3.5–4.0 s. This is above the 2.5 s "good"
    line, and **a lab retest will report figures in this range**.
  - On a fast connection the same pages show their largest content after
    0.4–0.8 s. That element is the headline text (the hero image on the
    Classic tour); it is not held back by an animation.
  - What slows the throttled figure is about 250 KB that must download
    before anything is drawn, mostly JavaScript. Reducing it is possible
    but larger work; BUT to decide whether to accept the current figure or
    ask for it.
  - Real visitors' timings are in Vercel Speed Insights, which settles how
    the site performs in practice.

### T05: Search (12 Dec, 80a1534)

- `docs/seo-technical-check.md`: a dated technical check of the homepage,
  Classic and Mindful. Status codes, canonical tags, robots rules, structured
  data, the sitemap (242 addresses, all working) and redirects are in order.
- Found, not yet fixed: `www` redirects with a temporary code (a Vercel
  domain setting), titles and descriptions too long (waiting for approved
  copy, T05.3), and all 7 tour images hosted on outside sites.
- Checked again 13 Dec: `www` still redirects with a 307. Changing it to a
  308 is a Vercel Domains setting on BUT's account.
- **Fixed 13 Dec (a Vercel setting, no release):** `www.bhutanupwardtravels.bt`
  was not a domain on the Vercel project, so Vercel answered with a default
  307. It is now added as a redirect to `bhutanupwardtravels.bt`, type 308
  Permanent; the main domain was not changed. Checked: `www` gives 308 to
  `https://bhutanupwardtravels.bt/`, the main domain gives 200.

### T06: Chat (12 Dec, bdbec96, f2cd9e3)

- The chat now answers from Admin → FAQ first, so editing the FAQ changes the
  chat's answers.
- `docs/chat-operations.md`: who runs the chat (automated, not staffed),
  where answers come from, how to update and test them, and what happens to
  visitors' messages.
- **Greeting and handoff link** (T06.4, e875606): Admin → Contact → Website
  Chat sets the chat's opening line and a link to reach a person (WhatsApp,
  email, phone or a page such as the enquiry form). Nothing is filled in yet,
  so the live chat is unchanged until BUT enters the approved wording.

### T06.4: Chat handoff and disclosure (built, released)

- The chat now says it is automated, warns visitors not to share passport,
  payment or health details, and links to the FAQ it answers from.
- **Send this chat to our team:** a short form in the chat panel (name, email,
  phone, note) sends an enquiry through the same route as the Enquire page,
  with the same reference and emails. The note is pre-filled with the visitor's
  questions, and the whole conversation is attached for staff in the
  operator email and in Admin → Tour Requests ("Chat Enquiry").
- The chat offers that button itself when a visitor asks for a person, a quote
  or anything about their own trip.
- The chat's instructions now follow the letter's rules for visas, SDF, refunds,
  guides and prices (no guarantees, ask nationality and age before an SDF
  figure, an enquiry is not a booking).
- A reply cut off by the AI service now says so instead of ending silently.
- `npm run test:chat` asks the letter's 6 acceptance questions and writes a
  report of the actual replies.
- Migration `20261212000000_tour_request_chat_transcript.sql` was applied
  to production on 13 Dec, so sent chats are stored as their own
  conversation.

### T07: Handover and security (12 Dec)

- **Access inventory** (9930683): `docs/access-inventory.md` lists every
  service, its sign-in page and what it controls, with no secrets.
- **Build and deploy instructions** (T07.2): the repository README now covers
  setup, settings, the database, deploying, rolling back and what does not
  move with the code (161fe1d). The Docker (self-hosting) build was broken
  in four ways; it now builds and runs, and no env file ends up in the
  image. Tested with `docker build` and `docker run`; the compose file was
  checked for validity but not run end to end.
- **Repository owner** (T07.2, checked 13 Dec): the code lives under a
  personal GitHub account named `bhutanupwardtravels` (not an organisation),
  and the repository is public. The whole git history was scanned for keys
  and tokens: none found, and the only environment file ever committed is
  `.env.example`. Whether to make the repository private and move it into a
  company-owned organisation is BUT's decision.
- **Backups and rollback** (5fd58cf): `docs/backup-and-rollback.md`.
- **Restore demonstration** (T07.3, c9cd8b3, 13 Dec): `scripts/export-database.mjs`
  exports every content and settings table to JSON (enquiries and promotion
  leads are left out unless asked for), and `scripts/restore-check.sh` rebuilds
  a throwaway local database from the migrations, loads the export and compares
  row counts. Run on 13 Dec against production: 16 tables exported and all 16
  matched after the restore. No customer records were read or written, and no
  paid plan is needed. Details in `docs/backup-and-rollback.md`.
- **Hosting limit seen 13 Dec:** the Vercel project is on the free Hobby plan
  and shows "Exceeded free resources" (deployment storage 14.74 GB of 10 GB).
  Old preview deployments are the likely cause. BUT should review the plan.
- **Security** (b0e7667, b9ca549): the site now sends the standard protective
  headers (only HSTS was sent before; it now also sends X-Frame-Options,
  nosniff, Referrer-Policy and Permissions-Policy); four dependency advisories patched (0
  known vulnerabilities in production packages); a full content security
  policy is running in report-only mode, which reports problems without
  blocking anything. Checked on the live site on 12 Dec: no reports from the
  homepage, Classic tour, planner or enquiry page (including the spam-check
  box). Write-up in `docs/security-review.md`.

### T09: Tour cards and pages (12 Dec) — needs retest

Retested on the live Classic and Mindful tour pages and /tours on 13 Dec (a
headless browser, nothing submitted, 390 and 1280 px): no per-day price
anywhere, the "Cost per day" sort is gone, the accommodation line is plain
("Luxury accommodation · Amankora") and there is no sideways scroll. BUT still
needs to look at them.

- **Cards** (a9f5d29, c41366c): details in the order the letter asks for:
  name, days and nights, accommodation, named hotel, then "From $2,425 USD
  per person · SDF incl.", or "Request an itemised quote" when a tour has no
  price. The per-day price is removed everywhere visitors see it.
  Accommodation is a plain line, no longer a tag that looked like the
  experience label.
- **Tour page and planner** (b665f1d): show the same details and wording as
  the card. A tour with no price shows the quote route instead of "$0". The
  "Comfort Tier" label (shown even on Luxury tours) is now "Accommodation".
- **Price currency and basis per tour** (T09.3, 12 Dec): Admin → Tours has
  "Price currency" and "Price basis" (per person or per group) next to the
  price. Cards, the tour page, the mobile booking bar, the planner, the
  search-engine markup, `llms.txt` and the chat all show the tour's own
  currency and basis. A tour with neither set keeps today's wording ("USD per
  person"), so nothing changes on the live site until BUT enters the approved
  values. Price sorting on /tours now compares only like with like (same
  currency and basis) and lists tours without a price last. The database
  change it needs (migration `20261212000001_tour_price_terms`) was applied
  to production on 13 Dec, so the new fields can be saved.

### T10: FAQ (12 Dec, 842cd79)

- Saving Admin → FAQ now refreshes every tour page too. Before, tour pages
  kept the old answers until the next release.
- **Found 13 Dec:** three FAQ answers on the live site contradict the
  Department of Tourism's pages (visa, independent travel, guide), and the
  same claims are in the travel guide pages. `docs/faq-corrections-for-approval.md`
  has the current wording, the official source and proposed replacements for
  BUT's content lead to approve. Nothing was changed on the site.

### T10: Rules register (13 Dec, f662b54)

- New Admin → Rules: one versioned record for the visa, permit, SDF, refund and
  guide rules, each with its wording, who it applies to, official source link,
  dates, reviewer and version history (T10.1).
- An FAQ item can follow a rule, so the FAQ, homepage, travel guide, tour pages,
  `llms.txt` and the chat show the same approved wording (T10.2).
- A change is a private draft until approved; it can be approved now or
  scheduled for a set Bhutan time, sent back with a note, cancelled, or rolled
  back to an earlier version. Approval can be set to need a second person (T10.3).
- Each rule has a check interval; the Rules page shows what is due or overdue
  and who last checked against the official pages (T10.4, as a manual review
  reminder; there is no automatic watch on the official sites).
- Pages that show FAQ answers now also refresh every 15 minutes, so a scheduled
  change appears without anyone saving anything. Saving the FAQ refreshes the
  same set of pages as before.
- The database change that creates the tables was applied to production on
  13 Dec (`docs/pending-database-changes.md`). The five starting rules are
  drafts and none is live, so the site's FAQ is unchanged until BUT approves
  wording and links an FAQ item to a rule.
- Checked: the decision logic (14 cases), the migration on a scratch database
  (run twice, bad data refused, drafts hidden from the public key), the data
  layer through draft, approve, scheduled publish, unschedule and rollback
  (22 cases, with an in-memory stand-in for the database), lint and build.
- **Walked through in the live admin on 13 Dec** with a throwaway test rule
  (since deleted; the five starting rules were not touched): created a rule,
  wrote a draft, sent it for approval, approved it (live at once), wrote
  version 2 and scheduled it for a set time (version 1 stayed live until the
  time passed, then version 2 went live), left version 3 waiting for approval
  (it never became live), and rolled back to version 1 (it went live again as
  version 4, with versions 2 and 3 kept in the history). Two cosmetic faults
  found and fixed: invisible title and Cancel text in the confirmation box,
  and the "New rule" form sitting beside the heading. Not tested: an FAQ item
  following a rule on the public pages (no live FAQ item was linked, to leave
  the real FAQ unchanged), and the second-approver setting.
  `docs/rules-register.md` explains how it works.

### Built, not yet released: tour details, search copy, price terms (13 Dec, branch `feat/t09-tour-details-estimator-rules`)

- **Tour fields (T09.1, T05.3).** Admin → Tours gets "Route or suitability",
  "Named hotel status", "Search title" and "Search description". The card and
  tour page show route and hotel status only when filled. A search title is
  used exactly as written, with no site name added, so the template cannot cut
  it. Needs the database change `20261214000001_tour_editorial_details`
  (additive).
- **Price terms (T09.3).** A starting price shows only when the amount, the
  currency and the basis are all set; otherwise the card, tour page, mobile
  bar, planner, search markup, `llms.txt` and chat say "Request an itemised
  quote". Today none of the 7 live tours has terms set, so releasing this
  changes every price to the quote wording until an editor enters them.
  Enter the terms first (see "Price terms release" below).
- **Price wording audit (T02.3, `feat/t02-3-price-basis-release-prep`).**
  Every place that shows or sends a price was checked. Changes:
  - Admin → Tours: once a tour has both a currency and a basis, its price is
    the approved figure and is no longer overwritten by the itinerary total
    when the tour is opened or saved. Until both are set, the old behaviour
    stays. "Re-sync Price" still replaces it with the itinerary total on
    request. The price label says "currency and basis not set" instead of
    assuming USD per person.
  - Hotel rates are not published anywhere (hotel cards, hotel pages, the chat
    assistant) until BUT approves their currency and basis; see "Hotel and
    experience prices" below. **Releasing this branch therefore also removes
    the "$x/night" figure from hotel cards and hotel pages.**
  - The chat assistant no longer receives experience prices (the Admin field
    is labelled "Cost Price (Internal Reference)"), and its instruction no
    longer says tour prices are "per person": it quotes a tour's price with its
    own currency and basis, or offers an itemised quote.
  - Enquiry emails and Admin → Tour requests show the stored quote currency
    ("$2,425 USD") and no longer assume USD when none is stored.
  - The planner's USD currency comes from one constant (`QUOTE_CURRENCY`).
- **Rules feed the estimator (T10.2).** An editor can opt a rule's SDF or visa
  fee fact into the estimator. Off by default, plain USD amounts only.
- **Tour URL kept on edit.** Saving an existing tour no longer regenerates its
  URL slug (found in the isolated CMS rehearsal).
- **Admin role (T07.4).** Admin access is read only from `app_metadata`; a
  signed-in user can edit `user_metadata`, so it no longer counts. The one
  production user already has the role in `app_metadata`.
- **Checks.** Type-check, lint and build pass. An isolated local rehearsal
  (throwaway database, captured email, nothing sent) passed the enquiry paths,
  a retry, a bounce and a restore.

### Price terms release (T02.3, T09.3): one safe step once BUT approves

Why it is held: none of the 7 live tours has a currency or basis, and this
branch shows "Request an itemised quote" for any tour missing an amount, a
currency or a basis. Live `main` still falls back to "USD per person" for an
unset tour, so terms entered BEFORE the merge show on the live site as the same
amount with the entered currency and basis, and nothing flips when the branch is
merged.

**Warning about the live Admin.** On `main`, Admin → Tours replaces the price
with the itinerary total whenever a tour with an unset or USD per person
currency and basis is opened and saved. An approved amount that differs from
the itinerary total would be silently overwritten. This branch fixes it (a
price with both currency and basis set is kept as typed), so choose one order:

- **(a) Enter first, then merge.** Enter the terms with the script, make NO
  edit to any tour in Admin until the merge is deployed, then merge. Nothing
  shows the quote wording at any point.
- **(b) Merge first, then enter.** Merge, then enter the terms in Admin at
  once. Every tour shows "Request an itemised quote" until its terms are in.

Steps:

1. **Get the approved terms** from BUT for each tour: amount, currency (USD, EUR,
   GBP, INR or BTN) and basis (per person or per group). Nobody fills these in
   on BUT's behalf, and the site never guesses them.
2. **Look at today**, read-only:
   `cd frontend && npm run set:price-terms` prints each tour's stored price,
   currency, basis, what the live site shows now and what it will show after
   release. Today all 7 show the quote wording after release.
3. **Enter the terms.** Script (order (a)), from a JSON file BUT approved, kept
   outside the repository:
   `[{ "slug": "<tour slug>", "price": <approved amount>, "currency": "<code>", "basis": "per_person" | "per_group" }]`
   (whole amounts only; unknown slugs, unknown keys, repeated slugs and other
   currencies or bases are refused).
   `npm run set:price-terms -- --input <file>` is a dry run that prints before
   and after. Then, with the owner's yes:
   `npm run set:price-terms -- --input <file> --apply --backup <file outside the repo>`.
   It writes only `price`, `price_currency` and `price_basis`, refuses to
   overwrite an existing backup, and skips a tour edited since it was read.
   Or Admin → Tours → each tour (order (b), after the merge): set the amount,
   "Price currency" and "Price basis", save; this also refreshes the public
   pages.
4. **Verify.** Run `npm run set:price-terms` again: every tour that should show
   a price reads "From ..." in the last column, and none reads "Request an
   itemised quote" by accident (tours BUT has not approved stay on the quote
   wording on purpose). Then run `npm run set:price-terms -- --input <same
   file>` once more: every line must say "already set to these values,
   skipped". Anything else means a price was changed after it was entered.
5. **Merge** `feat/t02-3-price-basis-release-prep` into `main` and deploy (order
   (a)). The deploy rebuilds the cached pages. A script write alone is not
   pushed to the cache: tour pages and `llms.txt` refresh on their own within
   about 15 minutes, /tours and the sitemap within an hour, or at once on a
   deploy or a tour save in Admin.
6. **Check live**: /tours, one tour page, the mobile booking bar, /plan-my-trip
   with that tour, `/llms.txt`, and the tour's `Offer` in the page source (it
   must carry `price` and `priceCurrency` only for tours with terms).
7. **Undo**: values entered by the script are put back with
   `npm run set:price-terms -- --restore <backup file> --apply`. The code is
   undone by reverting the merge commit (`git revert -m 1 <merge commit>`); the
   database changes are additive and are left in place.

### Hotel and experience prices (option B approved 13 Dec 2026)

**Decision:** option B, approved by Tenzin on behalf of BUT on 13 Dec 2026. One site-wide sentence:
"Hotel rates are indicative, in US dollars (USD) per room per night. Experience prices are indicative, in US dollars (USD) per person."
It is set in `src/lib/pricing/hotel-display.ts` (`APPROVED_HOTEL_RATE_TERMS`, `HOTEL_EXPERIENCE_PRICE_NOTE`) and shown under the planner estimate. Hotel cards and pages keep their nightly rate, now labelled "USD per room per night". To withdraw it, set `APPROVED_HOTEL_RATE_TERMS` back to `null`.

(The options below are kept for the record.)

What exists: `hotels.price` (one number, 22 to 1,800 across 105 hotels),
`hotels.price_range` (a label), `hotels.rooms`; `experiences.price` (one number,
75 to 570 across 91 experiences, labelled "Cost Price (Internal Reference)" in
Admin); the fee table `global_costs.price` with `charge_basis` (per person or
per group) and a type (daily or one-off). None of these has a currency column.
Experiences have no basis column; hotels have none either.

How they are used today: the planner adds each hotel and experience to the
estimate once per placement, whatever the party size (T02.4), and the planner
states the party the total is for. The Admin tour form adds the same numbers to
a per-person package price (hotel per night, experience once). So the same
hotel number is treated as per party in one place and per person in the other.
Hotel cards and hotel pages showed it as "$x/night" in USD; that is now hidden
because no field says USD, per room or per person. Experience prices were never
shown on the public site.

Missing fields, exactly: a currency and a basis for hotel `price`
(per room per night, per person per night, per suite), and a currency and a
basis for experience `price` (per person, per group). The fee table has the
basis but no currency.

Options for BUT:
- **A. Per-record fields.** Add `rate_currency` and `rate_basis` to hotels and
  `price_currency` and `price_basis` to experiences (a database change, then
  Admin fields), and render each record from its own fields. Most accurate and
  the most work.
- **B. One site-wide statement.** BUT approves one sentence, for example
  "hotel rates are USD per room per night; experiences are USD per group".
  It is set once in `frontend/src/lib/pricing/hotel-display.ts`
  (`APPROVED_HOTEL_RATE_TERMS`); hotel cards, hotel pages and the chat then
  show the rate with that wording. The planner maths must match the sentence
  (today it counts one hotel and one experience per placement).
- **C. No hotel or experience figures.** Hotels show their price range label
  only (today's behaviour on this branch), and the planner shows the fees plus
  "Request an itemised quote" for anything built from hotels and experiences.

## 2. Waiting on BUT

| Item | Needed from BUT |
|---|---|
| T02 prices | Expected totals for the 16 price tests, and answers to the 6 questions; approved prices and per-person/group basis |
| T03 | Named person who watches for missed notifications, and a fallback inbox |
| T04.2 | Accept the current lab speed figure, or ask for the JavaScript needed before first paint to be reduced |
| T04.3 | Acceptance of the slightly deeper brand orange |
| T05.1 | Company Google and Microsoft accounts for Search Console and Bing |
| T10.2, T06.3 | Approve (or change) the FAQ and guide corrections in `docs/faq-corrections-for-approval.md`; the chat repeats whatever the FAQ says |
| T10.1, T10.3 | Review and approve the five starting rules in Admin → Rules; who approves rule changes (BUT decided on 13 Dec that one approver is enough); how often to check against the official pages (30 days to start) |
| T05.3 | Approved page titles and descriptions |
| T06.1, T06.2 | Verified Facebook address (or removal); confirmation of the phone, WhatsApp and email shown |
| T06.4 | Approval of the placeholder chat greeting, disclosure, notice and "Send this chat to our team" wording; how long sent chat conversations are kept |
| T09.3 | Approved price, currency and basis (per person or per group) for each tour, to enter in Admin → Tours or with `npm run set:price-terms` (see "Price terms release") |
| T02.3 | Which wording to use for hotel and experience prices (options A, B, C under "Hotel and experience prices"); whether "SDF included" and "group rates available", shown beside every approved tour price, are true for each tour |
| T07.1, T07.2 | Company owner accounts and named admins for each service; who should own the GitHub organisation (today a personal account, public repository) |
| T07.3 | Supabase plan, enquiry retention period, approval for a restore demo |
| T08.1 | Staging choice, and a named editor and staff member for the handover demo |

## 3. Still to do after that

- **Retests** of the items above, on staging or the live site as agreed.
- **Enforce the content security policy** once a week of live reports is
  clean.
- **Rotate keys and remove developer access** (T07.5), last, after BUT has
  confirmed its own access to every service.
- **Written acceptance** (T08.2).
