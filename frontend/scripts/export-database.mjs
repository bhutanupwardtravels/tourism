#!/usr/bin/env node
/**
 * Manual database export (T07.3). Writes one JSON file per table plus a
 * manifest with row counts. Read-only: it only runs select queries.
 *
 *   node scripts/export-database.mjs <output-dir> [--include-personal]
 *
 * Settings come from the environment or frontend/.env.local:
 *   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 *
 * Tables that hold travellers' personal details (enquiries and promotion
 * leads) are skipped unless --include-personal is given, so an export can be
 * shared or used for a restore demonstration without exposing customer
 * records. Storage images are not part of this export: see
 * docs/backup-and-rollback.md.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const PUBLIC_TABLES = [
    "about", "destinations", "experience_types", "experiences", "global_costs",
    "hotels", "promo_campaigns", "rate_limit_hits", "rule_versions", "rules",
    "site_contact", "site_faq", "site_operator_emails", "site_promotions",
    "testimonials", "tours",
];
const PERSONAL_TABLES = ["tour_requests", "promo_leads"];

const args = process.argv.slice(2);
const outDir = args.find((a) => !a.startsWith("--"));
const includePersonal = args.includes("--include-personal");
if (!outDir) {
    console.error("Usage: node scripts/export-database.mjs <output-dir> [--include-personal]");
    process.exit(1);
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

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
    process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

fs.mkdirSync(outDir, { recursive: true });
const manifest = { exportedAt: new Date().toISOString(), includePersonal, tables: {}, skipped: [] };

async function exportTable(table) {
    const rows = [];
    const page = 1000;
    for (let from = 0; ; from += page) {
        const { data, error } = await supabase.from(table).select("*").range(from, from + page - 1);
        if (error) return { error: error.message };
        rows.push(...data);
        if (data.length < page) break;
    }
    fs.writeFileSync(path.join(outDir, `${table}.json`), JSON.stringify(rows, null, 2));
    return { rows: rows.length };
}

const tables = includePersonal ? [...PUBLIC_TABLES, ...PERSONAL_TABLES] : PUBLIC_TABLES;
if (!includePersonal) manifest.skipped.push(...PERSONAL_TABLES.map((t) => `${t} (personal data)`));

for (const table of tables) {
    const result = await exportTable(table);
    manifest.tables[table] = result;
    console.log(table.padEnd(24), result.error ? `ERROR ${result.error}` : `${result.rows} rows`);
}
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
