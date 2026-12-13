-- T10: one versioned register for the visa / permit / SDF / refund / guide
-- rules, editable without code, with a draft -> approval -> timed publish ->
-- rollback flow.
--
-- Additive only: two new tables and some starting drafts. Nothing existing is
-- changed or deleted, so rolling the site back to an earlier release is safe
-- with these tables left in place.
--
-- PRIVACY: both tables have row level security on and NO policy, so the public
-- (anon) key can read nothing from them. Drafts must never be readable before
-- someone approves them. The site reads them with the service-role key only.

create table if not exists rules (
    id uuid primary key default gen_random_uuid(),
    -- Short stable name an FAQ item links to, e.g. "visa-and-permit".
    key text not null unique check (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    title text not null check (length(trim(title)) > 0),
    topic text not null default 'other'
        check (topic in ('visa', 'permit', 'sdf', 'refund', 'guide', 'travel', 'other')),
    -- How often someone should check the rule against the official pages.
    review_every_days integer not null default 30 check (review_every_days between 1 and 365),
    last_checked_on date,
    last_checked_by text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists rule_versions (
    id uuid primary key default gen_random_uuid(),
    rule_id uuid not null references rules (id) on delete cascade,
    version integer not null check (version > 0),
    -- draft: being written. pending: waiting for approval. approved: live from
    -- effective_from (or scheduled if that is in the future). rejected: sent back.
    status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected')),
    -- The approved wording shown to visitors, in the FAQ and in the chat.
    answer text not null default '',
    -- Who it applies to (nationality, age, dates).
    eligibility text not null default '',
    -- Figures worth recording as data: [{"key","label","value"}].
    facts jsonb not null default '[]'::jsonb check (jsonb_typeof(facts) = 'array'),
    source_url text,
    -- When the source itself was issued or last changed, if it says.
    issued_on date,
    -- When this version goes live; set on approval, may be in the future.
    effective_from timestamptz,
    -- When someone last checked this wording against the source, and who.
    last_verified_on date,
    reviewer text,
    change_note text not null default '',
    created_by text,
    created_at timestamptz not null default now(),
    submitted_by text,
    submitted_at timestamptz,
    approved_by text,
    approved_at timestamptz,
    review_note text,
    unique (rule_id, version),
    -- An approved version must say when it goes live, who approved it and
    -- carry wording.
    check (
        status <> 'approved'
        or (effective_from is not null and approved_at is not null and approved_by is not null and length(trim(answer)) > 0)
    )
);

create index if not exists rule_versions_rule_status_idx on rule_versions (rule_id, status);

-- At most one open (draft or pending) version per rule.
create unique index if not exists rule_versions_one_open_idx
    on rule_versions (rule_id) where status in ('draft', 'pending');

alter table rules enable row level security;
alter table rule_versions enable row level security;

-- ---------------------------------------------------------------------------
-- Starting drafts. These are PROPOSED wording taken from the Department of
-- Tourism's own pages (bhutan.travel/faqs and /visa, checked 13 Dec 2026), see
-- docs/faq-corrections-for-approval.md. They are drafts: nothing is live and no
-- FAQ item is linked until BUT's content lead approves them in Admin -> Rules.
-- Safe to run again: a rule that already exists is left alone.
-- ---------------------------------------------------------------------------

insert into rules (key, title, topic) values
    ('visa-and-permit', 'Visa and entry permit', 'visa'),
    ('independent-travel', 'Booking independently', 'travel'),
    ('guide-requirement', 'Certified guide', 'guide'),
    ('sdf-refund', 'SDF refund', 'refund'),
    ('sdf-rates', 'SDF rates by nationality and age', 'sdf')
on conflict (key) do nothing;

insert into rule_versions
    (rule_id, version, status, answer, eligibility, facts, source_url, last_verified_on, reviewer, change_note, created_by)
select r.id, 1, 'draft', d.answer, d.eligibility, d.facts::jsonb, d.source_url, date '2026-12-13',
       'Drafted from the official pages by the developer; not yet reviewed by BUT',
       'Starting draft from docs/faq-corrections-for-approval.md', 'starting draft'
  from rules r
  join (values
    ('visa-and-permit',
     'Yes. Every visitor needs a visa, except Indian nationals, who need an entry permit instead. Bangladeshi and Maldivian nationals also need a visa and can arrange it before travelling or on arrival. You can apply yourself on the Government of Bhutan''s online portal (immi.gov.bt), or we can apply for you as part of your trip. The Department of Immigration decides every application, so we cannot guarantee approval. The visa fee is US$40 per person, children included, and the Sustainable Development Fee is paid with the application.',
     'All nationalities. Indian nationals: permit. Bangladeshi and Maldivian nationals: visa, in advance or on arrival.',
     '[{"key":"visa_fee_usd","label":"Visa fee per person (USD, one-off)","value":"40"}]',
     'https://bhutan.travel/visa'),
    ('independent-travel',
     'Yes. Since September 2022 visitors may book every part of their trip themselves. A guide certified by the Department of Tourism must still be with you at all times, and the Sustainable Development Fee still applies. Many visitors prefer an operator such as Bhutan Upward Travels to arrange the guide, driver, hotels, visa and fee in one priced itinerary.',
     'All visitors.',
     '[]',
     'https://bhutan.travel/faqs'),
    ('guide-requirement',
     'Yes. A guide certified by the Department of Tourism must accompany every visitor at all times in Bhutan, including inside monuments and dzongs. A guide is included in all of our packages.',
     'All visitors, including those who arrive by land.',
     '[]',
     'https://bhutan.travel/faqs'),
    ('sdf-refund',
     'The government refunds the Sustainable Development Fee for nights you do not spend in Bhutan if you cancel or shorten your trip. The request is made through the official visa portal, bank charges are deducted, and the refund is processed after you leave. The visa fee and our own charges are separate, and we cannot promise any refund.',
     'Visitors who pay the SDF and cancel or shorten a trip.',
     '[]',
     'https://bhutan.travel/faqs'),
    ('sdf-rates',
     'The rate depends on nationality, age and travel dates. Adults pay US$100 per night; children from 6 up to 11 pay US$50 and under 6 pay nothing, so a 12-year-old pays the adult rate. Indian nationals pay a separate rate in rupees, and Bangladeshi and Maldivian nationals have their own arrangements. Tell us your nationality and dates and we will send an itemised quote.',
     'By nationality and age at the time of travel.',
     '[{"key":"sdf_adult_usd","label":"Adult SDF per night (USD)","value":"100"},{"key":"sdf_child_usd","label":"Child 6 to 11 SDF per night (USD)","value":"50"}]',
     'https://bhutan.travel/faqs')
  ) as d (rule_key, answer, eligibility, facts, source_url) on d.rule_key = r.key
 where not exists (select 1 from rule_versions v where v.rule_id = r.id);
