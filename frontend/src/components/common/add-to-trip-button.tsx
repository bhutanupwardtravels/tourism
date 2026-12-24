"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Check, Plus } from "lucide-react";
import { saveExperienceToDraft, subscribeToDraft, tripStatus } from "@/app/(portal)/plan-my-trip/draft";

interface AddToTripButtonProps {
    /** Same id the planner stores on an itinerary item. */
    experienceId: string;
}

/**
 * Shown only to a traveller who already has a trip in progress on this device.
 * Without one, "Plan my trip" beside it is the right place to start.
 */
export function AddToTripButton({ experienceId }: AddToTripButtonProps) {
    const status = useSyncExternalStore(
        subscribeToDraft,
        () => tripStatus(experienceId),
        () => "no-trip" as const
    );

    if (status === "no-trip") return null;

    return (
        <div aria-live="polite">
            {status === "added" ? (
                <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border border-black/10 px-4 py-5 text-sm text-gray-700">
                    <Check className="h-4 w-4 text-amber-600" aria-hidden />
                    Added to your trip
                    <Link href="/plan-my-trip" className="font-medium text-amber-700 underline underline-offset-4 hover:text-black">
                        Open my trip
                    </Link>
                </p>
            ) : (
                <button
                    type="button"
                    onClick={() => saveExperienceToDraft(experienceId)}
                    className="flex w-full items-center justify-center gap-3 border border-black py-5 text-[13px] font-bold uppercase tracking-[0.2em] text-black transition-colors hover:border-amber-600 hover:text-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                >
                    <Plus className="h-4 w-4" aria-hidden />
                    Add to my trip
                </button>
            )}
        </div>
    );
}
