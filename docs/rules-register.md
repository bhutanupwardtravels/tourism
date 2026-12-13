# Rules register (T10)

Updated 14 Dec 2026. Covers Admin → Site Settings → **Rules**.

## What it is

One record for each rule that visitors ask about: visa and permit, independent
travel, the guide requirement, SDF and its refund. Each rule keeps:

- the **approved wording** visitors, the FAQ and the chat should see;
- **who it applies to** (nationalities, ages, dates);
- the **official source** link, when the source was issued or last changed, and
  when and by whom it was last checked;
- optional **figures** (for example the SDF and visa amounts) as data;
- a numbered **version history** with who wrote, sent and approved each one.

The wording is not typed into the code. An FAQ item can **follow a rule**
(Admin → FAQ → "Follow a rule"). The homepage, the travel guide, tour pages,
`llms.txt` and the chat then all show the rule's live wording, so the answer
exists once. The FAQ item's own text stays as a fallback for when the rule has
nothing live.

## How a change goes live

1. **Start a draft** on the rule (copy of the live wording, or blank). Only one
   draft or waiting version can exist per rule. A draft is private.
2. **Write it**, with the source link, the date checked and who checked it. The
   preview shows how it reads as an FAQ answer. Figures named `sdf_adult_usd`,
   `sdf_child_usd` or `visa_fee_usd` are compared with the fee rows the
   estimator charges (Admin → Fee Settings), so a rule and a price cannot
   quietly disagree.
3. **Send for approval.** This needs the answer, an https source link, the date
   checked and the reviewer's name. Still private.
4. **Approve** (or **send back** with a note). On approval choose *as soon as I
   approve* or *at a set time* (Bhutan time). A set time keeps the current
   wording live until then.
5. The pages refresh at once for "now", and within about 15 minutes for a set
   time (the pages that show FAQ answers re-render every 15 minutes).

A scheduled version can be **cancelled** before it goes live; it returns to a
draft. Nothing a visitor can see changes at steps 1 to 3.

## Rolling back

Open the rule's history and press **Roll back to this** on an earlier approved
version. The old wording goes live straight away as a **new version** ("Rolled
back to version N"). Nothing is deleted, so what was live before the rollback
stays on record.

## Who can approve

Anyone with an admin sign-in can write and approve, the same as the rest of the
admin. **Decision (14 Dec 2026): one approver is enough**, so a second person is
not required and the setting is off. If that changes, set the environment
variable `RULES_REQUIRE_SECOND_APPROVER=true` in Vercel: the person who wrote or
sent a version can then no longer approve it (needs at least two admin
accounts).

## Review reminders (T10.4)

Each rule has a check interval (30 days to start; changeable per rule). The
Rules page shows how many rules are **due or overdue for a check**, and each
rule shows "Next check <date>" or "Check overdue since <date>". After comparing
a rule with the official pages, press **I checked it today, nothing changed**;
if something changed, write a new version instead (which also counts as a
check).

There is no automatic watch on the official sites. Their pages do not offer a
change feed, and a scraper would give false alarms and could break without
notice. The reminder is the manual review route. Pages to compare against:

| Page | Covers |
|---|---|
| https://bhutan.travel/visa | Visa and permit, visa fee |
| https://bhutan.travel/faqs | Independent travel, guide, SDF, children, refund |
| https://www.doi.gov.bt (Department of Immigration) and https://immi.gov.bt | Visa and entry rules |

## What is not done by this record

- It does not decide the policy or write the answers. BUT's content lead
  approves the wording. The five rules created by the database change start as
  **drafts** only, written from the official pages and listed in
  `docs/faq-corrections-for-approval.md`; none is live until BUT approves it.
- Guide pages that repeat these claims in code (`src/lib/content/guides.ts` and
  the travel-guide page) still need a release once the wording is approved.
- It does not change prices. Fees stay in Admin → Fee Settings; the record only
  warns when a figure differs.

## If something goes wrong

- **The rules page says the tables are not set up:** the database change has
  not been applied yet (`docs/pending-database-changes.md`). The site is
  unaffected; FAQ items keep their own answers.
- **A rule shows the wrong wording:** roll back to the last good version.
- **The tables cannot be read at all:** FAQ pages fall back to each item's own
  stored answer. The release can also be rolled back (`docs/backup-and-rollback.md`);
  the tables can stay, since the older release ignores them.
- **Technical:** logic is in `src/lib/rules/logic.ts`, database access in
  `src/lib/data/rules.ts`, the schema in
  `supabase/migrations/20261214000000_rules_register.sql`. The tables have row
  level security with no public policy, so drafts cannot be read with the
  public key.
