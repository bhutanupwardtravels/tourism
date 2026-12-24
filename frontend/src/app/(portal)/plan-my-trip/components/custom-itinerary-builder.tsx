"use client";

import Image from "next/image";

import { useState, useEffect, useId, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Plus, Loader2, Sparkles, Check, X, Search, Headphones } from "lucide-react";
import { SUBMIT_BUTTON, SUBMIT_SWEEP } from "@/components/common/submit-button";
import Link from "next/link";
import { Destination } from "@/app/(website)/destinations/schema";
import { Experience } from "@/app/(website)/experiences/schema";
import { Hotel } from "../../../admin/hotels/schema";
import { Cost } from "../../../admin/settings/schema";
import { DayItinerary, ItineraryItem } from "@/app/admin/tour-requests/types";
import { DayBuilder } from "./builder/day-builder";
import { ExperienceSelector } from "./builder/experience-selector";
import { HotelSelector } from "./builder/hotel-selector";
import { SavedExperiences } from "./builder/saved-experiences";
import { submitTourRequest, validateCoupon } from "../actions";
import { Turnstile } from "@/components/turnstile";
import { toast } from "sonner";
import { getTravelTime } from "@/constants/travel-times";
import { DestinationCard } from "@/components/common/destination-card";
import { FormInput } from "@/components/common/form-input";
import { PhoneField } from "@/components/common/phone-field";
import { ReturningTravellerHint } from "@/components/promo/returning-traveller-hint";
import { CountrySelect } from "@/components/common/country-select";
import { format, isValid, parseISO } from "date-fns";
import { COUNTRIES } from "@/lib/countries";
import { joinPhone, validatePhoneNumber } from "@/lib/validation/phone";
import { useTravellerLoyalty } from "@/hooks/use-traveller-loyalty";
import { priceTrip, QUOTE_CURRENCY } from "@/lib/pricing/quote";
import { MonthSelect } from "@/components/common/month-select";
import { HOTEL_EXPERIENCE_PRICE_NOTE } from "@/lib/pricing/hotel-display";
import { readDraft, writeDraft, clearDraft, DRAFT_KEY } from "../draft";
import { EnquiryReference } from "@/components/common/enquiry-reference";
import { PickerPanel } from "./builder/picker-panel";
import { ageBandCount, ageBandLabel, AGE_ON_ARRIVAL_HELP } from "@/lib/content/age-bands";

// Q8 (approved 13 Dec 2026): a discount applies to our own charges only.
const DISCOUNT_BASIS_NOTE = "The discount applies to our own charges. It does not apply to the SDF or the visa fee.";

