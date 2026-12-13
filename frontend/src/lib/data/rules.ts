import { supabaseAdmin } from "../supabase/admin";
import {
    liveVersion,
    type Rule,
    type RuleFact,
    type RuleStatus,
    type RuleTopic,
    type RuleVersion,
} from "../rules/logic";

/**
 * Database access for the rules register (T10). Every function uses the
 * service-role client: the tables have row level security on and no public
 * policy, so drafts cannot be read with the public key.
 *
 * The decisions (what is live, what may happen next) are in ../rules/logic.ts.
 * Here, each state change names the status it expects to find, so two people
 * clicking at once cannot both win.
 */

type Row = Record<string, unknown>;

export interface RuleWithVersions {
    rule: Rule;
    versions: RuleVersion[];
}

const s = (v: unknown): string | null => (typeof v === "string" ? v : null);

function toRule(row: Row): Rule {
    return {
        id: row.id as string,
        key: row.key as string,
        title: row.title as string,
        topic: row.topic as RuleTopic,
        reviewEveryDays: Number(row.review_every_days ?? 30),
        lastCheckedOn: s(row.last_checked_on),
        lastCheckedBy: s(row.last_checked_by),
    };
}

function toFacts(value: unknown): RuleFact[] {
    if (!Array.isArray(value)) return [];
    return value
        .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
        .map((f) => ({ key: String(f.key ?? ""), label: String(f.label ?? ""), value: String(f.value ?? ""), useInEstimator: f.useInEstimator === true }));
}

function toVersion(row: Row): RuleVersion {
    return {
        id: row.id as string,
        ruleId: row.rule_id as string,
        version: Number(row.version),
        status: row.status as RuleStatus,
        answer: (row.answer as string) ?? "",
        eligibility: (row.eligibility as string) ?? "",
        facts: toFacts(row.facts),
        sourceUrl: s(row.source_url),
        issuedOn: s(row.issued_on),
        effectiveFrom: s(row.effective_from),
        lastVerifiedOn: s(row.last_verified_on),
        reviewer: s(row.reviewer),
        changeNote: (row.change_note as string) ?? "",
        createdBy: s(row.created_by),
        createdAt: row.created_at as string,
        submittedBy: s(row.submitted_by),
        submittedAt: s(row.submitted_at),
        approvedBy: s(row.approved_by),
        approvedAt: s(row.approved_at),
        reviewNote: s(row.review_note),
    };
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

export async function listRulesWithVersions(): Promise<RuleWithVersions[]> {
    const supabase = supabaseAdmin();
    const [rules, versions] = await Promise.all([
        supabase.from("rules").select("*").order("title"),
        supabase.from("rule_versions").select("*").order("version", { ascending: false }),
    ]);
    if (rules.error) throw rules.error;
    if (versions.error) throw versions.error;

    const byRule = new Map<string, RuleVersion[]>();
    for (const row of versions.data ?? []) {
        const v = toVersion(row);
        byRule.set(v.ruleId, [...(byRule.get(v.ruleId) ?? []), v]);
    }
    return (rules.data ?? []).map((row) => {
        const rule = toRule(row);
        return { rule, versions: byRule.get(rule.id) ?? [] };
    });
}

export async function getRuleWithVersions(id: string): Promise<RuleWithVersions | null> {
    const supabase = supabaseAdmin();
    const { data: ruleRow, error } = await supabase.from("rules").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!ruleRow) return null;
    const { data: versionRows, error: vError } = await supabase
        .from("rule_versions")
        .select("*")
        .eq("rule_id", id)
        .order("version", { ascending: false });
    if (vError) throw vError;
    return { rule: toRule(ruleRow), versions: (versionRows ?? []).map(toVersion) };
}

/**
 * The approved versions in effect for these keys. An unavailable rules
 * register leaves the existing FAQ answers and fee settings in use.
 */
