"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Send, UserRound, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ContactContent } from "@/lib/data/contact";
import type { ChatTranscriptEntry } from "@/app/admin/tour-requests/types";
import { CHAT_MAX_HISTORY, CHAT_MAX_MESSAGE_LENGTH } from "@/lib/chat-limits";
import { stripHandoffMarker } from "@/lib/chat-transcript";
import { isExternalHref, safeHandoffHref } from "@/lib/content/chat-settings";
import { ChatBubbleButton } from "./chat-bubble-button";
import { ChatMessage as ChatMessageBubble, TypingIndicator } from "./chat-message";
import { ChatHandoffForm } from "./chat-handoff-form";
import { isTouchPrimary, useKeyboardViewport } from "@/hooks/use-keyboard-viewport";

export interface ChatMessage {
    role: "user" | "model";
    content: string;
    isError?: boolean;
    /** The assistant suggested sending the chat to staff (it ended with the handoff marker). */
    handoff?: boolean;
}

const RATE_LIMIT_MESSAGE = "You're sending messages too fast — please wait a moment and try again.";
const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again in a moment.";

// PLACEHOLDER wording — pending BUT approval (T06.4). Admin → Contact → Website
// Chat can replace it without a code change.
const DEFAULT_GREETING =
    "Kuzu Zangpo La! I'm an automated assistant, not a person. I answer from our FAQ and trip information. For anything about your own trip or a quote, send this chat to our team and a person will reply.";

/**
 * What the chat API and the enquiry accept: no error bubbles, the last
 * CHAT_MAX_HISTORY messages, each within the length cap. Sending more made the
 * API reject the whole request once a chat grew long or a reply ran long.
 */
function toTranscript(messages: ChatMessage[]): ChatTranscriptEntry[] {
    return messages
        .filter((m) => !m.isError && m.content.trim())
        .slice(-CHAT_MAX_HISTORY)
        .map((m) => ({ role: m.role, content: m.content.slice(0, CHAT_MAX_MESSAGE_LENGTH) }));
}

