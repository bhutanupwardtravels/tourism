/**
 * The rules register (T10): the decisions, kept free of any database or
 * framework import so they can be tested on their own.
 *
 * A "rule" is one fact area (visa, guide, SDF refund ...). Its wording lives in
 * versions. A version is private until someone approves it, and goes live at
 * its publish time. The live version is whichever approved version is the
 * highest-numbered one whose publish time has passed; rolling back is
 * approving a copy of an older version as a new one, so the history only ever
 * moves forward.
 */

export const RULE_TOPICS = ["visa", "permit", "sdf", "refund", "guide", "travel", "other"] as const;
export type RuleTopic = (typeof RULE_TOPICS)[number];

export const RULE_TOPIC_LABELS: Record<RuleTopic, string> = {
    visa: "Visa",
    permit: "Permit",
    sdf: "Sustainable Development Fee",
    refund: "Refund",
    guide: "Guide",
    travel: "Travel rules",
    other: "Other",
};

export type RuleStatus = "draft" | "pending" | "approved" | "rejected";

export interface RuleFact {
    /** Machine name. A few are checked against the fee rows (see FACT_FEE_CHECKS). */
    key: string;
    label: string;
    value: string;
    useInEstimator?: boolean;
}

export interface Rule {
    id: string;
    key: string;
    title: string;
    topic: RuleTopic;
    reviewEveryDays: number;
    lastCheckedOn: string | null;
    lastCheckedBy: string | null;
}

export interface RuleVersion {
    id: string;
    ruleId: string;
    version: number;
    status: RuleStatus;
    answer: string;
    eligibility: string;
    facts: RuleFact[];
    sourceUrl: string | null;
    issuedOn: string | null;
    /** When it goes live. Set on approval. */
    effectiveFrom: string | null;
    lastVerifiedOn: string | null;
    reviewer: string | null;
    changeNote: string;
    createdBy: string | null;
    createdAt: string;
    submittedBy: string | null;
    submittedAt: string | null;
    approvedBy: string | null;
    approvedAt: string | null;
    reviewNote: string | null;
}

// ---------------------------------------------------------------------------
// Which version is live
// ---------------------------------------------------------------------------

function ms(value: string | null | undefined): number {
    if (!value) return Number.NaN;
    return new Date(value).getTime();
}

/** The version visitors see: highest-numbered approved version already in effect. */
export function liveVersion(versions: RuleVersion[], now: Date): RuleVersion | null {
    let best: RuleVersion | null = null;
    for (const v of versions) {
        if (v.status !== "approved") continue;
        const from = ms(v.effectiveFrom);
        if (!(from <= now.getTime())) continue; // NaN (never set) is not live
        if (!best || v.version > best.version) best = v;
    }
    return best;
}

/** The approved version that will go live next, if one is scheduled. */
export function scheduledVersion(versions: RuleVersion[], now: Date): RuleVersion | null {
    let best: RuleVersion | null = null;
    for (const v of versions) {
        if (v.status !== "approved") continue;
        const from = ms(v.effectiveFrom);
        if (!(from > now.getTime())) continue;
        if (!best || from < ms(best.effectiveFrom)) best = v;
    }
    return best;
}

/** A draft or a version waiting for approval. Only one may be open at a time. */
export function openVersion(versions: RuleVersion[]): RuleVersion | null {
    return versions.find((v) => v.status === "draft" || v.status === "pending") ?? null;
}

// ---------------------------------------------------------------------------
// What may happen to a version
// ---------------------------------------------------------------------------

export type RuleAction =
    | "edit"
    | "delete"
    | "submit"
    | "withdraw"
    | "approve"
    | "reject"
    | "reopen"
    | "unschedule"
    | "restore";

/**
 * The actions open to a version in its current state. `restore` (roll back to
 * this wording) is open to any approved version that is not the live one.
 */
export function allowedActions(version: RuleVersion, versions: RuleVersion[], now: Date): RuleAction[] {
    const live = liveVersion(versions, now);
    switch (version.status) {
        case "draft":
            return ["edit", "delete", "submit"];
        case "pending":
            return ["approve", "reject", "withdraw"];
        case "rejected":
            return ["reopen"];
        case "approved": {
            const from = ms(version.effectiveFrom);
            if (from > now.getTime()) return ["unschedule"];
            return live && live.id === version.id ? [] : ["restore"];
        }
    }
}

export function canStartDraft(versions: RuleVersion[]): boolean {
    return openVersion(versions) === null;
}

// ---------------------------------------------------------------------------
// Submitting needs a complete record
// ---------------------------------------------------------------------------

export interface DraftFields {
    answer: string;
    eligibility: string;
    sourceUrl: string | null;
    lastVerifiedOn: string | null;
    reviewer: string | null;
    facts: RuleFact[];
}

