# Bhutan Upward Travels website

Source code for **https://bhutanupwardtravels.bt**: the public site (tours,
destinations, hotels, experiences, trip planner, enquiry forms, chat) and the
admin CMS at `/admin`.

Updated 12 Dec 2026 (T07.2). The Word files in `docs/` date from Aug 2026 and
predate the T01–T10 corrections; where they disagree, this file and the
Markdown notes in `docs/` are current.

> **Never commit keys, passwords or customer data**, and never email them.
> Settings live in Vercel (live site) and in a local `frontend/.env.local`
> (development), which git ignores.

## 1. How it fits together

| Part | Where | Notes |
|---|---|---|
| Website and admin | Next.js 16 (React 19, App Router) in `frontend/` | TypeScript, Tailwind CSS v4 |
| Hosting | Vercel | Pushing to `main` on GitHub deploys the live site |
| Database, image storage, admin logins | Supabase (hosted Postgres) | Schema in `frontend/supabase/migrations/` |
| Email | Resend | Enquiry receipts and staff notifications; see `docs/email-operations.md` |
| Chat | Google Gemini | See `docs/chat-operations.md` |
| Spam check on forms | Cloudflare Turnstile | Skipped when its keys are not set (development) |
| DNS for the `.bt` domain | Vercel | See `docs/access-inventory.md` |

Everything except the code lives in those services' accounts, not in this
repository. Section 7 lists what does not move with the code.

## 2. Run it on a computer

Needs Node.js 22 or newer (the Supabase client requires it), and git.

```bash
git clone <repository URL>
cd tourism/frontend
npm ci                         # npm only; there is no yarn lockfile
cp .env.example .env.local     # then fill in the values (section 3)
npm run dev                    # http://localhost:3000
```

**Caution:** with live settings in `.env.local`, the local site reads and
**writes the live database** and sends real email. Submitting a form locally
creates a real enquiry. Use a separate Supabase project for experiments
(section 4).

Checks before any release (there is no automated test suite):

```bash
npx tsc --noEmit -p .   # type check
npm run lint            # ESLint
npm run build           # production build, the same one Vercel runs
```

## 3. Settings (environment variables)

All are listed with comments in `frontend/.env.example`. Set them in **Vercel →
Project → Settings → Environment Variables** for the live site, and in
`frontend/.env.local` for local work.

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project address and public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase key with full access. Never expose it in browser code |
| `RESEND_API_KEY`, `EMAIL_FROM`, `RESEND_WEBHOOK_SECRET` | Sending email and the delivery-status webhook (`/api/webhooks/resend`) |
| `OPERATOR_EMAIL` | Fallback staff address for enquiries, used until Admin → Notification Emails is set |
| `NEXT_PUBLIC_SITE_URL` | The canonical address (`https://bhutanupwardtravels.bt`), used in the sitemap, search tags and email links |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Spam check on public forms |
| `GEMINI_API_KEY` | Website chat |

`NEXT_PUBLIC_*` values are built into the browser code, so after changing one
in Vercel, **redeploy** for it to take effect.

## 4. Database

- The schema is the SQL files in `frontend/supabase/migrations/`, applied in
  filename order. For a new Supabase project, run each one in the Supabase SQL
  editor (or with the Supabase CLI).
- Changes not yet applied to production are listed in
  `docs/pending-database-changes.md` (one waiting as of 14 Dec 2026: the rules register), with how to
  apply one.
- Migrations so far only add things. Keep it that way, so an older release can
  still run against a newer database (see `docs/backup-and-rollback.md`).
- Admin users are Supabase Auth users with `app_metadata.role = "admin"`.
  Create the first one with
  `npm run seed:admin -- <email> <password>` (from `frontend/`). Always pass
  your own email and a strong password: the script's built-in defaults are
  placeholders.
- **`npm run seed:dummy` deletes every row in the content tables** (tours,
  destinations, hotels and so on) before inserting sample data. Use it only
  on an empty or throwaway project, **never with live settings**.
- Backups and restores: `docs/backup-and-rollback.md`.

## 5. Deploying

### Vercel (the live site)

1. Work on a branch; run the checks in section 2.
2. Push the branch. Vercel normally builds a preview deployment for every
   pushed branch (confirm in the Vercel dashboard), which can serve as staging.
3. Merge into `main` and push. Vercel builds and publishes the live site.
4. Check the live site. If something is wrong, use **Vercel → Deployments →
   Instant Rollback** to the previous deployment, then fix forward with a
   `git revert` (details in `docs/backup-and-rollback.md`).

