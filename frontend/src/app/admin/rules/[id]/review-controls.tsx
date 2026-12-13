"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { approveAction, rejectAction, withdrawAction } from "../actions";
import { useRunAction } from "../use-run-action";

interface Props {
    ruleId: string;
    versionId: string;
    /** True when this version replaces wording that is live now. */
    replacesLive: boolean;
}

/** Approve (now or at a set time), send back with a note, or take back. */
export function ReviewControls({ ruleId, versionId, replacesLive }: Props) {
    const { run, pending } = useRunAction();
    const [mode, setMode] = useState<"now" | "later">("now");
    const [when, setWhen] = useState("");
    const [note, setNote] = useState("");

    return (
        <div className="space-y-5">
            <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-black">When should it go live?</legend>
                <label className="flex items-center gap-2 text-sm text-black">
                    <input type="radio" name="publish-mode" checked={mode === "now"} onChange={() => setMode("now")} className="accent-amber-600" />
                    As soon as I approve it
                </label>
                <label className="flex items-center gap-2 text-sm text-black">
                    <input type="radio" name="publish-mode" checked={mode === "later"} onChange={() => setMode("later")} className="accent-amber-600" />
                    At a set time
                </label>
                {mode === "later" && (
                    <div className="space-y-1 pl-6">
                        <Label htmlFor="publish-when" className="text-xs text-neutral-600">Date and time, Bhutan time (UTC+6)</Label>
                        <Input id="publish-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="rounded-none text-black max-w-xs" />
                        <p className="text-xs text-neutral-500">
                            {replacesLive ? "The current wording stays live until then. " : ""}
                            Pages refresh within about 15 minutes of the set time.
                        </p>
                    </div>
                )}
                <Button
                    type="button"
                    disabled={pending || (mode === "later" && !when)}
                    onClick={() => run(() => approveAction(ruleId, versionId, mode === "now" ? "now" : when))}
                    className="rounded-none bg-amber-600 hover:bg-amber-700 text-white"
                >
                    {mode === "now" ? "Approve and publish" : "Approve and schedule"}
                </Button>
            </fieldset>

            <div className="space-y-2 border-t border-black/10 pt-4">
                <Label htmlFor="reject-note" className="text-sm font-medium text-black">Not right yet? Send it back</Label>
                <Textarea id="reject-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Say what needs to change." className="rounded-none text-black" />
                <div className="flex flex-wrap gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={pending || !note.trim()}
                        onClick={() => run(() => rejectAction(ruleId, versionId, note), () => setNote(""))}
                        className="rounded-none border-black/20 text-black hover:bg-black/5"
                    >
                        Send back
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => run(() => withdrawAction(ruleId, versionId))}
                        className="rounded-none text-neutral-700 hover:bg-black/5"
                    >
                        Take it back to a draft
                    </Button>
                </div>
            </div>
        </div>
    );
}