/** What is missing before a draft can be sent for approval. Empty means ready. */
export function missingForApproval(fields: DraftFields): string[] {
    const missing: string[] = [];
    if (!fields.answer.trim()) missing.push("the approved wording");
    if (!fields.sourceUrl || !isHttpUrl(fields.sourceUrl)) missing.push("an official source link (https://…)");
    if (!fields.lastVerifiedOn) missing.push("the date it was last checked against the source");
    if (!fields.reviewer || !fields.reviewer.trim()) missing.push("who checked it");
    return missing;
}

export function isHttpUrl(value: string): boolean {
    try {
        const u = new URL(value);
        return u.protocol === "https:" || u.protocol === "http:";
    } catch {
        return false;
    }
}

// ---------------------------------------------------------------------------
// Dates: the team works in Bhutan time (UTC+6, no daylight saving)
// ---------------------------------------------------------------------------

const BHUTAN_OFFSET_MS = 6 * 60 * 60 * 1000;

/** "2026-12-20T09:30" typed in Bhutan time → the moment it means. null if unreadable. */
export function parseBhutanLocal(value: string): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
    if (!m) return null;
    const [, y, mo, d, h, mi] = m.map(Number);
    const utc = Date.UTC(y, mo - 1, d, h, mi) - BHUTAN_OFFSET_MS;
    const date = new Date(utc);
    // Reject 31 February and the like: Date rolls them over silently.
    const back = new Date(utc + BHUTAN_OFFSET_MS);
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
    return date;
}

/** A moment shown as Bhutan time, e.g. "20 Dec 2026, 09:30". */
export function formatBhutan(value: string | Date | null): string {
    if (!value) return "—";
    const date = typeof value === "string" ? new Date(value) : value;
    if (Number.isNaN(date.getTime())) return "—";
    const shifted = new Date(date.getTime() + BHUTAN_OFFSET_MS);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const hh = String(shifted.getUTCHours()).padStart(2, "0");
    const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
    return `${shifted.getUTCDate()} ${months[shifted.getUTCMonth()]} ${shifted.getUTCFullYear()}, ${hh}:${mm}`;
}

/** A calendar date (YYYY-MM-DD) shown as "13 Dec 2026". */
export function formatDay(value: string | null): string {
    if (!value) return "—";
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!m) return "—";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
}

