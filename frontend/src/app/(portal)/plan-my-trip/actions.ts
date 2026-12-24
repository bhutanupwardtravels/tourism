"use server";

// Not the raw tour table: the website action layer resolves tour.category,
// which is stored as an experience-type id, into its display title. Reading
// the table directly leaves that id unresolved and the package cards render
// a raw uuid where the category badge should be.
import { getAllTours } from "@/app/(website)/tours/actions";
import * as destinationDb from "@/lib/data/destinations";
import * as experienceDb from "@/lib/data/experiences";
import { tourRequestDb } from "@/lib/data/tour-requests";
import type { TourRequest } from "@/app/admin/tour-requests/types";
import { Tour } from "@/app/(website)/tours/schema";
import { Destination } from "@/app/(website)/destinations/schema";
import { Experience } from "@/app/(website)/experiences/schema";

import * as hotelDb from "@/lib/data/hotels";
import { Hotel } from "../../admin/hotels/schema";
import { Cost } from "../../admin/settings/schema";
import * as settingsDb from "@/lib/data/settings";
import { revalidatePath } from "next/cache";
import { withoutPlaceholderPhotos } from "@/lib/content/placeholder-photos";

export interface PlanMyTripData {
    packages: Tour[];
    destinations: Destination[];
    allDestinations: Destination[];
    experiences: Experience[];
    hotels: Hotel[];
    costs: Cost[];
}

export async function getPlanMyTripData(): Promise<PlanMyTripData> {
    try {
        const [allTours, entryPointDestinations, allDestinations, allExperiences, allHotels, allCosts] = await Promise.all([
            getAllTours(),
            destinationDb.getEntryPointDestinations(),
            destinationDb.getAllDestinations(),
            experienceDb.getAllExperiences(),
            hotelDb.getAllHotels(),
            settingsDb.getEstimatorCosts()
        ]);

        // Every tour is offered here, featured ones first.
        //
        // This list is not just the browse grid — it is also what a
        // /plan-my-trip?package=<slug> deep link resolves against, and every
        // tour page links here with its own slug. Truncating to the featured
        // few silently dropped the selection for the rest: the traveller made
        // the highest-intent click on the site and landed back on the generic
        // "three ways to start" chooser, with a 200 and no trace in analytics.
        const featuredFirst = [
            ...allTours.filter((t) => t.featured),
            ...allTours.filter((t) => !t.featured),
        ];
        const finalPackages = featuredFirst as unknown as Tour[];

        return {
            packages: finalPackages,
            destinations: entryPointDestinations as Destination[],
            allDestinations: allDestinations as Destination[],
            experiences: withoutPlaceholderPhotos(allExperiences) as Experience[],
            hotels: withoutPlaceholderPhotos(allHotels) as Hotel[],
            costs: allCosts as Cost[]
        };

    } catch (error) {
        console.error("Error fetching Plan My Trip data:", error);
        return {
            packages: [],
            destinations: [],
            allDestinations: [],
            experiences: [],
            hotels: [],
            costs: []
        };
    }
}

import { headers } from "next/headers";
import { sendMail, sendMailWithRetry, senders, describeMailError, type MailResult } from "@/lib/mail";
import { generateEnquiryReference } from "@/lib/reference";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
import { emailTemplates } from "@/lib/email/templates";
import { publicTourRequestSchema } from "./schema";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { priceTrip, manualQuoteReason, PricedItem, QUOTE_CURRENCY, type ManualQuoteReason } from "@/lib/pricing/quote";
import { resolveDiscount, checkCoupon, generateCouponCode } from "@/lib/promotions/coupon";
import { getPromoSettings } from "@/lib/data/promotions";
import { countPriorTrips, resolveLoyaltyTier } from "@/lib/data/loyalty";
import { getCampaignById } from "@/lib/data/promo-campaigns";
import * as leadDb from "@/lib/data/promo-leads";
import { claimCouponSchema } from "@/app/admin/promotions/leads/schema";
import { CONSENT_TEXT, CONSENT_VERSION } from "@/lib/promotions/consent";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { getOperatorEmails } from "@/lib/data/operator-emails";
import { chatTranscriptSchema } from "@/app/api/chat/schema";
import { formatChatTranscript } from "@/lib/chat-transcript";

