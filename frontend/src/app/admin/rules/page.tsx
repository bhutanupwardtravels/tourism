import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { listRulesWithVersions, type RuleWithVersions } from "@/lib/data/rules";
import {
    RULE_TOPIC_LABELS,
    formatBhutan,
    liveVersion,
    openVersion,
    reviewStatus,
    scheduledVersion,
} from "@/lib/rules/logic";
import { NewRuleForm } from "./new-rule-form";
import { ReviewChip, StatusChip } from "./rule-chips";

export const dynamic = "force-dynamic";

export default async function RulesPage() {
    let rules: RuleWithVersions[] = [];
    let setupNeeded = false;
    try {
        rules = await listRulesWithVersions();
    } catch {
        // The rules tables are created by a database change (migration
        // 20261214000000_rules_register). Until it has run, say so.
        setupNeeded = true;
    }

    const now = new Date();
    const rows = rules.map(({ rule, versions }) => {
        const live = liveVersion(versions, now);
        return {
            rule,
            live,
            scheduled: scheduledVersion(versions, now),
            open: openVersion(versions),
            review: reviewStatus(rule, live, now),
        };
    });

    const waiting = rows.filter((r) => r.open?.status === "pending").length;
    const dueForCheck = rows.filter((r) => r.review.state === "overdue" || r.review.state === "never" || r.review.state === "due-soon").length;
    const notLive = rows.filter((r) => !r.live).length;

    return (
        <div className="space-y-6">
            <div className="flex flex-col items-start gap-4">
                <div className="flex flex-col gap-1 max-w-2xl">
                    <h2 className="text-2xl font-semibold tracking-tight text-black">Rules</h2>
                    <p className="text-sm text-neutral-500">
                        The visa, permit, fee, refund and guide rules, kept once, with their official source. An FAQ item
                        can follow a rule, so the FAQ, the chat and the guide pages show the same approved wording. A
                        change is a draft until someone approves it, and can be scheduled or rolled back.
                    </p>
                </div>
                <div className="w-full max-w-3xl">
                    <NewRuleForm />
                </div>
            </div>

            {setupNeeded ? (
                <Card className="rounded-none border-amber-300 bg-amber-50">
                    <CardContent className="pt-6 text-sm text-amber-900">
                        The rules tables are not set up in the database yet. They are created by the database change
                        in <code>frontend/supabase/migrations/20261214000000_rules_register.sql</code>. Nothing on the
                        site depends on them until then.
                    </CardContent>
                </Card>
            ) : (
                <>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Summary label="Waiting for approval" value={waiting} hint="Needs someone to approve or send back" warn={waiting > 0} />
                        <Summary label="Due or overdue for a check" value={dueForCheck} hint="Compare with the official pages" warn={dueForCheck > 0} />
                        <Summary label="Nothing live yet" value={notLive} hint="Only drafts so far; the FAQ keeps its own answer" warn={false} />
                    </div>

                    <div className="overflow-x-auto border border-black/10">
                        <table className="w-full text-sm">
                            <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500">
                                <tr>
                                    <th className="px-4 py-3 font-medium">Rule</th>
                                    <th className="px-4 py-3 font-medium">Live wording</th>
                                    <th className="px-4 py-3 font-medium">In progress</th>
                                    <th className="px-4 py-3 font-medium">Check against the official page</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-black/10">
                                {rows.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className="px-4 py-6 text-neutral-500">
                                            No rules yet. Use “New rule” to add the first one.
                                        </td>
                                    </tr>
                                )}
                                {rows.map(({ rule, live, scheduled, open, review }) => (
                                    <tr key={rule.id} className="align-top">
                                        <td className="px-4 py-3">
                                            <Link href={`/admin/rules/${rule.id}`} className="font-medium text-black hover:text-amber-700 underline-offset-2 hover:underline">
                                                {rule.title}
                                            </Link>
                                            <div className="text-xs text-neutral-500">
                                                {RULE_TOPIC_LABELS[rule.topic]} · <code>{rule.key}</code>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-black">
                                            {live ? (
                                                <>
                                                    Version {live.version}
                                                    <div className="text-xs text-neutral-500">since {formatBhutan(live.effectiveFrom)}</div>
                                                </>
                                            ) : (
                                                <span className="text-neutral-500">Nothing live</span>
                                            )}
                                            {scheduled && (
                                                <div className="mt-1 text-xs text-amber-800">
                                                    Version {scheduled.version} goes live {formatBhutan(scheduled.effectiveFrom)}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            {open ? (
                                                <div className="space-y-1">
                                                    <StatusChip status={open.status} />
                                                    <div className="text-xs text-neutral-500">Version {open.version}</div>
                                                </div>
                                            ) : (
                                                <span className="text-neutral-400">—</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <ReviewChip review={review} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}

function Summary({ label, value, hint, warn }: { label: string; value: number; hint: string; warn: boolean }) {
    return (
        <Card className={`rounded-none ${warn ? "border-amber-300" : ""}`}>
            <CardContent className="pt-6">
                <div className="text-3xl font-semibold text-black">{value}</div>
                <div className="text-sm font-medium text-black">{label}</div>
                <div className="text-xs text-neutral-500">{hint}</div>
            </CardContent>
        </Card>
    );
}
