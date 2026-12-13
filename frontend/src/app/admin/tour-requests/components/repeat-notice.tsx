"use client";

import Link from "next/link";
import { describeEarlierRequest } from "@/lib/repeat-enquiry";
import { TourRequest } from "../types";

/** Small "Repeat" tag for the list and cards; links to the earlier request. */
export function RepeatBadge({ request }: { request: TourRequest }) {
    const earlier = request.earlierRequest;
    if (!earlier) return null;
    const text = `Same email as ${describeEarlierRequest(earlier, request.createdAt)}`;
    return (
        <Link
            href={`/admin/tour-requests/${earlier.id}`}
            onClick={(event) => event.stopPropagation()}
            title={text}
            aria-label={`Repeat enquiry. ${text}. Open the earlier enquiry.`}
            className="rounded-none border border-amber-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest text-amber-700 hover:bg-amber-50"
        >
            Repeat
        </Link>
    );
}

/** Full notice for the request page. */
export function RepeatNotice({ request }: { request: TourRequest }) {
    const earlier = request.earlierRequest;
    if (!earlier) return null;
    return (
        <div role="note" className="border-l-4 border-amber-500 bg-amber-50 px-5 py-4 text-sm text-zinc-800">
            <span className="font-semibold">Possible repeat.</span> Same email as{" "}
            <Link href={`/admin/tour-requests/${earlier.id}`} className="font-semibold underline underline-offset-4 hover:text-amber-700">
                {describeEarlierRequest(earlier, request.createdAt)}
            </Link>
            . Check it before replying so this traveller isn&apos;t answered twice.
        </div>
    );
}
