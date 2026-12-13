/**
 * Enter the owner-approved price terms for tours: amount, currency and basis
 * (per person or per group), the three values the site needs before it shows a
 * tour's price instead of "Request an itemised quote" (T02.3, T09.2, T09.3).
 *
 *   npm run set:price-terms                                       (report of every tour, read-only)
 *   npm run set:price-terms -- --input <file>                     (dry run, the default)
 *   npm run set:price-terms -- --input <file> --apply --backup <file>   (writes; needs approval)
 *   npm run set:price-terms -- --restore <backup file>            (dry run of the undo)
 *   npm run set:price-terms -- --restore <backup file> --apply    (writes the undo)
 *
 * The input file is a small JSON list that the owner has approved. It is kept
 * OUTSIDE the repository; this script never invents or fills in a value:
 *
 *   [
 *     { "slug": "<tour slug>", "price": <approved amount>, "currency": "USD", "basis": "per_person" }
 *   ]
 *
 * Rules checked before anything is written:
 *   - price is a whole number above 0 (the site shows whole amounts);
 *   - currency is one of the codes the Admin Tours form offers;
 *   - basis is "per_person" or "per_group", the two values the form offers;
 *   - no other keys, no repeated slug, and every slug must be an existing tour
 *     (an unknown slug stops the whole run, nothing is created).
 *
 * Without --apply the script only READS. Every write sits in the --apply
 * branches near the bottom of this file and touches only the columns
 * price, price_currency and price_basis, one tour at a time, and only if the
 * row has not been edited since it was read (updated_at). It never creates or
 * deletes rows and never touches images, itineraries or any other column.
 *
 * Writing straight to the database does not refresh the cached public pages;
 * they update on their own timer (tour pages about 15 minutes, /tours about an
 * hour) or at once on a deploy or a tour save in Admin
 * (docs/release-notes.md, "Price terms release").
 *
 * Settings come from the environment or frontend/.env.local:
 *   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { z } from "../src/lib/zod";
import { supabaseAdmin } from "../src/lib/supabase/admin";
import {
    PRICE_BASES,
    PRICE_CURRENCIES,
    QUOTE_FALLBACK,
    formatTourPrice,
    priceBasisWords,
    publishedTourPrice,
} from "../src/lib/pricing/tour-display";

// ---------------------------------------------------------------- arguments
const args = process.argv.slice(2);
function flagValue(name: string): string | undefined {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
}
const APPLY = args.includes("--apply");
const inputArg = flagValue("--input");
const backupArg = flagValue("--backup");
const restoreArg = flagValue("--restore");

function fail(message: string): never {
    console.error(message);
    process.exit(1);
}

for (const [name, value] of [["--input", inputArg], ["--backup", backupArg], ["--restore", restoreArg]] as const) {
    if (args.includes(name) && (!value || value.startsWith("--"))) fail(`${name} needs a file path.`);
}
if (restoreArg && (inputArg || backupArg)) fail("--restore cannot be combined with --input or --backup.");
if (APPLY && !restoreArg && !inputArg) fail("--apply needs --input <file> (or use --restore <backup file> --apply).");
if (APPLY && !restoreArg && !backupArg) {
    fail("--apply needs --backup <file> (a path outside the git repository).");
}
if (backupArg && !APPLY) fail("--backup is only used together with --apply.");

function loadEnvFile() {
    const file = path.resolve(process.cwd(), ".env.local");
    if (!fs.existsSync(file)) return;
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
        const m = line.match(/^([A-Z_]+)=(.*)$/);
        if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
}
loadEnvFile();

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    fail("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
}

// ---------------------------------------------------------------- types
type TourRow = {
    id: string;
    slug: string;
    title: string;
    price: number | string | null;
    price_currency: string | null;
    price_basis: string | null;
    updated_at: string;
};

const COLUMNS = "id, slug, title, price, price_currency, price_basis, updated_at";

const termsSchema = z
    .array(
        z
            .object({
                slug: z.string().trim().min(1, "slug is empty"),
                price: z
                    .number({ error: "price must be a number" })
                    .finite()
                    .positive("price must be above 0")
                    .refine(Number.isInteger, "price must be a whole amount (the site shows whole amounts only)"),
                currency: z.enum(PRICE_CURRENCIES, {
                    error: `currency must be one of ${PRICE_CURRENCIES.join(", ")}`,
                }),
                basis: z.enum(PRICE_BASES, {
                    error: `basis must be one of ${PRICE_BASES.join(", ")}`,
                }),
            })
            .strict(),
    )
    .min(1, "the file lists no tours");

type Term = z.infer<typeof termsSchema>[number];

// ---------------------------------------------------------------- display
const num = (v: number | string | null): number | null => (v === null || v === undefined || v === "" ? null : Number(v));

/** What the public page shows once this branch is released. */
function afterRelease(price: number | null, currency: string | null, basis: string | null): string {
    const shown = publishedTourPrice(price, { priceCurrency: currency, priceBasis: basis });
    return shown
        ? `From ${formatTourPrice(shown.amount, shown.currency)} · ${shown.currency} ${priceBasisWords(shown.basis)}`
        : QUOTE_FALLBACK;
}

