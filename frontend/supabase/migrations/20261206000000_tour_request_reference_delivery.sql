-- T03: enquiry reference, safe retry and email delivery tracking.
--
-- reference      Human-readable id shown to the traveller and staff (e.g. BUT-261204-7KQ3),
--                printed on the confirmation screen and in both emails.
-- submission_id  Random id generated once per form in the browser. A retried or
--                double-clicked submit carries the same id, so it resolves to the
--                existing request instead of creating a duplicate.
-- *_email_id     Resend message ids, so delivery webhooks can be matched back to the request.
-- *_email_status sent | failed | skipped | delivered | delayed | bounced | complained
-- email_error    Last send error, for the admin panel. Never contains message content.
--
-- Additive only: existing rows keep NULLs and continue to work.

alter table tour_requests
    add column if not exists reference text,
    add column if not exists submission_id uuid,
    add column if not exists customer_email_id text,
    add column if not exists customer_email_status text,
    add column if not exists operator_email_id text,
    add column if not exists operator_email_status text,
    add column if not exists email_error text;

-- NULLs are distinct in a unique index, so legacy rows without these values are fine.
create unique index if not exists tour_requests_reference_key on tour_requests (reference);
create unique index if not exists tour_requests_submission_id_key on tour_requests (submission_id);
create index if not exists tour_requests_customer_email_id_idx on tour_requests (customer_email_id);
create index if not exists tour_requests_operator_email_id_idx on tour_requests (operator_email_id);