// Max public submissions per IP within the window before we start rejecting.
const RATE_LIMIT = 5;
const RATE_WINDOW_SECONDS = 600; // 10 minutes

async function getClientIp(): Promise<string> {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0].trim();
    return h.get("x-real-ip") ?? "unknown";
}

/**
 * `data` arrives straight from the browser, so it is typed as an untrusted JSON
 * object and only reaches the database via `publicTourRequestSchema`.
 */
export async function submitTourRequest(
    data: Record<string, unknown>
): Promise<{ success: boolean; error?: string; reference?: string }> {
    try {
        // 1. Honeypot: a hidden field real users never fill. If it has a value,
        //    it's almost certainly a bot — pretend success and drop it silently.
        if (typeof data?.company === "string" && data.company.trim() !== "") {
            return { success: true };
        }

        // 1b. Safe retry. The browser generates one random submissionId per
        //     form; a retried submit (timeout, double click, flaky network)
        //     carries the same id and resolves to the request it already made —
        //     no second record, no second round of emails. Checked before the
        //     rate limit and Turnstile because a Turnstile token is single-use,
        //     so the retry would otherwise fail verification. It reveals nothing:
        //     the id is a random UUID only that browser knows.
        const submissionId =
            typeof data.submissionId === "string" && UUID_RE.test(data.submissionId)
                ? data.submissionId
                : undefined;
        if (submissionId) {
            const existing = await tourRequestDb.getBySubmissionId(submissionId);
            if (existing) return { success: true, reference: existing.reference ?? undefined };
        }

        const ip = await getClientIp();

        // 2. Rate limit per IP.
        const rl = await checkRateLimit(`tour_request:${ip}`, RATE_LIMIT, RATE_WINDOW_SECONDS);
        if (!rl.allowed) {
            return { success: false, error: "Too many requests. Please try again later." };
        }

        // 3. Bot challenge.
        const passed = await verifyTurnstile(
            typeof data?.turnstileToken === "string" ? data.turnstileToken : undefined,
            ip
        );
        if (!passed) {
            return { success: false, error: "Verification failed. Please try again." };
        }

        // 4. Validate + length-cap the untrusted fields.
        const parsed = publicTourRequestSchema.safeParse(data);
        if (!parsed.success) {
            return { success: false, error: "Please check the form and try again." };
        }

        // 5. Build the insert doc from validated data. tourId/tourName and the
        //    custom itinerary are set server-side/denormalized; cap the strings.
        //    createTourRequest whitelists columns, so honeypot/token are dropped.
        // Only accept a plausibly-sized itinerary array (the builder caps trips
        // well under this); anything else is dropped rather than stored.
        const customItinerary =
            Array.isArray(data.customItinerary) && data.customItinerary.length <= 60
                ? data.customItinerary
                : undefined;

        // The website chat's "Send this chat to our team" attaches the
        // conversation. Same caps as the chat API's own history; anything that
        // doesn't fit is dropped rather than stored, like the itinerary above.
        const transcript = chatTranscriptSchema.safeParse(data.chatTranscript);
        const chatTranscript = transcript.success ? transcript.data : undefined;

        const doc: Omit<TourRequest, "_id" | "createdAt" | "updatedAt" | "status"> = {
            ...parsed.data,
            tourId: typeof data.tourId === "string" ? data.tourId.slice(0, 100) : undefined,
            tourName: typeof data.tourName === "string" ? data.tourName.slice(0, 200) : undefined,
            customItinerary,
            chatTranscript,
        };

        // 5b. Resolve the discount from the database. Whatever percentage the
        //     browser displayed is irrelevant here — loyalty is recounted from
        //     the requester's approved history and the coupon is re-validated,
        //     best-of, capped by the admin's ceiling.
        const discount = await resolveDiscount(
            parsed.data.email,
            typeof data.couponCode === "string" ? data.couponCode.slice(0, 32) : undefined
        );

        doc.discountKind = discount.kind;
        doc.discountPercent = discount.percent;
        doc.couponCode = discount.couponCode;
        doc.priorTripCount = discount.priorTrips;

        // 5c. Rebuild the quote from our own copy of the catalogue. Only the
        //     bespoke builder has enough information to price a trip (real
        //     traveller counts and dates); the package and general-enquiry
        //     flows submit a bucketed traveller string, so they carry the
        //     discount percentage alone for the operator to apply by hand.
        //     A group with more than one nationality is not priced: one
        //     nationality would price everyone (T02.5). Staff are told in the
        //     message, and the traveller was shown no estimate. A stay with no
        //     night in it is not priced either (zero_nights, Q9).
        //
        //     Nights follow the travel dates and the discount skips the SDF and
        //     the visa fee (Q2, Q8, approved 13 Dec 2026). Both rules live in
        //     priceTrip, the same function the builder uses for the estimate,
        //     so the stored figures cannot differ from what was shown.
        const manualReason = manualQuoteReason({
            country: parsed.data.country,
            mixedNationality: data.mixedNationality === true,
            arrivalDate: parsed.data.arrivalDate,
            departureDate: parsed.data.departureDate,
            customItinerary,
        });
        if (customItinerary && manualReason) {
            doc.manualQuoteReason = manualReason;
            const why: Record<ManualQuoteReason, string> = {
                mixed: "the group has more than one nationality",
                unpriced_nationality: "this nationality is not priced automatically",
                no_nationality: "no nationality was given",
                zero_nights: "the trip has no night in Bhutan",
            };
            doc.message = [`[Manual quote needed: ${why[manualReason]}, so no estimate was shown.]`, doc.message]
                .filter(Boolean)
                .join("\n\n");
        }
        if (customItinerary && !manualReason) {
            try {
                const [costs, allExperiences, allHotels] = await Promise.all([
                    settingsDb.getEstimatorCosts(),
                    experienceDb.getAllExperiences(),
                    hotelDb.getAllHotels(),
                ]);

                const trip = priceTrip({
                    costs: costs as Cost[],
                    country: parsed.data.country,
                    mixedNationality: data.mixedNationality === true,
                    adults: parsed.data.adults,
                    children_6_12: parsed.data.children_6_12,
                    children_under_6: parsed.data.children_under_6,
                    arrivalDate: parsed.data.arrivalDate,
                    departureDate: parsed.data.departureDate,
                    customItinerary,
                    experiences: allExperiences as PricedItem[],
                    hotels: allHotels as PricedItem[],
                    discountPercent: discount.percent,
                });

                doc.quoteSubtotal = Math.round(trip.quote.subtotal);
                doc.discountAmount = trip.discount.discountAmount;
                doc.quoteTotal = trip.discount.total;
                doc.quoteCurrency = QUOTE_CURRENCY;
            } catch (error) {
                // A pricing failure must not cost us the enquiry; the operator
                // can still quote manually from the stored itinerary.
                console.error("Failed to build quote for tour request:", error);
            }
        }

        // 5d. Unique reference; submissionId was checked for an earlier copy in 1b.
        doc.submissionId = submissionId;

        let result: TourRequest | null = null;
        for (let attempt = 0; attempt < 5 && !result; attempt++) {
            doc.reference = generateEnquiryReference();
            try {
                result = await tourRequestDb.createTourRequest(doc);
            } catch (error) {
                const detail = error as { code?: string; message?: string };
                // Deployed before the 20261212 migration ran: no chat_transcript
                // column yet. Keep the conversation by folding it into the
                // message, then retry with everything else intact.
                if (
                    (detail?.code === "PGRST204" || detail?.code === "42703") &&
                    String(detail.message ?? "").includes("chat_transcript") &&
                    doc.chatTranscript
                ) {
                    console.error("tour_requests is missing chat_transcript — run migration 20261212000000");
                    doc.message = [doc.message, formatChatTranscript(doc.chatTranscript)].filter(Boolean).join("\n\n");
                    delete doc.chatTranscript;
                    attempt--;
                    continue;
                }
                // Deployed before the 20261214000002 migration ran: no
                // manual_quote_reason column yet. The note at the top of the
                // message already says it, so drop the flag and retry.
                if (
                    (detail?.code === "PGRST204" || detail?.code === "42703") &&
                    String(detail.message ?? "").includes("manual_quote_reason") &&
                    doc.manualQuoteReason
                ) {
                    console.error("tour_requests is missing manual_quote_reason — run migration 20261214000002");
                    delete doc.manualQuoteReason;
                    attempt--;
                    continue;
                }
                // Deployed before the 20261206 migration ran: the new columns
                // don't exist yet. Never lose the lead over that — save it
                // without a reference and let the operator know via the logs.
                if (detail?.code === "PGRST204" || detail?.code === "42703") {
                    console.error("tour_requests is missing the reference columns — run migration 20261206000000");
                    delete doc.reference;
                    delete doc.submissionId;
                    result = await tourRequestDb.createTourRequest(doc);
                    break;
                }
                if (detail?.code !== "23505") throw error;
                // Two identical submits raced past the lookup above: the other one won.
                if (String(detail.message ?? "").includes("submission_id") && submissionId) {
                    const existing = await tourRequestDb.getBySubmissionId(submissionId);
                    return { success: true, reference: existing?.reference ?? undefined };
                }
                // Otherwise a reference collision — loop and draw a new one.
            }
        }
        if (!result) throw new Error("Could not allocate a unique enquiry reference");

        // 6. Send notifications. Awaited (not fire-and-forget) so they actually
        //    deliver on serverless, where the function may freeze right after
        //    returning. Email failures don't fail the request — the lead is
        //    already saved — but every outcome is stored on the request so a
        //    missed notification shows up in the admin instead of only in logs.
        const reference = result.reference ?? "";
        const operatorEmails = await getOperatorEmails();
        // A repeat send from a fresh form is kept, but staff are told (T01).
        const [notified] = await tourRequestDb.withEarlierRequests([result]);

        const [customerMail, operatorMail] = await Promise.all([
            sendMailWithRetry({
                to: parsed.data.email,
                subject: `Your enquiry ${reference} - Bhutan Upward Travels`,
                html: emailTemplates.userConfirmation(result),
                from: senders.confirmation(),
                // hello@ may not be a monitored inbox yet — route replies to the operator(s).
                replyTo: operatorEmails,
                idempotencyKey: `tour-request/${result._id}/customer`,
            }),
            operatorEmails.length === 0
                ? Promise.resolve<MailResult>({
                      success: false,
                      error: "No staff recipients configured (Admin → Notification Emails or OPERATOR_EMAIL)",
                      retryable: false,
                  })
                : sendMailWithRetry({
                      to: operatorEmails,
                      subject: `[${reference}] ${parsed.data.firstName} ${parsed.data.lastName} — ${result.tourName || "Custom Trip"}`,
                      html: emailTemplates.operatorNotification(notified),
                      from: senders.operatorNotification(),
                      // Lets the operator hit "reply" and email the customer directly.
                      replyTo: parsed.data.email,
                      idempotencyKey: `tour-request/${result._id}/operator`,
                  }),
        ]);

        const outcome = (mail: MailResult, skipped = false) =>
            mail.success
                ? { id: mail.messageId, status: "sent" as const }
                : { status: skipped ? ("skipped" as const) : ("failed" as const), error: describeMailError(mail.error) };

        const emailResults = {
            customer: outcome(customerMail),
            operator: outcome(operatorMail, operatorEmails.length === 0),
        };
        if (!customerMail.success) console.error(`Email (customer confirmation) failed for ${reference}:`, emailResults.customer.error);
        if (!operatorMail.success) console.error(`Email (operator notification) failed for ${reference}:`, emailResults.operator.error);

        try {
            await tourRequestDb.recordEmailResults(result._id!, emailResults);
        } catch (error) {
            console.error(`Failed to record email results for ${reference}:`, error);
        }

        return { success: true, reference: reference || undefined };
    } catch (error) {
        console.error("Failed to submit tour request:", error);
        return { success: false, error: "Submission failed" };
    }
}