/** What the live site shows today (main): unset terms fall back to USD per person. */
function liveToday(price: number | null, currency: string | null, basis: string | null): string {
    if (price === null || !Number.isFinite(price) || price <= 0) return QUOTE_FALLBACK;
    const cur = currency ?? "USD";
    const b = basis === "per_group" ? "per_group" : "per_person";
    return `From ${formatTourPrice(price, cur)} · ${cur} ${priceBasisWords(b)}${currency && basis ? "" : " (legacy default)"}`;
}

function printTable(rows: { slug: string; title: string; price: number | null; currency: string | null; basis: string | null }[]) {
    console.log("slug | title | stored price | price_currency | price_basis | live today (main) | after release");
    for (const r of rows) {
        console.log(
            [
                r.slug,
                r.title,
                r.price ?? "(none)",
                r.currency ?? "(not set)",
                r.basis ?? "(not set)",
                liveToday(r.price, r.currency, r.basis),
                afterRelease(r.price, r.currency, r.basis),
            ].join(" | "),
        );
    }
}

// ---------------------------------------------------------------- input
function readInput(file: string): Term[] {
    if (!fs.existsSync(file)) fail(`Input file not found: ${file}`);
    let json: unknown;
    try {
        json = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
        fail(`Input file is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    const parsed = termsSchema.safeParse(json);
    if (!parsed.success) {
        const lines = parsed.error.issues.map((i) => `  ${i.path.length ? `[${i.path.join(".")}] ` : ""}${i.message}`);
        fail(`Input file is not valid, nothing was done:\n${lines.join("\n")}`);
    }
    const seen = new Set<string>();
    for (const t of parsed.data) {
        if (seen.has(t.slug)) fail(`Input file lists "${t.slug}" more than once, nothing was done.`);
        seen.add(t.slug);
    }
    return parsed.data;
}

// ---------------------------------------------------------------- restore
async function runRestore(file: string) {
    if (!fs.existsSync(file)) fail(`Backup file not found: ${file}`);
    const backup = JSON.parse(fs.readFileSync(file, "utf8")) as {
        rows?: { id: string; slug: string; price: number | string | null; price_currency: string | null; price_basis: string | null }[];
    };
    if (!Array.isArray(backup.rows) || backup.rows.length === 0) fail("Backup file has no rows.");
    const rows = backup.rows;
    console.log(`${APPLY ? "RESTORING" : "DRY RUN of restore"}: ${rows.length} tour rows from ${file}`);
    console.log("Only the price, price_currency and price_basis columns are written back.");
    for (const row of rows) {
        console.log(`- ${row.slug}: price ${row.price ?? "(none)"}, currency ${row.price_currency ?? "(not set)"}, basis ${row.price_basis ?? "(not set)"}`);
    }
    if (!APPLY) {
        console.log("\nNothing was written. Add --apply to restore these rows.");
        return;
    }
    const db = supabaseAdmin();
    for (const row of rows) {
        const { data, error } = await db
            .from("tours")
            .update({ price: num(row.price), price_currency: row.price_currency, price_basis: row.price_basis })
            .eq("id", row.id)
            .select("id");
        if (error) fail(`Restore failed for ${row.slug}: ${error.message}`);
        if (!data || data.length === 0) fail(`Restore failed for ${row.slug}: the tour no longer exists.`);
        console.log(`restored ${row.slug}`);
    }
    console.log("Done. Public pages show the old values within about an hour, or at once after a deploy or a tour save in Admin.");
}

// ---------------------------------------------------------------- main
async function main() {
    if (restoreArg) return runRestore(restoreArg);

    const db = supabaseAdmin();
    const { data, error } = await db.from("tours").select(COLUMNS).order("slug");
    if (error) fail(`Could not read tours: ${error.message}`);
    const rows = (data ?? []) as TourRow[];
    const bySlug = new Map(rows.map((r) => [r.slug, r]));

    if (!inputArg) {
        console.log(`REPORT (read-only): ${rows.length} tours\n`);
        printTable(rows.map((r) => ({ slug: r.slug, title: r.title, price: num(r.price), currency: r.price_currency, basis: r.price_basis })));
        const unset = rows.filter((r) => !r.price_currency || !r.price_basis || !(Number(r.price) > 0));
        console.log(`\n${unset.length} of ${rows.length} tours would show "${QUOTE_FALLBACK}" after release.`);
        return;
    }

    const terms = readInput(inputArg);
    const unknown = terms.filter((t) => !bySlug.has(t.slug));
    if (unknown.length > 0) {
        fail(`Unknown slug(s), nothing was done: ${unknown.map((t) => t.slug).join(", ")}\nKnown slugs: ${[...bySlug.keys()].join(", ")}`);
    }

    console.log(`${APPLY ? "APPLY" : "DRY RUN (read-only)"}: ${terms.length} of ${rows.length} tours in ${inputArg}`);
    console.log("Columns that would change: price, price_currency, price_basis. Nothing else.\n");
    const changing: { term: Term; row: TourRow }[] = [];
    for (const term of terms) {
        const row = bySlug.get(term.slug) as TourRow;
        const same = num(row.price) === term.price && row.price_currency === term.currency && row.price_basis === term.basis;
        console.log(`- ${term.slug}${same ? "  (already set to these values, skipped)" : ""}`);
        console.log(`    now:   price ${row.price ?? "(none)"}, ${row.price_currency ?? "(not set)"}, ${row.price_basis ?? "(not set)"}  ->  ${liveToday(num(row.price), row.price_currency, row.price_basis)}`);
        console.log(`    after: price ${term.price}, ${term.currency}, ${term.basis}  ->  ${afterRelease(term.price, term.currency, term.basis)}`);
        if (!same) changing.push({ term, row });
    }
    const left = rows.filter((r) => !terms.some((t) => t.slug === r.slug));
    if (left.length > 0) {
        console.log(`\nNot in the file, left unchanged (${left.length}):`);
        printTable(left.map((r) => ({ slug: r.slug, title: r.title, price: num(r.price), currency: r.price_currency, basis: r.price_basis })));
    }
    console.log(`\n--- Summary ---\n${changing.length} tour rows to update, ${terms.length - changing.length} already match.`);

    if (!APPLY) {
        console.log("\nDry run only. Nothing was written.");
        console.log("To apply: npm run set:price-terms -- --input <file> --apply --backup <file outside the repo>");
        return;
    }

    // ------------------------------------------------------------ APPLY (all writes live below)
    if (changing.length === 0) fail("Nothing to do: every listed tour already has these values.");

    const backupPath = path.resolve(backupArg as string);
    if (fs.existsSync(backupPath)) fail(`Backup file already exists, not overwriting: ${backupPath}`);
    const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: process.cwd() }).toString().trim();
    const rel = path.relative(repoRoot, backupPath);
    if (!rel.startsWith("..") && !path.isAbsolute(rel)) {
        fail(`The backup must be outside the git repository (${repoRoot}). Choose another path.`);
    }
    if (!fs.existsSync(path.dirname(backupPath))) fail(`Folder does not exist: ${path.dirname(backupPath)}`);

    // 1. Backup first. "wx" refuses to overwrite. Only the columns this script writes.
    fs.writeFileSync(
        backupPath,
        JSON.stringify(
            {
                createdAt: new Date().toISOString(),
                note: "Price terms exactly as they were before set-tour-price-terms. Restore with --restore.",
                rows: changing.map(({ row }) => ({
                    id: row.id,
                    slug: row.slug,
                    price: num(row.price),
                    price_currency: row.price_currency,
                    price_basis: row.price_basis,
                    updated_at: row.updated_at,
                })),
            },
            null,
            2,
        ),
        { flag: "wx" },
    );
    const written = JSON.parse(fs.readFileSync(backupPath, "utf8")) as { rows: unknown[] };
    if (written.rows.length !== changing.length) fail("Backup check failed (row count differs). Nothing was written to the database.");
    console.log(`\nBackup written and checked: ${backupPath} (${changing.length} rows)`);

    // 2. Update only the three columns, and only if the row is unchanged since we read it.
    for (const { term, row } of changing) {
        const { data: updated, error: updErr } = await db
            .from("tours")
            .update({ price: term.price, price_currency: term.currency, price_basis: term.basis })
            .eq("id", row.id)
            .eq("updated_at", row.updated_at)
            .select("id");
        if (updErr) fail(`Update failed for ${term.slug}: ${updErr.message}. Backup: ${backupPath}`);
        if (!updated || updated.length === 0) {
            console.warn(`SKIPPED ${term.slug}: the row changed since it was read (someone edited it). Run again.`);
            continue;
        }
        console.log(`updated ${term.slug}`);
    }

    // 3. Read back, so the result is checked against the database and not against this script.
    const check = await db.from("tours").select(COLUMNS).order("slug");
    if (check.error) fail(`Updated, but could not read back: ${check.error.message}`);
    console.log("\n--- Tours now ---");
    printTable(((check.data ?? []) as TourRow[]).map((r) => ({ slug: r.slug, title: r.title, price: num(r.price), currency: r.price_currency, basis: r.price_basis })));

    console.log("\n--- Undo steps ---");
    console.log(`1. Put the old values back:  npm run set:price-terms -- --restore ${backupPath} --apply`);
    console.log("2. Public pages show the change within about an hour, or at once after a deploy or a tour save in Admin.");
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
