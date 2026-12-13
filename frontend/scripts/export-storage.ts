/**
 * Storage image export (T07.3). Copies every object in every Supabase Storage
 * bucket to a folder on this computer and writes manifest.json (bucket, path,
 * size, content type, sha256). The database export does not include images,
 * so this is the other half of the backup.
 *
 *   npm run export:storage -- --out <dir> [--dry-run] [--bucket <name>]
 *
 *   --out <dir>      Where to write. Must be OUTSIDE the git repository.
 *                    Must not exist yet, or be empty. Paths are kept as
 *                    <dir>/<bucket>/<object path>.
 *   --dry-run        List only. Prints counts and sizes, downloads nothing,
 *                    writes nothing.
 *   --bucket <name>  Only this bucket (can be repeated). Default: all buckets.
 *
 * READ-ONLY. It only lists buckets, lists objects and downloads objects. It
 * never uploads, deletes, moves or changes anything in Storage or the
 * database. Settings come from the environment or frontend/.env.local:
 *   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 * See docs/backup-and-rollback.md.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { supabaseAdmin } from "../src/lib/supabase/admin";

dotenv.config({
    path: [path.join(__dirname, "../.env.local"), path.join(__dirname, "../.env")],
    quiet: true,
});

const PAGE_SIZE = 1000;
const CONCURRENCY = 4;
const RETRIES = 3;

type StorageObject = {
    bucket: string;
    path: string;
    size: number | null;
    contentType: string | null;
};

type ManifestFile = {
    bucket: string;
    path: string;
    size: number;
    contentType: string | null;
    sha256: string;
};

function fail(message: string): never {
    console.error(message);
    process.exit(1);
}

function parseArgs(argv: string[]) {
    let out: string | undefined;
    let dryRun = false;
    const buckets: string[] = [];
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === "--dry-run") dryRun = true;
        else if (a === "--out") out = argv[++i];
        else if (a === "--bucket") {
            const b = argv[++i];
            if (b) buckets.push(b);
        } else fail(`Unknown argument: ${a}\nUsage: npm run export:storage -- --out <dir> [--dry-run] [--bucket <name>]`);
    }
    if (!dryRun && !out) fail("Missing --out <dir>. Add --dry-run to only list.");
    return { out, dryRun, buckets };
}

function isInside(child: string, parent: string): boolean {
    const rel = path.relative(parent, child);
    return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

/** Resolve symlinks for the part of the path that exists. */
function realResolve(p: string): string {
    let current = path.resolve(p);
    const rest: string[] = [];
    while (!fs.existsSync(current)) {
        rest.unshift(path.basename(current));
        const parent = path.dirname(current);
        if (parent === current) break;
        current = parent;
    }
    return path.join(fs.realpathSync(current), ...rest);
}

function gitTopLevel(dir: string): string | null {
    try {
        return execFileSync("git", ["-C", dir, "rev-parse", "--show-toplevel"], {
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        }).trim();
    } catch {
        return null;
    }
}

/** Refuse any output folder inside a git repository (this one or any other). */
function checkOutsideRepo(outArg: string): string {
    const out = realResolve(outArg);
    const scriptRepo = gitTopLevel(__dirname);
    if (scriptRepo && isInside(out, fs.realpathSync(scriptRepo))) {
        fail(`Refusing to write inside the git repository (${scriptRepo}). Choose a folder outside it.`);
    }
    // Nearest existing ancestor: if it is in any git work tree, refuse.
    let existing = out;
    while (!fs.existsSync(existing)) existing = path.dirname(existing);
    const otherRepo = gitTopLevel(existing);
    if (otherRepo) {
        fail(`Refusing to write inside a git repository (${otherRepo}). Choose a folder outside it.`);
    }
    return out;
}

function checkEmpty(out: string) {
    if (!fs.existsSync(out)) return;
    if (!fs.statSync(out).isDirectory()) fail(`${out} exists and is not a folder.`);
    if (fs.readdirSync(out).length > 0) {
        fail(`${out} is not empty. Use a new or empty folder so old and new exports are not mixed.`);
    }
}

async function withRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= RETRIES; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;
            if (attempt < RETRIES) await new Promise((r) => setTimeout(r, 500 * attempt));
        }
    }
    const reason = lastError instanceof Error ? lastError.message : String(lastError);
    throw new Error(`${label}: ${reason}`);
}

/** Walk a bucket and return every object (folders are followed, not returned). */
async function listBucket(bucket: string): Promise<StorageObject[]> {
    const storage = supabaseAdmin().storage.from(bucket);
    const objects: StorageObject[] = [];
    const folders: string[] = [""];
    while (folders.length > 0) {
        const prefix = folders.shift() as string;
        for (let offset = 0; ; offset += PAGE_SIZE) {
            const entries = await withRetry(`list ${bucket}/${prefix}`, async () => {
                const { data, error } = await storage.list(prefix, {
                    limit: PAGE_SIZE,
                    offset,
                    sortBy: { column: "name", order: "asc" },
                });
                if (error) throw error;
                return data ?? [];
            });
            for (const entry of entries) {
                const full = prefix ? `${prefix}/${entry.name}` : entry.name;
                // Folders have no id and no metadata.
                if (entry.id === null || entry.id === undefined) {
                    folders.push(full);
                } else {
                    const meta = (entry.metadata ?? {}) as { size?: number; mimetype?: string };
                    objects.push({
                        bucket,
                        path: full,
                        size: typeof meta.size === "number" ? meta.size : null,
                        contentType: meta.mimetype ?? null,
                    });
                }
            }
            if (entries.length < PAGE_SIZE) break;
        }
    }
    return objects;
}

