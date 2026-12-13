"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { canUseEstimatorFact, type RuleFact, type RuleVersion } from "@/lib/rules/logic";
import { deleteDraftAction, saveDraftAction, submitDraftAction } from "../actions";
import { useRunAction } from "../use-run-action";
import { ConfirmButton } from "../confirm-button";

interface Props {
    ruleId: string;
    ruleKey: string;
    version: RuleVersion;
    /** Today in Bhutan, YYYY-MM-DD: the default for "last checked". */
    today: string;
    /** The signed-in admin, the default for "checked by". */
    me: string;
}

export function DraftEditor({ ruleId, ruleKey, version, today, me }: Props) {
    const { run, pending } = useRunAction();
    const [answer, setAnswer] = useState(version.answer);
    const [eligibility, setEligibility] = useState(version.eligibility);
    const [sourceUrl, setSourceUrl] = useState(version.sourceUrl ?? "");
    const [issuedOn, setIssuedOn] = useState(version.issuedOn ?? "");
    const [lastVerifiedOn, setLastVerifiedOn] = useState(version.lastVerifiedOn ?? today);
    const [reviewer, setReviewer] = useState(version.reviewer ?? me);
    const [changeNote, setChangeNote] = useState(version.changeNote);
    const [facts, setFacts] = useState<RuleFact[]>(version.facts);

    const values = () => ({
        answer,
        eligibility,
        facts,
        sourceUrl,
        issuedOn,
        lastVerifiedOn,
        reviewer,
        changeNote,
    });

    const updateFact = (i: number, patch: Partial<RuleFact>) =>
        setFacts((prev) => prev.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));

    return (
        <form
            className="space-y-5"
            onSubmit={(e) => {
                e.preventDefault();
                run(() => saveDraftAction(ruleId, version.id, values()));
            }}
        >
            <div className="space-y-2">
                <Label htmlFor="rule-answer" className="text-black">Approved wording</Label>
                <Textarea
                    id="rule-answer"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    rows={7}
                    className="rounded-none text-black"
                    placeholder="What visitors, the FAQ and the chat will say. Plain text; keep it self-contained."
                />
                <p className="text-xs text-neutral-500">{answer.length.toLocaleString()} / 4,000 characters</p>
            </div>

            <div className="border border-dashed border-black/20 p-4">
                <div className="text-xs font-medium uppercase tracking-wider text-neutral-500">Preview, as an FAQ answer</div>
                <p className="mt-2 whitespace-pre-line text-sm text-black">{answer || "Nothing written yet."}</p>
            </div>

            <div className="space-y-2">
                <Label htmlFor="rule-eligibility" className="text-black">Who it applies to</Label>
                <Textarea
                    id="rule-eligibility"
                    value={eligibility}
                    onChange={(e) => setEligibility(e.target.value)}
                    rows={2}
                    className="rounded-none text-black"
                    placeholder="Nationalities, ages, dates, e.g. “Indian nationals: permit. All others: visa.”"
                />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="rule-source" className="text-black">Official source link</Label>
                    <Input id="rule-source" type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://bhutan.travel/visa" className="rounded-none text-black" />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="rule-issued" className="text-black">Source issued or last changed (if it says)</Label>
                    <Input id="rule-issued" type="date" value={issuedOn} onChange={(e) => setIssuedOn(e.target.value)} className="rounded-none text-black" />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="rule-verified" className="text-black">Last checked against the source</Label>
                    <Input id="rule-verified" type="date" value={lastVerifiedOn} onChange={(e) => setLastVerifiedOn(e.target.value)} className="rounded-none text-black" />
                </div>
                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="rule-reviewer" className="text-black">Checked by</Label>
                    <Input id="rule-reviewer" value={reviewer} onChange={(e) => setReviewer(e.target.value)} className="rounded-none text-black" />
                </div>
            </div>

            <div className="space-y-3">
                <div>
                    <Label className="text-black">Figures (optional)</Label>
                    <p className="text-xs text-neutral-500">
                        Selected figures replace matching Fee Settings amounts in new estimates when this version is approved and takes effect.
                    </p>
                </div>
                {facts.map((fact, i) => (
                    <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_1fr_auto] items-end">
                        <div className="space-y-1">
                            <Label htmlFor={`fact-key-${i}`} className="text-xs text-neutral-600">Name</Label>
                            <Input id={`fact-key-${i}`} value={fact.key} onChange={(e) => updateFact(i, { key: e.target.value, useInEstimator: false })} placeholder="sdf_adult_usd" className="rounded-none text-black" />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor={`fact-label-${i}`} className="text-xs text-neutral-600">Label</Label>
                            <Input id={`fact-label-${i}`} value={fact.label} onChange={(e) => updateFact(i, { label: e.target.value })} className="rounded-none text-black" />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor={`fact-value-${i}`} className="text-xs text-neutral-600">Value</Label>
                            <Input id={`fact-value-${i}`} value={fact.value} onChange={(e) => updateFact(i, { value: e.target.value })} className="rounded-none text-black" />
                        </div>
                        <Button type="button" variant="ghost" aria-label={`Remove figure ${i + 1}`} onClick={() => setFacts((prev) => prev.filter((_, idx) => idx !== i))} className="rounded-none text-red-600 hover:bg-red-50 hover:text-red-700">
                            <Trash2 className="w-4 h-4" />
                        </Button>
                        {canUseEstimatorFact(ruleKey, fact.key) && (
                            <label className="flex items-center gap-2 text-xs text-neutral-700 sm:col-span-4">
                                <input type="checkbox" checked={fact.useInEstimator === true} onChange={(e) => updateFact(i, { useInEstimator: e.target.checked })} />
                                Use this amount in estimates after approval
                            </label>
                        )}
                    </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => setFacts((prev) => [...prev, { key: "", label: "", value: "" }])} className="rounded-none border-black/10 text-black hover:bg-black/5">
                    <Plus className="w-4 h-4 mr-2" />
                    Add a figure
                </Button>
            </div>

            <div className="space-y-2">
                <Label htmlFor="rule-note" className="text-black">What changed, and why</Label>
                <Input id="rule-note" value={changeNote} onChange={(e) => setChangeNote(e.target.value)} placeholder="e.g. Updated after the 1 January change to the visa page" className="rounded-none text-black" />
            </div>

            <div className="flex flex-wrap gap-3 border-t border-black/10 pt-4">
                <Button type="submit" disabled={pending} variant="outline" className="rounded-none border-black/20 text-black hover:bg-black/5">
                    Save draft
                </Button>
                <Button
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => submitDraftAction(ruleId, version.id, values()))}
                    className="rounded-none bg-amber-600 hover:bg-amber-700 text-white"
                >
                    Save and send for approval
                </Button>
                <div className="ml-auto">
                    <ConfirmButton
                        label="Delete draft"
                        title="Delete this draft?"
                        description="The draft is removed for good. Nothing live changes."
                        confirmLabel="Delete draft"
                        destructive
                        disabled={pending}
                        onConfirm={() => run(() => deleteDraftAction(ruleId, version.id))}
                    />
                </div>
            </div>
        </form>
    );
}
