#!/usr/bin/env bash
# Restore demonstration (T07.3): builds a throwaway local Postgres from the
# repository's migrations, loads an export made by scripts/export-database.mjs
# into it, and compares row counts with the export's manifest. Touches no
# hosted project. Needs Postgres client and server tools (initdb, pg_ctl, psql).
#
#   bash scripts/restore-check.sh <export-dir>
set -u
export LC_ALL=en_US.UTF-8   # macOS: Postgres refuses to start under some locales
EXPORT="${1:?Usage: bash scripts/restore-check.sh <export-dir>}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d /tmp/butrestore.XXXXXX)"  # short path: unix socket paths are length-limited
PORT=54329
trap 'pg_ctl -D "$WORK/data" stop -m immediate >/dev/null 2>&1; rm -rf "$WORK"' EXIT

initdb -D "$WORK/data" -A trust -U postgres >/dev/null
pg_ctl -D "$WORK/data" -o "-p $PORT -k $WORK" -l "$WORK/pg.log" -w start >/dev/null
PSQL="psql -h $WORK -p $PORT -U postgres -d postgres -v ON_ERROR_STOP=0 -q"

# Roles and schema pieces that hosted Supabase provides.
$PSQL -c "create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create schema if not exists extensions; create schema if not exists storage; create table storage.buckets(id text primary key, name text, public boolean); create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security;" >/dev/null 2>&1

fail=0
for f in "$HERE"/supabase/migrations/*.sql; do
    if ! psql -h "$WORK" -p $PORT -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f "$f" >"$WORK/mig.out" 2>&1; then
        echo "migration failed: $(basename "$f")"; sed -n 1,3p "$WORK/mig.out"; fail=1
    fi
done
[ $fail -eq 0 ] && echo "All migrations applied to the empty database."

# Load every exported table, columns matched by name.
# Migrations seed some rows (the starting rules); empty the tables first so the
# export is the only source, then load parents before children.
TABLES="$(cd "$EXPORT" && ls *.json | sed 's/\.json$//' | grep -v '^manifest$' | grep -v '^rule_versions$'; [ -f "$EXPORT/rule_versions.json" ] && echo rule_versions)"
for t in $TABLES; do $PSQL -c "truncate public.$t cascade" >/dev/null 2>&1; done
for t in $TABLES; do
    j="$EXPORT/$t.json"
    printf '%s\n' "\\set content \`cat $j\`" "insert into public.$t select * from jsonb_populate_recordset(null::public.$t, :'content'::jsonb);" \
        | $PSQL 2>&1 | grep -i error
done

echo; echo "table                    exported  restored"
status=0
for j in "$EXPORT"/*.json; do
    t="$(basename "$j" .json)"; [ "$t" = manifest ] && continue
    want="$(python3 -I -c "import json,sys;print(len(json.load(open('$j'))))")"
    got="$($PSQL -At -c "select count(*) from public.$t" 2>/dev/null)"
    printf "%-24s %8s  %8s\n" "$t" "$want" "${got:-?}"
    [ "$want" = "${got:-x}" ] || status=1
done
[ $status -eq 0 ] && echo "RESTORE CHECK PASSED: every table matches." || echo "RESTORE CHECK FAILED: see differences above."
exit $status
