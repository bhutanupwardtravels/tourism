# Backups, restore and rollback (T07.3)

What is backed up, how long it's kept, how to restore it and how to undo a bad
release. Items marked **[BUT to confirm]** need a decision or a check in an
account the developer can't see from the code.

## 1. What needs protecting

| Data | Where it lives | Backed up by |
|---|---|---|
| Website code, database structure (migrations), templates | GitHub `bhutanupwardtravels/tourism` | Git history. Every past version can be restored |
| Tours, destinations, hotels, FAQ, contact, settings, **enquiries**, coupons | Supabase Postgres database | Supabase backups (section 2) |
| Uploaded images | Supabase Storage | **Not included in database backups** (section 2) |
| Admin logins | Supabase Auth (same database) | Supabase backups |
| Environment settings (keys, sender addresses) | Vercel project settings | Not backed up. Recorded by name in the access inventory, never by value |
| Deployed versions of the site | Vercel deployments | Vercel keeps previous deployments (section 4) |

## 2. Database backups (Supabase)

**[BUT to confirm]** Which Supabase plan the project is on. It decides what
exists. The figures below are as Supabase describes them for each plan; check
Project → Database → Backups in the dashboard for what is actually there:

- **Free plan:** no restorable backups you can rely on (the dashboard shows
  "No backups"). A manual export (below) is essential. The Pro plan's daily
  backups are the simple fix; the export script below is the no-cost fallback.
- **Pro plan:** daily backups, kept for 7 days.
- **Point-in-time recovery (paid add-on):** restore to any moment within the
  retention window, not just last night.

Whatever the plan:
- **Images are not in database backups.** Keep a copy of the Storage buckets
  separately, for example by downloading them from the dashboard after major
  content changes.
- **Take a manual export before risky changes** (running a migration, bulk
  edits): Project → Database → Backups, or `supabase db dump` with the Supabase
  CLI. Store the file somewhere company-controlled and encrypted. It contains
  customer enquiries.

**[BUT to confirm]** How long enquiries should be kept (a retention period).
Nothing is deleted automatically today.

## 3. Restoring data

Restoring a Supabase backup **replaces the whole database** with the older copy.
Anything that arrived after it, such as new enquiries, is lost. So:

1. Export the current database first (section 2), even if it's damaged.
2. Restore from Project → Database → Backups.
3. Re-enter or re-import anything that arrived after the backup, using the
   export from step 1.

**Restore demonstration (done 13 Dec 2026, without customer records).** Two
scripts in `frontend/scripts/` make it repeatable and need no paid plan:

1. `node scripts/export-database.mjs <folder>` reads every content and settings
   table (tours, hotels, destinations, experiences, costs, FAQ, rules, contact
   and so on) into one JSON file per table, plus a manifest with row counts.
   It only reads. Enquiries and promotion leads are **left out** unless
   `--include-personal` is given, so the export can be shared and used for a
   demonstration. Run it from `frontend/` with the site's Supabase settings.
2. `bash scripts/restore-check.sh <folder>` builds a throwaway local database
   from the repository's migrations, loads the export into it and compares
   every table's row count with the export. It touches no hosted project.

Result on 13 Dec: 16 tables exported from production (for example 7 tours, 105
hotels, 91 experiences, 8 cost rows, 5 rules with 5 versions) and all 16 matched
after the restore ("RESTORE CHECK PASSED"). No customer records were read or
written. This shows the content can be rebuilt from an export and the
repository alone; it does not replace Supabase's own backups, which also cover
enquiries and the exact state at a point in time (paid plans).

Not covered: Storage images (copy the buckets from the dashboard), enquiries
(export with `--include-personal` only into company-controlled, encrypted
storage), and sign-in accounts.

## 4. Rolling back a bad release

Each push to `main` deploys a new version of the site. To undo one:

**Fastest (minutes, no code):** Vercel → Project → Deployments → pick the last
good deployment → **Instant Rollback** (or "Promote to Production"). The site
switches back straight away.

**Then fix the code:** run `git revert <merge commit>` on `main` and push, so
the next deploy doesn't bring the problem back.

**Database changes are not undone by a site rollback.** Migrations in this
project are written to only add columns or tables, so older versions of the
site keep working against a newer database. Keep it that way: never drop or
rename a column in the same release that stops using it.

## 5. Before each release

1. Check the change on a Vercel preview deployment first.
2. If it includes a migration, take a manual database export.
3. Note the current production deployment, so you know what to roll back to.
4. After deploying, open the homepage, a tour page and the planner, and check
   Admin → Trip Requests loads.