// ---- Promotions ----------------------------------------------------------

// Looking up a discount by email is, unavoidably, an oracle for "has this
// address booked with us". It returns nothing but a percentage and a count, and
// it's capped per IP, so it can't be walked to build a customer list.
const LOOKUP_RATE_LIMIT = 20;
const CLAIM_RATE_LIMIT = 3;

export interface LoyaltyTeaser {
    enabled: boolean;
    /** Admin-authored copy from Promotions → Loyalty → Settings. */
    teaserText: string;
    /** Best tier on offer, so the hint can name a figure worth reading. */
    maxTierPercent: number;
}

/**
 * Copy for the "use the same email you booked with" hint shown above the email
 * field. Takes no email — it says what is on offer, not what anyone has earned,
 * so it reveals nothing about a specific address.
 */
export async function getLoyaltyTeaser(): Promise<LoyaltyTeaser> {
    const off: LoyaltyTeaser = { enabled: false, teaserText: "", maxTierPercent: 0 };
    try {
        const settings = await getPromoSettings();
        if (!settings.loyaltyEnabled) return off;

        const bestTier = (settings.tiers || []).reduce(
            (best, tier) => Math.max(best, Number.isFinite(tier?.percent) ? tier.percent : 0),
            0
        );
        const maxTierPercent = Math.min(bestTier, settings.maxPercent ?? 100);
        // Enabled with no tier worth anything is the same as off, as far as a
        // visitor is concerned — don't promise a discount that resolves to 0%.
        if (maxTierPercent <= 0) return off;

        return { enabled: true, teaserText: settings.teaserText, maxTierPercent };
    } catch (error) {
        console.error("Loyalty teaser lookup failed:", error);
        return off;
    }
}

