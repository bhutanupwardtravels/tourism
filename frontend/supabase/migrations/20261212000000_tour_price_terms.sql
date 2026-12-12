-- T09.3: each tour's headline price carries its own currency and basis, so the
-- site shows what BUT approved instead of a hard-coded "USD per person".
--
-- Both columns are nullable with no default and no backfill on purpose: NULL
-- means "not yet approved", which the site keeps showing with the current
-- wording ("USD per person") until an editor sets the values in Admin → Tours.
-- A default would make every tour look approved when none has been.

alter table tours
    add column if not exists price_currency text,
    add column if not exists price_basis text;

alter table tours
    drop constraint if exists tours_price_currency_check,
    add constraint tours_price_currency_check
        check (price_currency is null or price_currency ~ '^[A-Z]{3}$');

alter table tours
    drop constraint if exists tours_price_basis_check,
    add constraint tours_price_basis_check
        check (price_basis is null or price_basis in ('per_person', 'per_group'));