export async function getLiveRuleVersions(keys: string[], now: Date = new Date()): Promise<Record<string, RuleVersion>> {
    const wanted = [...new Set(keys.filter(Boolean))];
    if (wanted.length === 0) return {};
    try {
        const supabase = supabaseAdmin();
        const { data: rules, error } = await supabase.from("rules").select("id, key").in("key", wanted);
        if (error || !rules || rules.length === 0) return {};
        const { data: versions, error: vError } = await supabase
            .from("rule_versions")
            .select("*")
            .in(
                "rule_id",
                rules.map((r) => r.id),
            )
            .eq("status", "approved");
        if (vError || !versions) return {};

        const out: Record<string, RuleVersion> = {};
        for (const rule of rules) {
            const live = liveVersion(
                versions.filter((v) => v.rule_id === rule.id).map(toVersion),
                now,
            );
            if (live) out[rule.key as string] = live;
        }
        return out;
    } catch {
        return {};
    }
}

export async function getLiveAnswers(keys: string[], now?: Date): Promise<Record<string, string>> {
    return Object.fromEntries(Object.entries(await getLiveRuleVersions(keys, now)).map(([key, version]) => [key, version.answer]));
}

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

export async function createRule(input: { key: string; title: string; topic: RuleTopic; reviewEveryDays: number }) {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase
        .from("rules")
        .insert({
            key: input.key,
            title: input.title,
            topic: input.topic,
            review_every_days: input.reviewEveryDays,
        })
        .select("*")
        .single();
    if (error) {
        if (error.code === "23505") throw new Error("A rule with that short name already exists.");
        throw error;
    }
    return toRule(data);
}

export async function updateRuleSettings(
    id: string,
    input: { title: string; topic: RuleTopic; reviewEveryDays: number },
) {
    const supabase = supabaseAdmin();
    const { error } = await supabase
        .from("rules")
        .update({
            title: input.title,
            topic: input.topic,
            review_every_days: input.reviewEveryDays,
            updated_at: new Date().toISOString(),
        })
        .eq("id", id);
    if (error) throw error;
}

/** Someone checked the rule against the official pages and nothing needed changing. */
export async function markRuleChecked(id: string, by: string, today: string) {
    const supabase = supabaseAdmin();
    const { error } = await supabase
        .from("rules")
        .update({ last_checked_on: today, last_checked_by: by, updated_at: new Date().toISOString() })
        .eq("id", id);
    if (error) throw error;
}

// ---------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------

export interface DraftInput {
    answer: string;
    eligibility: string;
    facts: RuleFact[];
    sourceUrl: string | null;
    issuedOn: string | null;
    lastVerifiedOn: string | null;
    reviewer: string | null;
    changeNote: string;
}

function draftRow(input: DraftInput) {
    return {
        answer: input.answer,
        eligibility: input.eligibility,
        facts: input.facts,
        source_url: input.sourceUrl,
        issued_on: input.issuedOn,
        last_verified_on: input.lastVerifiedOn,
        reviewer: input.reviewer,
        change_note: input.changeNote,
    };
}

/**
 * Start a new draft, as a copy of `copyFrom` (a version of the same rule) or
 * blank. The database allows one open draft or pending version per rule.
 */
export async function createDraft(ruleId: string, by: string, copyFrom?: string): Promise<RuleVersion> {
    const supabase = supabaseAdmin();
    const { data: latest, error: lError } = await supabase
        .from("rule_versions")
        .select("version")
        .eq("rule_id", ruleId)
        .order("version", { ascending: false })
        .limit(1);
    if (lError) throw lError;
    const next = Number(latest?.[0]?.version ?? 0) + 1;

    let base: Row = {};
    if (copyFrom) {
        const { data, error } = await supabase
            .from("rule_versions")
            .select("*")
            .eq("id", copyFrom)
            .eq("rule_id", ruleId)
            .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("That version no longer exists.");
        base = data;
    }

    const { data, error } = await supabase
        .from("rule_versions")
        .insert({
            rule_id: ruleId,
            version: next,
            status: "draft",
            answer: (base.answer as string) ?? "",
            eligibility: (base.eligibility as string) ?? "",
            facts: base.facts ?? [],
            source_url: base.source_url ?? null,
            issued_on: base.issued_on ?? null,
            last_verified_on: base.last_verified_on ?? null,
            reviewer: base.reviewer ?? null,
            change_note: "",
            created_by: by,
        })
        .select("*")
        .single();
    if (error) {
        if (error.code === "23505") throw new Error("This rule already has a draft or a version waiting for approval.");
        throw error;
    }
    return toVersion(data);
}

