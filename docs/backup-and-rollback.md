# Backups, restore and rollback (T07.3)

What is backed up, how long it's kept, how to restore it and how to undo a bad
release. Items marked **[BUT to confirm]** need a decision or a check in an
account the developer can't see from the code.

## 1. What needs protecting

| Data | Where it lives | Backed up by |
|---|---|---|
| Website code, database structure (migrations), templates | GitHub `bhutanupwardtravels/tourism` | Git history. Every past version can be restored |
| Tours, destinations, hotels, FAQ, contact, settings, **enquiries**, coupons | Supabase Postgres database | Supabase backups (section 2) |
| Uploaded images | Supabase Storage (bucket `images`) | **Not included in database backups.** Copy them with the storage export (section 3) |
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
  separately with the storage export script (section 3).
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

Not covered by the database export: enquiries (export with
`--include-personal` only into company-controlled, encrypted storage) and
sign-in accounts.

### Storage images: export and restore

Uploaded images live in Supabase Storage, not in the database. The site has one
bucket, `images` (public). Pages point at an image by its URL, which is built
from the bucket name and the file path. If the files are put back under the
same bucket and path, every page works again with no database change.

**Export.** From `frontend/`, with the site's Supabase settings in
`.env.local` (the same ones the database export uses):

1. Look first, download nothing:
   `npm run export:storage -- --dry-run`
   It prints the number of files and total size per bucket.
2. Download to a folder **outside the repository**:
   `npm run export:storage -- --out ~/Backups/bhutan-storage-2026-12-13`
   The folder must be new or empty. The script stops if the folder is inside
   any git repository, so images can never end up in the code.

The script only reads. It never uploads, deletes or changes anything in
Storage or the database. It writes each file as `<folder>/<bucket>/<path>` and
a `manifest.json` listing bucket, path, size, content type and a SHA-256
fingerprint for every file. It exits with an error if any file could not be
downloaded.

**Check a copy is complete.** Compare the file count and total in the
manifest's `totals` with the dry-run. To check the files were not damaged, run
`shasum -a 256` on a file and compare it with its `sha256` in the manifest.

**Where to keep it.** In company-owned storage (for example the company Google
Drive or a company cloud bucket), not in the repository and not only on one
laptop. Images are not personal data, so no special encryption is needed, but
keep the manifest with them.

**How often.** After any session where many images were added or replaced, and
before any risky change. Otherwise once a month. The copy is small (see below),
so a full export each time is fine; keep the last three.

**Restore** (images were deleted or the Supabase project was replaced):

1. Make sure the bucket exists and is public. A new project gets it from the
   first migration (`supabase/migrations/20260707000000_init.sql`). In the
   dashboard: Storage → bucket `images` → it should say Public.
2. Upload the files back with the **same names and paths**. In the dashboard:
   Storage → `images` → Upload files, and select everything inside
   `<folder>/images/`. (The Supabase CLI can also do it:
   `supabase storage cp -r <folder>/images ss:///images --experimental`. Check
   `supabase storage cp --help` first, as the CLI changes.) Do not rename
   anything.
3. Open one image URL from a tour page in a browser. It should load. Then open
   the homepage and a tour page.
4. Spot-check: the number of files in the bucket should equal `totals.objects`
   in the manifest.

If only a few images are missing, upload just those files the same way.

**Measured on 13 Dec 2026 (production):** 1 bucket (`images`), 10 files,
4.67 MB (4,893,374 bytes), all `.webp`. A real export downloaded all 10, and
every SHA-256 in the manifest matched the downloaded file. The test copy was
then deleted. The whole export takes a few seconds.

**Images that are not in Storage.** The export only covers files in Supabase
Storage. Most image links in the content tables point to other websites:
931 different links to `i.ibb.co` (an outside image-hosting service) and 5 to
`images.unsplash.com`, against 5 to the `images` bucket. Those outside
images are not backed up by anything here. If the outside host removes them,
the pictures disappear from the site. **[BUT to decide]** Whether to move
these images into Supabase Storage so they are covered. Until then, treat
them as a risk.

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