function safeTarget(out: string, obj: StorageObject): string {
    const segments = obj.path.split("/");
    if (segments.some((s) => s === "" || s === "." || s === "..") || path.isAbsolute(obj.path)) {
        throw new Error(`Unsafe object path "${obj.path}" in bucket "${obj.bucket}"`);
    }
    const target = path.join(out, obj.bucket, ...segments);
    if (!isInside(target, path.join(out, obj.bucket))) {
        throw new Error(`Object path escapes the output folder: ${obj.path}`);
    }
    return target;
}

async function downloadObject(out: string, obj: StorageObject): Promise<ManifestFile> {
    const target = safeTarget(out, obj);
    const bytes = await withRetry(`download ${obj.bucket}/${obj.path}`, async () => {
        const { data, error } = await supabaseAdmin().storage.from(obj.bucket).download(obj.path);
        if (error) throw error;
        return Buffer.from(await data.arrayBuffer());
    });
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes);
    return {
        bucket: obj.bucket,
        path: obj.path,
        size: bytes.length,
        contentType: obj.contentType,
        sha256: createHash("sha256").update(bytes).digest("hex"),
    };
}

function formatBytes(n: number): string {
    if (n < 1024) return `${n} B`;
    const units = ["KB", "MB", "GB", "TB"];
    let value = n;
    let unit = -1;
    do {
        value /= 1024;
        unit++;
    } while (value >= 1024 && unit < units.length - 1);
    return `${value.toFixed(2)} ${units[unit]} (${n} bytes)`;
}

async function main() {
    const { out: outArg, dryRun, buckets: wanted } = parseArgs(process.argv.slice(2));

    let out: string | undefined;
    if (outArg) {
        out = checkOutsideRepo(outArg);
        if (!dryRun) checkEmpty(out);
    }

    const { data: allBuckets, error } = await supabaseAdmin().storage.listBuckets();
    if (error) fail(`Could not list buckets: ${error.message}`);
    const available = allBuckets ?? [];
    const names = wanted.length > 0 ? wanted : available.map((b) => b.name);
    for (const name of names) {
        if (!available.some((b) => b.name === name)) fail(`Bucket "${name}" does not exist.`);
    }

    console.log(dryRun ? "Dry run: listing only, nothing is downloaded." : `Exporting to ${out}`);

    const objects: StorageObject[] = [];
    const bucketSummary: { name: string; public: boolean; objects: number; bytes: number | null }[] = [];
    for (const name of names) {
        const list = await listBucket(name);
        objects.push(...list);
        const known = list.every((o) => o.size !== null);
        const bytes = known ? list.reduce((s, o) => s + (o.size as number), 0) : null;
        bucketSummary.push({
            name,
            public: available.find((b) => b.name === name)?.public ?? false,
            objects: list.length,
            bytes,
        });
        console.log(`  ${name}: ${list.length} objects, ${bytes === null ? "size unknown" : formatBytes(bytes)}`);
    }

    const totalListed = bucketSummary.reduce((s, b) => s + (b.bytes ?? 0), 0);
    console.log(`Listed ${objects.length} objects in ${names.length} bucket(s), ${formatBytes(totalListed)}.`);
    if (dryRun) return;

    const outDir = out as string;
    fs.mkdirSync(outDir, { recursive: true });

    const files: ManifestFile[] = [];
    const failures: { bucket: string; path: string; error: string }[] = [];
    const mismatches: { bucket: string; path: string; listedSize: number; downloadedSize: number }[] = [];
    let next = 0;
    let done = 0;
    async function worker() {
        while (next < objects.length) {
            const obj = objects[next++];
            try {
                const file = await downloadObject(outDir, obj);
                if (obj.size !== null && obj.size !== file.size) {
                    mismatches.push({ bucket: obj.bucket, path: obj.path, listedSize: obj.size, downloadedSize: file.size });
                }
                files.push(file);
            } catch (e) {
                failures.push({ bucket: obj.bucket, path: obj.path, error: e instanceof Error ? e.message : String(e) });
            }
            done++;
            if (done % 25 === 0 || done === objects.length) console.log(`  downloaded ${done}/${objects.length}`);
        }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, objects.length) }, worker));

    files.sort((a, b) => (a.bucket + "/" + a.path).localeCompare(b.bucket + "/" + b.path));
    const totalBytes = files.reduce((s, f) => s + f.size, 0);
    const manifest = {
        exportedAt: new Date().toISOString(),
        buckets: bucketSummary,
        totals: { objects: files.length, bytes: totalBytes },
        failures,
        sizeMismatches: mismatches,
        files,
    };
    fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

    console.log(`Downloaded ${files.length} of ${objects.length} objects, ${formatBytes(totalBytes)}.`);
    console.log(`Wrote ${path.join(outDir, "manifest.json")}`);
    if (mismatches.length > 0) console.error(`WARNING: ${mismatches.length} file(s) differ in size from the listing. See manifest.`);
    if (failures.length > 0) {
        console.error(`FAILED: ${failures.length} object(s) could not be downloaded. See manifest.`);
        process.exit(1);
    }
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