function generateId() {
    return Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

interface CustomItineraryBuilderProps {
    experiences: Experience[];
    destinations: Destination[];
    allDestinations: Destination[];
    hotels: Hotel[];
    costs: Cost[];
    onBack: () => void;
}

// Build first, identify last: the traveller only hands over contact details
// once they have an itinerary they don't want to lose. BASICS is kept up front
// because dates, group size and nationality are what the quote is computed from.
type BuilderStep = "BASICS" | "ENTRY_POINT" | "BUILDER" | "CONTACT" | "SUCCESS";

const STEP_ORDER: BuilderStep[] = ["BASICS", "ENTRY_POINT", "BUILDER", "CONTACT"];

const STEP_LABELS: Record<string, string> = {
    BASICS: "Trip basics",
    ENTRY_POINT: "Starting point",
    BUILDER: "Build your days",
    CONTACT: "Send it to us",
};

export function CustomItineraryBuilder({
    experiences = [],
    destinations = [],
    allDestinations = [],
    hotels = [],
    costs = [],
    onBack
}: CustomItineraryBuilderProps) {
    const [step, setStep] = useState<BuilderStep>("BASICS");

    // Builder State
    const [days, setDays] = useState<DayItinerary[]>([
        { day: 1, items: [] } // Start with Day 1
    ]);
    // Added from experience pages, not yet placed on a day.
    const [savedExperienceIds, setSavedExperienceIds] = useState<string[]>([]);
    const [activeDayIndex, setActiveDayIndex] = useState<number | null>(null);
    const [activeDestination, setActiveDestination] = useState<Destination | null>(null);
    const [showExperienceSelector, setShowExperienceSelector] = useState(false);
    const [showHotelSelector, setShowHotelSelector] = useState(false);
    const nextStopHeadingId = useId();
    const [showDestinationChangeGrid, setShowDestinationChangeGrid] = useState(false);
    const [destinationSearch, setDestinationSearch] = useState("");

    // Form State
    const [userDetails, setUserDetails] = useState({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        country: "", // ISO2 country code, e.g. "IN" — drives Indian-national pricing + analytics
        adults: 1,
        children_6_12: 0,
        children_under_6: 0,
        // Month of travel, optional: "March 2027" or FLEXIBLE_TRAVEL_DATE. A month
        // (not days) so the traveller is not asked for dates they may not have
        // yet; nights are counted from the days they build.
        travelMonth: "",
        message: "",
        // The group holds more than one nationality. One nationality prices the
        // whole party, so these go to a manual quote instead (T02.5).
        mixedNationality: false
    });
    const [phoneCountry, setPhoneCountry] = useState("");
    const [errors, setErrors] = useState<Record<string, string>>({});
    // Gates draft *writing* until the restore pass has run, so the empty initial
    // state can't overwrite a saved draft before it is read back.
    const [draftLoaded, setDraftLoaded] = useState(false);
    const [restoredDraft, setRestoredDraft] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [turnstileToken, setTurnstileToken] = useState("");
    // Bumped after a failed send: the old token is spent, so get a fresh one.
    const [turnstileReset, setTurnstileReset] = useState(0);
    const refreshTurnstile = () => {
        setTurnstileToken("");
        setTurnstileReset((n) => n + 1);
    };
    const [company, setCompany] = useState(""); // honeypot
    const [reference, setReference] = useState<string | undefined>();
    // One id per itinerary so a retried submit isn't duplicated server-side.
    // Saved with the draft: after a lost response the traveller may reload,
    // and the restored draft must resend with the same id, not a new one.
    const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());

    // Returning-traveller discount, resolved from the email typed on the CONTACT
    // step. Display only — the server recomputes it at submit.
    const { percent: loyaltyPercent, priorTrips } = useTravellerLoyalty(userDetails.email);

    // Coupon from a lead-capture campaign.
    const [couponInput, setCouponInput] = useState("");
    const [couponCode, setCouponCode] = useState("");
    const [couponPercent, setCouponPercent] = useState(0);
    const [couponError, setCouponError] = useState("");
    const [isCheckingCoupon, setIsCheckingCoupon] = useState(false);

    // Restore once, on mount. Deliberately not part of useState initialisers:
    // localStorage is unavailable during SSR and would break hydration.
    useEffect(() => {
        const draft = readDraft();
        if (draft) {
            const allDests = allDestinations.length > 0 ? allDestinations : destinations;
            const dest = draft.activeDestinationId
                ? allDests.find((d) => (d._id || d.slug) === draft.activeDestinationId) ?? null
                : null;

            // Only resume mid-build if the destination that anchors the itinerary
            // still exists; otherwise fall back to the basics step with the
            // details intact.
            const resumable = draft.step === "BUILDER" || draft.step === "CONTACT";
            if (draft.days?.length) setDays(draft.days);
            if (draft.savedExperienceIds) setSavedExperienceIds(draft.savedExperienceIds);
            if (draft.userDetails) {
                // Drafts saved before the month field carried exact days: keep the
                // month and drop the days, which the planner no longer asks for.
                const saved: Record<string, unknown> = { ...draft.userDetails };
                const legacyDay = typeof saved.arrivalDate === "string" ? parseISO(saved.arrivalDate) : null;
                if (!saved.travelMonth && legacyDay && isValid(legacyDay)) {
                    saved.travelMonth = format(legacyDay, "MMMM yyyy");
                }
                delete saved.arrivalDate;
                delete saved.departureDate;
                setUserDetails((prev) => ({ ...prev, ...saved }));
            }
            if (draft.phoneCountry) setPhoneCountry(draft.phoneCountry);
            if (draft.submissionId) setSubmissionId(draft.submissionId);
            if (dest) setActiveDestination(dest);
            if (draft.step && draft.step !== "SUCCESS" && (!resumable || dest)) {
                setStep(draft.step);
            }
            setRestoredDraft(true);
        }
        setDraftLoaded(true);
        // Mount-only by design.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!draftLoaded || step === "SUCCESS") return;
        writeDraft({
            savedAt: Date.now(),
            step,
            days,
            userDetails,
            phoneCountry,
            activeDestinationId: activeDestination?._id || activeDestination?.slug || null,
            submissionId,
            savedExperienceIds,
        });
    }, [draftLoaded, step, days, userDetails, phoneCountry, activeDestination, submissionId, savedExperienceIds]);

    // An experience added in another tab while the planner is open here: take it
    // in, or this tab's next autosave would overwrite it.
    useEffect(() => {
        const onStorage = (event: StorageEvent) => {
            if (event.key !== DRAFT_KEY) return;
            const incoming = readDraft()?.savedExperienceIds ?? [];
            setSavedExperienceIds((prev) => {
                const added = incoming.filter((id) => !prev.includes(id));
                return added.length > 0 ? [...prev, ...added] : prev;
            });
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, []);

    // Each step swaps the whole panel, which unmounts the button the keyboard
    // user just pressed and leaves focus on <body>, so the next Tab starts again
    // from the top of the page. Park focus on the "Step n of 4" label instead:
    // Tab continues from there into the new step's fields, and a screen reader
    // announces where it has landed. A resumed draft is left alone, because
    // taking focus on page load would surprise someone who has only just arrived.
    const stepLabelRef = useRef<HTMLSpanElement>(null);
    const stepFocusStarted = useRef(false);
    useEffect(() => {
        if (!draftLoaded) return;
        const first = !stepFocusStarted.current;
        stepFocusStarted.current = true;
        if (first && restoredDraft) return;
        stepLabelRef.current?.focus({ preventScroll: true });
    }, [step, draftLoaded, restoredDraft]);

    const clearError = (field: string) =>
        setErrors((prev) => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });

    /** Group size — the one required input; the month is optional. */
    const validateBasics = () => {
        const next: Record<string, string> = {};
        if (!userDetails.adults || userDetails.adults < 1) next.adults = "At least one adult is required.";
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    /** Contact details — only asked for once the itinerary exists. */
    const validateContact = () => {
        const next: Record<string, string> = {};
        if (!userDetails.firstName.trim()) next.firstName = "Please enter your first name.";
        if (!userDetails.lastName.trim()) next.lastName = "Please enter your last name.";
        if (!userDetails.email.trim()) {
            next.email = "Please enter your email address.";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userDetails.email)) {
            next.email = "That doesn't look like a valid email address.";
        }
        const phoneProblem = validatePhoneNumber(userDetails.phone);
        if (phoneProblem) next.phone = phoneProblem;
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    // --- Logic Helpers ---

    // The quote maths lives in @/lib/pricing/quote so this preview and the
    // authoritative figures computed in submitTourRequest can never drift.
    const quoteInput = {
        costs,
        country: userDetails.country,
        adults: userDetails.adults,
        children_6_12: userDetails.children_6_12,
        children_under_6: userDetails.children_under_6,
        customItinerary: days,
        experiences,
        hotels,
    };

    // Best-of, never stacked — matches how the server resolves it at submit.
    const discountPercent = Math.max(loyaltyPercent, couponPercent);
    const discountKind: "none" | "loyalty" | "coupon" =
        discountPercent === 0 ? "none" : couponPercent >= loyaltyPercent ? "coupon" : "loyalty";

    // One call prices the trip: nights follow the travel dates, and the discount
    // skips the SDF and the visa fee. submitTourRequest calls the same function.
    const trip = priceTrip({ ...quoteInput, mixedNationality: userDetails.mixedNationality, discountPercent });
    const quoteSubtotal = trip.quote.subtotal;
    const discounted = trip.discount;
    const feeBreakdown = trip.quote.breakdown;
    const feesTotal = trip.quote.fees;

    const manualReason = trip.manualReason;
    const manualQuote = manualReason !== null;
    const manualQuoteWhy =
        manualReason === "mixed"
            ? "Your group has more than one nationality, so we cannot price it automatically."
            : manualReason === "unpriced_nationality"
              ? "We do not price trips for this nationality automatically."
              : manualReason === "zero_nights"
                ? "A trip with no night in Bhutan is priced by our team."
                : "We need your nationality to price this trip.";
    const manualQuoteNote = (
        <div className="border-b border-white/10 pb-6">
            <p className="text-white/60 text-xs uppercase tracking-widest font-mono">{"// Price"}</p>
            <p className="mt-3 text-2xl font-light text-amber-500">Request an itemised quote</p>
            <p className="mt-3 text-xs leading-relaxed text-white/60">
                {manualQuoteWhy}{" "}
                {manualReason === "no_nationality"
                    ? "Choose it in the first step, or send us your itinerary and our team will reply with an itemised quote."
                    : "Send us your itinerary and our team will reply with an itemised quote."}
            </p>
        </div>
    );
    const partyLabel = [
        ageBandCount("adult", userDetails.adults),
        userDetails.children_6_12 > 0 ? ageBandCount("child_6_12", userDetails.children_6_12) : null,
        userDetails.children_under_6 > 0 ? ageBandCount("child_under_6", userDetails.children_under_6) : null,
    ]
        .filter(Boolean)
        .join(", ");

    // --- Builder Logic ---

    const addDay = () => {
        setDays([...days, { day: days.length + 1, items: [] }]);
    };

    const removeDay = (index: number) => {
        if (days.length <= 1) return;
        const newDays = days.filter((_, i) => i !== index)
            .map((day, i) => ({ ...day, day: i + 1 })); // Renumber
        setDays(newDays);
    };

    const addExperienceToDay = (dayIndex: number, experience: Experience) => {
        const newDays = [...days];
        const newItem: ItineraryItem = {
            id: generateId(),
            type: "experience",
            order: newDays[dayIndex].items.length,
            experienceId: experience._id || experience.slug,
            experience: {
                title: experience.title,
                duration: experience.duration || "2 Hours",
                image: experience.image
            }
        };
        newDays[dayIndex].items.push(newItem);
        setDays(newDays);
        setShowExperienceSelector(false);
    };

    const savedExperiences = savedExperienceIds
        .map((id) => experiences.find((e) => (e._id || e.slug) === id))
        .filter((e): e is Experience => e !== undefined);

    const forgetSavedExperience = (experience: Experience) =>
        setSavedExperienceIds((prev) => prev.filter((id) => id !== (experience._id || experience.slug)));

    const getDestinationAtPoint = (dayIndex: number, itemIndex?: number) => {
        // Search backwards from the specified point
        const allDests = allDestinations.length > 0 ? allDestinations : destinations;
        for (let i = dayIndex; i >= 0; i--) {
            const items = days[i].items;
            const startSearch = (i === dayIndex && itemIndex !== undefined) ? itemIndex - 1 : items.length - 1;

            for (let j = startSearch; j >= 0; j--) {
                const item = items[j];
                if (item.type === "travel" && item.travel?.to) {
                    return allDests.find(d => d.name === item.travel?.to) || null;
                }
            }
        }
        return activeDestination;
    };

    const addTravelBetweenDestinations = (dayIndex: number, toDest: Destination) => {
        const fromDest = getDestinationAtPoint(dayIndex) || activeDestination;
        const duration = fromDest ? getTravelTime(fromDest.name, toDest.name) : 0;

        const newDays = [...days];
        const newItem: ItineraryItem = {
            id: generateId(),
            type: "travel",
            order: newDays[dayIndex].items.length,
            destinationFromId: fromDest?._id || fromDest?.slug,
            destinationToId: toDest._id || toDest.slug,
            travel: {
                from: fromDest?.name || "Previous Location",
                to: toDest.name,
                duration: duration
            }
        };
        newDays[dayIndex].items.push(newItem);
        setDays(newDays);
        setActiveDestination(toDest);
        setShowDestinationChangeGrid(false);
    };

    const addHotelToDay = (dayIndex: number, hotel: Hotel) => {
        const newDays = [...days];

        // Check if day already has a hotel
        const hasHotel = newDays[dayIndex].items.some(item => item.hotelId);
        if (hasHotel) {
            toast.error("Only one hotel per day allowed");
            return;
        }

        const newItem: ItineraryItem = {
            id: generateId(),
            type: "travel", // Mixed type but with hotelId
            order: newDays[dayIndex].items.length,
            hotelId: hotel._id || hotel.slug,
            hotel: {
                name: hotel.name,
                image: hotel.image
            }
        };
        newDays[dayIndex].items.push(newItem);
        setDays(newDays);
        setShowHotelSelector(false);

        // Auto-create next day if this is the last day
        if (dayIndex === days.length - 1) {
            setDays(prev => [...prev, {
                day: prev.length + 1,
                items: []
            }]);
        }
    };

    const removeItemFromDay = (dayIndex: number, itemId: string) => {
        const newDays = [...days];
        newDays[dayIndex].items = newDays[dayIndex].items.filter(item => item.id !== itemId);
        setDays(newDays);
    };

    const reorderItemsInDay = (dayIndex: number, items: ItineraryItem[]) => {
        const newDays = [...days];
        newDays[dayIndex].items = items;
        setDays(newDays);
    };

    const calculateDayHours = (items: ItineraryItem[]) => {
        return items.reduce((total, item) => {
            if (item.type === "travel") return total + (item.travel?.duration || 0);
            if (item.type === "experience") {
                // Parse duration string "X Hours" or similar
                const durationStr = item.experience?.duration || "";
                const match = durationStr.match(/(\d+(\.\d+)?)/);
                return total + (match ? parseFloat(match[0]) : 2); // Default 2 hours
            }
            return total;
        }, 0);
    };

    const validateItinerary = () => {
        for (const day of days) {
            if (day.items.length === 0) return { valid: false, message: `Day ${day.day} is empty.` };
            if (calculateDayHours(day.items) > 18) return { valid: false, message: `Day ${day.day} exceeds 18 hours limit.` };
        }
        return { valid: true };
    };

    // --- Submission Logic ---

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!turnstileToken) {
            toast.error("Please tick \u201cVerify you are human\u201d above the button, then send again.");
            return;
        }
        setIsSubmitting(true);

        const dialCode = COUNTRIES.find((c) => c.iso2 === phoneCountry)?.dialCode ?? "";

        // The month is stored as the enquiry's travel date, like the other forms.
        const { travelMonth, ...details } = userDetails;
        const payload = {
            ...details,
            phone: joinPhone(dialCode, userDetails.phone),
            company, // honeypot
            turnstileToken,
            tourName: "Custom Bespoke Itinerary",
            status: "pending",
            travelDate: travelMonth || undefined,
            customItinerary: days,
            // Advisory: the server re-validates the code and recomputes the
            // discount and total from its own data before storing anything.
            couponCode: couponCode || undefined,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            submissionId,
            mixedNationality: userDetails.mixedNationality,
        };

        try {
            const result = await submitTourRequest(payload);
            if (result.success) {
                clearDraft();
                setReference(result.reference);
                setStep("SUCCESS");
            } else {
                toast.error(result.error || "Failed to submit request.");
                refreshTurnstile();
            }
        } catch {
            refreshTurnstile();
            // The draft is kept, and resending is safe: same submissionId, no duplicate.
            toast.error("We couldn't confirm your request was sent. Please send again — it won't be duplicated.");
        }
        setIsSubmitting(false);
    };

    const handleApplyCoupon = async () => {
        const code = couponInput.trim().toUpperCase();
        if (!code) return;

        setIsCheckingCoupon(true);
        setCouponError("");
        try {
            const result = await validateCoupon(code, userDetails.email);
            if (result.valid) {
                setCouponCode(result.code);
                setCouponPercent(result.percent);
            } else {
                setCouponError(result.reason);
            }
        } catch {
            setCouponError("We couldn't verify that code. Please try again.");
        }
        setIsCheckingCoupon(false);
    };

    if (step === "SUCCESS") {
        return (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto text-center py-24 space-y-8">
                <div className="w-24 h-24 border border-green-600/30 rounded-full flex items-center justify-center mx-auto text-green-600">
                    <Check className="w-10 h-10" />
                </div>
                <h2 className="text-4xl font-light uppercase tracking-tight text-black">Request <span className="italic normal-case text-amber-600">sent</span></h2>
                <p className="text-gray-500 leading-relaxed">
                    A travel specialist will review your itinerary and email you within 24 hours
                    with a detailed quote.
                </p>
                <EnquiryReference reference={reference} />
                <button
                    onClick={() => window.location.href = "/"}
                    className="bg-black text-white px-8 py-3 uppercase tracking-widest text-xs font-bold hover:bg-amber-600 transition-colors"
                >
                    Back to the site
                </button>
            </motion.div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full container mx-auto pb-24"
        >
            {/* Header */}
            <div className="flex justify-between items-end mb-16 border-b border-gray-100 pb-8">
                <div className="space-y-4">
                    <span
                        ref={stepLabelRef}
                        tabIndex={-1}
                        className="font-mono text-amber-600 text-xs uppercase tracking-[0.3em] font-bold block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-600"
                    >
                        Step {STEP_ORDER.indexOf(step) + 1} of {STEP_ORDER.length} &mdash; {STEP_LABELS[step]}
                    </span>
                    <h2 className="text-4xl md:text-5xl font-light tracking-tighter uppercase leading-none text-black">
                        Trip <span className="italic font-serif normal-case text-amber-600">planner</span>
                    </h2>
                </div>
                <div className="flex gap-4">
                    {step !== "BASICS" && (
                        <button
                            onClick={() => {
                                setErrors({});
                                if (step === "ENTRY_POINT") setStep("BASICS");
                                if (step === "BUILDER") setStep("ENTRY_POINT");
                                if (step === "CONTACT") setStep("BUILDER");
                            }}
                            className="text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-black transition-colors"
                        >
                            ← Back
                        </button>
                    )}
                    <button onClick={onBack} className="text-xs font-medium uppercase tracking-widest text-gray-500 hover:text-red-500 transition-colors">
                        Exit planner
                    </button>
                </div>
            </div>

            {restoredDraft && (
                <div className="mb-12 flex flex-col gap-3 border border-amber-200 bg-amber-50/60 px-6 py-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
                    <span>We picked up where you left off. Your itinerary was saved on this device.</span>
                    <button
                        type="button"
                        onClick={() => {
                            clearDraft();
                            setRestoredDraft(false);
                            setDays([{ day: 1, items: [] }]);
                            setSavedExperienceIds([]);
                            setActiveDestination(null);
                            setUserDetails({
                                firstName: "",
                                lastName: "",
                                email: "",
                                phone: "",
                                country: "",
                                adults: 1,
                                children_6_12: 0,
                                children_under_6: 0,
                                travelMonth: "",
                                message: "",
                                mixedNationality: false,
                            });
                            setPhoneCountry("");
                            setErrors({});
                            // A different trip is a different request: a new id, so it
                            // can't resolve to one sent earlier from this draft.
                            setSubmissionId(crypto.randomUUID());
                            setStep("BASICS");
                        }}
                        className="shrink-0 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700 underline underline-offset-4 hover:text-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                    >
                        Start over
                    </button>
                </div>
            )}

            <AnimatePresence mode="wait">
                {step === "BASICS" ? (
                    <motion.div
                        key="basics"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="max-w-3xl mx-auto space-y-12"
                    >
                        <div className="bg-amber-50/50 p-8 rounded-xs border border-amber-100 mb-8">
                            <div className="flex items-center gap-4 text-amber-900 mb-4">
                                <Sparkles className="w-5 h-5" />
                                <h3 className="text-sm font-bold uppercase tracking-widest">Trip basics</h3>
                            </div>
                            <p className="text-sm text-amber-800/80 leading-relaxed font-light">
                                Just your group size and nationality, and a travel month if you know one &mdash; that is what the price is
                                worked out from. We will ask who you are at the end, once you have built
                                something worth sending.
                            </p>
                        </div>

                        <div className="space-y-16">
                            {/* Travel month (optional) + nationality — the pricing inputs */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
                                <div className="space-y-4 group">
                                    <label id="builder-month-label" className="block text-[10px] font-bold uppercase tracking-[0.3em] text-black group-focus-within:text-amber-600 transition-colors">
                                        Travel month (optional)
                                    </label>
                                    <div className="border-b border-black/10 focus-within:border-amber-600 transition-all">
                                        <MonthSelect
                                            value={userDetails.travelMonth}
                                            onChange={(month) => setUserDetails({ ...userDetails, travelMonth: month })}
                                            placeholder="Select month"
                                            ariaLabelledBy="builder-month-label"
                                        />
                                    </div>
                                    <p className="text-[11px] text-gray-500 leading-relaxed">
                                        Not sure yet? Leave it blank. The nights are counted from the days you build.
                                    </p>
                                </div>
                                <div className="space-y-4 group">
                                    <label id="builder-country-label" className="block text-[10px] font-bold uppercase tracking-[0.3em] text-black group-focus-within:text-amber-600 transition-colors">
                                        Nationality
                                    </label>
                                    <div className="border-b border-black/10 focus-within:border-amber-600 transition-all">
                                        <CountrySelect
                                            value={userDetails.country}
                                            onChange={(iso2) => {
                                                setUserDetails({ ...userDetails, country: iso2 });
                                                // Pre-fills the phone code on the contact step.
                                                setPhoneCountry(iso2);
                                            }}
                                            placeholder="Select your country"
                                            ariaLabelledBy="builder-country-label"
                                        />
                                    </div>
                                    <p className="text-[11px] text-gray-500 leading-relaxed">
                                        Indian, Bangladeshi and Maldivian nationals pay a different
                                        Sustainable Development Fee.
                                    </p>
                                    {manualReason === "unpriced_nationality" && (
                                        <p role="status" className="text-[11px] leading-relaxed text-amber-700">
                                            We will send you an itemised quote for this nationality instead of an automatic estimate.
                                        </p>
                                    )}
                                    <label className="flex items-start gap-3 text-[13px] leading-relaxed text-gray-600">
                                        <input
                                            type="checkbox"
                                            name="mixedNationality"
                                            checked={userDetails.mixedNationality}
                                            onChange={(e) => setUserDetails({ ...userDetails, mixedNationality: e.target.checked })}
                                            className="mt-1 h-4 w-4 shrink-0 accent-amber-600"
                                        />
                                        <span>
                                            Our group has more than one nationality. We will send you an itemised quote
                                            instead of an automatic estimate.
                                        </span>
                                    </label>
                                </div>
                            </div>

                            {/* Travelers Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-12 gap-y-10 bg-neutral-50 p-8 roundedxs border border-neutral-100">
                                <FormInput
                                    label={ageBandLabel("adult")}
                                    name="adults"
                                    type="number"
                                    min={1}
                                    error={errors.adults}
                                    value={userDetails.adults}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                        const parsed = parseInt(e.target.value);
                                        clearError("adults");
                                        setUserDetails({ ...userDetails, adults: Number.isNaN(parsed) ? 1 : Math.max(1, parsed) });
                                    }}
                                />
                                <FormInput
                                    label={ageBandLabel("child_6_12")}
                                    name="children_6_12"
                                    type="number"
                                    min={0}
                                    value={userDetails.children_6_12}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                        const parsed = parseInt(e.target.value);
                                        setUserDetails({ ...userDetails, children_6_12: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) });
                                    }}
                                />
                                <FormInput
                                    label={ageBandLabel("child_under_6")}
                                    name="children_under_6"
                                    type="number"
                                    min={0}
                                    value={userDetails.children_under_6}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                        const parsed = parseInt(e.target.value);
                                        setUserDetails({ ...userDetails, children_under_6: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) });
                                    }}
                                />
                                <p className="text-[11px] text-gray-500 leading-relaxed md:col-span-3">{AGE_ON_ARRIVAL_HELP}</p>
                            </div>

                            <button
                                onClick={() => {
                                    if (!validateBasics()) return;
                                    setStep("ENTRY_POINT");
                                }}
                                className="group relative w-full overflow-hidden bg-black py-6 text-white text-[13px] font-bold uppercase tracking-[0.2em] transition-all hover:bg-amber-600"
                            >
                                <span className="relative z-10 flex items-center justify-center gap-6">
                                    Continue <ArrowRight className="w-5 h-5 group-hover:translate-x-3 transition-transform duration-500" />
                                </span>
                                <div className="absolute inset-0 -translate-x-full group-hover:translate-x-0 bg-amber-500 transition-transform duration-700 ease-in-out" />
                            </button>
                        </div>
                    </motion.div>
                ) : step === "ENTRY_POINT" ? (
                    <motion.div
                        key="entry-point"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="space-y-12"
                    >
                        <div className="text-center space-y-4 mb-12">
                            {/* Was "// step 1 of 2" while the header above said "Step 2 of 4". */}
                            <span className="text-xs font-bold uppercase tracking-[0.4em] text-amber-600 font-mono">{"// starting point"}</span>
                            <h3 className="text-4xl font-light uppercase tracking-tight text-black">Where do you <span className="italic normal-case text-amber-600">start</span>?</h3>
                            <p className="text-gray-500 max-w-xl mx-auto font-light">Pick the first place you want to visit. You can add more stops on any day.</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {destinations.map((dest, index) => (
                                <DestinationCard
                                    key={dest._id}
                                    destination={dest}
                                    index={index}
                                    disableLink
                                    onClick={() => {
                                        const entryItem: ItineraryItem = {
                                            id: generateId(),
                                            type: "travel",
                                            order: 0,
                                            destinationToId: dest._id || dest.slug,
                                            travel: {
                                                from: "Entry Point",
                                                to: dest.name,
                                                duration: 0
                                            }
                                        };
                                        setDays([{ day: 1, items: [entryItem] }]);
                                        setActiveDestination(dest);
                                        setStep("BUILDER");
                                    }}
                                />
                            ))}
                        </div>
                    </motion.div>
                ) : step === "BUILDER" ? (
                    <motion.div
                        key="builder"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="grid grid-cols-1 lg:grid-cols-12 gap-12"
                    >
                        {/* Sidebar: Cost Summary */}
                        <div className="lg:col-span-4 space-y-8">
                            <div className="sticky top-24 space-y-8">
                                <Link
                                    href="/enquire"
                                    className="w-full bg-white border border-gray-200 py-6 px-6 rounded-xs flex items-center justify-between group hover:border-amber-500 transition-colors shadow-sm"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 bg-amber-50 rounded-full flex items-center justify-center text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors">
                                            <Headphones className="w-5 h-5" />
                                        </div>
                                        <div className="text-left">
                                            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 group-hover:text-amber-600 transition-colors block">Need Assistance?</span>
                                            <span className="text-sm font-bold uppercase tracking-wide text-black mt-1 block">Get Help Planning</span>
                                        </div>
                                    </div>
                                    <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-amber-600 transition-colors" />
                                </Link>

                                <div className="bg-black text-white p-8 rounded-xs shadow-2xl">
                                    <div className="flex items-center gap-3 mb-8 text-amber-500">
                                        <Sparkles className="w-5 h-5" />
                                        <span className="text-[10px] font-bold uppercase tracking-[0.3em]">Estimated price</span>
                                    </div>

                                    {manualQuote ? manualQuoteNote : (
                                    <div className="space-y-6">
                                        <div className="flex justify-between items-end border-b border-white/10 pb-6">
                                            {/* Currency stated (T02). No per-person/group basis yet: fees
                                                scale with the party but hotels and experiences are counted
                                                once, so neither label would be true until BUT approves the
                                                basis (tracker T02.4). The party it was worked out for is
                                                stated instead. */}
                                            <div className="min-w-0 pr-3">
                                                <span className="block text-white/60 text-xs uppercase tracking-widest font-mono">{`// Total (${QUOTE_CURRENCY})`}</span>
                                                <span className="mt-2 block text-[11px] leading-snug text-white/50">For {partyLabel}</span>
                                            </div>
                                            <div className="flex items-baseline gap-3">
                                                {discountPercent > 0 && (
                                                    <span className="text-lg font-light text-white/30 line-through">
                                                        ${quoteSubtotal.toLocaleString()}
                                                    </span>
                                                )}
                                                <span className="text-4xl font-light tracking-tighter text-amber-500">
                                                    ${discounted.total.toLocaleString()}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="space-y-4">
                                            {feeBreakdown.map((item, idx) => (
                                                <div key={idx} className="flex justify-between text-xs">
                                                    <span className="text-white/40">{item.label}</span>
                                                    <span className="text-white/80">${item.price.toLocaleString()}</span>
                                                </div>
                                            ))}
                                            <div className="flex justify-between text-xs pt-4 border-t border-white/5">
                                                <span className="text-white/40">Activities & Hotels</span>
                                                <span className="text-white/80">${(quoteSubtotal - feesTotal).toLocaleString()}</span>
                                            </div>
                                            <p className="text-[11px] leading-snug text-white/40">
                                                Daily fees are for {trip.nights} {trip.nights === 1 ? "night" : "nights"}, from the days you have built.
                                            </p>
                                            {discountPercent > 0 && (
                                                <>
                                                    <div className="flex justify-between text-xs pt-4 border-t border-white/5">
                                                        <span className="text-white/40">Subtotal</span>
                                                        <span className="text-white/80">${quoteSubtotal.toLocaleString()}</span>
                                                    </div>
                                                    <div className="flex justify-between text-xs">
                                                        <span className="text-amber-500/80">
                                                            {discountKind === "coupon"
                                                                ? `Coupon ${couponCode}`
                                                                : `Returning traveller (${priorTrips} ${priorTrips === 1 ? "trip" : "trips"})`}
                                                            {" "}&mdash; {discountPercent}%
                                                        </span>
                                                        <span className="text-amber-500">-${discounted.discountAmount.toLocaleString()}</span>
                                                    </div>
                                                    <p className="text-[11px] leading-snug text-white/40">{DISCOUNT_BASIS_NOTE}</p>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    )}

                                    <button
                                        onClick={() => {
                                            const validation = validateItinerary();
                                            if (validation.valid) {
                                                setStep("CONTACT");
                                            } else {
                                                toast.error(validation.message);
                                            }
                                        }}
                                        className="w-full mt-12 bg-amber-600 hover:bg-amber-500 py-5 text-[13px] font-bold uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-4"
                                    >
                                        Continue <ArrowRight className="w-4 h-4" />
                                    </button>

                                    <p className="mt-4 text-center text-[11px] text-white/40 leading-relaxed">
                                        No payment now &mdash; the next step just asks where to send it.
                                    </p>
                                </div>

                                {!manualQuote && (
                                <div className="bg-neutral-50 p-6 rounded border border-neutral-100 text-sm text-gray-500 leading-relaxed">
This estimate covers the Sustainable Development Fee, accommodation and the experiences you have chosen. The final price can change with hotel availability and season. {HOTEL_EXPERIENCE_PRICE_NOTE}
                                </div>
                                )}
                            </div>
                        </div>

                        {/* Main Builder Area */}
                        <div className="lg:col-span-8 space-y-12">
                            {/* Destination Header */}
                            <div className="flex items-center justify-between p-8 bg-white border border-neutral-100 rounded-xs shadow-sm">
                                <div className="flex items-center gap-6">
                                    {activeDestination?.image && (
                                        <Image
                                            src={activeDestination.image}
                                            alt={activeDestination.name}
                                            width={64}
                                            height={64}
                                            className="w-16 h-16 rounded-full object-cover ring-2 ring-amber-500/20"
                                        />
                                    )}
                                    <div>
                                        <span className="text-xs font-bold uppercase tracking-widest text-amber-600 font-mono">{"// currently in"}</span>
                                        <h4 className="text-2xl font-light uppercase tracking-tight text-black">{activeDestination?.name}</h4>
                                    </div>
                                </div>
                            </div>

                            <SavedExperiences
                                experiences={savedExperiences}
                                dayCount={days.length}
                                onAdd={(experience, dayIndex) => {
                                    addExperienceToDay(dayIndex, experience);
                                    forgetSavedExperience(experience);
                                }}
                                onRemove={forgetSavedExperience}
                            />

                            {/* Days Timeline */}
                            <div className="space-y-8">
                                {days.map((day, index) => (
                                    <div key={day.day} className="relative group">
                                        <DayBuilder
                                            day={day}
                                            totalHours={calculateDayHours(day.items)}
                                            isValid={calculateDayHours(day.items) <= 18}
                                            hasHotel={day.items.some(item => !!item.hotelId)}
                                            onAddExperience={() => {
                                                setActiveDayIndex(index);
                                                setShowExperienceSelector(true);
                                            }}
                                            onAddTravel={() => {
                                                setActiveDayIndex(index);
                                                setShowDestinationChangeGrid(true);
                                            }}
                                            onAddHotel={() => {
                                                setActiveDayIndex(index);
                                                setShowHotelSelector(true);
                                            }}
                                            onRemoveItem={(itemId) => removeItemFromDay(index, itemId)}
                                            onReorder={(items) => reorderItemsInDay(index, items)}
                                        />
                                        {days.length > 1 && (
                                            <button
                                                onClick={() => removeDay(index)}
                                                className="absolute -right-6 top-8 p-1 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                                                title="Remove Day"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <button
                                onClick={addDay}
                                className="w-full py-12 border-2 border-dashed border-neutral-200 rounded-xs text-neutral-400 hover:text-black hover:border-black transition-all flex flex-col items-center gap-4 group"
                            >
                                <Plus className="w-8 h-8 group-hover:scale-110 transition-transform" />
                                <span className="text-[10px] font-bold uppercase tracking-[0.4em]">Add day {days.length + 1}</span>
                            </button>
                        </div>
                    </motion.div>
                ) : step === "CONTACT" ? (
                    <motion.div
                        key="contact"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="grid grid-cols-1 lg:grid-cols-12 gap-12"
                    >
                        {/* Contact details */}
                        <div className="lg:col-span-7 space-y-12">
                            <div>
                                <h3 className="text-3xl md:text-4xl font-light uppercase tracking-tight text-black">
                                    Where should we <span className="italic font-serif normal-case text-amber-600">send it</span>?
                                </h3>
                                <p className="mt-4 text-gray-500 font-light leading-relaxed max-w-md">
                                    A specialist will review your {days.length}-day itinerary and email you a
                                    detailed quote within 24 hours. Nothing is booked or charged.
                                </p>
                            </div>

                            {/* Only what sits on a day is sent, so say so before they send it. */}
                            {savedExperiences.length > 0 && (
                                <div role="status" className="border border-amber-200 bg-amber-50/60 p-6 text-sm text-gray-700">
                                    <p>
                                        <span className="font-medium text-black">Not on a day yet, so not included: </span>
                                        {savedExperiences.map((experience) => experience.title).join(", ")}.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setStep("BUILDER")}
                                        className="mt-3 font-medium text-amber-700 underline underline-offset-4 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                                    >
                                        Choose a day
                                    </button>
                                </div>
                            )}

                            {/* Above the fields on purpose: the loyalty discount is resolved
                                from the email address alone, so a returning traveller has to
                                be told before they type a different one. */}
                            <ReturningTravellerHint />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
                                <FormInput
                                    label="First name"
                                    name="firstName"
                                    autoComplete="given-name"
                                    placeholder="Enter first name"
                                    error={errors.firstName}
                                    value={userDetails.firstName}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                        clearError("firstName");
                                        setUserDetails({ ...userDetails, firstName: e.target.value });
                                    }}
                                />
                                <FormInput
                                    label="Last name"
                                    name="lastName"
                                    autoComplete="family-name"
                                    placeholder="Enter last name"
                                    error={errors.lastName}
                                    value={userDetails.lastName}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                        clearError("lastName");
                                        setUserDetails({ ...userDetails, lastName: e.target.value });
                                    }}
                                />
                                <FormInput
                                    label="Email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="name@example.com"
                                    error={errors.email}
                                    value={userDetails.email}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                        clearError("email");
                                        setUserDetails({ ...userDetails, email: e.target.value });
                                    }}
                                />
                                <PhoneField
                                    id="builder-phone"
                                    country={phoneCountry}
                                    onCountryChange={setPhoneCountry}
                                    value={userDetails.phone}
                                    onChange={(phone) => {
                                        clearError("phone");
                                        setUserDetails({ ...userDetails, phone });
                                    }}
                                    error={errors.phone}
                                />
                            </div>

                            <div className="space-y-4 group">
                                <label
                                    htmlFor="builder-message"
                                    className="block text-[10px] font-bold uppercase tracking-[0.3em] text-black group-focus-within:text-amber-600 transition-colors"
                                >
                                    Anything we should know?
                                </label>
                                <textarea
                                    id="builder-message"
                                    name="message"
                                    rows={4}
                                    value={userDetails.message}
                                    onChange={(e) => setUserDetails({ ...userDetails, message: e.target.value })}
                                    className="w-full text-black border-b border-black/10 py-4 text-lg font-light bg-transparent rounded-none resize-none transition-all placeholder:text-gray-500 focus:outline-none focus:border-amber-600 focus:shadow-[0_1px_0_0_var(--color-amber-600)]"
                                    placeholder="Dietary needs, mobility considerations, a special occasion..."
                                />
                            </div>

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

                            <div className="flex justify-center">
                                <Turnstile
                                    onVerify={setTurnstileToken}
                                    onExpire={() => setTurnstileToken("")}
                                    resetSignal={turnstileReset}
                                />
                            </div>

                            <button
                                onClick={async () => {
                                    if (!validateContact()) return;
                                    const validation = validateItinerary();
                                    if (!validation.valid) {
                                        toast.error(validation.message);
                                        setStep("BUILDER");
                                        return;
                                    }
                                    await handleSubmit(new Event("submit") as unknown as React.FormEvent);
                                }}
                                disabled={isSubmitting}
                                className={SUBMIT_BUTTON}
                            >
                                <span className="relative z-10 flex items-center justify-center gap-6">
                                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send to a specialist"}
                                    {!isSubmitting && <ArrowRight className="w-5 h-5 group-hover:translate-x-3 transition-transform duration-500" />}
                                </span>
                                <div aria-hidden className={SUBMIT_SWEEP} />
                            </button>
                        </div>

                        {/* What they are sending */}
                        <div className="lg:col-span-5">
                            <div className="sticky top-24 bg-black text-white p-8 rounded-xs shadow-2xl space-y-6">
                                <div className="flex items-center gap-3 text-amber-500">
                                    <Sparkles className="w-5 h-5" />
                                    <span className="text-[10px] font-bold uppercase tracking-[0.3em]">Your trip</span>
                                </div>

                                <div className="space-y-3 text-xs border-b border-white/10 pb-6">
                                    <div className="flex justify-between">
                                        <span className="text-white/40">Days</span>
                                        <span className="text-white/80">{days.length}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-white/40">Travel month</span>
                                        <span className="text-white/80">
                                            {userDetails.travelMonth ? userDetails.travelMonth.split(" ")[0] : "Not specified"}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-white/40">Travellers</span>
                                        <span className="text-white/80">
                                            {ageBandCount("adult", userDetails.adults)}
                                            {userDetails.children_6_12 > 0 && `, ${ageBandCount("child_6_12", userDetails.children_6_12)}`}
                                            {userDetails.children_under_6 > 0 && `, ${ageBandCount("child_under_6", userDetails.children_under_6)}`}
                                        </span>
                                    </div>
                                </div>

                                {/* Resolved from the email above, and shown here so the reason
                                    for the new total is next to the field that could change it. */}
                                {discountPercent > 0 && (
                                    <div className="flex items-start gap-3 border border-amber-500/30 bg-amber-500/5 p-4">
                                        <Sparkles className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                                        <div className="space-y-1">
                                            <p className="text-xs font-medium text-amber-500">
                                                {discountKind === "loyalty"
                                                    ? `${discountPercent}% membership discount applied`
                                                    : `${discountPercent}% discount applied`}
                                            </p>
                                            <p className="text-[11px] font-light text-white/50 leading-relaxed">
                                                {discountKind === "coupon"
                                                    ? `Code ${couponCode} accepted.`
                                                    : `Welcome back — you've travelled with us ${priorTrips} ${priorTrips === 1 ? "time" : "times"}.`}
                                                {" "}Only the larger of a code and your membership discount applies.
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {/* Coupon — validated against the email entered on this step. */}
                                <div className="space-y-3">
                                    {couponPercent > 0 ? (
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-xs text-amber-500 font-mono tracking-wide">
                                                {couponCode} applied &mdash; {couponPercent}% off
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCouponCode("");
                                                    setCouponPercent(0);
                                                    setCouponInput("");
                                                    setCouponError("");
                                                }}
                                                className="text-[10px] uppercase tracking-widest text-white/40 hover:text-white transition-colors"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <label htmlFor="builder-coupon" className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/40 block">
                                                Discount code
                                            </label>
                                            <div className="flex gap-2">
                                                <input
                                                    id="builder-coupon"
                                                    type="text"
                                                    value={couponInput}
                                                    onChange={(e) => {
                                                        setCouponInput(e.target.value.toUpperCase());
                                                        setCouponError("");
                                                    }}
                                                    placeholder="BHU-XXXXXX"
                                                    className="min-w-0 flex-1 bg-transparent border border-white/20 px-3 py-2 text-base md:text-xs font-mono tracking-wider text-white placeholder:text-white/30 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={handleApplyCoupon}
                                                    disabled={isCheckingCoupon || !couponInput.trim()}
                                                    className="shrink-0 px-4 py-2 text-[10px] font-bold uppercase tracking-widest bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 disabled:hover:bg-emerald-600 transition-colors"
                                                >
                                                    {isCheckingCoupon ? <Loader2 className="w-3 h-3 animate-spin" /> : "Apply"}
                                                </button>
                                            </div>
                                            {couponError && (
                                                <p role="alert" className="text-[11px] text-rose-400">{couponError}</p>
                                            )}
                                        </>
                                    )}
                                </div>

                                {manualQuote ? manualQuoteNote : (
                                <div className="space-y-3 border-t border-white/10 pt-6">
                                    {discountPercent > 0 && (
                                        <>
                                            <div className="flex justify-between text-xs">
                                                <span className="text-white/40">Subtotal</span>
                                                <span className="text-white/80">${quoteSubtotal.toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between text-xs">
                                                <span className="text-amber-500/80">
                                                    {discountKind === "coupon"
                                                        ? `Coupon ${couponCode}`
                                                        : `Returning traveller (${priorTrips} ${priorTrips === 1 ? "trip" : "trips"})`}
                                                    {" "}&mdash; {discountPercent}%
                                                </span>
                                                <span className="text-amber-500">-${discounted.discountAmount.toLocaleString()}</span>
                                            </div>
                                            <p className="text-[11px] leading-snug text-white/40">{DISCOUNT_BASIS_NOTE}</p>
                                        </>
                                    )}
                                    <div className="flex justify-between items-end">
                                        <div className="min-w-0 pr-3">
                                            <span className="block text-white/60 text-xs uppercase tracking-widest font-mono">{`// Estimated total (${QUOTE_CURRENCY})`}</span>
                                            <span className="mt-2 block text-[11px] leading-snug text-white/50">For {partyLabel}</span>
                                        </div>
                                        <div className="flex items-baseline gap-3">
                                            {discountPercent > 0 && (
                                                <span className="text-base font-light text-white/30 line-through">
                                                    ${quoteSubtotal.toLocaleString()}
                                                </span>
                                            )}
                                            <span className="text-3xl font-light tracking-tighter text-amber-500">
                                                ${discounted.total.toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                )}

                                <button
                                    type="button"
                                    onClick={() => setStep("BUILDER")}
                                    className="w-full border border-white/20 py-3 text-[10px] font-bold uppercase tracking-[0.3em] text-white/60 hover:text-white hover:border-white/50 transition-colors"
                                >
                                    Edit itinerary
                                </button>
                            </div>
                        </div>
                    </motion.div>
                ) : null
                }
            </AnimatePresence >

            {/* Destination Change Grid Modal */}
            <AnimatePresence>
                {
                    showDestinationChangeGrid && (
                        <div className="fixed inset-0 z-100 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm" onClick={() => setShowDestinationChangeGrid(false)}>
                            <PickerPanel
                                labelledBy={nextStopHeadingId}
                                onClose={() => setShowDestinationChangeGrid(false)}
                                className="bg-neutral-50 w-full max-w-7xl max-h-[90vh] rounded-xs overflow-hidden shadow-2xl flex flex-col"
                            >
                                {/* Header */}
                                <div className="p-6 border-b border-gray-200 flex items-center justify-between bg-white z-10">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-amber-600 block mb-2">
                                            {"// add a stop"}
                                        </span>
                                        <h2 id={nextStopHeadingId} className="text-black text-3xl font-light tracking-tight uppercase">Where to next?</h2>
                                    </div>
                                    <button
                                        type="button"
                                        aria-label="Close"
                                        onClick={() => setShowDestinationChangeGrid(false)}
                                        className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                                    >
                                        <X className="w-6 h-6 text-gray-400" />
                                    </button>
                                </div>

                                {/* Filters */}
                                <div className="p-6 bg-white border-b border-gray-200">
                                    <div className="relative">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                        <input
                                            type="text"
                                            placeholder="Search destinations..."
                                            value={destinationSearch}
                                            onChange={(e) => setDestinationSearch(e.target.value)}
                                            className="w-full text-black bg-gray-50 border border-gray-200 rounded-xs pl-12 pr-4 py-3 placeholder:text-gray-500 focus:outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600 transition-colors"
                                        />
                                    </div>
                                </div>

                                {/* Content */}
                                <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        {(allDestinations.length > 0 ? allDestinations : destinations)
                                            .filter(d => d._id !== activeDestination?._id)
                                            .filter(d => d.name.toLowerCase().includes(destinationSearch.toLowerCase()))
                                            .map((dest, index) => (
                                                <DestinationCard
                                                    key={dest._id}
                                                    destination={dest}
                                                    index={index}
                                                    disableLink
                                                    onClick={() => addTravelBetweenDestinations(activeDayIndex ?? days.length - 1, dest)}
                                                />
                                            ))}
                                    </div>
                                </div>
                            </PickerPanel>
                        </div>
                    )
                }
            </AnimatePresence >

            {/* Modals with enhanced filtering */}
            <AnimatePresence>
                {
                    showExperienceSelector && (
                        <ExperienceSelector
                            onClose={() => setShowExperienceSelector(false)}
                            onSelect={(exp) => activeDayIndex !== null && addExperienceToDay(activeDayIndex, exp)}
                            experiences={experiences.filter(e => {
                                const contextDest = activeDayIndex !== null ? getDestinationAtPoint(activeDayIndex) : activeDestination;
                                return !contextDest ||
                                    e.destinationSlug === contextDest.slug ||
                                    (e.destinations && e.destinations.includes(contextDest._id!));
                            })}
                        />
                    )
                }
                {
                    showHotelSelector && (
                        <HotelSelector
                            hotels={hotels.filter(h => {
                                const contextDest = activeDayIndex !== null ? getDestinationAtPoint(activeDayIndex) : activeDestination;
                                return !contextDest ||
                                    h.destination === contextDest._id ||
                                    h.destinationId === contextDest._id ||
                                    h.destinationSlug === contextDest.slug;
                            })}
                            onSelect={(hotel) => activeDayIndex !== null && addHotelToDay(activeDayIndex, hotel)}
                            onClose={() => setShowHotelSelector(false)}
                        />
                    )
                }
            </AnimatePresence >
        </motion.div >
    );
}

