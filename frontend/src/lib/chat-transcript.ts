import type { ChatTranscriptEntry } from "@/app/admin/tour-requests/types";

/** Marker the chat model appends when it suggests sending the chat to staff. */
export const HANDOFF_MARKER = "[[HANDOFF]]";

/** Same cap as the enquiry form's message field (publicTourRequestSchema). */
const NOTE_MAX_LENGTH = 5000;

export const CHAT_ROLE_LABEL: Record<ChatTranscriptEntry["role"], string> = {
    user: "Visitor",
    model: "Chat assistant (automated)",
};

/**
 * Removes the handoff marker from a reply, including a partly streamed one at
 * the very end ("[[HAND"), so it never flashes on screen mid-stream.
 */
export function stripHandoffMarker(text: string): { text: string; handoff: boolean } {
    const handoff = text.includes(HANDOFF_MARKER);
    let clean = text.split(HANDOFF_MARKER).join("");
    const tail = clean.lastIndexOf("[[");
    if (tail !== -1 && HANDOFF_MARKER.startsWith(clean.slice(tail))) {
        clean = clean.slice(0, tail);
    }
    return { text: clean.trimEnd(), handoff };
}

/**
 * The editable note the handoff form starts with: what the visitor asked, in
 * their own words. Not an AI summary — that could misstate the request.
 */
export function buildChatNote(transcript: ChatTranscriptEntry[]): string {
    const asked = transcript.filter((m) => m.role === "user").map((m) => `- ${m.content.trim()}`);
    if (asked.length === 0) return "";
    const note = `From the website chat, I asked about:\n${asked.join("\n")}`;
    return note.length > NOTE_MAX_LENGTH ? `${note.slice(0, NOTE_MAX_LENGTH - 1).trimEnd()}…` : note;
}

/** Plain-text transcript, used when it has to live inside the message field. */
export function formatChatTranscript(transcript: ChatTranscriptEntry[]): string {
    return [
        "--- Chat conversation ---",
        ...transcript.map((m) => `${CHAT_ROLE_LABEL[m.role]}: ${m.content}`),
    ].join("\n\n");
}
