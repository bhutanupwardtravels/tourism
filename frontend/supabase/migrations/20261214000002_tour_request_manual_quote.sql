-- T02.5: flag enquiries that need a manual quote.
--
-- manual_quote_reason  Why no estimate was shown and none was computed:
--                      'mixed' (more than one nationality), 'unpriced_nationality'
--                      or 'no_nationality'. NULL for every enquiry that was priced
--                      or that is not a bespoke itinerary.
--
-- Additive only: existing rows keep NULL. Until this runs, the site still saves
-- the enquiry and keeps the "[Manual quote needed: ...]" note at the top of the
-- message, so no enquiry is lost.

alter table tour_requests
    add column if not exists manual_quote_reason text;

create index if not exists tour_requests_manual_quote_idx
    on tour_requests (created_at desc)
    where manual_quote_reason is not null;
