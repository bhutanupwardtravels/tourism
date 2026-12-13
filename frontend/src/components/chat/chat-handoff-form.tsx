"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Turnstile } from "@/components/turnstile";
import { PhoneField, focusPhoneField } from "@/components/common/phone-field";
import { EnquiryReference } from "@/components/common/enquiry-reference";
import { submitTourRequest } from "@/app/(portal)/plan-my-trip/actions";
import type { ChatTranscriptEntry } from "@/app/admin/tour-requests/types";
import type { ContactContent } from "@/lib/data/contact";
import { COUNTRIES } from "@/lib/countries";
import { joinPhone, validatePhoneNumber } from "@/lib/validation/phone";
import { buildChatNote } from "@/lib/chat-transcript";
import { isTouchPrimary } from "@/hooks/use-keyboard-viewport";

/** tourName on the saved request, so staff can tell chat enquiries apart. */
export const CHAT_ENQUIRY_NAME = "Chat Enquiry";

const INPUT_CLASS =
    "w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-base md:text-sm text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50";
const LABEL_CLASS = "mb-1 block text-xs font-medium text-neutral-700";

interface ChatHandoffFormProps {
    transcript: ChatTranscriptEntry[];
    contact: ContactContent | null;
    /** Set once sent; the panel keeps showing the confirmation, not a fresh form. */
    reference: string | null | undefined;
    onSent: (reference: string | null) => void;
    onBack: () => void;
}

/**
 * "Send this chat to our team": a short enquiry form inside the chat panel.
 * Goes through the same submitTourRequest pipeline as /enquire (honeypot, rate
 * limit, Turnstile, reference, emails), with the conversation attached.
 */
