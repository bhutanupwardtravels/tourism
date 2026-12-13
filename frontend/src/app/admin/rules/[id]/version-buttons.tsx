"use client";

import { Button } from "@/components/ui/button";
import type { RuleAction } from "@/lib/rules/logic";
import { reopenAction, restoreAction, startDraftAction, unscheduleAction } from "../actions";
import { useRunAction } from "../use-run-action";
import { ConfirmButton } from "../confirm-button";

interface Props {
    ruleId: string;
    versionId: string;
    version: number;
    actions: RuleAction[];
    /** A draft or pending version already exists, so a new draft cannot start. */
    hasOpen: boolean;
}

/** The buttons a row of the history offers, as decided by allowedActions(). */
export function VersionButtons({ ruleId, versionId, version, actions, hasOpen }: Props) {
    const { run, pending } = useRunAction();
    return (
        <div className="flex flex-wrap gap-2">
            {actions.includes("restore") && (
                <ConfirmButton
                    label="Roll back to this"
                    title={`Roll back to version ${version}?`}
                    description={`The wording of version ${version} goes live straight away, as a new version. What is live now stays in the history.`}
                    confirmLabel="Roll back"
                    disabled={pending}
                    onConfirm={() => run(() => restoreAction(ruleId, versionId))}
                />
            )}
            {actions.includes("unschedule") && (
                <ConfirmButton
                    label="Cancel the schedule"
                    title={`Cancel the schedule for version ${version}?`}
                    description="It goes back to a draft and will not go live. The wording live now stays as it is."
                    confirmLabel="Cancel the schedule"
                    disabled={pending}
                    onConfirm={() => run(() => unscheduleAction(ruleId, versionId))}
                />
            )}
            {actions.includes("reopen") && (
                <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => run(() => reopenAction(ruleId, versionId))} className="rounded-none border-black/10 text-black hover:bg-black/5">
                    Reopen as a draft
                </Button>
            )}
            {!hasOpen && (
                <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => run(() => startDraftAction(ruleId, versionId))} className="rounded-none text-neutral-700 hover:bg-black/5">
                    Start a new draft from this
                </Button>
            )}
        </div>
    );
}
