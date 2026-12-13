# Price test cases (T02.4)

Prepared 13 Dec 2026 for the owner's approval on Bhutan Upward Travels' behalf.

> **Status: PROPOSED, NOT APPROVED.** Every "proposed" figure below is our
> reading of the official pages plus our recommended answer to each open
> question. None has been approved by Bhutan Upward Travels (BUT). The tracker
> sheet "Price tests" column I stays empty until BUT says yes or no. Nothing in
> this document changed the website, the fee rows or the database.

## 1. What was done

- 39 named cases (the 16 from the tracker sheet, same ids, plus 23 new ones)
  were run through the site's real pricing functions
  (`frontend/src/lib/pricing/quote.ts`, the same code the builder and
  `submitTourRequest` use) with the live fee rows.
- All 16 sheet cases reproduce the sheet's "Actual result" to the dollar.
- The proposed figure for each case was worked out separately from the
  official numbers (not by calling the site's code again), then compared.
- Result: **9 MATCH, 0 MISMATCH, 30 NEEDS-DECISION.** No case is a clear code
  bug against an official source, so no code was changed. Six cases
  differ from the proposal today (A7b, B1b, D1, D2, DC4, M1) and every one of
  them turns on a policy question, not on arithmetic.

Status meaning:

| Status | Meaning |
|---|---|
| MATCH | The site's figure equals the proposal and no open question can change it. |
| MISMATCH | They differ and no open question explains it (a code problem). None found. |
| NEEDS-DECISION | An open question (Q1 to Q10 below) can change the figure. The "Same?" column says whether the site and the proposal agree today. |

## 2. How the site prices a trip (plain language)

- **Fee rows** come from Admin → Fee Settings (table `global_costs`). Live on
  13 Dec 2026: Guide USD 45 per group per night; SDF adult USD 100, child 6 to
  11 USD 50, Indian adult USD 14, Indian child USD 7, all per person per
  night; visa USD 40 once per person for adults, children 6 to 11 and under 6
  (international only). The harness checks the live rows against the figures
  the proposals use and prints "RATE DRIFT" if an editor changes one.
- **Nights** are the days built in the itinerary minus one (minimum one). The
  travel dates are used only when no days are built yet. When the two disagree
  the builder shows a notice and keeps the days built (D1, D2).
- **Age bands** are three counts typed in the builder: adults (12+), children
  (6 to 11), under 6. **The site stores no birth dates or ages**, so it does
  not read any date for a birthday. The band is whatever the traveller typed:
  not per night, not at arrival. A child who turns 12 during the trip is priced
  as a child if typed as a child (A7a, USD 1,890) and as an adult if typed as an
  adult (A7b, USD 2,190): a USD 300 difference.
- **Nationality**: one country prices the whole party. Only `IN` gets the Indian
  rows. Mixed groups, Bangladeshi, Maldivian and "no nationality" go to a
  manual quote (`manualQuoteReason`) and no figure is shown or stored. Everyone
  else (UK, US, Japan and so on) is priced as international.
- **Hotels and experiences** are added once per placement on the itinerary,
  whatever the party size or number of rooms. **Occupancy (single, double,
  triple, twin, family room) is not modelled at all**: the same hotel placement
  costs the same for 1 adult or a family (OC1 to OC4).
- **Discount** is a percentage off the whole subtotal, including the government
  SDF and visa fee, rounded to whole dollars.
- The server (`submitTourRequest`) recomputes with the same function from its own
  copy of the fee rows and catalogue, so the stored figure equals what the
  builder showed.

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
  Neither bhutan.travel/faqs nor the immigration pages say.
- A USD figure for the Indian rate (the official rate is in rupees).
- The Maldivian rate, and the Bangladeshi rate after the first 15,000 guests.
- Pages that did not load: https://www.tourism.gov.bt (timed out) and the
  Department of Immigration SDF-waiver SOP PDF (timed out). The facts above rest on
  the pages that did load.

## 4. Results

Fee rows: live `global_costs` rows read on 13 Dec 2026 (the same output was produced
with the documented rows, so the live rows are the documented ones). Hotel
(USD 150 per placement) and experience (USD 80) prices are SAMPLE figures, not
catalogue prices. "Nights" is what the code charged. "Same?" says whether the
site's total equals the proposal. **PROPOSED total is not approved.**

> tsx scripts/price-cases.ts --md

Fee rows: live global_costs rows (read-only select). PROPOSED expected values are NOT approved by Bhutan Upward Travels.

| ID | Case | Party · nationality | Dates; days built | Nights | SDF adult | SDF child | Visa | Guide | Hotels | Exp. | Subtotal | Discount | ACTUAL total | PROPOSED total (not approved) | Same? | Status | Open |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A1 | 1 international adult, 5 days / 4 nights | 1 adult · US | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $620 | yes | MATCH | - |
| A2 | 1 international adult, 7 days / 6 nights | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 600 | 0 | 40 | 270 | 0 | 0 | 910 | 0 | $910 | $910 | yes | MATCH | - |
| A3 | Child aged 5 (under 6, no SDF) | 2 adults + 1 under 6 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 0 | 120 | 270 | 0 | 0 | 1,590 | 0 | $1,590 | $1,590 | yes | NEEDS-DECISION | Q6 |
| A4 | Child aged 6 (child band) | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,890 | yes | NEEDS-DECISION | Q6 |
| A5 | Child aged 11 (still child band) | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,890 | yes | NEEDS-DECISION | Q6 |
| A6 | Child aged 12 (adult band) | 3 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,800 | 0 | 120 | 270 | 0 | 0 | 2,190 | 0 | $2,190 | $2,190 | yes | MATCH | - |
| A7a | Child turns 12 during the trip, entered as child | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,890 | yes | NEEDS-DECISION | Q1, Q6 |
| A7b | Same child entered as adult | 3 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,800 | 0 | 120 | 270 | 0 | 0 | 2,190 | 0 | $2,190 | $1,890 | no | NEEDS-DECISION | Q1, Q6 |
| N1 | Indian party, 4 nights | 2 adults + 1 child 6-11 · IN | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 112 | 28 | 0 | 180 | 0 | 0 | 320 | 0 | $320 | $320 | yes | NEEDS-DECISION | Q4 |
| N2 | 1 Indian + 1 US adult, lead nationality India | 2 adults · IN · mixed | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (mixed) | Manual quote | yes | NEEDS-DECISION | Q5 |
| N3 | 1 Indian + 1 US adult, lead nationality US | 2 adults · US · mixed | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (mixed) | Manual quote | yes | NEEDS-DECISION | Q5 |
| N4 | No nationality chosen | 1 adult · (none) | 2027-03-01 to 2027-03-07 (6 n); 7 days built | - | - | - | - | - | - | - | - | - | Manual quote (no_nationality) | Manual quote | yes | MATCH | - |
| D1 | Dates span 4 nights, 7 days built | 1 adult · US | 2027-03-01 to 2027-03-05 (4 n); 7 days built | 6 | 600 | 0 | 40 | 270 | 0 | 0 | 910 | 0 | $910 | $620 | no | NEEDS-DECISION | Q2 |
| D2 | Dates span 6 nights, 5 days built | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $910 | no | NEEDS-DECISION | Q2 |
| O1 | 1 adult, sample hotel all 6 nights + 3 sample experiences | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 600 | 0 | 40 | 270 | 900 | 240 | 2,050 | 0 | $2,050 | $2,050 | yes | NEEDS-DECISION | Q3 |
| O2 | 4 adults, same hotel and experiences | 4 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 2,400 | 0 | 160 | 270 | 900 | 240 | 3,970 | 0 | $3,970 | $3,970 | yes | NEEDS-DECISION | Q3 |
| B1a | Aged 5 on arrival, turns 6 on night 3, entered under 6 | 2 adults + 1 under 6 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 0 | 120 | 270 | 0 | 0 | 1,590 | 0 | $1,590 | $1,590 | yes | NEEDS-DECISION | Q1, Q6 |
| B1b | Same child entered as 6-11 | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,590 | no | NEEDS-DECISION | Q1, Q6 |
| B2 | 12th birthday ON the arrival date, entered as adult | 3 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,800 | 0 | 120 | 270 | 0 | 0 | 2,190 | 0 | $2,190 | $2,190 | yes | NEEDS-DECISION | Q1 |
| B3 | 12th birthday ON the departure date, entered as child | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 0 | 0 | 1,890 | 0 | $1,890 | $1,890 | yes | NEEDS-DECISION | Q1, Q6 |
| G1 | Bangladeshi party | 2 adults · BD | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (unpriced_nationality) | Manual quote | yes | NEEDS-DECISION | Q10 |
| G2 | Maldivian party | 2 adults · MV | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (unpriced_nationality) | Manual quote | yes | NEEDS-DECISION | Q10 |
| G3 | Other nationality (UK), 4 nights | 2 adults · GB | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 800 | 0 | 80 | 180 | 0 | 0 | 1,060 | 0 | $1,060 | $1,060 | yes | MATCH | - |
| G4 | Other nationality (Japan) family, 6 nights | 2 adults + 2 child 6-11 + 1 under 6 · JP | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 600 | 200 | 270 | 0 | 0 | 2,270 | 0 | $2,270 | $2,270 | yes | NEEDS-DECISION | Q6 |
| N5 | Indian adults, 6 nights | 2 adults · IN | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 168 | 0 | 0 | 270 | 0 | 0 | 438 | 0 | $438 | $438 | yes | NEEDS-DECISION | Q4 |
| N6 | Indian couple + under-6 infant, 4 nights | 2 adults + 1 under 6 · IN | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 112 | 0 | 0 | 180 | 0 | 0 | 292 | 0 | $292 | $292 | yes | NEEDS-DECISION | Q4 |
| N7 | Mixed group with a Bangladeshi member | 3 adults · BD · mixed | 2027-03-01 to 2027-03-05 (4 n); 5 days built | - | - | - | - | - | - | - | - | - | Manual quote (mixed) | Manual quote | yes | NEEDS-DECISION | Q5 |
| DC1 | Same 5-day itinerary, dates moved a week later | 1 adult · US | 2027-03-08 to 2027-03-12 (4 n); 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $620 | yes | MATCH | - |
| DC2 | Dates only (no days built), 4 nights | 1 adult · US | 2027-03-01 to 2027-03-05 (4 n); 0 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $620 | yes | MATCH | - |
| DC3 | Dates only (no days built), changed to 6 nights | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 0 days built | 6 | 600 | 0 | 40 | 270 | 0 | 0 | 910 | 0 | $910 | $910 | yes | MATCH | - |
| DC4 | Itinerary built for 5 days, dates then changed to 6 nights | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 0 | $620 | $910 | no | NEEDS-DECISION | Q2 |
| OC1 | Single room, 1 adult, sample hotel 6 nights | 1 adult · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 600 | 0 | 40 | 270 | 900 | 0 | 1,810 | 0 | $1,810 | $1,810 | yes | NEEDS-DECISION | Q3 |
| OC2 | Double room, 2 adults, sample hotel 6 nights | 2 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 0 | 80 | 270 | 900 | 0 | 2,450 | 0 | $2,450 | $2,450 | yes | NEEDS-DECISION | Q3 |
| OC3 | Triple/twin, 3 adults, sample hotel 6 nights | 3 adults · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,800 | 0 | 120 | 270 | 900 | 0 | 3,090 | 0 | $3,090 | $3,090 | yes | NEEDS-DECISION | Q3 |
| OC4 | Family room, 2 adults + 2 children, sample hotel 6 nights | 2 adults + 2 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 600 | 160 | 270 | 900 | 0 | 3,130 | 0 | $3,130 | $3,130 | yes | NEEDS-DECISION | Q3, Q6 |
| P1 | 2 adults + 1 child, 6 nights, sample hotel, 10% discount | 2 adults + 1 child 6-11 · US | 2027-03-01 to 2027-03-07 (6 n); 7 days built | 6 | 1,200 | 300 | 120 | 270 | 900 | 0 | 2,790 | 279 | $2,511 | $2,511 | yes | NEEDS-DECISION | Q3, Q6, Q8 |
| P2 | 1 adult, 4 nights, 7% discount (rounding) | 1 adult · US | 2027-03-01 to 2027-03-05 (4 n); 5 days built | 4 | 400 | 0 | 40 | 180 | 0 | 0 | 620 | 43 | $577 | $577 | yes | NEEDS-DECISION | Q8 |
| M1 | 1-day itinerary, arrive and leave the same day | 1 adult · US | 2027-03-01 to 2027-03-01 (0 n); 1 days built | 1 | 100 | 0 | 40 | 45 | 0 | 0 | 185 | 0 | $185 | No standard price: no night spent. 24-hour waiver only for border towns | no | NEEDS-DECISION | Q9 |
| M2 | 2-day itinerary, 1 night | 1 adult · US | 2027-03-01 to 2027-03-02 (1 n); 2 days built | 1 | 100 | 0 | 40 | 45 | 0 | 0 | 185 | 0 | $185 | $185 | yes | MATCH | - |

### Notes on the cases that differ or have options

| Case | Site today | Proposed | Why they differ, and the alternatives |
|---|---|---|---|
| A7b | USD 2,190 | USD 1,890 | Child aged 11 on arrival (12th birthday on night 4) was typed as an adult. Proposal: age on the arrival date, so a child. If each night used the age that night: USD 2,040 (nights 4 to 6 at the adult rate). |
| B1b | USD 1,890 | USD 1,590 | Child aged 5 on arrival (6th birthday on night 3) typed as 6 to 11. Proposal: under 6 on arrival, no SDF. Per-night alternative: USD 1,790. |
| D1 | USD 910 (6 nights) | USD 620 (4 nights) | Dates cover 4 nights but 7 days are built. The SDF is charged per night of the visa stay, so the proposal follows the dates. |
| D2 | USD 620 (4 nights) | USD 910 (6 nights) | Dates cover 6 nights but 5 days are built. Same reasoning; the site under-quotes by USD 290 here. |
| DC4 | USD 620 | USD 910 | Same as D2, reached by changing the dates after building. The estimate does not move when the dates change. |
| M1 | USD 185 (1 night) | no standard price | One day built, arriving and leaving the same day. The code charges the minimum of one night of SDF and guide. A stay with no night in Bhutan has no standard SDF; the 24-hour waiver is for border towns only. |
| B3 | USD 1,890 | USD 1,890 | A child whose 12th birthday is on the departure date sleeps every night aged 11. Child under "arrival date" and "each night"; adult only if age is read on the departure date (USD 2,190). |
| P1, P2 | USD 2,511, USD 577 | same | The arithmetic agrees. If the discount applied only to BUT's own charges (not SDF and visa): P1 would be USD 2,673 and P2 USD 607. |
| O2, OC2 to OC4, P1 | hotel line USD 900 | same | Agrees because the proposal also treats the sample price as "once per placement". If it were per person: O2 hotel line USD 3,600, OC2 1,800, OC3 2,700, OC4 3,600, P1 2,700. |

Date changes with no itinerary built (DC2, DC3) follow the dates exactly. Moving
the same 5-day itinerary to other dates (DC1) does not change the price.

## 5. Decisions needed (with our recommendation)

Please answer yes or no to each recommendation. Cases affected are in brackets.
Q1 to Q10 are the same questions as the tracker sheet where they overlap
(sheet question 1 = Q1, 2 = Q2, 3 = Q3, 4 = Q4, 5 = Q5).

1. **Q1. Which date sets a child's age band?** [A7a, A7b, B1a, B1b, B2, B3]
   Options: (A) age on the arrival date; (B) age on the departure date; (C) age
   on each night, so the band changes mid-trip; (D) age at booking.
   No official page says. **Recommend A**: each traveller is one band for the
   whole quote, which is how the builder collects them, and the visa
   application carries a birth date and an arrival date. C is the most literal
   reading of "per night" but needs birth dates and a split charge. Because
   the official sources are silent, ask the Department of Tourism or the
   immigration helpdesk for a written answer before BUT quotes a birthday
   case as final. If A is approved the builder should say "age on the arrival
   date" next to the age fields (a wording change, not a calculation change).

2. **Q2. When the travel dates and the days built disagree, which wins?** [D1,
   D2, DC4] Options: dates win; days built win (today); block the mismatch.
   **Recommend dates win**, because the SDF is charged per night of the visa
   stay and refunded for unspent nights. The simplest safe behaviour is to
   block the "Next" step until days built equals nights plus one, or to extend
   the itinerary to match. Until then the notice stays. Code change needed
   after approval; not made here.

3. **Q3. What does a hotel or experience price mean, and how do rooms work?**
   [O1, O2, OC1 to OC4, P1] Options: per room per night, per person, per group.
   Occupancy is not modelled, so single, double, triple, twin and family rooms
   cannot be priced differently. **Recommend per room per night** for hotels
   (with a room count and a room type per party) and per person for experiences,
   set on each catalogue item; until BUT supplies that, keep hotels and
   experiences off the numeric total or label them clearly as sample amounts.
   The sheet's figures use SAMPLE prices only.

4. **Q4. Indian nationals: show INR or USD?** [N1, N5, N6] The official rate is
   Nu./INR 1,200 per adult night and 600 per child; the site stores USD 14 and 7
   (a rounded approximation, about INR 86 per USD, not an official conversion).
   **Recommend** showing the official rupee amount for the SDF line and a USD
   total labelled "approximate, at USD 1 = INR xx on <date>" using a rate BUT
   states; the 14 and 7 figures are accepted as estimates, not matches.

5. **Q5. Mixed nationality: manual quote or per-traveller pricing?** [N2, N3,
   N7] **Recommend keep the manual quote now** (the SDF and visa fee are per
   passport, so one country cannot price the group) and add a nationality per
   traveller later if volume justifies it.

6. **Q6. Do children pay the USD 40 visa fee, including under 6?** [A3 to A5,
   A7, B1, B3, G4, OC4, P1] Official pages are silent for children;
   bhutan.travel/visa says each traveller pays. **Recommend keeping USD 40 for
   every child** (the current rows), because an under-quote is worse than a
   small over-quote, and ask BUT to confirm from a real visa invoice for a
   child. Impact: USD 40 per child.

7. **Q7. Guide fee: per night or per day?** [every priced case] The USD 45 is
   BUT's own price and is charged per group per night, so a 5-day trip pays 4
   nights = USD 180, not 5 days = USD 225. A guide works every day. This is
   BUT's commercial rule, not an official one. **Recommend BUT states which**;
   we kept the current per-night basis in every proposal.

8. **Q8. Should the discount apply to the SDF and visa fee?** [P1, P2] Those are
   government charges that pass through. **Recommend** the discount applies
   only to BUT's own charges (guide, hotels, experiences). P1: USD 2,673
   instead of 2,511. Code change needed after approval; not made here.

9. **Q9. Zero-night and one-day stays.** [M1] The code always charges at least
   one night, so a one-day itinerary quotes 1 night of SDF and guide (USD 185).
   **Recommend** a stay of zero nights goes to a manual quote; keep the
   one-night minimum for 2-day itineraries (M2).

10. **Q10. Bangladeshi and Maldivian nationals stay on manual quote.** [G1, G2]
    The page gives USD 15 per day only for the first 15,000 Bangladeshi guests
    and no Maldivian rate. **Recommend keep manual quote** until BUT supplies
    its own rates and the Department of Tourism publishes the quota status.

Also worth knowing (no decision needed): Indian travellers are not charged a
visa fee, which matches the official "permit, no fee in advance" wording. A
country code in lower case would not match "IN" in `computeFees` (the check is
exact) though `manualQuoteReason` upper-cases it; the country picker always
sends upper case, so this cannot happen from the site today and no change was
made.

## 6. Approval list for the owner

Please mark each proposed result yes or no. Where the status above is
NEEDS-DECISION, approval depends on the decision it names.

1. Approve the 9 MATCH figures as the expected values: A1 620, A2 910, A6
   2,190, N4 manual quote, G3 1,060, DC1 620, DC2 620, DC3 910, M2 185.
2. Approve "manual quote" as the expected result for N2, N3, N4, N7, G1, G2.
3. Approve Q1 (age on the arrival date) and with it the expected values for A7a
   1,890, A7b 1,890 (the site shows 2,190 because the child was typed in the
   adult box), B1a 1,590, B1b 1,590, B2 2,190, B3 1,890.
4. Approve Q6 (children pay USD 40) and with it A3 1,590, A4 1,890, A5 1,890,
   G4 2,270, OC4 3,130.
5. Approve Q2 (dates win) and with it D1 620, D2 910, DC4 910, which needs a
   code change; or answer "days built win" and the expected values become D1
   910, D2 620.
6. Approve Q4 (Indian figures are estimates) for N1 320, N5 438, N6 292.
7. Approve or change Q3, Q7, Q8, Q9 (hotel basis, guide per night, discount base,
   zero-night stays).

## 7. How to re-run

From `frontend/` (needs `.env.local` with the Supabase URL and service key; the
harness only reads the fee rows and writes nothing):

```
npm run test:pricing                          # every case, live fee rows
npm run test:pricing -- --case A7             # only ids starting with A7
npm run test:pricing -- --md                  # markdown table for this document
npm run test:pricing -- --documented-rates    # no database; fee rows as documented on 13 Dec 2026
```

The cases are the `CASES` list in `frontend/scripts/price-cases.ts`; the proposed
values come from the `proposed()` function in the same file, which is written
from the official figures and does not call the site's pricing code. After BUT
answers, change the matching assumption in `proposed()` (the comment above it
lists them) and the statuses update. If a fee is edited in Admin → Fee Settings,
the harness prints a "RATE DRIFT" line naming the row.

## 8. What was not verified

- The official sources above are the pages that loaded on 13 Dec 2026; their
  wording can change. The Rules register (Admin → Rules) is the place that
  tracks that.
- The hotel and experience prices are samples, not catalogue prices.
- Real catalogue items were not priced, and no live enquiry was submitted.
- The Bangladeshi quota status and any Maldivian rate were not found.
- Nothing was written to production: the only database call is a select on
  `global_costs`.
