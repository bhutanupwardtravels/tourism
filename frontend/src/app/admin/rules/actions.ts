"use server";

import { revalidatePath } from "next/cache";
import { getAdminUser, type AuthUser } from "@/lib/supabase/server";
import { revalidateFaqPages } from "@/lib/revalidate-faq";
import * as db from "@/lib/data/rules";
import { listRulesWithVersions } from "@/lib/data/rules";
import { draftSchema, newRuleSchema, ruleSettingsSchema, type DraftFormValues } from "@/lib/rules/schema";
import { liveVersion, missingForApproval, parseBhutanLocal, todayInBhutan } from "@/lib/rules/logic";

export interface RuleActionResult {
    success: boolean;
    message: string;
    /** Set by createRuleAction so the form can open the new rule. */
    id?: string;
}

/** Whoever is named on a change: their address, which is how BUT will recognise them. */
function who(user: AuthUser): string {
    return user.email || user.username || user.id;
}

/**
 * Every action runs as a signed-in admin, and turns a thrown error into a
 * message the page can show. Messages thrown by the data layer are written for
 * people, so they are passed through; anything else gets a generic line.
 */
async function guarded(
    run: (user: AuthUser) => Promise<RuleActionResult>,
    fallback: string,
): Promise<RuleActionResult> {
    const user = await getAdminUser();
    if (!user) return { success: false, message: "Unauthorized" };
    try {
        return await run(user);
    } catch (error) {
        const known = error instanceof Error && error.message && !/^(PGRST|\{)/.test(error.message);
        console.error("[rules]", error);
        return { success: false, message: known ? (error as Error).message : fallback };
    }
}

function firstIssue(error: { issues: { message: string }[] }): string {
    return error.issues[0]?.message ?? "Check the form and try again.";
}

function refresh(ruleId: string, alsoPublic = false) {
    revalidatePath("/admin/rules");
    revalidatePath(`/admin/rules/${ruleId}`);
    revalidatePath("/admin/faq");
    if (alsoPublic) {
        revalidateFaqPages();
        revalidatePath("/plan-my-trip");
    }
}

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

export async function createRuleAction(input: {
    key: string;
    title: string;
    topic: string;
    reviewEveryDays: number;
}): Promise<RuleActionResult> {
    return guarded(async () => {
        const parsed = newRuleSchema.safeParse(input);
        if (!parsed.success) return { success: false, message: firstIssue(parsed.error) };
        const rule = await db.createRule(parsed.data);
        refresh(rule.id);
        return { success: true, message: "Rule created. Start a draft to write its wording.", id: rule.id };
    }, "Could not create the rule.");
}

export async function updateRuleSettingsAction(
    ruleId: string,
    input: { title: string; topic: string; reviewEveryDays: number },
): Promise<RuleActionResult> {
    return guarded(async () => {
        const parsed = ruleSettingsSchema.safeParse(input);
        if (!parsed.success) return { success: false, message: firstIssue(parsed.error) };
        await db.updateRuleSettings(ruleId, parsed.data);
        refresh(ruleId);
        return { success: true, message: "Rule settings saved." };
    }, "Could not save the rule settings.");
}

/** "I checked this against the official pages today and it still holds." */
export async function markCheckedAction(ruleId: string): Promise<RuleActionResult> {
    return guarded(async (user) => {
        await db.markRuleChecked(ruleId, who(user), todayInBhutan(new Date()));
        refresh(ruleId);
        return { success: true, message: "Recorded as checked today." };
    }, "Could not record the check.");
}

// ---------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------

export async function startDraftAction(ruleId: string, copyFrom?: string): Promise<RuleActionResult> {
    return guarded(async (user) => {
        await db.createDraft(ruleId, who(user), copyFrom);
        refresh(ruleId);
        return { success: true, message: "Draft started. Nothing on the site changes until it is approved." };
    }, "Could not start a draft.");
}

export async function saveDraftAction(
    ruleId: string,
    versionId: string,
    values: DraftFormValues,
): Promise<RuleActionResult> {
    return guarded(async () => {
        const parsed = draftSchema.safeParse(values);
        if (!parsed.success) return { success: false, message: firstIssue(parsed.error) };
        await db.saveDraft(versionId, parsed.data);
        refresh(ruleId);
        return { success: true, message: "Draft saved. It is private until approved." };
    }, "Could not save the draft.");
}

/** Save the draft and send it for approval in one step, so no edit is lost. */
export async function submitDraftAction(
    ruleId: string,
    versionId: string,
    values: DraftFormValues,
): Promise<RuleActionResult> {
    return guarded(async (user) => {
        const parsed = draftSchema.safeParse(values);
        if (!parsed.success) return { success: false, message: firstIssue(parsed.error) };
        const missing = missingForApproval(parsed.data);
        if (missing.length > 0) {
            return { success: false, message: `Before sending for approval, add ${missing.join(", ")}.` };
        }
        await db.saveDraft(versionId, parsed.data);
        await db.submitVersion(versionId, who(user));
        refresh(ruleId);
        return { success: true, message: "Sent for approval. It is still private." };
    }, "Could not send the draft for approval.");
}

export async function withdrawAction(ruleId: string, versionId: string): Promise<RuleActionResult> {
    return guarded(async () => {
        await db.withdrawVersion(versionId);
        refresh(ruleId);
        return { success: true, message: "Taken back to a draft." };
    }, "Could not withdraw it.");
}

/**
 * Approve a version waiting for approval. `when` is "now" or a date and time
 * typed in Bhutan time (YYYY-MM-DDTHH:mm). A time in the future schedules it:
 * the old wording stays live until then.
 */
export async function approveAction(ruleId: string, versionId: string, when: string): Promise<RuleActionResult> {
    return guarded(async (user) => {
        const now = new Date();
        const effective = when === "now" ? now : parseBhutanLocal(when);
        if (!effective) return { success: false, message: "Enter the publish time as a date and time." };
        // A few minutes' grace so "now" typed a moment ago is not refused.
        if (effective.getTime() < now.getTime() - 5 * 60 * 1000) {
            return { success: false, message: "That publish time has already passed. Choose now or a later time." };
        }

        const me = who(user);
        if (process.env.RULES_REQUIRE_SECOND_APPROVER === "true") {
            const all = await listRulesWithVersions();
            const version = all.flatMap((r) => r.versions).find((v) => v.id === versionId);
            if (!version) return { success: false, message: "That version no longer exists." };
            if (version.submittedBy === me || version.createdBy === me) {
                return { success: false, message: "A different admin has to approve a change you wrote or sent." };
            }
        }

        await db.approveVersion(versionId, me, effective < now ? now : effective);
        refresh(ruleId, true);
        const live = effective.getTime() <= now.getTime();
        return {
            success: true,
            message: live
                ? "Approved and live. FAQ items that follow this rule now show it."
                : "Approved and scheduled. The current wording stays live until then.",
        };
    }, "Could not approve it.");
}

export async function rejectAction(ruleId: string, versionId: string, note: string): Promise<RuleActionResult> {
    return guarded(async (user) => {
        const trimmed = note.trim();
        if (!trimmed) return { success: false, message: "Say what needs to change, so the writer knows." };
        await db.rejectVersion(versionId, who(user), trimmed.slice(0, 500));
        refresh(ruleId);
        return { success: true, message: "Sent back with your note." };
    }, "Could not send it back.");
}

export async function reopenAction(ruleId: string, versionId: string): Promise<RuleActionResult> {
    return guarded(async () => {
        await db.reopenVersion(versionId);
        refresh(ruleId);
        return { success: true, message: "Reopened as a draft." };
    }, "Could not reopen it.");
}

export async function unscheduleAction(ruleId: string, versionId: string): Promise<RuleActionResult> {
    return guarded(async () => {
        await db.unscheduleVersion(versionId);
        refresh(ruleId, true);
        return { success: true, message: "Taken off the schedule and back to a draft." };
    }, "Could not unschedule it.");
}

export async function deleteDraftAction(ruleId: string, versionId: string): Promise<RuleActionResult> {
    return guarded(async () => {
        await db.deleteDraft(versionId);
        refresh(ruleId);
        return { success: true, message: "Draft deleted." };
    }, "Could not delete the draft.");
}

/** Roll back: make an earlier approved wording the live one again. */
export async function restoreAction(ruleId: string, versionId: string): Promise<RuleActionResult> {
    return guarded(async (user) => {
        const restored = await db.restoreVersion(versionId, who(user));
        refresh(ruleId, true);
        return {
            success: true,
            message: `Rolled back. The wording is live again as version ${restored.version}.`,
        };
    }, "Could not roll back.");
}

// ---------------------------------------------------------------------------
// For the FAQ editor
// ---------------------------------------------------------------------------

export interface RuleOption {
    key: string;
    title: string;
    /** Number of the live version, or null if nothing is live yet. */
    liveVersion: number | null;
    liveAnswer: string | null;
}

export async function listRuleOptionsAction(): Promise<RuleOption[]> {
    const user = await getAdminUser();
    if (!user) return [];
    try {
        const now = new Date();
        return (await listRulesWithVersions()).map(({ rule, versions }) => {
            const live = liveVersion(versions, now);
            return {
                key: rule.key,
                title: rule.title,
                liveVersion: live?.version ?? null,
                liveAnswer: live?.answer ?? null,
            };
        });
    } catch {
        // The rules tables may not exist yet; the FAQ editor works without them.
        return [];
    }
}