/** Today's calendar date in Bhutan, YYYY-MM-DD. */
export function todayInBhutan(now: Date): string {
    return new Date(now.getTime() + BHUTAN_OFFSET_MS).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Review reminders
// ---------------------------------------------------------------------------

export type ReviewState = "never" | "ok" | "due-soon" | "overdue";

export interface ReviewStatus {
    state: ReviewState;
    /** The day the next check is due, YYYY-MM-DD, or null if it has never been checked. */
    dueOn: string | null;
    daysLeft: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** "Due soon" starts this many days before the due day. */
export const REVIEW_WARNING_DAYS = 7;

/**
 * When a rule next needs checking against the official pages. The clock starts
 * at the later of the last "checked" stamp and the live version's own
 * last-verified date.
 */
export function reviewStatus(rule: Rule, live: RuleVersion | null, now: Date): ReviewStatus {
    const candidates = [rule.lastCheckedOn, live?.lastVerifiedOn ?? null].filter(
        (d): d is string => !!d && /^\d{4}-\d{2}-\d{2}/.test(d),
    );
    if (candidates.length === 0) return { state: "never", dueOn: null, daysLeft: null };
    const last = candidates.sort().at(-1)!.slice(0, 10);
    const due = new Date(Date.parse(`${last}T00:00:00Z`) + rule.reviewEveryDays * DAY_MS);
    const today = Date.parse(`${todayInBhutan(now)}T00:00:00Z`);
    const daysLeft = Math.round((due.getTime() - today) / DAY_MS);
    const state: ReviewState = daysLeft < 0 ? "overdue" : daysLeft <= REVIEW_WARNING_DAYS ? "due-soon" : "ok";
    return { state, dueOn: due.toISOString().slice(0, 10), daysLeft };
}

// ---------------------------------------------------------------------------
// Feeding the FAQ
// ---------------------------------------------------------------------------

export interface FaqLike {
    question: string;
    answer: string;
    ruleKey?: string;
}

/**
 * An FAQ item linked to a rule shows the rule's live wording. With no live
 * version (not yet approved, or the rules tables are unavailable) the item's
 * own stored answer stays, so nothing on the site ever goes blank.
 */
export function applyLiveRules<T extends FaqLike>(items: T[], liveAnswers: Record<string, string>): T[] {
    return items.map((item) => {
        const live = item.ruleKey ? liveAnswers[item.ruleKey] : undefined;
        return live && live.trim() ? { ...item, answer: live } : item;
    });
}

// ---------------------------------------------------------------------------
// Rule facts against the fee rows the estimator charges
// ---------------------------------------------------------------------------

/** A fee row, as far as the check needs to see it. */
export interface FeeRow {
    title: string;
    price: number;
    type: string;
    appliesTo: string;
    travelerCategory: string;
    chargeBasis?: string;
}

interface FeeCheck {
    label: string;
    /** Picks the fee row that should carry this number. */
    match: (fee: FeeRow) => boolean;
}

/**
 * Fact keys that correspond to a fee the estimator charges. A fact with one of
 * these keys is compared with the matching fee row; the others are just
 * recorded wording.
 */
export const FACT_FEE_CHECKS: Record<string, FeeCheck> = {
    sdf_adult_usd: {
        label: "Adult SDF per night (international)",
        match: (f) => f.type === "daily" && f.appliesTo === "international" && f.travelerCategory === "adult" && /sdf/i.test(f.title),
    },
    sdf_child_usd: {
        label: "Child (6 to 11) SDF per night (international)",
        match: (f) => f.type === "daily" && f.appliesTo === "international" && f.travelerCategory === "child_6_12" && /sdf/i.test(f.title),
    },
    visa_fee_usd: {
        label: "Visa fee per person (adult row)",
        match: (f) => f.type === "fixed" && f.appliesTo === "international" && f.travelerCategory === "adult" && /visa/i.test(f.title),
    },
};

const ESTIMATOR_RULE_FACTS = {
    "sdf-rates": ["sdf_adult_usd", "sdf_child_usd"],
    "visa-and-permit": ["visa_fee_usd"],
} as const;

export const ESTIMATOR_RULE_KEYS = Object.keys(ESTIMATOR_RULE_FACTS);

export function canUseEstimatorFact(ruleKey: string, factKey: string): boolean {
    const entry = Object.entries(ESTIMATOR_RULE_FACTS).find(([key]) => key === ruleKey);
    return Boolean(entry && (entry[1] as readonly string[]).includes(factKey));
}

/** A USD amount, including zero for an explicitly approved waiver. */
export function estimatorFactAmount(value: string): number | null {
    const text = value.trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const amount = Number(text);
    return Number.isSafeInteger(Math.round(amount * 100)) ? amount : null;
}

/** Overlay explicitly selected, live facts on their existing fee rows. */
export function applyEstimatorRuleFacts<T extends FeeRow>(fees: T[], rules: Record<string, Pick<RuleVersion, "facts">>): T[] {
    const amounts = new Map<string, number>();
    for (const [ruleKey, keys] of Object.entries(ESTIMATOR_RULE_FACTS)) {
        for (const key of keys) {
            const matches = rules[ruleKey]?.facts.filter((fact) => fact.key === key && fact.useInEstimator === true) ?? [];
            const amount = matches.length === 1 ? estimatorFactAmount(matches[0].value) : null;
            if (amount !== null) amounts.set(key, amount);
        }
    }

    if (amounts.size === 0) return fees;
    return fees.map((fee) => {
        if (fee.chargeBasis === "per_group") return fee;
        for (const [key, amount] of amounts) {
            const matches = key === "visa_fee_usd"
                ? fee.type === "fixed" && fee.appliesTo === "international" && /^visa processing(?: \(.+\))?$/i.test(fee.title)
                : FACT_FEE_CHECKS[key].match(fee);
            if (matches) return { ...fee, price: amount };
        }
        return fee;
    });
}

export interface FactCheckResult {
    key: string;
    label: string;
    ruleValue: string;
    status: "match" | "differs" | "no-fee-row" | "not-a-number";
    feeTitle?: string;
    feePrice?: number;
}

/** Compare the checkable facts of a version with the fee rows. */
export function checkFactsAgainstFees(facts: RuleFact[], fees: FeeRow[]): FactCheckResult[] {
    const results: FactCheckResult[] = [];
    for (const fact of facts) {
        const check = FACT_FEE_CHECKS[fact.key];
        if (!check) continue;
        const wanted = Number(fact.value.replace(/[, ]/g, ""));
        if (!Number.isFinite(wanted)) {
            results.push({ key: fact.key, label: check.label, ruleValue: fact.value, status: "not-a-number" });
            continue;
        }
        const row = fees.find(check.match);
        if (!row) {
            results.push({ key: fact.key, label: check.label, ruleValue: fact.value, status: "no-fee-row" });
            continue;
        }
        results.push({
            key: fact.key,
            label: check.label,
            ruleValue: fact.value,
            status: row.price === wanted ? "match" : "differs",
            feeTitle: row.title,
            feePrice: row.price,
        });
    }
    return results;
}
