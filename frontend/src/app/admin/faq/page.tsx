"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import Link from "next/link";
import { Loader2, Save, Plus, Trash2, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getFaqContentAction, updateFaqContentAction } from "./actions";
import { listRuleOptionsAction, type RuleOption } from "../rules/actions";
import { FaqContent, FaqEntry } from "@/lib/data/faq";

const emptyContent: FaqContent = { items: [] };

function emptyEntry(): FaqEntry {
    return { question: "", answer: "", homepage: false };
}

export default function FaqPage() {
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [formData, setFormData] = useState<FaqContent>(emptyContent);
    const [ruleOptions, setRuleOptions] = useState<RuleOption[]>([]);

    useEffect(() => {
        // Rules an item can follow. Empty if the rules tables are not set up yet.
        listRuleOptionsAction().then(setRuleOptions).catch(() => setRuleOptions([]));
    }, []);

    useEffect(() => {
        const loadContent = async () => {
            try {
                const data = await getFaqContentAction();
                setFormData(data);
            } catch {
                toast.error("Failed to load FAQ content");
            } finally {
                setIsLoading(false);
            }
        };
        loadContent();
    }, []);

    const updateItem = (index: number, patch: Partial<FaqEntry>) => {
        setFormData((prev) => ({
            ...prev,
            items: prev.items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
        }));
    };

    const removeItem = (index: number) => {
        setFormData((prev) => ({
            ...prev,
            items: prev.items.filter((_, i) => i !== index),
        }));
    };

    const addItem = () => {
        setFormData((prev) => ({ ...prev, items: [...prev.items, emptyEntry()] }));
    };

    const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSaving(true);
        try {
            const result = await updateFaqContentAction(formData);
            if (result.success) {
                toast.success(result.message);
                setFormData((prev) => ({ ...prev, updatedAt: new Date().toISOString() }));
            } else {
                toast.error(result.message);
            }
        } catch {
            toast.error("An unexpected error occurred");
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-6">
                <div className="space-y-2">
                    <Skeleton className="h-8 w-64 rounded-none bg-gray-200" />
                    <Skeleton className="h-4 w-96 rounded-none bg-gray-200" />
                </div>
                <div className="space-y-4">
                    <Skeleton className="h-48 w-full rounded-none bg-gray-200" />
                    <Skeleton className="h-48 w-full rounded-none bg-gray-200" />
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={handleSave} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-black">FAQ</h2>
                    <p className="text-sm text-neutral-500">
                        Manage the questions shown on the Bhutan Travel Guide page and the homepage FAQ block.
                        {formData.updatedAt && (
                            <span className="block sm:inline sm:ml-2 text-xs text-neutral-400">
                                Last updated {format(new Date(formData.updatedAt), "MMM d, yyyy 'at' HH:mm")}
                            </span>
                        )}
                    </p>
                </div>
                <Button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-none bg-amber-600 hover:bg-amber-700 text-white shrink-0"
                >
                    {isSaving ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                        <Save className="w-4 h-4 mr-2" />
                    )}
                    {isSaving ? "Saving..." : "Save Changes"}
                </Button>
            </div>

            <div className="space-y-4">
                {formData.items.map((item, index) => (
                    <Card key={index} className="rounded-none">
                        <CardContent className="pt-6 space-y-4">
                            <div className="flex items-start gap-3">
                                <GripVertical className="w-4 h-4 text-neutral-300 mt-2.5 shrink-0" />
                                <div className="flex-1 space-y-4">
                                    <div className="space-y-2">
                                        <Label className="text-black">Question</Label>
                                        <Input
                                            value={item.question}
                                            onChange={(e) => updateItem(index, { question: e.target.value })}
                                            placeholder="e.g. Do I need a visa to visit Bhutan?"
                                            className="rounded-none text-black"
                                        />
                                    </div>
                                    {(ruleOptions.length > 0 || item.ruleKey) && (
                                        <RuleLink
                                            index={index}
                                            item={item}
                                            options={ruleOptions}
                                            onChange={(ruleKey) => updateItem(index, { ruleKey })}
                                        />
                                    )}
                                    <div className="space-y-2">
                                        <Label className="text-black">
                                            {item.ruleKey ? "Fallback answer (shown only while the rule has nothing live)" : "Answer"}
                                        </Label>
                                        <Textarea
                                            value={item.answer}
                                            onChange={(e) => updateItem(index, { answer: e.target.value })}
                                            placeholder="Keep it self-contained: a reader should understand the answer without any other context."
                                            rows={4}
                                            className="rounded-none text-black"
                                        />
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <Switch
                                                checked={item.homepage}
                                                onCheckedChange={(checked) => updateItem(index, { homepage: checked })}
                                            />
                                            <Label className="text-black">Show on homepage</Label>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={() => removeItem(index)}
                                            className="rounded-none text-red-600 hover:text-red-700 hover:bg-red-50"
                                        >
                                            <Trash2 className="w-4 h-4 mr-2" />
                                            Remove
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}

                <Button
                    type="button"
                    variant="outline"
                    onClick={addItem}
                    className="rounded-none border-black/10 text-black hover:bg-black/5"
                >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Question
                </Button>
            </div>
        </form>
    );
}

function RuleLink({
    index,
    item,
    options,
    onChange,
}: {
    index: number;
    item: FaqEntry;
    options: RuleOption[];
    onChange: (ruleKey: string | undefined) => void;
}) {
    const linked = options.find((o) => o.key === item.ruleKey);
    const id = `rule-link-${index}`;
    return (
        <div className="space-y-2 border border-dashed border-black/20 p-3">
            <Label htmlFor={id} className="text-black">Follow a rule</Label>
            <select
                id={id}
                value={item.ruleKey ?? ""}
                onChange={(e) => onChange(e.target.value || undefined)}
                className="h-9 w-full border border-input bg-transparent px-3 py-1 text-sm text-black rounded-none shadow-xs outline-none focus-visible:border-amber-600 focus-visible:ring-2 focus-visible:ring-amber-600/40"
            >
                <option value="">No, use the answer below</option>
                {options.map((o) => (
                    <option key={o.key} value={o.key}>
                        {o.title}
                    </option>
                ))}
                {item.ruleKey && !linked && <option value={item.ruleKey}>{item.ruleKey} (not found)</option>}
            </select>
            {item.ruleKey && (
                <p className="text-xs text-neutral-600">
                    {linked ? (
                        linked.liveVersion ? (
                            <>
                                Visitors and the chat see the live wording of this rule (version {linked.liveVersion}), not the
                                text below.{" "}
                            </>
                        ) : (
                            <>This rule has no live wording yet, so the text below is still what visitors see. </>
                        )
                    ) : (
                        <>No rule with this name exists, so the text below is what visitors see. </>
                    )}
                    <Link href="/admin/rules" className="text-amber-700 underline-offset-2 hover:underline">
                        Open Rules
                    </Link>
                </p>
            )}
        </div>
    );
}
