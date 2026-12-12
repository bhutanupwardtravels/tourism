-- T06.4: "Send this chat to our team" from the website chat.
--
-- chat_transcript  The chat conversation the visitor chose to send with their
--                  enquiry, as a JSON array of { role: "user" | "model", content }.
--                  Validated and capped server-side (max 20 messages, 2,000
--                  characters each). NULL for enquiries from every other form.
--
-- Additive only: existing rows keep NULL. Until this runs, the site still saves
-- chat enquiries and folds the transcript into the message instead.

alter table tour_requests
    add column if not exists chat_transcript jsonb;