Settings that are made in the Vercel dashboard, not in code: environment
variables, the domains (including the `www` redirect, currently a 307 that
should be a 308; see `docs/seo-technical-check.md`), DNS records, analytics.

### Docker (self-hosting alternative)

The same site can run in a container. Supabase, Resend and the other services
stay hosted either way.

```bash
cp frontend/.env.example frontend/.env    # fill in the values
docker compose up --build                  # http://localhost:3000
```

The build pre-renders pages from Supabase, so it needs the settings at build
time as well as at run time. `docker-compose.yml` passes `frontend/.env` to the
build as a secret, so it is not stored in the image. Without compose:

```bash
cd frontend
docker build --secret id=env,src=.env -t but-site .
docker run --env-file .env -p 3000:3000 but-site
```

Write the values in `frontend/.env` without quotes: Docker keeps quote marks
as part of the value. The image runs on Node 22 and contains no env file
(checked 12 Dec 2026: the build passes, and the container serves the homepage,
tour pages, planner, enquiry page, sitemap and admin redirect).

## 6. Where things are

```
frontend/
  src/app/(website)/     public pages
  src/app/(portal)/      trip planner (/plan-my-trip)
  src/app/admin/         admin CMS (guarded by src/proxy.ts)
  src/app/api/           chat, experiences lookup, CSP reports, Resend webhook
  src/lib/data/          data access per content type
  src/lib/pricing/       quote and price-display rules
  src/lib/structured-data.ts, src/app/sitemap.ts, robots.ts, llms.txt/   search and AI discoverability
  supabase/migrations/   database schema
  scripts/               seed-admin-user.js, seed-dummy-data.js, test-email.ts (sends a real test email)
docs/                    operations notes (below)
```

Operations notes in `docs/`:

| File | What it covers |
|---|---|
| `access-inventory.md` | Every service, its sign-in page and what it controls (T07.1) |
| `backup-and-rollback.md` | Backups, restores, rolling back a release (T07.3) |
| `security-review.md` | Security headers, updates, access, personal data flow (T07.4) |
| `email-operations.md` | How enquiry email works and what to do when one is missed (T03.5) |
| `chat-operations.md` | How the chat answers, and how to update and test it (T06.3) |
| `seo-technical-check.md` | Dated technical search check (T05.2) |
| `pending-database-changes.md` | Database changes waiting for production (the rules register, 14 Dec 2026), the record of applied ones, and how to apply them |
| `rules-register.md` | Admin → Rules: versioned visa, permit, SDF, refund and guide rules, approval, scheduling, rollback and review reminders (T10) |
| `system-documentation.docx`, `user-documentation.docx` | Earlier system and editor guides (Aug 2026, partly out of date) |

The content security policy currently runs in **report-only** mode
(`frontend/next.config.ts`). Reports appear in the Vercel function logs as
lines starting with `[csp]`. When a week of normal traffic shows none from the
site's own features, rename the header to `Content-Security-Policy` to enforce
it.

## 7. Handover: what does not move with the code

Transferring this repository gives the code, its history, the schema and these
notes. These parts live elsewhere and must be handed over separately, through
each service's own invitation feature (order and checklist in
`docs/access-inventory.md`):

- **The Vercel project and team**: deployments, rollback history, environment
  variables, domains and **DNS**. Whoever controls the Vercel team controls
  the domain's records.
- **The Supabase project**: all content, enquiries, uploaded images (images are
  not included in database backups) and admin logins. A copy of the code
  without this data is an empty site.
- **The `.bt` domain registration** and its renewal.
- **Accounts and keys** for Resend (including the verified sending domain),
  Google Gemini and Cloudflare Turnstile. Keys are not transferable as such:
  after BUT has its own access, new keys are created and the old ones are
  revoked (T07.5).
- **The staff mailbox** that receives notifications and replies.
- **Search Console and Bing Webmaster** properties (T05.1).
- **Images on outside hosts**: some tour images are still linked from imgbb
  and Unsplash rather than stored in Supabase (`docs/seo-technical-check.md`).
  They should be re-uploaded through the admin so the site doesn't depend on
  third-party links.

### Continuity

- Keep at least two named BUT administrators on GitHub, Vercel and Supabase,
  with two-factor authentication and company-controlled recovery details.
- Any developer can take over with: access to this repository, a Vercel
  invitation, a Supabase invitation (or a separate project for development),
  and this file.
- Before each release: the checklist in `docs/backup-and-rollback.md`.
