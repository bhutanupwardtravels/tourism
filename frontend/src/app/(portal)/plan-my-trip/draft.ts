"use client";

import { DayItinerary } from "@/app/admin/tour-requests/types";

/**
 * A half-built itinerary represents real effort the traveller spent BEFORE
 * giving us anything, so losing it to a refresh or a stray back-navigation is
 * expensive. Client-side only; cleared once the request is sent.
 */
export const DRAFT_KEY = "bhutan_trip_draft_v1";

const DRAFT_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 14;

export type DraftStep = "BASICS" | "ENTRY_POINT" | "BUILDER" | "CONTACT" | "SUCCESS";

export interface BuilderDraft {
    savedAt: number;
    step: DraftStep;
    days: DayItinerary[];
    userDetails: Record<string, unknown>;
    phoneCountry: string;
    activeDestinationId?: string | null;
    /** The send's retry id, so resending after a reload is still not a duplicate. */
    submissionId?: string;
    /** Added from an experience page, waiting to be placed on a day. */
    savedExperienceIds?: string[];
}

export function readDraft(): BuilderDraft | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (!raw) return null;
        const draft = JSON.parse(raw) as BuilderDraft;
        if (!draft?.savedAt || Date.now() - draft.savedAt > DRAFT_MAX_AGE_MS) {
            localStorage.removeItem(DRAFT_KEY);
            return null;
        }
        return draft;
    } catch {
        return null;
    }
}

/** Fired after a write in this tab; `storage` only reaches the other tabs. */
const DRAFT_EVENT = "bhutan-trip-draft";

export function writeDraft(draft: BuilderDraft) {
    try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        window.dispatchEvent(new Event(DRAFT_EVENT));
    } catch {
        // Private browsing / quota — the builder still works, just without a draft.
    }
}

export function clearDraft() {
    try {
        localStorage.removeItem(DRAFT_KEY);
    } catch {
        // Nothing to clean up.
    }
}

export function subscribeToDraft(onChange: () => void) {
    window.addEventListener(DRAFT_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
        window.removeEventListener(DRAFT_EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
}

/** Whether this device has a trip in progress, and if the experience is in it. */
export function tripStatus(experienceId: string): "no-trip" | "not-added" | "added" {
    const draft = readDraft();
    if (!draft) return "no-trip";
    const added =
        draft.savedExperienceIds?.includes(experienceId) ||
        draft.days?.some((day) => day.items?.some((item) => item.experienceId === experienceId));
    return added ? "added" : "not-added";
}

/** Adds to the existing trip only; it never starts one. */
export function saveExperienceToDraft(experienceId: string) {
    const draft = readDraft();
    if (!draft || tripStatus(experienceId) === "added") return;
    writeDraft({
        ...draft,
        savedAt: Date.now(),
        savedExperienceIds: [...(draft.savedExperienceIds ?? []), experienceId],
    });
}