/**
 * The returning-traveller discount for an email, for live display in the forms.
 * Advisory only — submitTourRequest recomputes this independently.
 */
export async function lookupTravellerDiscount(email: string) {
    const empty = { percent: 0, priorTrips: 0, teaserText: "" };
    try {
        const normalised = (email || "").trim();
        if (!normalised || !normalised.includes("@")) return empty;

        const ip = await getClientIp();
        const rl = await checkRateLimit(`loyalty_lookup:${ip}`, LOOKUP_RATE_LIMIT, RATE_WINDOW_SECONDS);
        if (!rl.allowed) return empty;

        const settings = await getPromoSettings();
        if (!settings.loyaltyEnabled) return empty;

        const priorTrips = await countPriorTrips(normalised, settings.qualifyingStatuses);
        const percent = resolveLoyaltyTier(priorTrips, settings);

        return { percent, priorTrips, teaserText: settings.teaserText };
    } catch (error) {
        console.error("Traveller discount lookup failed:", error);
        return empty;
    }
}

/** Live validation for the coupon field. Re-checked at submit regardless. */
export async function validateCoupon(code: string, email?: string) {
    try {
        const ip = await getClientIp();
        const rl = await checkRateLimit(`coupon_check:${ip}`, LOOKUP_RATE_LIMIT, RATE_WINDOW_SECONDS);
        if (!rl.allowed) {
            return { valid: false as const, reason: "Too many attempts. Please try again later." };
        }

        return await checkCoupon(code, email);
    } catch (error) {
        console.error("Coupon validation failed:", error);
        return { valid: false as const, reason: "We couldn't verify that code." };
    }
}

