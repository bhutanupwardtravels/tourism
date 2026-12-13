-- T02.4: two corrections to the fee rows, both taken from the Department of
-- Tourism's own pages (bhutan.travel/faqs and /visa, checked 13 Dec 2026).
--
-- 1. Age band. The SDF child rate is for children "aged between 6 years and who
--    have not yet turned 12", so the band is 6-11 and a 12-year-old is an
--    adult. The rows were titled "Child (6-12)". Labels only: the prices and
--    the way they are charged do not change.
--
-- 2. Visa fee for children. "All visitors require a visa" (Indian nationals
--    need a permit instead) and the US$40 application fee is "one-off", with no
--    exemption for age. Only the adult row exists, so children were quoted no
--    visa fee. These two rows copy the existing "Visa Processing" row (same
--    price, type, nationality and basis) for the two child categories, so a
--    change to the adult price still has to be repeated on them in
--    Admin -> Settings.
--
-- Safe to run more than once: the updates match on the old title and the
-- inserts skip a row that already exists. Nothing is deleted.

update global_costs
   set title = 'SDF - Child (6-11)',
       description = 'Reduced daily fee for children aged 6 to under 12.'
 where title = 'SDF - Child (6-12)';

update global_costs
   set title = 'SDF - Child (6-11) (Indian)'
 where title = 'SDF - Child (6-12) (Indian)';

insert into global_costs
    (title, description, price, type, applies_to, charge_basis, traveler_category, is_indian_national)
select 'Visa Processing (Child 6-11)',
       'One-time Bhutan visa processing fee. Children need a visa too (bhutan.travel/visa, checked 13 Dec 2026).',
       v.price, v.type, v.applies_to, v.charge_basis, 'child_6_12', v.is_indian_national
  from global_costs v
 where v.title = 'Visa Processing'
   and not exists (select 1 from global_costs where title = 'Visa Processing (Child 6-11)')
 limit 1;

insert into global_costs
    (title, description, price, type, applies_to, charge_basis, traveler_category, is_indian_national)
select 'Visa Processing (Under 6)',
       'One-time Bhutan visa processing fee. Children need a visa too (bhutan.travel/visa, checked 13 Dec 2026).',
       v.price, v.type, v.applies_to, v.charge_basis, 'child_under_6', v.is_indian_national
  from global_costs v
 where v.title = 'Visa Processing'
   and not exists (select 1 from global_costs where title = 'Visa Processing (Under 6)')
 limit 1;
