"use client";

import { Button } from "@/components/ui/button";
import { startDraftAction } from "../actions";
import { useRunAction } from "../use-run-action";

interface Props {
    ruleId: string;
    /** The live version, to copy from. */
    copyFrom?: string;
    hasLive: boolean;
}

export function StartDraftButton({ ruleId, copyFrom, hasLive }: Props) {
    const { run, pending } = useRunAction();
    return (
        <div className="flex flex-wrap gap-3">
            <Button type="button" disabled={pending} onClick={() => run(() => startDraftAction(ruleId, copyFrom))} className="rounded-none bg-amber-600 hover:bg-amber-700 text-white">
                {hasLive ? "Start a draft from the live wording" : "Start a draft"}
            </Button>
            {hasLive && (
                <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => startDraftAction(ruleId))} className="rounded-none border-black/20 text-black hover:bg-black/5">
                    Start a blank draft
                </Button>
            )}
        </div>
    );
}
