# Release and rollback agreement (draft for BUT to sign off)

Draft of 13 Dec 2026, between **Bhutan Upward Travels ("BUT")** and **the
developer**. It answers the letter: *preserve current production, URLs, enquiry
records and backups; use staging and agree release and rollback in advance.*

Decisions only BUT can make are marked **[BUT to confirm]**. Every number in
section 6 is **PROPOSED**. Nothing is agreed until both sides sign (section 10).

## 1. What is protected

Without BUT's written yes, the developer will not change or remove a live
address (URL) or its redirect, delete or alter enquiry records, or delete any
backup or export. Staging (`docs/staging-setup.md`) never uses live keys, live
data or live email.

## 2. What counts as a release

A release is any of these reaching the live site:

1. Code merged into `main` (Vercel publishes `main` at once).
2. SQL run on the live Supabase project (a file in
   `frontend/supabase/migrations/`, or any other SQL).
3. A change to live Vercel settings: variables, domains, DNS, deployment
   protection.
4. Replacing or revoking a key (Resend, Supabase, Gemini, Turnstile).

**Not a release:** BUT staff editing content in the admin, and rule changes
approved in Admin → Rules. They have their own approval and rollback
(`docs/rules-register.md`). **[BUT to confirm]** this line, and who may do those
edits.

## 3. Written go-ahead

During handover, **nothing goes to production without BUT's written go-ahead**:
an email or message from a named approver (section 7) naming the release and
date. Silence is not a yes. This lasts until the written acceptance (T08.2) is
signed. **[BUT to confirm]** whether it continues after that.

## 4. The sequence

1. **Branch.** The change is made on a Git branch, never on `main`.
2. **Repository checks.** `npx tsc --noEmit -p .`, `npm run lint` and
   `npm run build` pass.
3. **Staging.** It runs on staging. The pre-use checks and the relevant
   demonstrations in `docs/staging-setup.md` (sections 7 and 8) are done and
   recorded.
4. **Check list to BUT:** what changed, what was checked, whether the database
   is touched, the undo steps, the proposed time.
5. **Approval** in writing by a named approver.
6. **Production.** The developer first notes the current live deployment (the
   rollback target), releases, then checks the homepage, a tour page, the
   planner and Admin → Trip Requests (`docs/backup-and-rollback.md` section 5).
7. **Record** in `docs/release-notes.md`, and for database changes in
   `docs/pending-database-changes.md` (what ran, when, who said yes).

## 5. Backup rule and rollback

**Before:** a **manual export is required before any change that touches the
database and is not purely additive.** Purely additive means a new table, a new
empty column or a new index, with no existing row changed. Dropping, renaming,
changing a column's type or rules, updating or deleting rows, and bulk edits
all need an export. How, where to keep it (enquiries only in company-controlled
encrypted storage) and what it misses (Storage images, sign-in accounts) are in
`docs/backup-and-rollback.md` sections 2 and 3. The live project is on the
Supabase Free plan, which has no restorable backups, so the export is the only
copy. **[BUT to confirm]** the plan. That note currently says to export before
*any* migration, which is stricter. **[BUT to confirm]** which BUT wants. Every
database change, additive or not, has its **undo SQL written in
`docs/pending-database-changes.md` before it runs.**

**Code:** Vercel → Deployments → **Instant Rollback** (or promote the last good
deployment). On the Hobby plan only the **immediately previous** deployment is
available. Vercel then stops publishing new pushes until a deployment is
promoted, and the rolled-back build keeps its old variables. Afterwards the
developer runs `git revert` on the merge commit and pushes through the normal
sequence.

**Database:** a site rollback does not undo a database change. Run the change's
undo SQL. If data was damaged, restore from the export, which replaces the whole
database and loses anything newer, so export the current state first. The 13 Dec
restore was onto a local copy of the content tables; restoring into the live
project has not been rehearsed. **[BUT to confirm]** a rehearsal on staging.

**Rules and content:** Admin → Rules → **Roll back to this**. Other content is
edited back or restored from the export.

## 6. Time targets (PROPOSED, for BUT to confirm)

| What | Proposed |
|---|---|
| Release window (Bhutan time) | Mon to Thu, 10:00 to 16:00, not on a public holiday |
| Notice before a release | 1 working day, with the check list |
| BUT's reply to a request | Within 2 working days. No reply is not a yes |
| Serious fault (site down, enquiries not saving): rollback started | Within 30 minutes of noticing, in working hours |
| Rollback finished and checked | Within 1 hour of starting |
| BUT told of a rollback | Within 1 hour |
| Database undo | Decided within 4 hours, done within 1 working day |
| Written report after a rollback | Within 2 working days |

## 7. Who approves and who is told

- **Approvers [BUT to confirm]:** one named approver and one backup, at least
  one reachable every working day. The developer cannot approve their own
  release. For a change needing an export, the approval names the export (date
  and where it is kept).
- **Told before a release:** both approvers and the staff contact. **Told on
  any rollback or emergency fix:** the same people, straight away, then a
  written report. **[BUT to confirm]** the channel.
- **Who may roll back at once:** the developer and any named administrator on
  the Vercel project.

## 8. Emergency fix exception

If the live site is down, enquiries cannot be sent or saved, or personal data
may be exposed:

1. **Roll back at once, without waiting.** It only restores a version BUT had
   already approved. Tell BUT straight away.
2. A **new fix** may go out without prior approval only if no approver can be
   reached within **1 hour (PROPOSED)**. It is the smallest change that
   restores service, passes build and lint, and is staged if time allows (say
   so if skipped). A database change still gets its export.
3. BUT is told before or as it goes out, gets a report within 1 working day, and
   may ask for a revert.
4. It **never covers** deleting or renaming data, changing prices or rule
   wording, changing who has access, or replacing keys.

## 9. Changing this agreement

Either side may propose a change in writing. It applies when both agree in
writing. **[BUT to confirm]** who takes over the developer's side if BUT appoints
its own team or another developer (README section 7).

## 10. Sign-off

| | BUT | The developer |
|---|---|---|
| Name | | |
| Role | | |
| Signature | | |
| Date | | |

**Named approvers [BUT to confirm]**

| | Name | Role | Email or phone |
|---|---|---|---|
| Approver | | | |
| Backup approver | | | |
| Staff contact told of releases | | | |
