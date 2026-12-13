/**
 * Copy tour images that live on outside hosts (imgbb, Unsplash) into the
 * site's own Supabase Storage and point the tour rows at the copies (T05.2 /
 * T05-3).
 *
 *   npm run migrate:images                                   (dry run, the default)
 *   npm run migrate:images -- --scope days                   (dry run, wider scope)
 *   npm run migrate:images -- --apply --backup <file>        (writes; needs approval)
 *   npm run migrate:images -- --restore <backup file>         (dry run of the undo)
 *   npm run migrate:images -- --restore <backup file> --apply (writes the undo)
 *
 * The dry run only READS: it selects the tour rows, downloads each outside
 * image into memory to check it is reachable and really an image, and prints
 * the plan. It never writes to the database or to Storage. Every write sits
 * inside the --apply branches near the bottom of this file.
 *
 * Scopes (what --apply would change):
 *   main  tours.image only (the card and share image). Default.
 *   days  main + days[].image (the day pages on the public site).
 *   all   days + the hotel/experience copies saved inside day items. The
 *         public site does not show these copies (it reads the hotels and
 *         experiences tables), so "all" is rarely needed.
 * The dry run always checks all three groups and labels them.
 *
 * Storage follows the admin upload (src/lib/upload.ts): bucket "images", a
 * "<uuid>.webp" name at the bucket root, sharp .rotate() + webp quality 80,
 * upsert false, public URL from getPublicUrl. The uuid is derived from the
 * source URL (uuid v5), so the dry run shows the exact name apply would use
 * and a second run recognises files it already uploaded.
 *
 * Settings come from the environment or frontend/.env.local:
 *   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { v5 as uuidv5 } from "uuid";
import sharp from "sharp";
import { supabaseAdmin } from "../src/lib/supabase/admin";

const BUCKET = "images";
const MAX_BYTES = 10 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 30_000;
const CONCURRENCY = 4;
// Fixed namespace: the same source URL always gives the same storage name.
const NAMESPACE = "6f1d3c52-9a0e-4b7a-8c3d-5e2b1a7f9d40";
const ACCEPTED_TYPES = new Set([
    "image/jpeg", "image/png", "image/webp", "image/gif", "image/avif",
]);

type Group = "main" | "days" | "embedded";
type Scope = "main" | "days" | "all";
const GROUP_LABEL: Record<Group, string> = {
    main: "Main tour image (tours.image)",
    days: "Day images (days[].image)",
    embedded: "Hotel/experience copies inside day items (not shown on the public site)",
};
const SCOPE_GROUPS: Record<Scope, Group[]> = {
    main: ["main"],
    days: ["main", "days"],
    all: ["main", "days", "embedded"],
};

// ---------------------------------------------------------------- arguments
const args = process.argv.slice(2);
function flagValue(name: string): string | undefined {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
}
const APPLY = args.includes("--apply");
const backupArg = flagValue("--backup");
const restoreArg = flagValue("--restore");
const scopeArg = (flagValue("--scope") ?? "main") as Scope;

function fail(message: string): never {
    console.error(message);
    process.exit(1);
}

if (!(scopeArg in SCOPE_GROUPS)) fail('--scope must be "main", "days" or "all".');
if (APPLY && !restoreArg && !backupArg) {
    fail("--apply needs --backup <file> (a path outside the git repository).");
}

function loadEnvFile() {
    const file = path.resolve(process.cwd(), ".env.local");
    if (!fs.existsSync(file)) return;
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
        const m = line.match(/^([A-Z_]+)=(.*)$/);
        if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
}
loadEnvFile();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!supabaseUrl || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    fail("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
}
const ownHost = new URL(supabaseUrl).host;

// ---------------------------------------------------------------- types
type TourRow = {
    id: string;
    slug: string;
    image: string | null;
    days: unknown;
    updated_at: string;
    [key: string]: unknown;
};

type ImageRef = {
    tourId: string;
    slug: string;
    group: Group;
    field: string; // human-readable location, e.g. days[2].image
    url: string;
};

type Check = {
    url: string;
    ok: boolean;
    reason?: string;
    contentType?: string;
    bytes?: number;
    width?: number;
    height?: number;
    webpBytes?: number;
    buffer?: Buffer; // kept for apply only
};

// ---------------------------------------------------------------- finding image URLs
const isHttp = (v: unknown): v is string => typeof v === "string" && /^https?:\/\//i.test(v);
const isOwn = (url: string) => {
    try {
        const u = new URL(url);
        return u.host === ownHost && u.pathname.startsWith(`/storage/v1/object/public/${BUCKET}/`);
    } catch {
        return false;
    }
};

/**
 * Calls visit() for every image string in a tour row. The visitor may return
 * a replacement; the walk then writes it back into the object it is given.
 */