export function ChatHandoffForm({ transcript, contact, reference, onSent, onBack }: ChatHandoffFormProps) {
    const [form, setForm] = useState({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
    });
    // Starts as what the visitor asked in the chat; theirs to edit or clear.
    const [note, setNote] = useState(() => buildChatNote(transcript));
    const [phoneCountry, setPhoneCountry] = useState("");
    const [phoneError, setPhoneError] = useState("");
    const [company, setCompany] = useState(""); // honeypot — hidden from real users
    const [turnstileToken, setTurnstileToken] = useState("");
    const [turnstileReset, setTurnstileReset] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    // One id per form instance so a retried submit isn't duplicated server-side.
    const [submissionId] = useState(() => crypto.randomUUID());

    // The button that opened this view (or sent the form) no longer exists, so
    // focus would fall back to the page. Put it where the visitor carries on.
    const firstFieldRef = useRef<HTMLInputElement>(null);
    const confirmationRef = useRef<HTMLParagraphElement>(null);
    const sent = reference !== undefined;
    useEffect(() => {
        if (sent) confirmationRef.current?.focus();
        else if (!isTouchPrimary()) firstFieldRef.current?.focus();
    }, [sent]);

    const update = (field: "firstName" | "lastName" | "email") => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((prev) => ({ ...prev, [field]: e.target.value }));

    const refreshTurnstile = () => {
        setTurnstileToken("");
        setTurnstileReset((n) => n + 1);
    };

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError("");
        if (!turnstileToken) {
            setError("Please tick “Verify you are human”, then send again.");
            return;
        }
        const phoneProblem = validatePhoneNumber(form.phone);
        if (phoneProblem) {
            setPhoneError(phoneProblem);
            focusPhoneField("chat-handoff-phone");
            return;
        }

        setSubmitting(true);
        const dialCode = COUNTRIES.find((c) => c.iso2 === phoneCountry)?.dialCode ?? "";
        try {
            const result = await submitTourRequest({
                firstName: form.firstName,
                lastName: form.lastName,
                email: form.email,
                phone: joinPhone(dialCode, form.phone),
                country: phoneCountry || undefined,
                message: note,
                company,
                turnstileToken,
                tourName: CHAT_ENQUIRY_NAME,
                submissionId,
                chatTranscript: transcript.length > 0 ? transcript : undefined,
            });
            if (result.success) {
                onSent(result.reference ?? null);
            } else {
                setError(result.error || "We couldn't send that. Please try again.");
                refreshTurnstile();
            }
        } catch {
            refreshTurnstile();
            setError("We couldn't confirm it was sent. Please send again — it won't be duplicated.");
        } finally {
            setSubmitting(false);
        }
    }

    if (reference !== undefined) {
        return (
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm text-neutral-800">
                <p ref={confirmationRef} tabIndex={-1} className="font-medium text-neutral-900 outline-none">
                    Enquiry received.
                </p>
                <p>Our team will reply by email. You can keep chatting in the meantime.</p>
                <EnquiryReference reference={reference ?? undefined} />
                <Button type="button" variant="outline" size="sm" onClick={onBack}>
                    <ArrowLeft className="size-4" /> Back to chat
                </Button>
            </div>
        );
    }

    const whatsappDigits = contact?.whatsapp?.replace(/[^0-9]/g, "");

    return (
        <form method="post" onSubmit={handleSubmit} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-1 text-xs font-medium text-neutral-600 hover:text-neutral-900"
            >
                <ArrowLeft className="size-3.5" /> Back to chat
            </button>
            <p className="text-sm text-neutral-800">
                A person from our team will reply by email.
                {transcript.length > 0 && " This chat will be included so you don't have to repeat yourself."}
            </p>

            <div className="grid grid-cols-2 gap-2">
                <div>
                    <label htmlFor="chat-handoff-first" className={LABEL_CLASS}>
                        First name
                    </label>
                    <input
                        ref={firstFieldRef}
                        id="chat-handoff-first"
                        required
                        maxLength={100}
                        autoComplete="given-name"
                        value={form.firstName}
                        onChange={update("firstName")}
                        className={INPUT_CLASS}
                    />
                </div>
                <div>
                    <label htmlFor="chat-handoff-last" className={LABEL_CLASS}>
                        Last name
                    </label>
                    <input
                        id="chat-handoff-last"
                        required
                        maxLength={100}
                        autoComplete="family-name"
                        value={form.lastName}
                        onChange={update("lastName")}
                        className={INPUT_CLASS}
                    />
                </div>
            </div>
            <div>
                <label htmlFor="chat-handoff-email" className={LABEL_CLASS}>
                    Email
                </label>
                <input
                    id="chat-handoff-email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    value={form.email}
                    onChange={update("email")}
                    className={INPUT_CLASS}
                />
            </div>
            <PhoneField
                id="chat-handoff-phone"
                variant="compact"
                country={phoneCountry}
                onCountryChange={setPhoneCountry}
                value={form.phone}
                onChange={(phone) => {
                    setPhoneError("");
                    setForm((prev) => ({ ...prev, phone }));
                }}
                error={phoneError}
                selectContentClassName="z-[60]"
            />
            <div>
                <label htmlFor="chat-handoff-note" className={LABEL_CLASS}>
                    Note <span className="font-normal text-neutral-500">(optional — edit as you like)</span>
                </label>
                <textarea
                    id="chat-handoff-note"
                    rows={4}
                    maxLength={5000}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className={`${INPUT_CLASS} resize-none`}
                    placeholder="Dates, group size, anything that helps us plan."
                />
            </div>
            <p className="text-xs text-neutral-500">
                Please don&apos;t include passport numbers, payment or health details.
            </p>

            {/* Honeypot — hidden from real users, catches bots */}
            <div aria-hidden="true" className="absolute left-[-9999px] top-[-9999px] h-0 w-0 overflow-hidden">
                <label>
                    Company
                    <input
                        type="text"
                        name="company"
                        tabIndex={-1}
                        autoComplete="off"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                    />
                </label>
            </div>

            <Turnstile
                onVerify={setTurnstileToken}
                onExpire={() => setTurnstileToken("")}
                resetSignal={turnstileReset}
            />

            {error && (
                <div role="alert" className="space-y-1 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                    <p>{error}</p>
                    {(contact?.email || whatsappDigits) && (
                        <p>
                            Or contact us directly
                            {contact?.email && (
                                <>
                                    {" "}
                                    at{" "}
                                    <a href={`mailto:${contact.email}`} className="underline">
                                        {contact.email}
                                    </a>
                                </>
                            )}
                            {whatsappDigits && (
                                <>
                                    {contact?.email ? " or on " : " on "}
                                    <a
                                        href={`https://wa.me/${whatsappDigits}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="underline"
                                    >
                                        WhatsApp
                                    </a>
                                </>
                            )}
                            .
                        </p>
                    )}
                </div>
            )}

            <Button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-amber-600 hover:bg-amber-500"
            >
                {submitting ? "Sending..." : transcript.length > 0 ? "Send this chat to our team" : "Send to our team"}
            </Button>
            <p className="text-[11px] text-neutral-500">
                This is an enquiry, not a booking. By sending, you agree to our{" "}
                <a href="/privacy" className="underline">
                    privacy policy
                </a>
                .
            </p>
        </form>
    );
}