export function ChatWidget({ contact = null }: { contact?: ContactContent | null }) {
    // Greeting and an optional extra handoff link (e.g. WhatsApp) from
    // Admin → Contact → Website Chat; empty fields keep the defaults.
    const chat = contact?.chat;
    const greeting = chat?.greeting?.trim() || DEFAULT_GREETING;
    const linkLabel = chat?.handoffLabel?.trim() ?? "";
    const linkHref = linkLabel ? safeHandoffHref(chat?.handoffUrl) : null;
    const linkExternal = linkHref ? isExternalHref(linkHref) : false;

    const [open, setOpen] = useState(false);
    const [view, setView] = useState<"chat" | "handoff">("chat");
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [streaming, setStreaming] = useState(false);
    // undefined: not sent yet. null: sent, but no reference came back.
    const [sentReference, setSentReference] = useState<string | null | undefined>(undefined);

    const listRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const bubbleRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    // On a phone, fit the panel into the space above the on-screen keyboard.
    const keyboardBox = useKeyboardViewport(open);

    // Closing removes the panel, and with it whatever had focus; hand focus
    // back to the button that opens it so keyboard users aren't dropped at
    // the top of the page.
    const closeChat = () => {
        setOpen(false);
        bubbleRef.current?.focus();
    };

    // Escape closes the panel, as it does the site menu. Keys from a dropdown
    // inside the panel (rendered in a portal, outside its DOM) close only that
    // dropdown.
    const handlePanelKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
        if (!(e.target instanceof Node) || !panelRef.current?.contains(e.target)) return;
        e.preventDefault();
        closeChat();
    };

    useEffect(() => {
        if (listRef.current) {
            listRef.current.scrollTop = listRef.current.scrollHeight;
        }
    }, [messages, loading, view]);

    useEffect(() => {
        if (!open) return;
        if (isTouchPrimary()) {
            // Focusing a text box here would raise the keyboard before the
            // visitor has read anything. Put focus on the panel instead.
            panelRef.current?.focus({ preventScroll: true });
        } else if (view === "chat") {
            inputRef.current?.focus();
        }
    }, [open, view]);

    const hasConversation = messages.some((m) => m.role === "user");
    const handoffLabel = sentReference !== undefined
        ? "Sent to our team"
        : hasConversation
          ? "Send this chat to our team"
          : "Talk to our team";

    async function sendMessage() {
        const trimmed = input.trim();
        if (!trimmed || loading) return;

        const userMsg: ChatMessage = { role: "user", content: trimmed };
        const historyForRequest = toTranscript(messages);

        setMessages((prev) => [...prev, userMsg]);
        setInput("");
        setLoading(true);

        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: trimmed, history: historyForRequest }),
            });

            if (!res.ok || !res.body) {
                const data = await res.json().catch(() => null);
                console.error("Chat request failed:", res.status, data?.error);
                const text = res.status === 429 ? RATE_LIMIT_MESSAGE : GENERIC_ERROR_MESSAGE;
                setMessages((prev) => [...prev, { role: "model", content: text, isError: true }]);
                return;
            }

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let started = false;
            let raw = "";

            while (true) {
                const { value, done } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                if (!chunk) continue;
                raw += chunk;
                const { text, handoff } = stripHandoffMarker(raw);
                const reply: ChatMessage = { role: "model", content: text, handoff };

                if (!started) {
                    started = true;
                    setStreaming(true);
                    setMessages((prev) => [...prev, reply]);
                } else {
                    setMessages((prev) => [...prev.slice(0, -1), reply]);
                }
            }

            if (!started) {
                setMessages((prev) => [...prev, { role: "model", content: GENERIC_ERROR_MESSAGE, isError: true }]);
            }
        } catch (err) {
            console.error("Chat request threw:", err);
            setMessages((prev) => [...prev, { role: "model", content: GENERIC_ERROR_MESSAGE, isError: true }]);
        } finally {
            setLoading(false);
            setStreaming(false);
        }
    }

    function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    }

    const openHandoff = () => setView("handoff");

    return (
        <>
            <ChatBubbleButton buttonRef={bubbleRef} open={open} onClick={() => setOpen((o) => !o)} />
            <AnimatePresence>
                {open && (
                    <motion.div
                        ref={panelRef}
                        onKeyDown={handlePanelKeyDown}
                        id="chat-panel"
                        role="dialog"
                        aria-label="Automated chat assistant"
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        tabIndex={-1}
                        style={
                            keyboardBox
                                ? { top: keyboardBox.top + 8, bottom: "auto", height: keyboardBox.height - 16, maxHeight: "none" }
                                : undefined
                        }
                        className="fixed bottom-[calc(6rem+var(--mobile-action-bar-h,0px))] right-6 z-50 outline-none flex h-[34rem] max-h-[75vh] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl shadow-black/20"
                    >
                        <div className="border-b border-neutral-200 bg-neutral-50 px-4 py-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-neutral-200">
                                        <Image
                                            src="/images/logo.png"
                                            alt="Bhutan Upward Travels logo"
                                            width={20}
                                            height={20}
                                            className="size-5 object-contain"
                                        />
                                    </span>
                                    <div className="leading-tight">
                                        <span className="block text-sm font-medium text-neutral-900">
                                            Bhutan Upward Travels
                                        </span>
                                        <span className="block text-xs text-neutral-600">Automated assistant</span>
                                    </div>
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Close chat"
                                    onClick={closeChat}
                                >
                                    <XIcon className="size-4" />
                                </Button>
                            </div>
                            {view === "chat" && (
                                <button
                                    type="button"
                                    onClick={openHandoff}
                                    className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-600/40 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50"
                                >
                                    <UserRound className="size-3.5" />
                                    {handoffLabel}
                                </button>
                            )}
                        </div>

                        {view === "handoff" ? (
                            <ChatHandoffForm
                                transcript={toTranscript(messages)}
                                contact={contact}
                                reference={sentReference}
                                onSent={setSentReference}
                                onBack={() => setView("chat")}
                            />
                        ) : (
                            <>
                                <div
                                    ref={listRef}
                                    aria-live="polite"
                                    className="flex-1 space-y-3 overflow-y-auto px-4 py-3"
                                >
                                    {messages.length === 0 && (
                                        <p className="mr-auto max-w-[85%] whitespace-pre-line rounded-2xl rounded-bl-sm bg-neutral-100 px-3 py-2 text-sm text-neutral-800">
                                            {greeting}
                                        </p>
                                    )}
                                    {messages.map((m, i) => (
                                        <div key={i} className="space-y-1.5">
                                            <ChatMessageBubble {...m} />
                                            {m.handoff && !(loading && i === messages.length - 1) && (
                                                <button
                                                    type="button"
                                                    onClick={openHandoff}
                                                    className="mr-auto flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50"
                                                >
                                                    <UserRound className="size-3.5" />
                                                    {handoffLabel}
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                    {loading && !streaming && <TypingIndicator />}
                                </div>

                                {linkHref && (
                                    <div className="border-t border-neutral-200 px-4 py-2">
                                        <a
                                            href={linkHref}
                                            {...(linkExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                                            onClick={() => {
                                                if (!linkExternal) setOpen(false);
                                            }}
                                            className="inline-flex items-center gap-1 text-sm font-medium text-amber-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                                        >
                                            {linkLabel}
                                            <ArrowUpRight className="size-3.5" aria-hidden />
                                            {linkExternal && <span className="sr-only"> (opens in a new tab)</span>}
                                        </a>
                                    </div>
                                )}

                                <div className="border-t border-neutral-200 px-3 pb-2 pt-3">
                                    <div className="flex items-center gap-2">
                                        <input
                                            ref={inputRef}
                                            type="text"
                                            value={input}
                                            onChange={(e) => setInput(e.target.value)}
                                            onKeyDown={handleKeyDown}
                                            disabled={loading}
                                            maxLength={CHAT_MAX_MESSAGE_LENGTH}
                                            aria-label="Your message"
                                            placeholder="Type your message..."
                                            className="flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-base md:text-sm text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 disabled:opacity-50"
                                        />
                                        <Button
                                            type="button"
                                            size="icon"
                                            onClick={sendMessage}
                                            disabled={!input.trim() || loading}
                                            aria-label="Send message"
                                            className="rounded-xl bg-amber-600 hover:bg-amber-500"
                                        >
                                            <Send className="size-4" />
                                        </Button>
                                    </div>
                                    <p className="mt-2 text-[11px] leading-snug text-neutral-500">
                                        Please don&apos;t share passport numbers, payment or health details.
                                        Answers are automated and based on{" "}
                                        <Link href="/bhutan-travel-guide#faq" className="underline hover:text-neutral-800">
                                            our FAQ
                                        </Link>
                                        .
                                    </p>
                                </div>
                            </>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
