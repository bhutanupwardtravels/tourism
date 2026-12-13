# Price test cases (T02.4)

Prepared 13 Dec 2026. Rules approved the same day.

> **Status: the rules below are APPROVED by Tenzin on behalf of Bhutan Upward
> Travels (BUT), 13 Dec 2026.** They are implemented on the unreleased branch
> `feat/t02-estimator-approved-rules` and are **not live**: nothing here is on
> the website, in the fee rows or in the database until that branch is released.
> Two questions are still open: Q3 (what a hotel or experience price means) and
> Q4 (Indian rates shown in rupees). Cases that depend on them are marked OPEN
> and their expected values are provisional. The tracker sheet "Price tests"
> column I is still for BUT to mark.

## 1. What was done

- 46 named cases: the 16 from the tracker sheet (same ids), 23 added earlier,
  and 7 added for the approved rules (D3, DC5, P3, P4, M3, M4, M5).
- Each case runs through the site's real pricing function (`priceTrip` in
  `frontend/src/lib/pricing/quote.ts`) with the live fee rows. That is the same
  function the trip builder calls for its estimate and `submitTourRequest` calls
  for the figures it stores, so the screen, the stored enquiry and the emails
  cannot disagree.
- The expected figure for each case is worked out separately from the official
  numbers and the approved rules (function `expected()` in
  `frontend/scripts/price-cases.ts`, which does not call the site's code).
- The harness also renders the customer and staff emails from the figures the
  server would store, and checks each shows the expected total and the
  discount line (92 emails, all correct).
- Result on 13 Dec 2026, live fee rows: **37 MATCH, 9 OPEN, 0 MISMATCH.** The 9
  OPEN cases agree with their expected value but depend on Q3 or Q4, which BUT
  has not answered: N1, N5, N6 (Q4), O1, O2, OC1 to OC4 (Q3). P1 uses the sample
  hotel line, but its approved value (USD 2,673) is a decision about the
  discount only, so it counts as MATCH.

Status meaning:

| Status | Meaning |
|---|---|
| MATCH | The site's figure equals the approved expected value. |
| OPEN | Equal, but the case depends on Q3 or Q4, which are not answered, so the expected value is provisional. |
| MISMATCH | They differ. A failure: `npm run test:pricing` exits with an error. None today. |

## 2. How the site prices a trip (plain language)

- **Fee rows** come from Admin → Fee Settings (table `global_costs`). Live on
  13 Dec 2026: Guide USD 45 per group per night; SDF adult USD 100, child 6 to
  11 USD 50, Indian adult USD 14, Indian child USD 7, all per person per
  night; visa USD 40 once per person for adults, children 6 to 11 and under 6
  (international only). The harness checks the live rows against the figures
  the expected values use and prints "RATE DRIFT" if an editor changes one.
- **Nights follow the travel dates (Q2).** Nights charged = arrival date to
  departure date. The days built in the itinerary decide only which hotels and
  experiences are added. Only when there are no valid dates (the builder always
  has them; this is the server's fallback) are nights the days built minus one.
  The guide fee is per night too (Q7): 5 days is 4 nights is USD 180.
- **Age bands (Q1).** The code stores counts, not ages or birth dates. The
  band is whatever the traveller typed. The rule is: **count each traveller by
  their age on the arrival date** (infant under 6, child 6 to 11, adult 12+),
  for the whole trip. The planner's first step and the package and enquiry
  forms now say "Count each traveller by their age on the day you arrive."
  **The site does not verify ages.** If someone counts a child wrongly the
  quote is wrong by the difference (USD 300 for a child who turns 12 mid-trip
  and is typed as an adult). Staff should check ages when they confirm the quote.
- **Nationality**: one country prices the whole party. Only `IN` gets the Indian
  rows. Mixed groups, Bangladeshi, Maldivian and "no nationality" go to a
  manual quote (Q5, Q10). Everyone else (UK, US, Japan and so on) is priced as
  international.
- **Zero nights (Q9).** A trip with no night in it (same-day arrival and
  departure, or a one-day itinerary with no dates) goes to a manual quote with
  the reason `zero_nights`. Two days is one night and is priced (M2). Today the
  planner and the server still refuse same-day dates ("at least one day after
  arrival"), so a traveller cannot reach this case from the planner; it applies
  when dates are missing and one day is built, and in the harness. Whether to
  let same-day dates through the form is a human decision (section 6).
- **Hotels and experiences** are added once per placement on the itinerary,
  whatever the party size or number of rooms (Q3, not answered). Occupancy is
  not modelled (OC1 to OC4).
- **Discount (Q8).** A coupon or loyalty percentage applies **only to our own
  charges**: guide fee, hotels, experiences and any other non-government line.
  It does **not** apply to the SDF or the visa fee. The builder (Subtotal /
  Discount / Total), the server re-quote, the stored enquiry, both emails and
  the admin Quote at Submission all show the same figures. Rounded to whole
  dollars. A fee row counts as government if its title contains "SDF",
  "Sustainable Development" or "Visa" (the table has no category column and no
  migration was made); the harness lists any live row that classifies unexpectedly.
- The server (`submitTourRequest`) calls the same `priceTrip` with its own copy
  of the fee rows and catalogue, so the stored figure equals what the builder
  showed.

## 3. Official sources used (all retrieved 13 Dec 2026)

| Rule | Source | What it says |
|---|---|---|
| SDF for adults from countries other than India: USD 100 per night | https://bhutan.travel/faqs ; Department of Tourism press release, Thimphu, 1 Nov 2026 (https://a.storyblok.com/f/171618/x/2be308eb0d/press-release_-department-of-tourism.pdf) | The 50% waiver on the USD 200 SDF is extended to 31 Dec 2029, so the rate stays USD 100 per person per night. |
| Child band | https://bhutan.travel/faqs | USD 50 per night for children "aged between 6 years and who have not yet turned 12". Children who have not yet turned 6 pay no SDF. So 5 is free, 6 and 11 are child, 12 is adult. |
| Indian nationals | https://bhutan.travel/faqs | Nu. or INR 1,200 per person per night; children 6 to under 12 pay 600; under 6 pay nothing. Entry is by permit with a valid Indian passport or voter ID. |
| Bangladeshi nationals | https://bhutan.travel/faqs | USD 15 or Nu. 1,200 per person per day, for "the first 15,000 guests". Nothing is said about what applies after the quota or when it is reached. |
| Maldivian nationals | https://bhutan.travel/faqs | No rate given. |
| Per-night basis and refund | https://bhutan.travel/faqs | All SDF rates are charged per night; the SDF is refunded for nights not spent in Bhutan when a trip is shortened or cancelled. |
| Visa fee USD 40 | https://bhutan.travel/visa | One-off, non-refundable application fee of US$40, paid per applicant. Indian nationals need a permit, not a visa, and pay no fee in advance. |
| Everyone needs a visa, Indians a permit; Bangladeshi and Maldivian nationals can get a visa on arrival | https://www.immi.gov.bt (Department of Immigration FAQ) | Confirms the visa/permit split. States no fee amounts and no child exemption. |
| A guide is mandatory | https://bhutan.travel/faqs | "It is mandatory to be accompanied by a guide at all times in Bhutan." The USD 45 guide price is BUT's own, not official. |

**Not stated by any official page we could reach**, so we do not guess:

- Whether children (6 to 11 or under 6) pay the USD 40 visa fee. bhutan.travel/visa
  says "each traveller" pays and that children get reduced SDF; secondary sites
  disagree (one airline site and one agency say the fee still applies under 6;
  one visa agency's wording points the other way). Not verified officially.
- Which date an age is taken on (booking, arrival, departure or each night).
  Neither bhutan.travel/faqs nor the immigration pages say. BUT decided it
  itself (Q1 below). Asking the Department of Tourism for a written answer is
  still worth doing.
- A USD figure for the Indian rate (the official rate is in rupees).
- The Maldivian rate, and the Bangladeshi rate after the first 15,000 guests.
- Pages that did not load: https://www.tourism.gov.bt (timed out) and the
  Department of Immigration SDF-waiver SOP PDF (timed out). The facts above rest on
  the pages that did load.

## 4. Results

Fee rows: live `global_costs` rows read on 13 Dec 2026. Hotel (USD 150 per
placement) and experience (USD 80) prices are SAMPLE figures, not catalogue
prices. "Nights" is what the code charged. EXPECTED totals are the approved
values, except those marked provisional.

> tsx scripts/price-cases.ts --md

| ID | Case | Party · nationality | Dates; days built | Nights | SDF adult | SDF child | Visa | Guide | Hotels | Exp. | Subtotal | Discount | ACTUAL total | EXPECTED total | Status | Open |
| A1 | 1 international adult, 5 days / 4 nights | 1 adult · US | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $620 | MATCH | - |
| A2 | 1 international adult, 7 days / 6 nights | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 600 | 0 | 40 | 270 | 0 | 0 | 910 | 0 | $910 | $910 | MATCH | - |
| A3 | Child aged 5 (under 6, no SDF) | 2 adults + 1 under 6 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 0 | 120 | 270 | 0 | 0 | 1,590 | 0 | $1,590 | $1,590 | MATCH | - |
| A4 | Child aged 6 (child band) | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,890 | MATCH | - |
| A5 | Child aged 11 (still child band) | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,890 | MATCH | - |
| A6 | Child aged 12 (adult band) | 3 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,800 | 0 | 120 | 270 | 0 | 0 | 2,190 | 0 | $2,190 | $2,190 | MATCH | - |
| A7a | Child aged 11 on arrival, turns 12 on night 4: counted as a child | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,890 | MATCH | - |
| A7b | Same child, counted by the arrival-date rule (was: entered as adult) | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,890 | MATCH | - |
| N1 | Indian party, 4 nights | 2 adults + 1 child 6-11 · IN | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 112 | 28 | 0 | 180 | 0 | 0 | 320 | 0 | $320 | $320 (provisional, Q4) | OPEN | Q4 |
| N2 | 1 Indian + 1 US adult, lead nationality India | 2 adults · IN · mixed | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (mixed) | Manual quote (mixed) | MATCH | - |
| N3 | 1 Indian + 1 US adult, lead nationality US | 2 adults · US · mixed | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (mixed) | Manual quote (mixed) | MATCH | - |
| N4 | No nationality chosen | 1 adult · (none) | 2027-03-01 to 2027-03-07 (6 n); 7 days built | - | - | - | - | - | - | - | - | - | Manual quote (no_nationality) | Manual quote (no_nationality) | MATCH | - |
| D1 | Dates span 4 nights, 7 days built | 1 adult · US | 2027-03-01 to 2027-03-05 (4 n); 7 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $620 | MATCH | - |
| D2 | Dates span 6 nights, 5 days built | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 5 days built | 6 | 600 | 0 | 40 | 270 | 0 | 0 | 910 | 0 | $910 | $910 | MATCH | - |
| O1 | 1 adult, sample hotel all 6 nights + 3 sample experiences | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 600 | 0 | 40 | 270 | 900 | 240 | 2,050 | 0 | $2,050 | $2,050 (provisional, Q3) | OPEN | Q3 |
| O2 | 4 adults, same hotel and experiences | 4 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 2,400 | 0 | 160 | 270 | 900 | 240 | 3,970 | 0 | $3,970 | $3,970 (provisional, Q3) | OPEN | Q3 |
| B1a | Aged 5 on arrival, turns 6 on night 3: counted under 6 | 2 adults + 1 under 6 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 0 | 120 | 270 | 0 | 0 | 1,590 | 0 | $1,590 | $1,590 | MATCH | - |
| B1b | Same child, counted by the arrival-date rule (was: entered as 6-11) | 2 adults + 1 under 6 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 0 | 120 | 270 | 0 | 0 | 1,590 | 0 | $1,590 | $1,590 | MATCH | - |
| B2 | 12th birthday ON the arrival date, entered as adult | 3 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,800 | 0 | 120 | 270 | 0 | 0 | 2,190 | 0 | $2,190 | $2,190 | MATCH | - |
| B3 | 12th birthday ON the departure date, entered as child | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,890 | MATCH | - |
| G1 | Bangladeshi party | 2 adults · BD | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (unpriced_nationality) | Manual quote (unpriced_nationality) | MATCH | - |
| G2 | Maldivian party | 2 adults · MV | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (unpriced_nationality) | Manual quote (unpriced_nationality) | MATCH | - |
| G3 | Other nationality (UK), 4 nights | 2 adults · GB | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 800 | 0 | 80 | 180 | 0 | 0 | 1,060 | 0 | $1,060 | $1,060 | MATCH | - |
| G4 | Other nationality (Japan) family, 6 nights | 2 adults + 2 child 6-11 + 1 under 6 · JP | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 600 | 200 | 270 | 0 | 0 | 2,270 | 0 | $2,270 | $2,270 | MATCH | - |
| N5 | Indian adults, 6 nights | 2 adults · IN | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 168 | 0 | 0 | 270 | 0 | 0 | 438 | 0 | $438 | $438 (provisional, Q4) | OPEN | Q4 |
| N6 | Indian couple + under-6 infant, 4 nights | 2 adults + 1 under 6 · IN | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 112 | 0 | 0 | 180 | 0 | 0 | 292 | 0 | $292 | $292 (provisional, Q4) | OPEN | Q4 |
| N7 | Mixed group with a Bangladeshi member | 3 adults · BD · mixed | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (mixed) | Manual quote (mixed) | MATCH | - |
| DC1 | Same 5-day itinerary, dates moved a week later | 1 adult · US | 2027-03-08 to 2027-03-12 (4 n); 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $620 | MATCH | - |
| DC2 | Dates only (no days built), 4 nights | 1 adult · US | 2027-03-01 to 2027-03-05 (4 n); 0 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $620 | MATCH | - |
| DC3 | Dates only (no days built), changed to 6 nights | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 0 days built | 6 | 600 | 0 | 40 | 270 | 0 | 0 | 910 | 0 | $910 | $910 | MATCH | - |
| DC4 | Itinerary built for 5 days, dates then changed to 6 nights | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 5 days built | 6 | 600 | 0 | 40 | 270 | 0 | 0 | 910 | 0 | $910 | $910 | MATCH | - |
| DC5 | Days built only (no dates), 5 days | 1 adult · US | no dates; 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $620 | MATCH | - |
| D3 | Dates span 3 nights, only the starting day built | 1 adult · US | 2027-03-01 to 2027-03-04 (3 n); 1 days built | 3 | 300 | 0 | 40 | 135 | 0 | 0 | 475 | 0 | $475 | $475 | MATCH | - |
| OC1 | Single room, 1 adult, sample hotel 6 nights | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 600 | 0 | 40 | 270 | 900 | 0 | 1,810 | 0 | $1,810 | $1,810 (provisional, Q3) | OPEN | Q3 |
| OC2 | Double room, 2 adults, sample hotel 6 nights | 2 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 0 | 80 | 270 | 900 | 0 | 2,450 | 0 | $2,450 | $2,450 (provisional, Q3) | OPEN | Q3 |
| OC3 | Triple/twin, 3 adults, sample hotel 6 nights | 3 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,800 | 0 | 120 | 270 | 900 | 0 | 3,090 | 0 | $3,090 | $3,090 (provisional, Q3) | OPEN | Q3 |
| OC4 | Family room, 2 adults + 2 children, sample hotel 6 nights | 2 adults + 2 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 600 | 160 | 270 | 900 | 0 | 3,130 | 0 | $3,130 | $3,130 (provisional, Q3) | OPEN | Q3 |
| P1 | 2 adults + 1 child, 6 nights, sample hotel, 10% discount | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 900 | 0 | 2,790 | 117 | $2,673 | $2,673 | MATCH | - |
| P2 | 1 adult, 4 nights, 7% discount (rounding) | 1 adult · US | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 13 | $607 | $607 | MATCH | - |
| P3 | 2 adults + 1 child, 6 nights, 10% discount, no hotel | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 27 | $1,863 | $1,863 | MATCH | - |
| P4 | 1 adult, 4 nights, 100% discount | 1 adult · US | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 180 | $440 | $440 | MATCH | - |
| M1 | 1-day itinerary, arrive and leave the same day | 1 adult · US | 2027-03-01 to 2027-03-01 (0 n); 1 days built | - | - | - | - | - | - | - | - | - | Manual quote (zero_nights) | Manual quote (zero_nights) | MATCH | - |
| M2 | 2-day itinerary, 1 night | 1 adult · US | 2027-03-01 to 2027-03-02 (1 n); 2 days built | 1 | 100 | 0 | 40 | 45 | 0 | 0 | 185 | 0 | $185 | $185 | MATCH | - |
| M3 | Same-day dates, 4 days built | 2 adults · US | 2027-03-01 to 2027-03-01 (0 n); 4 days built | - | - | - | - | - | - | - | - | - | Manual quote (zero_nights) | Manual quote (zero_nights) | MATCH | - |
| M4 | One day built, no dates | 1 adult · US | no dates; 1 days built | - | - | - | - | - | - | - | - | - | Manual quote (zero_nights) | Manual quote (zero_nights) | MATCH | - |
| M5 | Indian party, same-day dates | 2 adults · IN | 2027-03-01 to 2027-03-01 (0 n); 1 days built | - | - | - | - | - | - | - | - | - | Manual quote (zero_nights) | Manual quote (zero_nights) | MATCH | - |

Email check: 92 emails rendered from the stored figures; each shows the expected total, and the discount line where there is one.

### Cases whose result changed with the approved rules

| Case | Before (live site) | Now | Why |
|---|---|---|---|
| A7b | USD 2,190 (child typed as adult) | USD 1,890 | Q1: the child is 11 on arrival, so counted 6 to 11. The old input was a wrong entry under the rule. The site cannot detect it. |
| B1b | USD 1,890 (child typed as 6 to 11) | USD 1,590 | Q1: aged 5 on arrival, so counted under 6. Same note. |
| D1 | USD 910 (7 days built, 6 nights) | USD 620 | Q2: dates cover 4 nights, so 4 nights are charged. |
| D2 | USD 620 | USD 910 | Q2: dates cover 6 nights. |
| DC4 | USD 620 | USD 910 | Q2: moving the dates after building changes the estimate. |
| P1 | USD 2,511 | USD 2,673 | Q8: 10% of guide 270 + hotel 900 = 117 off, not 279 off the whole 2,790. The hotel line is the sample amount (Q3 is separate). |
| P2 | USD 577 | USD 607 | Q8: 7% of the guide 180 = 12.60, rounded to 13 off. |
| M1 | USD 185 (1 night charged) | Manual quote (zero_nights) | Q9: no night spent. |

Cases added for the approved rules: D3 (dates win from the first screen),
DC5 (no dates, nights from days built), P3 (discount with no Q3 dependence:
USD 27 off, not 189), P4 (100% discount still leaves the SDF and visa fee),
M3 (same-day dates with 4 days built: dates win, so manual quote), M4 (one day,
no dates) and M5 (Indian party, same day).

Date changes with no itinerary built (DC2, DC3) follow the dates exactly. Moving
the same 5-day itinerary to other dates (DC1) does not change the price.

## 5. Decisions: approved by Tenzin on behalf of BUT, 13 Dec 2026

Approved by Tenzin on behalf of BUT, 13 Dec 2026. These are final. Cases
affected are in brackets.

1. **Q1. Which date sets a traveller's age band? Approved: age on the arrival
   date.** [A7a, A7b, B1a, B1b, B2, B3] A traveller's band is set by their age on
   the arrival date: infant under 6 (free), child 6 to 11, adult 12+, for the
   whole trip. The code stores counts, not ages, so this is help text on the
   planner's Trip Basics step and the package and enquiry forms ("Count each
   traveller by their age on the day you arrive"). **The site does not verify
   ages.** A7b and B1b were re-expressed so their inputs follow the rule.

2. **Q2. Travel dates and days built disagree. Approved: dates win.** [D1, D2,
   D3, DC4] The nights charged follow the arrival and departure dates. The
   builder, its totals and the server re-quote all agree. When the two differ the
   traveller **keeps the days they built** and the estimate **charges the nights
   in their dates**, with a notice on the details step: "Your dates cover N
   nights, but you have built M nights. Daily fees in this estimate use the N
   from your dates. Hotels and activities are the ones you added. Add or remove
   days, or change your dates, so they match." The price box also says "Daily
   fees are for N nights, from your dates." Why this and not auto-match or a
   block: nothing the traveller built is deleted or rewritten, they are never
   stuck on a screen, and a saved draft restores without surprises. The estimate
   still matches what is charged (the SDF is per night of the stay).

3. **Q3. Hotel and experience basis: NOT answered, not in this change.** [O1,
   O2, OC1 to OC4] Another piece of work handles the labels. Those cases stay
   OPEN with provisional expected values (sample prices, once per placement).

4. **Q4. Indian rates in INR: NOT answered, not in this change.** [N1, N5, N6]
   Stay OPEN. The expected values use the stored USD 14 and 7 per night.

5. **Q5. Mixed nationality stays a manual quote. Approved, no change.** [N2, N3,
   N7]

6. **Q6. Visa USD 40 for every child, including under 6. Approved, no
   change.** [A3 to A5, A7, B1, B3, G4, OC4, P1]

7. **Q7. Guide fee stays per night. Approved, no change.** USD 45 per night: 5
   days is 4 nights is 180, not 225. It is BUT's own commercial rule, not an
   official one.

8. **Q8. Discount applies only to BUT's own charges. Approved.** [P1, P2, P3,
   P4] Guide fee, hotels, experiences and other BUT lines are discounted. The
   SDF and the visa fee are not. P1 is now USD 2,673 instead of 2,511.

9. **Q9. Zero-night stays go to a manual quote. Approved.** [M1, M3, M4, M5] The
   reason is stored in `manual_quote_reason` (the existing text column; no
   migration) and labelled "Arrival and departure on the same day (no night in
   Bhutan)" in Admin. The one-night minimum for 2-day itineraries stays (M2).

10. **Q10. Bangladeshi and Maldivian nationals stay a manual quote. Approved, no
    change.** [G1, G2]

Also approved: the nine MATCH values (A1 620, A2 910, A6 2,190, N4 manual quote,
G3 1,060, DC1 620, DC2 620, DC3 910, M2 185).

Also worth knowing (no decision needed): Indian travellers are not charged a
visa fee, which matches the official "permit, no fee in advance" wording. A
country code in lower case would not match "IN" in `computeFees` (the check is
exact) though `manualQuoteReason` upper-cases it; the country picker always
sends upper case, so this cannot happen from the site today and no change was
made.

## 6. Still open, and things for a person to decide

- **Q3** (what a hotel or experience price means, how rooms are priced) and
  **Q4** (Indian rates in INR). Unanswered; the cases above that depend on them
  are OPEN.
- **Package price discount.** The package form (`tour-request-form.tsx`) still
  shows a struck-through discounted headline "Price from" figure with the
  discount taken off the whole package price. That price says "SDF incl." and
  cannot be split into SDF and our own charges, so it overstates the discount
  under Q8. The server stores only the percentage for package enquiries, so
  there is no stored mismatch. Options: stop showing a discounted package
  figure, or say "discount applies to our own charges".
- **Same-day dates.** The planner and the server still require departure at
  least one day after arrival, so Q9 cannot be reached from the planner today.
  Allowing same-day dates would send those travellers to a manual quote.
- **Old enquiries.** Enquiries sent before this change were discounted on the
  whole subtotal. They keep their stored figures. Admin and the emails
  recognise them and word the discount line accordingly.
- **Fee row titles.** The government/own split reads the title ("SDF",
  "Sustainable Development", "Visa"). A new fee row for a government charge
  without one of those words would be discounted. The harness treats every live
  row except the guide as a government fee, so it fails (on purpose) when a new
  own-charge fee row is added; update `classificationProblems()` then.
- **Age checks.** Staff should confirm ages when they confirm the quote.

## 7. How to re-run

From `frontend/` (needs `.env.local` with the Supabase URL and service key; the
harness only reads the fee rows and writes nothing):

```
npm run test:pricing                          # every case, live fee rows
npm run test:pricing -- --case A7             # only ids starting with A7
npm run test:pricing -- --md                  # markdown table for this document
npm run test:pricing -- --documented-rates    # no database; fee rows as documented on 13 Dec 2026
```

It exits with an error if any case is a MISMATCH, a fee row is classified
unexpectedly, or an email shows a different figure. The cases are the `CASES`
list in `frontend/scripts/price-cases.ts`; the expected values come from
`expected()` in the same file, written from the official figures and the
approved rules. If a fee is edited in Admin → Fee Settings, the harness prints
a "RATE DRIFT" line naming the row. When BUT answers Q3 or Q4, update the
matching rule in `expected()` and remove the `open` tag from those cases.

## 8. What was not verified

- The official sources above are the pages that loaded on 13 Dec 2026; their
  wording can change. The Rules register (Admin → Rules) is the place that
  tracks that.
- The hotel and experience prices are samples, not catalogue prices.
- Real catalogue items were not priced, and no live enquiry was submitted.
- The Bangladeshi quota status and any Maldivian rate were not found.
- The Admin "Quote at Submission" box and the planner screens were checked by
  reading the code and by loading the first planner step in a browser, not by
  sending an enquiry.
- Nothing was written to production: the only database call is a select on
  `global_costs`.
