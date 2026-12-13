"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { RULE_TOPICS, RULE_TOPIC_LABELS, type RuleTopic } from "@/lib/rules/logic";
import { createRuleAction } from "./actions";
import { useRunAction } from "./use-run-action";

export const SELECT_CLASS =
    "h-9 w-full border border-input bg-transparent px-3 py-1 text-sm text-black rounded-none shadow-xs outline-none focus-visible:border-amber-600 focus-visible:ring-2 focus-visible:ring-amber-600/40";

export function NewRuleForm() {
    const router = useRouter();
    const { run, pending } = useRunAction();
    const [open, setOpen] = useState(false);
    const [title, setTitle] = useState("");
    const [key, setKey] = useState("");
    const [keyEdited, setKeyEdited] = useState(false);
    const [topic, setTopic] = useState<RuleTopic>("other");
    const [days, setDays] = useState(30);

    // Suggest a short name from the title until the person types their own.
    function onTitle(value: string) {
        setTitle(value);
        if (!keyEdited) {
            setKey(
                value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-+|-+$/g, "")
                    .slice(0, 60),
            );
        }
    }

    if (!open) {
        return (
            <Button type="button" onClick={() => setOpen(true)} className="rounded-none bg-amber-600 hover:bg-amber-700 text-white">
                <Plus className="w-4 h-4 mr-2" />
                New rule
            </Button>
        );
    }

    return (
        <Card className="rounded-none">
            <CardContent className="pt-6">
                <form
                    className="grid gap-4 sm:grid-cols-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        run(
                            () => createRuleAction({ key, title, topic, reviewEveryDays: days }),
                            (result) => {
                                if (result.id) router.push(`/admin/rules/${result.id}`);
                            },
                        );
                    }}
                >
                    <div className="space-y-2">
                        <Label htmlFor="rule-title" className="text-black">Title</Label>
                        <Input id="rule-title" value={title} onChange={(e) => onTitle(e.target.value)} placeholder="e.g. Visa and entry permit" className="rounded-none text-black" required />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="rule-key" className="text-black">Short name</Label>
                        <Input
                            id="rule-key"
                            value={key}
                            onChange={(e) => {
                                setKeyEdited(true);
                                setKey(e.target.value);
                            }}
                            placeholder="visa-and-permit"
                            className="rounded-none text-black"
                            required
                        />
                        <p className="text-xs text-neutral-500">FAQ items link to a rule by this name. It cannot be changed later.</p>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="rule-topic" className="text-black">Topic</Label>
                        <select id="rule-topic" value={topic} onChange={(e) => setTopic(e.target.value as RuleTopic)} className={SELECT_CLASS}>
                            {RULE_TOPICS.map((t) => (
                                <option key={t} value={t}>{RULE_TOPIC_LABELS[t]}</option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="rule-days" className="text-black">Check against the official pages every (days)</Label>
                        <Input id="rule-days" type="number" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-none text-black" />
                    </div>
                    <div className="sm:col-span-2 flex gap-3">
                        <Button type="submit" disabled={pending} className="rounded-none bg-amber-600 hover:bg-amber-700 text-white">
                            {pending ? "Creating…" : "Create rule"}
                        </Button>
                        <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-none border-black/10 text-black hover:bg-black/5">
                            Cancel
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