/**
 * Exchange contact details for a discount code.
 *
 * Same pipeline as submitTourRequest — honeypot, per-IP rate limit, Turnstile,
 * Zod — because it's the same class of public, unauthenticated write. The code
 * is emailed as well as returned: an address that never receives it is worth
 * nothing to the follow-up campaign this feature exists to feed.
 */
export async function claimCoupon(data: Record<string, unknown>) {
    try {
        if (typeof data?.company === "string" && data.company.trim() !== "") {
            return { success: true, code: "" };
        }

        const ip = await getClientIp();

        const rl = await checkRateLimit(`coupon_claim:${ip}`, CLAIM_RATE_LIMIT, RATE_WINDOW_SECONDS);
        if (!rl.allowed) {
            return { success: false, error: "Too many requests. Please try again later." };
        }

        const passed = await verifyTurnstile(
            typeof data?.turnstileToken === "string" ? data.turnstileToken : undefined,
            ip
        );
        if (!passed) {
            return { success: false, error: "Verification failed. Please try again." };
        }

        const parsed = claimCouponSchema.safeParse(data);
        if (!parsed.success) {
            return {
                success: false,
                error: parsed.error.issues[0]?.message ?? "Please check the form and try again.",
            };
        }

        const campaign = await getCampaignById(parsed.data.campaignId);
        if (!campaign || !campaign.isActive) {
            return { success: false, error: "This offer has ended." };
        }

        // Re-check the window server-side: the banner decides visibility in the
        // browser, so a stale tab could still post after the campaign closed.
        const now = Date.now();
        if (campaign.bannerStartsAt && new Date(campaign.bannerStartsAt).getTime() > now) {
            return { success: false, error: "This offer hasn't started yet." };
        }
        if (campaign.bannerEndsAt && new Date(campaign.bannerEndsAt).getTime() < now) {
            return { success: false, error: "This offer has ended." };
        }

        let isLastCode = false;
        if (campaign.maxIssued) {
            const issued = await leadDb.countIssuedForCampaign(parsed.data.campaignId);
            if (issued >= campaign.maxIssued) {
                return { success: false, error: "All codes for this offer have been claimed." };
            }
            isLastCode = issued + 1 >= campaign.maxIssued;
        }

        if (await leadDb.hasClaimed(parsed.data.campaignId, parsed.data.email)) {
            return {
                success: false,
                error: "A code has already been sent to that email address. Please check your inbox.",
            };
        }

        const issuedAt = new Date();
        const eligibleFrom = new Date(issuedAt);
        eligibleFrom.setDate(eligibleFrom.getDate() + (campaign.couponEligibleAfterDays || 0));
        const expiresAt = new Date(issuedAt);
        expiresAt.setDate(expiresAt.getDate() + campaign.couponValidDays);

        // Retry on the (vanishingly unlikely) unique-code collision rather than
        // failing a claim the visitor already paid for with their details.
        let lead = null;
        let lastError: unknown = null;
        for (let attempt = 0; attempt < 5; attempt++) {
            try {
                lead = await leadDb.createLead({
                    campaignId: parsed.data.campaignId,
                    code: generateCouponCode(campaign.codePrefix),
                    firstName: parsed.data.firstName,
                    lastName: parsed.data.lastName,
                    email: parsed.data.email,
                    phone: parsed.data.phone,
                    country: parsed.data.country,
                    discountPercent: campaign.discountPercent,
                    marketingConsent: true,
                    consentAt: issuedAt.toISOString(),
                    consentText: `${CONSENT_TEXT} (v${CONSENT_VERSION})`,
                    source: "banner",
                    issuedAt: issuedAt.toISOString(),
                    eligibleFrom: eligibleFrom.toISOString(),
                    expiresAt: expiresAt.toISOString(),
                });
                break;
            } catch (error) {
                lastError = error;
                // 23505 = unique_violation. Only a collision on the code index is
                // worth retrying — a hit on promo_leads_campaign_email_key means
                // this address already claimed, and retrying would just loop.
                const detail = error as { code?: string; message?: string };
                if (
                    detail?.code === "23505" &&
                    !String(detail?.message ?? "").includes("promo_leads_code_key")
                ) {
                    return {
                        success: false,
                        error: "A code has already been sent to that email address.",
                    };
                }
            }
        }

        if (!lead) {
            console.error("Failed to issue coupon code:", lastError);
            return { success: false, error: "We couldn't issue a code. Please try again." };
        }

        // Awaited, not fire-and-forget: on serverless the function can freeze
        // the moment it returns. A send failure doesn't fail the claim — the
        // code is already on screen and the lead is already saved.
        const mail = await sendMail({
            to: lead.email,
            subject: `Your ${campaign.discountPercent}% discount code — Bhutan Upward Travels`,
            html: emailTemplates.couponIssued(lead, campaign),
            from: senders.coupon(),
            replyTo: await getOperatorEmails(),
        });
        if (!mail.success) console.error("Coupon email failed:", mail.error);

        // That was the last code, so the banner must come down for everyone
        // else. The public layout is ISR'd for an hour; without this the offer
        // would keep inviting claims it can no longer honour. Only done on the
        // final claim, so a busy campaign isn't rebuilding the site per lead.
        if (isLastCode) revalidatePath("/", "layout");

        return { success: true, code: lead.code, discountPercent: lead.discountPercent };
    } catch (error) {
        console.error("Failed to claim coupon:", error);
        return { success: false, error: "Submission failed" };
    }
}
