import { ENQUIRY_CONFIRMATION } from "@/lib/content/enquiry-confirmation";

interface EnquiryReferenceProps {
    reference?: string;
    /** "light" on white panels, "dark" on the black /enquire success screen. */
    tone?: "light" | "dark";
}

/**
 * The reference and the "not a booking" line, shared by every enquiry success
 * screen so the traveller sees the same thing whichever form they used.
 */
export function EnquiryReference({ reference, tone = "light" }: EnquiryReferenceProps) {
    const muted = tone === "dark" ? "text-gray-400" : "text-gray-500";
    return (
        <div className="space-y-4">
            {reference && (
                <div className={`inline-block border px-6 py-4 ${tone === "dark" ? "border-white/20" : "border-black/10"}`}>
                    <span className={`block font-mono text-[10px] uppercase tracking-[0.3em] ${muted}`}>
                        {ENQUIRY_CONFIRMATION.referenceLabel}
                    </span>
                    <span
                        className={`block font-mono text-xl font-bold tracking-widest ${tone === "dark" ? "text-white" : "text-black"}`}
                    >
                        {reference}
                    </span>
                    <span className={`mt-1 block text-xs ${muted}`}>{ENQUIRY_CONFIRMATION.referenceHint}</span>
                </div>
            )}
            <p className={`text-sm ${muted}`}>{ENQUIRY_CONFIRMATION.notABooking}</p>
        </div>
    );
}
