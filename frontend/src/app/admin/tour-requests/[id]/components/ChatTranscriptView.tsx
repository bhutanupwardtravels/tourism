"use client";

import type { ChatTranscriptEntry } from "../../types";
import { CHAT_ROLE_LABEL } from "@/lib/chat-transcript";
import { cn } from "@/lib/utils";

interface ChatTranscriptViewProps {
    transcript: ChatTranscriptEntry[];
}

/** The website chat conversation the visitor sent with this enquiry. */
export function ChatTranscriptView({ transcript }: ChatTranscriptViewProps) {
    return (
        <div className="space-y-8">
            <div className="space-y-2 border-b border-gray-50 pb-4">
                <h3 className="text-2xl font-semibold text-black tracking-tight">Chat Conversation</h3>
                <p className="text-xs text-gray-500">
                    Sent by the visitor from the website chat. The assistant&apos;s replies are automated, not
                    written by staff — check them before relying on them.
                </p>
            </div>
            <ol className="space-y-4">
                {transcript.map((entry, i) => {
                    const isUser = entry.role === "user";
                    return (
                        <li
                            key={i}
                            className={cn(
                                "max-w-[85%] border px-4 py-3",
                                isUser ? "ml-auto border-amber-200 bg-amber-50" : "mr-auto border-gray-100 bg-gray-50"
                            )}
                        >
                            <span
                                className={cn(
                                    "block text-[10px] font-bold uppercase tracking-[0.3em]",
                                    isUser ? "text-amber-700" : "text-zinc-500"
                                )}
                            >
                                {CHAT_ROLE_LABEL[entry.role]}
                            </span>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{entry.content}</p>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}
