# Technical SEO check (T05.2)

Checked 12 December 2026 against the live site, https://bhutanupwardtravels.bt,
from outside (no Search Console or Bing Webmaster access yet; see T05.1). Repeat
the Search Console URL Inspection and Bing checks once company accounts own the
properties, and add their dated exports here.

## Results

| Check | Homepage | Classic Western Bhutan 7D/6N | 7 Day Mindful Explorer |
|---|---|---|---|
| HTTP status | 200 | 200 | 200 |
| Canonical | `https://bhutanupwardtravels.bt` | own URL | own URL |
| Robots meta | none (indexable) | none (indexable) | none (indexable) |
| H1 count | 1 | 1 | 1 |
| Title (length) | 70 characters | 52 | 71 |
| Meta description (length) | 158, cut with "…" | 86 | 154, cut with "…" |
| Structured data (JSON-LD, all parse) | TravelAgency, WebSite, FAQPage | TravelAgency, WebSite, TouristTrip, BreadcrumbList, FAQPage | same as Classic |
| Offer in TouristTrip | n/a | 2,425 USD | matches page |
| Social image (og:image) | site image | images.unsplash.com | i.ibb.co |
| Content in the delivered HTML | yes | yes (price, itinerary, days) | yes |

Site-wide:

- `robots.txt` allows everything except `/admin`, `/api` and `/login`, and names
  the sitemap.
- `sitemap.xml` lists 242 URLs: home, about, enquire, planner, 8 tour URLs (the
  /tours index plus 7 tours), 21 destination, 92 experience, 106 hotel and 11
  travel-guide pages. All 242 returned 200.
- `http://` redirects to `https://` with 308 (permanent). A trailing slash
  redirects to the bare URL with 308. An unknown tour returns 404.
- Day-by-day pages (`/tours/<slug>/day/<n>`) are `noindex, follow` with their
  own canonical. That is deliberate (they repeat the tour page), and they are
  correctly left out of the sitemap.
- Next.js streams page metadata (title, canonical, robots) into the body rather
  than the `<head>` on dynamic pages, for crawlers and browsers alike. Google
  reads it there; no change needed.

## Findings to act on

1. **www redirect is temporary.** `https://www.bhutanupwardtravels.bt/` answers
   307 (temporary) to the bare domain, and `http://www` takes two hops (308 to
   https://www, then 307). In Vercel → Project → Settings → Domains, set the
   www entry to redirect to `bhutanupwardtravels.bt` with **308 Permanent**.
   This is a dashboard setting, not code.
2. **Long titles.** The homepage (70) and Mindful (71) titles run past the
   roughly 60 characters Google shows, mostly because the template adds
   " | Bhutan Upward Travels". Waiting on the approved titles (T05.3).
3. **Descriptions cut mid-sentence.** Long descriptions are shortened to fit
   about 155 characters and end in "…". Approved descriptions written to that
   length would avoid it (T05.3). Classic's description is short (86).
4. **Images on outside hosts.** All 7 tours' main images, which are also the
   images shown when a tour is shared, come from outside hosts: 5 from imgbb
   (`i.ibb.co`) and 2 from Unsplash. Neither is under the company's control. If those hosts remove them, the pages and previews break. Re-upload
   them to the site's own Supabase Storage through the admin.
5. The same FAQPage markup appears on every page that shows the FAQ. That is
   valid, but Google shows FAQ results for very few sites now, so expect no
   rich result from it.
   **Fixed 12 Dec:** FAQPage markup is now only on the travel guide (the site
   FAQ) and on each guide page (its own questions). The homepage and tour
   pages still show their FAQ, without the repeated markup.
