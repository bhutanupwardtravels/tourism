"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RULE_TOPICS, RULE_TOPIC_LABELS, type RuleTopic } from "@/lib/rules/logic";
import { markCheckedAction, updateRuleSettingsAction } from "../actions";
import { useRunAction } from "../use-run-action";
import { SELECT_CLASS } from "../new-rule-form";

export function MarkCheckedButton({ ruleId }: { ruleId: string }) {
    const { run, pending } = useRunAction();
    return (
        <Button type="button" disabled={pending} onClick={() => run(() => markCheckedAction(ruleId))} className="rounded-none bg-amber-600 hover:bg-amber-700 text-white">
            I checked it today, nothing changed
        </Button>
    );
}

interface SettingsProps {
    ruleId: string;
    title: string;
    topic: RuleTopic;
    reviewEveryDays: number;
}

export function RuleSettingsForm({ ruleId, title, topic, reviewEveryDays }: SettingsProps) {
    const { run, pending } = useRunAction();
    const [t, setT] = useState(title);
    const [tp, setTp] = useState<RuleTopic>(topic);
    const [days, setDays] = useState(reviewEveryDays);
    return (
        <form
            className="grid gap-4 sm:grid-cols-3 items-end"
            onSubmit={(e) => {
                e.preventDefault();
                run(() => updateRuleSettingsAction(ruleId, { title: t, topic: tp, reviewEveryDays: days }));
            }}
        >
            <div className="space-y-2">
                <Label htmlFor="settings-title" className="text-black">Title</Label>
                <Input id="settings-title" value={t} onChange={(e) => setT(e.target.value)} className="rounded-none text-black" required />
            </div>
            <div className="space-y-2">
                <Label htmlFor="settings-topic" className="text-black">Topic</Label>
                <select id="settings-topic" value={tp} onChange={(e) => setTp(e.target.value as RuleTopic)} className={SELECT_CLASS}>
                    {RULE_TOPICS.map((x) => (
                        <option key={x} value={x}>{RULE_TOPIC_LABELS[x]}</option>
                    ))}
                </select>
            </div>
            <div className="space-y-2">
                <Label htmlFor="settings-days" className="text-black">Check every (days)</Label>
                <div className="flex gap-3">
                    <Input id="settings-days" type="number" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-none text-black" />
                    <Button type="submit" disabled={pending} variant="outline" className="rounded-none border-black/20 text-black hover:bg-black/5">
                        Save
                    </Button>
                </div>
            </div>
        </form>
    );
}
