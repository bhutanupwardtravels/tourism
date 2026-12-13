# FAQ and guide wording that disagrees with the official pages

**Status: draft for BUT's content lead. Nothing here has been published.**

Checked 13 Dec 2026 against the Department of Tourism's own pages:
<https://bhutan.travel/faqs> and <https://bhutan.travel/visa>. The client
letter says BUT's content lead supplies the approved copy, so these are
proposals with the source next to each one. Once approved, the FAQ items are
changed in Admin → FAQ (no release needed). The guide pages are in code and
need a release.

The same wording is what the chat answers from, so it fixes the chat too
(`npm run test:chat` questions 1, 4 and 5, which fail today for this reason).

## 1. Wording that is wrong against the official pages

### 1.1 "Do I need a visa to visit Bhutan?"

Where: Admin → FAQ (and the default in `src/lib/content/bhutan-faq.ts`); shown
on the homepage and the travel guide.

Now says: all foreign tourists except Indian, Bangladeshi and Maldivian
nationals need a visa; it must be arranged through a licensed operator; "you
cannot apply for a Bhutan tourist visa directly on your own".

Official pages say:

- Everyone except Indian nationals needs a visa. Indian nationals need a
  permit instead.
- Bangladeshi and Maldivian nationals do need a visa, and can apply before
  travel or on arrival.
- Visitors can apply themselves online (<https://immi.gov.bt>); a tour
  operator or hotel may also apply on their behalf.
- The visa fee is US$40, charged once per application, with no age exemption.

Proposed wording:

> Yes. Every visitor needs a visa, except Indian nationals, who need an entry
> permit instead. Bangladeshi and Maldivian nationals also need a visa and
> can arrange it before travelling or on arrival. You can apply yourself on
> the Government of Bhutan's online portal (immi.gov.bt), or we can apply for
> you as part of your trip. The Department of Immigration decides every
> application, so we cannot guarantee approval. The visa fee is US$40 per
> person, children included, and the Sustainable Development Fee is paid with
> the application.

### 1.2 "Can I travel to Bhutan independently, without a tour operator?"

Where: Admin → FAQ and the default in `bhutan-faq.ts`.

Now says: "No, independent tourism is not possible in Bhutan".

Official page says: since the reopening on 23 September 2022 visitors can book
every part of the journey independently. A guide certified by the Department
of Tourism is still mandatory at all times.

Proposed wording:

> Yes. Since September 2022 visitors may book every part of their trip
> themselves. A guide certified by the Department of Tourism must still be
> with you at all times, and the Sustainable Development Fee still applies.
> Many visitors prefer an operator such as Bhutan Upward Travels to arrange
> the guide, driver, hotels, visa and fee in one priced itinerary.

### 1.3 "Do I need a licensed guide to travel in Bhutan?"

Now says: a licensed guide, "arranged through an authorized tour operator",
accompanying you "at all sites outside Paro and Thimphu town centers".

Official page says: a guide certified by the Department of Tourism must be with
visitors at all times, including inside monuments and dzongs, and for
visitors who cross by land and travel beyond the border towns. No route permit
is needed while accompanied by a certified guide.

Proposed wording:

> Yes. A guide certified by the Department of Tourism must accompany every
> visitor at all times in Bhutan, including inside monuments and dzongs. A
> guide is included in all of our packages.

### 1.4 Guide pages in code (need a release once the wording is approved)

| File | Claim to change |
|---|---|
| `src/app/(website)/bhutan-travel-guide/page.tsx` (line 40) | "every international tourist travels with a licensed local operator … books a guide and visa as part of one package" |
| `src/lib/content/guides.ts` (line 93) | "Most visitors cannot apply for a Bhutan tourist visa on their own" |
| `src/lib/content/guides.ts` (line 130) | "Generally no. Tourist visas are arranged through a licensed Bhutanese tour operator" |
| `src/lib/content/guides.ts` (line 335) | "Every foreign visitor must book through a licensed Bhutanese tour operator" |

## 2. Answers the letter's examples expect, which the FAQ does not have yet

### 2.1 Can I get my SDF back if I shorten my trip?

Official page: the SDF is refunded for nights not spent in Bhutan when a trip
is cancelled or shortened. The request goes through the official visa portal,
bank charges are deducted and the refund is processed after the visitor
leaves Bhutan.

> The government refunds the Sustainable Development Fee for nights you do not
> spend in Bhutan if you cancel or shorten your trip. The request is made
> through the official visa portal, bank charges are deducted, and the refund
> is processed after you leave. The visa fee and our own charges are separate,
> and we cannot promise any refund.

BUT to confirm: its own cancellation terms, for the last sentence.

### 2.2 Who pays which SDF rate?

Official pages:

- US$100 per person per night for adults from all countries except India
  (the 50% waiver is extended to December 2029).
- Children aged 6 up to (not including) 12: US$50 per night. Under 6: no SDF.
  A 12-year-old pays the adult rate.
- Indian nationals: Nu. or INR 1,200 per person per night; children 6 to under
  12: 600.
- Bangladeshi nationals: the first 15,000 Bangladeshi guests (in addition to
  India) pay US$15 or Nu. 1,200 per person per night. The page does not say
  what happens after the quota, or when it is reached.
- Maldivian nationals: no rate is given.

Proposed wording for the nationality and age question:

> The rate depends on nationality, age and travel dates. Adults pay US$100 per
> night; children from 6 up to 11 pay US$50 and under 6 pay nothing, so a
> 12-year-old pays the adult rate. Indian nationals pay a separate rate in
> rupees, and Bangladeshi and Maldivian nationals have their own
> arrangements. Tell us your nationality and dates and we will send an
> itemised quote.

## 3. Cannot be checked against an official page (BUT to confirm or remove)

- "Bhutan tour packages typically range from US$250 to US$2,000 per person per
  night" and "A standard 5-day guided tour … commonly runs around
  US$1,500–1,700 per person" (FAQ "How much does a Bhutan tour package cost?").
  These are BUT's own price claims. The letter says BUT supplies prices.
- "Book 2–4 months ahead" and "only two airlines serve Paro" (FAQ "How far in
  advance…"). Check these are current.

## 4. What this changes in the estimator

Nothing is needed in code for the planner: the rates there already follow
section 2.2. Bangladeshi and Maldivian nationals go to a manual quote because
the Bangladeshi rate depends on a quota and no Maldivian rate is published.
If BUT wants Bangladeshi travellers priced automatically, BUT decides the rate
to use and what to do once the quota is used up.
