import { formatDistanceStrict } from "date-fns";

/**
 * "Prevent unnoticed duplicates" (T01): a retry of the same send is already
 * merged by its submissionId, but a traveller can still send again from a
 * fresh form (new tab, reload, a week later). That second enquiry is kept,
 * because it may add something, but staff are told it follows an earlier one
 * from the same email, so nobody quotes the same person twice by accident.
 */
export const REPEAT_WINDOW_DAYS = 7;
const WINDOW_MS = REPEAT_WINDOW_DAYS * 24 * 60 * 60 * 1000;

export interface EarlierRequest {
    id: string;
    reference: string | null;
    createdAt: string;
}

export interface RepeatCandidate extends EarlierRequest {
    email: string;
}

const normalise = (email: string) => email.trim().toLowerCase();

/** Earliest creation time worth fetching to check these requests. */
export function repeatWindowStart(createdAts: string[]): string {
    const times = createdAts.map((t) => new Date(t).getTime()).filter(Number.isFinite);
    const earliest = times.length ? Math.min(...times) : Date.now();
    return new Date(earliest - WINDOW_MS).toISOString();
}

/**
 * The most recent other request from the same email (case-insensitive) made
 * before this one and at most REPEAT_WINDOW_DAYS earlier, or null.
 */
export function findEarlierRequest(
    request: { _id?: string; email: string; createdAt: string },
    candidates: RepeatCandidate[]
): EarlierRequest | null {
    const email = normalise(request.email);
    const created = new Date(request.createdAt).getTime();
    if (!email || !Number.isFinite(created)) return null;
    let best: RepeatCandidate | null = null;
    for (const c of candidates) {
        if (c.id === request._id || normalise(c.email) !== email) continue;
        const t = new Date(c.createdAt).getTime();
        if (!(t < created) || created - t > WINDOW_MS) continue;
        if (!best || t > new Date(best.createdAt).getTime()) best = c;
    }
    return best ? { id: best.id, reference: best.reference, createdAt: best.createdAt } : null;
}

/** "BUT-261213-7KQ3, sent 3 hours earlier" */
export function describeEarlierRequest(earlier: EarlierRequest, requestCreatedAt: string): string {
    const gap = formatDistanceStrict(new Date(earlier.createdAt), new Date(requestCreatedAt));
    return `${earlier.reference || "an earlier enquiry"}, sent ${gap} earlier`;
}
