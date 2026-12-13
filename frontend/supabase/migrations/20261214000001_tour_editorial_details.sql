-- T05 and T09: optional company-approved metadata and tour details.
alter table public.tours
    add column if not exists route_summary text,
    add column if not exists hotel_status text,
    add column if not exists seo_title text,
    add column if not exists seo_description text;