function walkImages(
    row: { image: unknown; days: unknown },
    visit: (group: Group, field: string, url: string) => string | void,
): void {
    if (isHttp(row.image)) {
        const next = visit("main", "image", row.image);
        if (typeof next === "string") row.image = next;
    }

    const visitHolder = (holder: Record<string, unknown>, group: Group, prefix: string) => {
        if (isHttp(holder.image)) {
            const next = visit(group, `${prefix}.image`, holder.image);
            if (typeof next === "string") holder.image = next;
        }
        if (Array.isArray(holder.gallery)) {
            holder.gallery.forEach((g, i) => {
                if (isHttp(g)) {
                    const next = visit(group, `${prefix}.gallery[${i}]`, g);
                    if (typeof next === "string") (holder.gallery as unknown[])[i] = next;
                }
            });
        }
    };

    if (!Array.isArray(row.days)) return;
    row.days.forEach((day: unknown, d: number) => {
        if (!day || typeof day !== "object") return;
        const dayObj = day as Record<string, unknown>;
        visitHolder(dayObj, "days", `days[${d}]`);
        if (!Array.isArray(dayObj.items)) return;
        dayObj.items.forEach((item: unknown, i: number) => {
            if (!item || typeof item !== "object") return;
            for (const key of ["hotel", "experience"] as const) {
                const sub = (item as Record<string, unknown>)[key];
                if (sub && typeof sub === "object") {
                    visitHolder(sub as Record<string, unknown>, "embedded", `days[${d}].items[${i}].${key}`);
                }
            }
        });
    });
}

function collectRefs(rows: TourRow[]): ImageRef[] {
    const refs: ImageRef[] = [];
    for (const row of rows) {
        // Walk a copy: the visitor must not change what we read.
        const copy = structuredClone({ image: row.image, days: row.days });
        walkImages(copy, (group, field, url) => {
            refs.push({ tourId: row.id, slug: row.slug, group, field, url });
        });
    }
    return refs;
}

// ---------------------------------------------------------------- download and check
const storageNameFor = (url: string) => `${uuidv5(url, NAMESPACE)}.webp`;

async function downloadAndCheck(url: string): Promise<Check> {
    try {
        const res = await fetch(url, {
            redirect: "follow",
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            headers: { "user-agent": "BUT-image-migration/1.0", accept: "image/*" },
        });
        if (!res.ok) return { url, ok: false, reason: `HTTP ${res.status}` };

        const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
        if (!ACCEPTED_TYPES.has(contentType)) {
            return { url, ok: false, reason: `not an accepted image type (${contentType || "none"})`, contentType };
        }
        const declared = Number(res.headers.get("content-length") ?? "0");
        if (declared > MAX_BYTES) {
            return { url, ok: false, reason: `too large (${declared} bytes, limit ${MAX_BYTES})`, contentType, bytes: declared };
        }

        // Read the body ourselves so a missing or wrong length cannot get past the cap.
        const chunks: Uint8Array[] = [];
        let total = 0;
        const reader = res.body?.getReader();
        if (!reader) return { url, ok: false, reason: "empty response" };
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > MAX_BYTES) {
                await reader.cancel();
                return { url, ok: false, reason: `too large (over ${MAX_BYTES} bytes)`, contentType, bytes: total };
            }
            chunks.push(value);
        }
        const buffer = Buffer.concat(chunks);

        // Proves the bytes decode as an image, in memory only (same transform as the admin upload).
        const meta = await sharp(buffer).metadata();
        const webp = await sharp(buffer).rotate().webp({ quality: 80, effort: 6 }).toBuffer();
        return {
            url,
            ok: true,
            contentType,
            bytes: total,
            width: meta.width,
            height: meta.height,
            webpBytes: webp.length,
            buffer: webp,
        };
    } catch (error) {
        const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : "";
        return { url, ok: false, reason: `${error instanceof Error ? error.message : String(error)}${cause}` };
    }
}

// A network failure (not an HTTP answer) gets two more tries before it is reported.
async function downloadWithRetry(url: string): Promise<Check> {
    let result = await downloadAndCheck(url);
    for (let attempt = 1; attempt <= 2 && !result.ok && !result.contentType && !/^HTTP /.test(result.reason ?? ""); attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
        result = await downloadAndCheck(url);
    }
    return result;
}

async function checkAll(urls: string[]): Promise<Map<string, Check>> {
    const results = new Map<string, Check>();
    let next = 0;
    async function worker() {
        while (next < urls.length) {
            const url = urls[next++];
            results.set(url, await downloadWithRetry(url));
        }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, worker));
    return results;
}

