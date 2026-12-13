import type { ReviewStatus, RuleStatus } from "@/lib/rules/logic";
import { formatDay } from "@/lib/rules/logic";
import { cn } from "@/lib/utils";

function Chip({ className, children }: { className: string; children: React.ReactNode }) {
    return (
        <span className={cn("inline-flex items-center border px-2 py-0.5 text-xs font-medium whitespace-nowrap", className)}>
            {children}
        </span>
    );
}

const STATUS_STYLE: Record<RuleStatus, { label: string; className: string }> = {
    draft: { label: "Draft", className: "border-neutral-300 bg-neutral-50 text-neutral-700" },
    pending: { label: "Waiting for approval", className: "border-amber-300 bg-amber-50 text-amber-800" },
    approved: { label: "Approved", className: "border-green-300 bg-green-50 text-green-800" },
    rejected: { label: "Sent back", className: "border-red-300 bg-red-50 text-red-800" },
};

export function StatusChip({ status }: { status: RuleStatus }) {
    const s = STATUS_STYLE[status];
    return <Chip className={s.className}>{s.label}</Chip>;
}

export function LiveChip({ live }: { live: boolean }) {
    return live ? (
        <Chip className="border-green-600 bg-green-600 text-white">Live now</Chip>
    ) : null;
}

export function ReviewChip({ review }: { review: ReviewStatus }) {
    switch (review.state) {
        case "never":
            return <Chip className="border-red-300 bg-red-50 text-red-800">Never checked</Chip>;
        case "overdue":
            return <Chip className="border-red-300 bg-red-50 text-red-800">Check overdue since {formatDay(review.dueOn)}</Chip>;
        case "due-soon":
            return <Chip className="border-amber-300 bg-amber-50 text-amber-800">Check due {formatDay(review.dueOn)}</Chip>;
        default:
            return <Chip className="border-neutral-300 bg-neutral-50 text-neutral-700">Next check {formatDay(review.dueOn)}</Chip>;
    }
}
