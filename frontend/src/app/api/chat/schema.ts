import { z } from "@/lib/zod";
import { CHAT_MAX_HISTORY, CHAT_MAX_MESSAGE_LENGTH } from "@/lib/chat-limits";

export { CHAT_MAX_HISTORY, CHAT_MAX_MESSAGE_LENGTH };

export const chatMessageSchema = z.object({
    role: z.enum(["user", "model"]),
    content: z.string().trim().max(CHAT_MAX_MESSAGE_LENGTH),
});

/**
 * The conversation a visitor sends with a chat enquiry. Same caps as the
 * history the chat API accepts, so a transcript can't be larger than a chat.
 */
export const chatTranscriptSchema = z.array(chatMessageSchema).min(1).max(CHAT_MAX_HISTORY);

export const chatRequestSchema = z.object({
    message: z.string().trim().min(1, "Message is required").max(CHAT_MAX_MESSAGE_LENGTH),
    history: z.array(chatMessageSchema).max(CHAT_MAX_HISTORY).optional().default([]),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatMessage = ChatRequest["history"][number];