// ---------------------------------------------------------------- reporting
const kb = (n?: number) => (n === undefined ? "?" : `${(n / 1024).toFixed(0)} KB`);
const shortUrl = (url: string) => (url.length > 90 ? `${url.slice(0, 87)}...` : url);

function printPlan(refs: ImageRef[], checks: Map<string, Check>, inScope: Group[]) {
    const publicBase = `${supabaseUrl}/storage/v1/object/public/${BUCKET}/`;
    for (const group of ["main", "days", "embedded"] as Group[]) {
        const groupRefs = refs.filter((r) => r.group === group);
        const scopeNote = inScope.includes(group) ? "CHANGED BY --apply in this scope" : "left alone in this scope";
        console.log(`\n=== ${GROUP_LABEL[group]} - ${groupRefs.length} places, ${new Set(groupRefs.map((r) => r.url)).size} images [${scopeNote}] ===`);
        for (const ref of groupRefs) {
            const c = checks.get(ref.url);
            const status = c?.ok
                ? `OK ${c.contentType} ${kb(c.bytes)} ${c.width}x${c.height} -> webp ${kb(c.webpBytes)}`
                : `PROBLEM: ${c?.reason ?? "not checked"}`;
            console.log(`- ${ref.slug}  ${ref.field}`);
            console.log(`    from: ${shortUrl(ref.url)}`);
            console.log(`    to:   ${publicBase}${storageNameFor(ref.url)}`);
            console.log(`    ${status}`);
        }
    }
}

// ---------------------------------------------------------------- main
async function runRestore(file: string) {
    if (!fs.existsSync(file)) fail(`Backup file not found: ${file}`);
    const backup = JSON.parse(fs.readFileSync(file, "utf8")) as { rows?: Pick<TourRow, "id" | "slug" | "image" | "days">[] };
    if (!Array.isArray(backup.rows) || backup.rows.length === 0) fail("Backup file has no rows.");
    const rows = backup.rows;
    console.log(`${APPLY ? "RESTORING" : "DRY RUN of restore"}: ${rows.length} tour rows from ${file}`);
    console.log("Only the image and days columns are written back.");
    for (const row of rows) console.log(`- ${row.slug} (${row.id})`);
    if (!APPLY) {
        console.log("\nNothing was written. Add --apply to restore these rows.");
        return;
    }
    const db = supabaseAdmin();
    for (const row of rows) {
        const { error } = await db.from("tours").update({ image: row.image, days: row.days }).eq("id", row.id);
        if (error) fail(`Restore failed for ${row.slug}: ${error.message}`);
        console.log(`restored ${row.slug}`);
    }
    console.log("Done. Pages show the old images again after the next revalidation or redeploy.");
}

