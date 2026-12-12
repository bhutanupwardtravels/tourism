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

- **Free plan:** no restorable backups you can rely on. A manual export
  (below) is essential.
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

**Restore demo (to do, needs approval):** restore a backup into a *separate*
Supabase project, never over the live one. Check that tours and settings are
there, then delete the test project. Its copy of enquiries must be treated as
customer data and not opened beyond confirming row counts.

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
