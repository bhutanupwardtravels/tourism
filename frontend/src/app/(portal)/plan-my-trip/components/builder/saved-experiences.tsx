"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import type { Experience } from "@/app/(website)/experiences/schema";
import { formatDuration, placeNameFromSlug } from "@/lib/utils";

interface SavedExperiencesProps {
    experiences: Experience[];
    dayCount: number;
    onAdd: (experience: Experience, dayIndex: number) => void;
    onRemove: (experience: Experience) => void;
}

/**
 * Experiences the traveller added from their own pages. They wait here rather
 * than landing in a day by themselves: only the traveller knows which day they
 * will be in the right valley.
 */
export function SavedExperiences({ experiences, dayCount, onAdd, onRemove }: SavedExperiencesProps) {
    const headingId = useId();
    const dayId = useId();
    const [chosenDay, setChosenDay] = useState<number | null>(null);
    if (experiences.length === 0) return null;

    // Days can be removed after one was chosen.
    const dayIndex = Math.min(chosenDay ?? dayCount - 1, dayCount - 1);

    return (
        <section aria-labelledby={headingId} className="border border-amber-200 bg-amber-50/60 p-6 md:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h4 id={headingId} className="text-lg text-black">Saved for this trip</h4>
                <div className="flex items-center gap-3 text-sm text-gray-700">
                    <label htmlFor={dayId}>Add to</label>
                    <select
                        id={dayId}
                        value={dayIndex}
                        onChange={(e) => setChosenDay(Number(e.target.value))}
                        className="border border-gray-300 bg-white px-3 py-2 text-black focus:border-amber-600 focus:outline-none focus:ring-1 focus:ring-amber-600"
                    >
                        {Array.from({ length: dayCount }, (_, i) => (
                            <option key={i} value={i}>Day {i + 1}</option>
                        ))}
                    </select>
                </div>
            </div>

            <ul className="mt-6 divide-y divide-amber-200">
                {experiences.map((experience) => (
                    <li key={experience._id || experience.slug} className="flex items-center gap-4 py-4 last:pb-0">
                        <div className="min-w-0 flex-1">
                            <p className="wrap-break-word text-black">{experience.title}</p>
                            <p className="mt-0.5 text-sm text-gray-600">
                                {[
                                    experience.destinationSlug && placeNameFromSlug(experience.destinationSlug),
                                    formatDuration(experience.duration),
                                ].filter(Boolean).join(" · ")}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => onAdd(experience, dayIndex)}
                            aria-label={`Add ${experience.title} to day ${dayIndex + 1}`}
                            className="flex shrink-0 items-center gap-2 bg-black px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-amber-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                        >
                            <Plus className="h-3.5 w-3.5" aria-hidden /> Add
                        </button>
                        <button
                            type="button"
                            onClick={() => onRemove(experience)}
                            aria-label={`Remove ${experience.title} from saved`}
                            className="shrink-0 p-2 text-gray-500 transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-amber-600"
                        >
                            <X className="h-4 w-4" aria-hidden />
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}