async function main() {
    if (restoreArg) return runRestore(restoreArg);

    const db = supabaseAdmin();
    const { data, error } = await db.from("tours").select("*").order("slug");
    if (error) fail(`Could not read tours: ${error.message}`);
    const rows = (data ?? []) as TourRow[];

    const allRefs = collectRefs(rows);
    const external = allRefs.filter((r) => !isOwn(r.url));
    const inScope = SCOPE_GROUPS[scopeArg];
    const urls = [...new Set(external.map((r) => r.url))];

    console.log(`${APPLY ? "APPLY" : "DRY RUN (read-only)"}  scope=${scopeArg}  site storage host=${ownHost}`);
    console.log(`${rows.length} tours read. ${allRefs.length} image places found, ${allRefs.length - external.length} already on our own storage, ${external.length} on outside hosts (${urls.length} distinct images).`);

    const hosts = new Map<string, number>();
    for (const r of external) hosts.set(new URL(r.url).host, (hosts.get(new URL(r.url).host) ?? 0) + 1);
    console.log(`Outside hosts: ${[...hosts].map(([h, n]) => `${h} (${n})`).join(", ") || "none"}`);

    console.log(`Checking ${urls.length} images (downloaded into memory only)...`);
    const checks = await checkAll(urls);
    printPlan(external, checks, inScope);

    const scoped = external.filter((r) => inScope.includes(r.group));
    const scopedUrls = [...new Set(scoped.map((r) => r.url))];
    const problems = scopedUrls.filter((u) => !checks.get(u)?.ok);
    const allProblems = urls.filter((u) => !checks.get(u)?.ok);
    const changedTours = [...new Set(scoped.map((r) => r.tourId))];

    console.log("\n--- Summary ---");
    console.log(`Scope "${scopeArg}": ${scoped.length} places, ${scopedUrls.length} distinct images to copy, ${changedTours.length} tour rows to update (columns: image${inScope.includes("days") ? ", days" : ""}).`);
    console.log(`Problems in scope: ${problems.length}. Problems in any group: ${allProblems.length}.`);
    for (const u of allProblems) console.log(`  PROBLEM ${shortUrl(u)}: ${checks.get(u)?.reason}`);
    const totalWebp = scopedUrls.reduce((n, u) => n + (checks.get(u)?.webpBytes ?? 0), 0);
    console.log(`Storage added if applied: about ${kb(totalWebp)}.`);

    if (!APPLY) {
        console.log("\nDry run only. Nothing was written to the database or to Storage.");
        console.log(`To apply: npm run migrate:images -- --scope ${scopeArg} --apply --backup <file outside the repo>`);
        return;
    }

    // ------------------------------------------------------------ APPLY (all writes live below)
    if (problems.length > 0) fail("Not applying: fix or exclude the problem images above first. Nothing was written.");
    if (scoped.length === 0) fail("Nothing to do in this scope.");

    const backupPath = path.resolve(backupArg as string);
    if (fs.existsSync(backupPath)) fail(`Backup file already exists, not overwriting: ${backupPath}`);
    const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: process.cwd() }).toString().trim();
    const rel = path.relative(repoRoot, backupPath);
    if (!rel.startsWith("..") && !path.isAbsolute(rel)) {
        fail(`The backup must be outside the git repository (${repoRoot}). Choose another path.`);
    }
    if (!fs.existsSync(path.dirname(backupPath))) fail(`Folder does not exist: ${path.dirname(backupPath)}`);

    // 1. Backup first, before any upload. "wx" refuses to overwrite.
    const toChange = rows.filter((r) => changedTours.includes(r.id));
    const storageNames = scopedUrls.map(storageNameFor);
    fs.writeFileSync(
        backupPath,
        JSON.stringify({
            createdAt: new Date().toISOString(),
            scope: scopeArg,
            bucket: BUCKET,
            note: "Rows exactly as they were before migrate-external-images. Restore with --restore.",
            storageNamesAdded: storageNames,
            rows: toChange,
        }, null, 2),
        { flag: "wx" },
    );
    const written = JSON.parse(fs.readFileSync(backupPath, "utf8")) as { rows: unknown[] };
    if (written.rows.length !== toChange.length) fail("Backup check failed (row count differs). Nothing else was written.");
    console.log(`\nBackup written and checked: ${backupPath} (${toChange.length} rows)`);

    // 2. Upload. upsert:false never overwrites; "already exists" means an earlier run did it.
    const newUrlFor = new Map<string, string>();
    for (const url of scopedUrls) {
        const name = storageNameFor(url);
        const check = checks.get(url) as Check;
        const { error: upErr } = await db.storage.from(BUCKET).upload(name, check.buffer as Buffer, {
            contentType: "image/webp",
            upsert: false,
        });
        if (upErr && !/already exists|duplicate/i.test(upErr.message)) {
            fail(`Upload failed for ${shortUrl(url)}: ${upErr.message}. Rows were not changed yet. The backup is at ${backupPath}.`);
        }
        console.log(`${upErr ? "exists" : "uploaded"} ${name}`);
        newUrlFor.set(url, db.storage.from(BUCKET).getPublicUrl(name).data.publicUrl);
    }

    // 3. Update only image and days, and only if the row is unchanged since we read it.
    for (const row of toChange) {
        const next = structuredClone({ image: row.image, days: row.days });
        walkImages(next, (group, _field, url) => (inScope.includes(group) ? newUrlFor.get(url) : undefined));
        const { data: updated, error: updErr } = await db
            .from("tours")
            .update({ image: next.image, days: next.days })
            .eq("id", row.id)
            .eq("updated_at", row.updated_at)
            .select("id");
        if (updErr) fail(`Update failed for ${row.slug}: ${updErr.message}. Backup: ${backupPath}`);
        if (!updated || updated.length === 0) {
            console.warn(`SKIPPED ${row.slug}: the row changed since it was read (someone edited it). Run again.`);
            continue;
        }
        console.log(`updated ${row.slug}`);
    }

    console.log("\n--- Undo steps ---");
    console.log(`1. Put the old values back:  npm run migrate:images -- --restore ${backupPath} --apply`);
    console.log(`2. Optional: delete the copied files from the "${BUCKET}" bucket (Supabase dashboard > Storage). Their names are in storageNamesAdded in the backup. They are harmless if left.`);
    console.log("3. Pages show the change after the next revalidation or redeploy.");
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
