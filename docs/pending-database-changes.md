# Pending database changes

Updated 12 Dec 2026. For whoever can sign in to the company Supabase project.
It takes about five minutes, needs no developer, and doesn't touch any existing
data.

## What is waiting

Two changes are in the code and live on the site, but not yet applied to the
production database. The site works without them; each one only switches on
a feature that is already built.

| Order | File (in `frontend/supabase/migrations/`) | What it adds | What it switches on | Until it runs |
|---|---|---|---|---|
| 1 | `20261212000000_tour_request_chat_transcript.sql` | `tour_requests.chat_transcript`, an empty field | A chat sent with "Send this chat to our team" is stored as its own conversation and shown to staff as one (T06.4) | The conversation is added to the enquiry's message instead. Nothing is lost. |
| 2 | `20261212000001_tour_price_terms.sql` | `tours.price_currency` and `tours.price_basis`, both empty | "Price currency" and "Price basis" in Admin → Tours can be saved (T09.3) | Tours save as before; choosing a currency shows a message saying this change is needed |

Both only **add** empty fields. They don't change or delete any existing row,
and every tour keeps showing "USD per person" until an editor sets its values.
Both are safe to run twice.

## How to apply them

1. Sign in to Supabase with **Continue with GitHub**, using the company GitHub
   account (see the service access guide), and open the project
   `pcncvchytbcwcedihlnf`.
2. Go to **SQL Editor → New query**.
3. Open file 1 from the list above in the code repository on GitHub
   (`bhutanupwardtravels/tourism`, folder `frontend/supabase/migrations/`),
   copy its whole contents, paste them into the editor and click **Run**. It
   should say "Success. No rows returned".
4. Start another new query and do the same with file 2.

Run them in that order. Don't paste SQL from any other source.

## How to check it worked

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

Then open https://bhutanupwardtravels.bt/tours: the tour cards should look
exactly as before ("From $… USD per person · SDF incl.").

Please tell the developer once this is done, so the corrections tracker can
be updated.

## If something goes wrong

- **An error when running a file:** stop, don't try the other file, and send
  the developer the error text (no passwords or keys).
- **To undo** (not normally needed; the site works either way), a developer
  can drop the added fields. Follow `docs/backup-and-rollback.md` first.
