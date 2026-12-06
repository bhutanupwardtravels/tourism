import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { EMAIL_PROBLEM_STATUSES, EmailDeliveryStatus, TourRequest } from "../types";

const LABELS: Record<EmailDeliveryStatus, string> = {
    sent: "Sent",
    delivered: "Delivered",
    delayed: "Delayed",
    failed: "Failed",
    skipped: "Not sent",
    bounced: "Bounced",
    complained: "Marked as spam",
};

const TONES: Record<EmailDeliveryStatus, string> = {
    sent: "bg-gray-100 text-gray-700 border-gray-200",
    delivered: "bg-emerald-100 text-emerald-700 border-emerald-200",
    delayed: "bg-amber-100 text-amber-700 border-amber-200",
    failed: "bg-rose-100 text-rose-700 border-rose-200",
    skipped: "bg-rose-100 text-rose-700 border-rose-200",
    bounced: "bg-rose-100 text-rose-700 border-rose-200",
    complained: "bg-rose-100 text-rose-700 border-rose-200",
};

export function hasEmailProblem(request: Pick<TourRequest, "customerEmailStatus" | "operatorEmailStatus">) {
    return [request.customerEmailStatus, request.operatorEmailStatus].some(
        (s) => s && EMAIL_PROBLEM_STATUSES.includes(s)
    );
}

function StatusPill({ status }: { status?: EmailDeliveryStatus | null }) {
    if (!status) return <span className="text-xs text-zinc-400">Not recorded</span>;
    return (
        <span className={cn("border px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest", TONES[status])}>
            {LABELS[status]}
        </span>
    );
}

/** Reference + per-recipient delivery status, for the request detail page. */
export function EmailDeliveryPanel({ request }: { request: TourRequest }) {
    const problem = hasEmailProblem(request);
    return (
        <div className="space-y-4">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Reference &amp; email delivery</h3>
            <p className="font-mono text-lg font-bold tracking-widest text-black">{request.reference || "—"}</p>
            <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-4">
                    <dt className="text-zinc-500">Staff notification</dt>
                    <dd><StatusPill status={request.operatorEmailStatus} /></dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                    <dt className="text-zinc-500">Traveller receipt</dt>
                    <dd><StatusPill status={request.customerEmailStatus} /></dd>
                </div>
            </dl>
            {problem && (
                <div className="flex gap-2 border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <div>
                        <p className="font-semibold">An email for this request did not get through.</p>
                        <p className="mt-1">
                            Reply to the traveller directly from your inbox using the contact details on this page.
                            {request.emailError ? ` Details: ${request.emailError}` : ""}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}

/** Compact warning for the requests table. */
export function EmailProblemIcon({ request }: { request: TourRequest }) {
    if (!hasEmailProblem(request)) return null;
    return (
        <span title="An email for this request did not get through — open it for details" className="text-rose-600">
            <AlertTriangle className="h-3.5 w-3.5" aria-label="Email delivery problem" />
        </span>
    );
}
