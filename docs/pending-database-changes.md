# Pending database changes

Updated 13 Dec 2026.

**Nothing is waiting.** Every change below has been applied to the production
database. This page stays as the record and as the checklist for the next
change.

## Applied 13 Dec 2026 (evening): manual-quote flag (T02.5)

File: `frontend/supabase/migrations/20261214000002_tour_request_manual_quote.sql`,
run whole in the Supabase SQL Editor of project `pcncvchytbcwcedihlnf` with BUT's
yes. It reported "Success. No rows returned." No full export was taken first,
because it only adds one nullable column and an index and touches no existing
data.

Checked afterwards: `tour_requests.manual_quote_reason` exists, type text,
nullable. Existing rows keep NULL. The release that uses it is merged to main.

To undo (manual-quote flag):

```sql
drop index if exists tour_requests_manual_quote_idx;
alter table tour_requests drop column if exists manual_quote_reason;
```

## Applied 13 Dec 2026 (afternoon): tour details and search copy (T05.3, T09.1)

File: `frontend/supabase/migrations/20261214000001_tour_editorial_details.sql`,
run whole in the Supabase SQL Editor of project `pcncvchytbcwcedihlnf` with
BUT's yes. It reported "Success. No rows returned." No full export was taken
first, because it only adds four empty columns and changes nothing existing.

What it did: added `route_summary`, `hotel_status`, `seo_title` and
`seo_description` to `tours`. Checked afterwards: all four columns exist. The
live site does not use them yet (the code that reads them is on the branch
`feat/t09-tour-details-estimator-rules`, not released).

To undo (tour details):

```sql
alter table public.tours
    drop column if exists route_summary,
    drop column if exists hotel_status,
    drop column if exists seo_title,
    drop column if exists seo_description;
```

## Applied 13 Dec 2026: rules register (T10)

File: `frontend/supabase/migrations/20261214000000_rules_register.sql`, run
whole in the Supabase SQL Editor of project `pcncvchytbcwcedihlnf` with BUT's
yes. It reported "Success. No rows returned." No full export was taken first,
because the change only adds two new tables and five rows and touches nothing
existing.

What it did: created `rules` and `rule_versions` with row level security on and
**no public policy** (drafts stay private), and added five starting rules (visa
and permit, independent travel, guide requirement, SDF refund, SDF rates), each
with a version 1 **draft** written from the official pages. Nothing is live
until BUT approves it in Admin → Rules.

Checked afterwards: 5 rules, 5 versions, all drafts, none approved; row level
security true on both tables; no policies; the public (anon) key reads zero
rows from either table; the public pages still load.

To undo (nothing else depends on the tables):

```sql
drop table if exists rule_versions;
drop table if exists rules;
```

## Applied 13 Dec 2026 (later): age bands and children's visa fee (T02.4)

Run in the Supabase SQL Editor of project `pcncvchytbcwcedihlnf`, pasted whole
from `frontend/supabase/migrations/20261213000000_official_age_bands_and_child_visa_fee.sql`.
It reported "Success. No rows returned."

What it did: renamed the two child SDF rows from "(6-12)" to "(6-11)" and added
two visa-fee rows ("Visa Processing (Child 6-11)" and "Visa Processing (Under
6)", each USD 40, copied from the adult row). Checked afterwards: the cost
table lists 8 rows, as expected, with the same prices as before.

Why: the Department of Tourism's FAQ defines the child rate as "aged between 6
years and who have not yet turned 12", and its visa page says all visitors need
a visa with a one-off US$40 fee. Quotes for parties with children now include
the visa fee for each child.

Before-state of the six rows (kept for rollback): Guide Fee 45, SDF Adult
(Indian) 14, SDF Adult (International) 100, SDF Child (6-12) 50, SDF Child
(6-12) (Indian) 7, Visa Processing 40.

To undo (not normally needed), run in the SQL Editor:

```sql
update global_costs set title = 'SDF - Child (6-12)' where title = 'SDF - Child (6-11)';
update global_costs set title = 'SDF - Child (6-12) (Indian)' where title = 'SDF - Child (6-11) (Indian)';
delete from global_costs where title in ('Visa Processing (Child 6-11)', 'Visa Processing (Under 6)');
```

A change to the adult visa price must be repeated on the two child visa rows in
Admin → Settings.

## Applied 13 Dec 2026

Both were run in the Supabase SQL Editor of project `pcncvchytbcwcedihlnf`,
in this order, each pasted whole from the repository. Each reported "Success.
No rows returned".

| Order | File (in `frontend/supabase/migrations/`) | What it added | What it switched on |
|---|---|---|---|
| 1 | `20261212000000_tour_request_chat_transcript.sql` | `tour_requests.chat_transcript`, an empty field | A chat sent with "Send this chat to our team" is stored as its own conversation and shown to staff as one (T06.4) |
| 2 | `20261212000001_tour_price_terms.sql` | `tours.price_currency` and `tours.price_basis`, both empty, each with a check rule | "Price currency" and "Price basis" in Admin → Tours can be saved (T09.3) |

Both only added empty fields; no existing row changed. Checked afterwards:

- The query below listed all three fields, and both check rules
  (`tours_price_currency_check`, `tours_price_basis_check`) exist.
- https://bhutanupwardtravels.bt/tours looked as before: every tour still says
  "USD per person", because no editor has set the new fields yet.

Not yet checked: saving the new price fields from the admin form, and a real
chat being sent to staff (both need a live save, so they wait for an agreed
test).

Note: the Supabase dashboard showed the project on the Free plan with "Last
backup: No backups". See `docs/backup-and-rollback.md`; take a manual export
before the next change.

## How to apply a future change

1. Take a backup first (`docs/backup-and-rollback.md`).
2. Sign in to Supabase with **Continue with GitHub**, using the company GitHub
   account (see the service access guide), and open the project
   `pcncvchytbcwcedihlnf`.
3. Go to **SQL Editor → New query**.
4. Open the migration file in the code repository on GitHub
   (`bhutanupwardtravels/tourism`, folder `frontend/supabase/migrations/`),
   copy its whole contents, paste them into the editor and click **Run**. It
   should say "Success. No rows returned".
5. Run several files one at a time, in filename order. Don't paste SQL from
   any other source.
6. List the change on this page, then move it to an "Applied" section with
   the date once it has run.

## How to check the 13 Dec changes

In a new query, run:

```sql
select table_name, column_name
from information_schema.columns
where (table_name = 'tour_requests' and column_name = 'chat_transcript')
   or (table_name = 'tours' and column_name in ('price_currency', 'price_basis'))
order by table_name, column_name;
```

It should list three rows:

| table_name | column_name |
|---|---|
| tour_requests | chat_transcript |
| tours | price_basis |
| tours | price_currency |

## If something goes wrong

- **An error when running a file:** stop, don't run the next file, and send
  the developer the error text (no passwords or keys).
- **To undo** (not normally needed; the site works with or without these
  fields), a developer can drop the added fields. Follow
  `docs/backup-and-rollback.md` first.
