import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getRuleWithVersions } from "@/lib/data/rules";
import { getAllCosts } from "@/lib/data/settings";
import { getRawFaqContent } from "@/lib/data/faq";
import { getAdminUser } from "@/lib/supabase/server";
import {
    RULE_TOPIC_LABELS,
    allowedActions,
    checkFactsAgainstFees,
    formatBhutan,
    formatDay,
    liveVersion,
    openVersion,
    reviewStatus,
    scheduledVersion,
    todayInBhutan,
    type FactCheckResult,
    type RuleVersion,
} from "@/lib/rules/logic";
import { LiveChip, ReviewChip, StatusChip } from "../rule-chips";
import { DraftEditor } from "./draft-editor";
import { ReviewControls } from "./review-controls";
import { VersionButtons } from "./version-buttons";
import { MarkCheckedButton, RuleSettingsForm } from "./rule-controls";
import { StartDraftButton } from "./start-draft-button";

export const dynamic = "force-dynamic";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function RuleDetailPage({ params }: PageProps) {
    const { id } = await params;
    const found = await getRuleWithVersions(id).catch(() => null);
    if (!found) notFound();

    const { rule, versions } = found;
    const user = await getAdminUser();
    const now = new Date();
    const live = liveVersion(versions, now);
    const scheduled = scheduledVersion(versions, now);
    const open = openVersion(versions);
    const review = reviewStatus(rule, live, now);
    const today = todayInBhutan(now);

    // The version whose figures are compared with the fee rows: the open one
    // if there is one (so a change can be checked before it is approved),
    // otherwise what is live.
    const checked = open ?? live;
    let feeChecks: FactCheckResult[] = [];
    if (checked) {
        try {
            const costs = await getAllCosts();
            feeChecks = checkFactsAgainstFees(
                checked.facts,
                costs.map((c) => ({
                    title: c.title,
                    price: Number(c.price),
                    type: String(c.type),
                    appliesTo: String(c.appliesTo),
                    travelerCategory: String(c.travelerCategory),
                })),
            );
        } catch {
            feeChecks = [];
        }
    }

    // FAQ items that follow this rule.
    let linkedQuestions: string[] = [];
    try {
        linkedQuestions = (await getRawFaqContent()).items.filter((i) => i.ruleKey === rule.key).map((i) => i.question);
    } catch {
        linkedQuestions = [];
    }

    return (
        <div className="space-y-6 max-w-4xl">
            <div>
                <Link href="/admin/rules" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-amber-700">
                    <ArrowLeft className="w-4 h-4" /> All rules
                </Link>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight text-black">{rule.title}</h2>
                        <p className="text-sm text-neutral-500">
                            {RULE_TOPIC_LABELS[rule.topic]} · <code>{rule.key}</code>
                        </p>
                    </div>
                    <ReviewChip review={review} />
                </div>
            </div>

            {/* What visitors see */}
            <Card className="rounded-none">
                <CardHeader>
                    <div className="flex items-center gap-3">
                        <CardTitle className="text-black">What visitors see now</CardTitle>
                        {live && <LiveChip live />}
                    </div>
                    <CardDescription>
                        {live
                            ? `Version ${live.version}, live since ${formatBhutan(live.effectiveFrom)}.`
                            : "Nothing is live. FAQ items linked to this rule keep their own stored answer."}
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {live ? <VersionDetail version={live} /> : <p className="text-sm text-neutral-500">No approved wording yet.</p>}
                    {scheduled && (
                        <p className="border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                            Version {scheduled.version} is approved and goes live {formatBhutan(scheduled.effectiveFrom)}.
                        </p>
                    )}
                    <div className="flex flex-col gap-3 border-t border-black/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-neutral-600">
                            {rule.lastCheckedOn
                                ? `Last checked ${formatDay(rule.lastCheckedOn)}${rule.lastCheckedBy ? ` by ${rule.lastCheckedBy}` : ""}.`
                                : "Not checked since it was set up."}{" "}
                            {review.dueOn && `Next check ${formatDay(review.dueOn)}.`}
                        </p>
                        <MarkCheckedButton ruleId={rule.id} />
                    </div>
                </CardContent>
            </Card>

            {/* Where it is used */}
            <Card className="rounded-none">
                <CardHeader>
                    <CardTitle className="text-black">Where it is used</CardTitle>
                    <CardDescription>
                        FAQ items that follow this rule show its live wording on the homepage, the travel guide, tour pages,
                        <code> llms.txt</code> and in the chat. Link an item in Admin → FAQ.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {linkedQuestions.length > 0 ? (
                        <ul className="list-disc pl-5 text-sm text-black space-y-1">
                            {linkedQuestions.map((q) => (
                                <li key={q}>{q}</li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-neutral-500">No FAQ item follows this rule yet.</p>
                    )}
                </CardContent>
            </Card>

            {/* The open draft or the version waiting for approval */}
            {open?.status === "draft" && (
                <Card className="rounded-none border-amber-300">
                    <CardHeader>
                        <div className="flex items-center gap-3">
                            <CardTitle className="text-black">Draft, version {open.version}</CardTitle>
                            <StatusChip status="draft" />
                        </div>
                        <CardDescription>Private. Nothing on the site changes until it is approved.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <DraftEditor ruleId={rule.id} ruleKey={rule.key} version={open} today={today} me={user?.email || user?.username || ""} />
                    </CardContent>
                </Card>
            )}

            {open?.status === "pending" && (
                <Card className="rounded-none border-amber-300">
                    <CardHeader>
                        <div className="flex items-center gap-3">
                            <CardTitle className="text-black">Version {open.version} is waiting for approval</CardTitle>
                            <StatusChip status="pending" />
                        </div>
                        <CardDescription>
                            Sent by {open.submittedBy ?? "someone"} on {formatBhutan(open.submittedAt)}. Still private.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        <VersionDetail version={open} />
                        <div className="border-t border-black/10 pt-4">
                            <ReviewControls ruleId={rule.id} versionId={open.id} replacesLive={!!live} />
                        </div>
                    </CardContent>
                </Card>
            )}

            {!open && (
                <Card className="rounded-none">
                    <CardHeader>
                        <CardTitle className="text-black">Change the wording</CardTitle>
                        <CardDescription>
                            Start a draft, write the change, then send it for approval. The live wording is not touched until
                            then.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <StartDraftButton ruleId={rule.id} copyFrom={live?.id} hasLive={!!live} />
                    </CardContent>
                </Card>
            )}

            {/* Figures against the fee rows the estimator charges */}
            {feeChecks.length > 0 && (
                <Card className="rounded-none">
                    <CardHeader>
                        <CardTitle className="text-black">Figures against the fee rows</CardTitle>
                        <CardDescription>
                            This compares {open ? `open version ${open.version}` : `live version ${live?.version}`} with the defaults in Admin → Fee Settings.
                            Selected figures replace the matching defaults once their approved version takes effect.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-2 text-sm">
                            {feeChecks.map((c) => (
                                <li key={c.key} className="flex flex-wrap items-baseline gap-x-3">
                                    <span className={c.status === "match" ? "text-green-700" : "text-red-700"}>
                                        {c.status === "match" ? "Matches" : "Check"}
                                    </span>
                                    <span className="text-black">{c.label}:</span>
                                    <span className="text-black">{c.ruleValue} in the rule</span>
                                    <span className="text-neutral-600">{feeLine(c)}</span>
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>
            )}

            {/* History */}
            <Card className="rounded-none">
                <CardHeader>
                    <CardTitle className="text-black">History</CardTitle>
                    <CardDescription>Every version, newest first. Rolling back adds a new version; nothing is erased.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {versions.map((v) => {
                        const isLive = live?.id === v.id;
                        return (
                            <div key={v.id} className="border border-black/10 p-4 space-y-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium text-black">Version {v.version}</span>
                                    <StatusChip status={v.status} />
                                    <LiveChip live={isLive} />
                                    {v.status === "approved" && !isLive && v.effectiveFrom && new Date(v.effectiveFrom) > now && (
                                        <span className="text-xs text-amber-800">goes live {formatBhutan(v.effectiveFrom)}</span>
                                    )}
                                </div>
                                <p className="text-xs text-neutral-500">
                                    Written {formatBhutan(v.createdAt)} by {v.createdBy ?? "unknown"}
                                    {v.approvedAt ? ` · approved ${formatBhutan(v.approvedAt)} by ${v.approvedBy ?? "unknown"}` : ""}
                                </p>
                                {v.changeNote && <p className="text-sm text-black">{v.changeNote}</p>}
                                {v.reviewNote && v.status === "rejected" && (
                                    <p className="text-sm text-red-800">Sent back: {v.reviewNote}</p>
                                )}
                                <details className="text-sm">
                                    <summary className="cursor-pointer text-neutral-600">Show this wording</summary>
                                    <div className="mt-3">
                                        <VersionDetail version={v} />
                                    </div>
                                </details>
                                <VersionButtons
                                    ruleId={rule.id}
                                    versionId={v.id}
                                    version={v.version}
                                    actions={allowedActions(v, versions, now)}
                                    hasOpen={!!open}
                                />
                            </div>
                        );
                    })}
                    {versions.length === 0 && <p className="text-sm text-neutral-500">No versions yet.</p>}
                </CardContent>
            </Card>

            <Card className="rounded-none">
                <CardHeader>
                    <CardTitle className="text-black">Rule settings</CardTitle>
                </CardHeader>
                <CardContent>
                    <RuleSettingsForm ruleId={rule.id} title={rule.title} topic={rule.topic} reviewEveryDays={rule.reviewEveryDays} />
                </CardContent>
            </Card>
        </div>
    );
}

function feeLine(c: FactCheckResult): string {
    switch (c.status) {
        case "match":
            return `and ${c.feePrice} on “${c.feeTitle}”.`;
        case "differs":
            return `but the estimator charges ${c.feePrice} (“${c.feeTitle}”). Update the fee row or the rule.`;
        case "no-fee-row":
            return "but there is no matching fee row in Fee Settings.";
        case "not-a-number":
            return "which is not a number, so it cannot be compared.";
    }
}

function VersionDetail({ version }: { version: RuleVersion }) {
    return (
        <div className="space-y-3 text-sm">
            <p className="whitespace-pre-line text-black">{version.answer || "No wording."}</p>
            {version.eligibility && (
                <p className="text-neutral-700">
                    <span className="font-medium text-black">Applies to: </span>
                    {version.eligibility}
                </p>
            )}
            {version.facts.length > 0 && (
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-neutral-700">
                    {version.facts.map((f, i) => (
                        <div key={i} className="contents">
                            <dt>{f.label}</dt>
                            <dd className="font-medium text-black">{f.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
            <p className="text-xs text-neutral-500">
                {version.sourceUrl ? (
                    <a href={version.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-amber-700 underline-offset-2 hover:underline">
                        Official source <ExternalLink className="w-3 h-3" />
                    </a>
                ) : (
                    "No source link"
                )}
                {" · "}Checked {formatDay(version.lastVerifiedOn)}
                {version.reviewer ? ` by ${version.reviewer}` : ""}
                {version.issuedOn ? ` · source dated ${formatDay(version.issuedOn)}` : ""}
            </p>
        </div>
    );
}