/** Save the fields of a draft. Only a draft can be edited. */
export async function saveDraft(versionId: string, input: DraftInput) {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase
        .from("rule_versions")
        .update(draftRow(input))
        .eq("id", versionId)
        .eq("status", "draft")
        .select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw new Error("This version is no longer a draft, so it cannot be edited.");
}

async function transition(
    versionId: string,
    from: RuleStatus,
    patch: Record<string, unknown>,
    failure: string,
): Promise<void> {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase
        .from("rule_versions")
        .update(patch)
        .eq("id", versionId)
        .eq("status", from)
        .select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw new Error(failure);
}

export function submitVersion(versionId: string, by: string) {
    return transition(
        versionId,
        "draft",
        { status: "pending", submitted_by: by, submitted_at: new Date().toISOString(), review_note: null },
        "This version is no longer a draft.",
    );
}

export function withdrawVersion(versionId: string) {
    return transition(
        versionId,
        "pending",
        { status: "draft", submitted_by: null, submitted_at: null },
        "This version is no longer waiting for approval.",
    );
}

export function approveVersion(versionId: string, by: string, effectiveFrom: Date) {
    return transition(
        versionId,
        "pending",
        {
            status: "approved",
            approved_by: by,
            approved_at: new Date().toISOString(),
            effective_from: effectiveFrom.toISOString(),
            review_note: null,
        },
        "This version is no longer waiting for approval.",
    );
}

export function rejectVersion(versionId: string, by: string, note: string) {
    return transition(
        versionId,
        "pending",
        // The note carries who sent it back, as there is no column for it.
        { status: "rejected", review_note: `${note} (${by})`, approved_by: null, approved_at: null, submitted_by: null },
        "This version is no longer waiting for approval.",
    );
}

export function reopenVersion(versionId: string) {
    return transition(versionId, "rejected", { status: "draft", submitted_at: null }, "This version is not rejected.");
}

/** Take a scheduled version back to a draft before it goes live. */
export async function unscheduleVersion(versionId: string, now: Date = new Date()) {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase
        .from("rule_versions")
        .update({ status: "draft", approved_by: null, approved_at: null, effective_from: null })
        .eq("id", versionId)
        .eq("status", "approved")
        .gt("effective_from", now.toISOString())
        .select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw new Error("This version is already live, so it cannot be unscheduled.");
}

export async function deleteDraft(versionId: string) {
    const supabase = supabaseAdmin();
    const { data, error } = await supabase
        .from("rule_versions")
        .delete()
        .eq("id", versionId)
        .eq("status", "draft")
        .select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw new Error("Only a draft can be deleted.");
}

/**
 * Roll back: publish the wording of an earlier approved version again, as a
 * new version that is live straight away. The history only moves forward, so
 * what was live before the rollback stays on record.
 */
export async function restoreVersion(versionId: string, by: string, now: Date = new Date()): Promise<RuleVersion> {
    const supabase = supabaseAdmin();
    const { data: source, error } = await supabase.from("rule_versions").select("*").eq("id", versionId).maybeSingle();
    if (error) throw error;
    if (!source || source.status !== "approved") throw new Error("Only an approved version can be restored.");

    const { data: latest, error: lError } = await supabase
        .from("rule_versions")
        .select("version")
        .eq("rule_id", source.rule_id)
        .order("version", { ascending: false })
        .limit(1);
    if (lError) throw lError;
    const next = Number(latest?.[0]?.version ?? 0) + 1;

    const { data, error: iError } = await supabase
        .from("rule_versions")
        .insert({
            rule_id: source.rule_id,
            version: next,
            status: "approved",
            answer: source.answer,
            eligibility: source.eligibility,
            facts: source.facts,
            source_url: source.source_url,
            issued_on: source.issued_on,
            last_verified_on: source.last_verified_on,
            reviewer: source.reviewer,
            change_note: `Rolled back to version ${source.version}`,
            created_by: by,
            submitted_by: by,
            submitted_at: now.toISOString(),
            approved_by: by,
            approved_at: now.toISOString(),
            effective_from: now.toISOString(),
        })
        .select("*")
        .single();
    if (iError) {
        if (iError.code === "23505") throw new Error("Another change was saved at the same moment. Reload and try again.");
        throw iError;
    }
    return toVersion(data);
}
