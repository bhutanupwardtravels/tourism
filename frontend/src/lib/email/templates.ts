import { TourRequest } from "@/app/admin/tour-requests/types";
import { PromoLead } from "@/app/admin/promotions/leads/schema";
import { describeEarlierRequest } from "@/lib/repeat-enquiry";
import { PromoCampaign } from "@/app/admin/promotions/campaigns/schema";
import { escapeHtml } from "@/lib/utils";
import { CHAT_ROLE_LABEL } from "@/lib/chat-transcript";
import { siteUrl } from "@/lib/site";
import { countryName } from "@/lib/countries";
import { ENQUIRY_CONFIRMATION } from "@/lib/content/enquiry-confirmation";
import { ageBandCount } from "@/lib/content/age-bands";
import { discountWasOnWholeSubtotal } from "@/lib/pricing/quote";

const SANS_STACK =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const SERIF_STACK = "Georgia, 'Times New Roman', Times, serif";
const MONO_STACK =
    "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";
const AMBER = "#d97706";
const AMBER_SOFT = "#f59e0b";

function logoUrl(): string {
    return `${siteUrl()}/images/logo.png`;
}

/** A word (or phrase) rendered like the homepage's italic serif amber accents. */
function accent(text: string): string {
    return `<span style="font-family: ${SERIF_STACK}; font-style: italic; color: ${AMBER};">${escapeHtml(text)}</span>`;
}

/** Mono, uppercase, wide-tracked "// label" — mirrors the site's section eyebrows. */
function eyebrow(text: string): string {
    return `
        <div style="font-family: ${MONO_STACK}; font-size: 10px; letter-spacing: 3px; text-transform: uppercase; color: ${AMBER}; margin: 0 0 14px;">
            // ${escapeHtml(text)}
        </div>
    `;
}

/** Light-weight, tight-tracked heading; `headingHtml` may embed accent() spans. */
function heading(headingHtml: string): string {
    return `
        <h2 style="margin: 0 0 16px; font-family: ${SANS_STACK}; font-weight: 300; letter-spacing: -0.02em; font-size: 28px; line-height: 1.25; color: #1a1a1a;">
            ${headingHtml}
        </h2>
    `;
}

function emailHeader(): string {
    return `
        <div style="background-color: #000000; padding: 36px 20px; text-align: center;">
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
                <tr>
                    <td style="width: 56px; height: 56px; background-color: #ffffff; border-radius: 9999px; text-align: center; vertical-align: middle;">
                        <img src="${logoUrl()}" alt="Bhutan Upward Travels" width="38" height="38" style="display: block; margin: 9px auto; object-fit: contain;" />
                    </td>
                </tr>
            </table>
            <div style="margin-top: 16px; font-size: 20px; font-weight: 700; letter-spacing: 4px; color: #ffffff; text-transform: uppercase;">
                Bhutan Upward
            </div>
            <div style="font-size: 10px; letter-spacing: 5px; color: #9ca3af; text-transform: uppercase; margin-top: 2px;">
                Travels
            </div>
        </div>
        <div style="height: 2px; line-height: 2px; font-size: 0; background-color: #f4f4f4; background-image: linear-gradient(to right, transparent, ${AMBER_SOFT}, transparent);">&nbsp;</div>
    `;
}

function emailFooter(): string {
    return `
        <div style="background-color: #000000; padding: 24px 20px; text-align: center; border-top: 1px solid rgba(255,255,255,0.1);">
            <p style="margin: 0; font-family: ${MONO_STACK}; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #9ca3af;">
                &copy; ${new Date().getFullYear()} Bhutan Upward Travels. All rights reserved.
            </p>
        </div>
    `;
}

function detailsBox(title: string, rows: { label: string; value: string }[]): string {
    return `
        <div style="background-color: #f7f7f5; border-left: 3px solid ${AMBER}; padding: 20px 24px; margin: 24px 0;">
            <h3 style="margin: 0 0 12px; font-family: ${MONO_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #78716c;">${escapeHtml(title)}</h3>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family: ${SANS_STACK}; font-size: 14px; color: #1a1a1a;">
                ${rows
                    .map(
                        (r) => `
                <tr>
                    <td style="padding: 4px 0; color: #78716c; width: 40%; vertical-align: top;">${escapeHtml(r.label)}</td>
                    <td style="padding: 4px 0; font-weight: 600;">${escapeHtml(r.value)}</td>
                </tr>`
                    )
                    .join("")}
            </table>
        </div>
    `;
}

/** Shows the destination if the requester named one, otherwise the chosen package/tour — never both, never blank. */
function tripSummary(data: TourRequest): { label: string; value: string } {
    if (data.destination) return { label: "Destination", value: data.destination };
    if (data.tourName) return { label: "Package", value: data.tourName };
    return { label: "Destination", value: "Not specified" };
}

/** Arrival/departure dates for bespoke builder submissions, otherwise the free-text travel date. */
function tripDateRows(data: TourRequest): { label: string; value: string }[] {
    if (data.arrivalDate || data.departureDate) {
        return [
            { label: "Arrival Date", value: data.arrivalDate || "Not specified" },
            { label: "Departure Date", value: data.departureDate || "Not specified" },
        ];
    }
    return [{ label: "Travel Date", value: data.travelDate || "Not specified" }];
}

/** Adult/children breakdown for bespoke builder submissions, otherwise the free-text traveler count. */
function travelersRow(data: TourRequest): { label: string; value: string } {
    if (typeof data.adults === "number") {
        const parts = [ageBandCount("adult", data.adults)];
        if (data.children_6_12) parts.push(ageBandCount("child_6_12", data.children_6_12));
        if (data.children_under_6) parts.push(ageBandCount("child_under_6", data.children_under_6));
        return { label: "Travelers", value: parts.join(", ") };
    }
    return { label: "Travelers", value: data.travelers || "Not specified" };
}

function money(amount: number, currency?: string | null): string {
    const symbol = (currency ?? "USD") === "USD" ? "$" : `${currency} `;
    return `${symbol}${Math.round(amount).toLocaleString("en-US")}`;
}

/**
 * The stored quote snapshot. Only the bespoke builder produces a subtotal and
 * total; the package and general-enquiry flows carry the discount percentage
 * alone, so those get a single "discount applied" line and no figures.
 */
function quoteRows(data: TourRequest): { label: string; value: string }[] {
    const rows: { label: string; value: string }[] = [];
    const percent = data.discountPercent ?? 0;

    const discountLabel =
        data.discountKind === "coupon"
            ? `Discount code ${data.couponCode ?? ""}`.trim()
            : `Returning traveller${data.priorTripCount ? ` (${data.priorTripCount} previous ${data.priorTripCount === 1 ? "trip" : "trips"})` : ""}`;

    if (typeof data.quoteSubtotal === "number" && data.quoteSubtotal > 0) {
        if (percent > 0) {
            rows.push({ label: "Estimate before discount", value: money(data.quoteSubtotal, data.quoteCurrency) });
            // Discounts on bespoke trips apply to our own charges only, never to
            // the SDF or the visa fee (Q8). Enquiries sent before that rule keep
            // the plain wording, because theirs was taken off the whole subtotal.
            const ownChargesOnly = !discountWasOnWholeSubtotal(data.quoteSubtotal, percent, data.discountAmount ?? 0);
            rows.push({
                label: `${discountLabel} — ${percent}%${ownChargesOnly ? " of our own charges (not the SDF or visa fee)" : ""}`,
                value: `- ${money(data.discountAmount ?? 0, data.quoteCurrency)}`,
            });
        }
        rows.push({
            label: "Estimated total",
            value: money(data.quoteTotal ?? data.quoteSubtotal, data.quoteCurrency),
        });
    } else if (percent > 0) {
        rows.push({ label: "Discount applied", value: `${discountLabel} — ${percent}%, on our own charges (not the SDF or visa fee)` });
    }

    return rows;
}

/** The website chat conversation the visitor sent with the enquiry, if any. */
function chatTranscriptBox(data: TourRequest): string {
    if (!data.chatTranscript?.length) return "";
    const rows = data.chatTranscript
        .map(
            (m) => `
                <p style="margin: 0 0 4px; font-family: ${MONO_STACK}; font-size: 10px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: ${m.role === "user" ? AMBER : "#78716c"};">${escapeHtml(CHAT_ROLE_LABEL[m.role])}</p>
                <p style="margin: 0 0 16px; font-size: 14px; white-space: pre-wrap;">${escapeHtml(m.content)}</p>`
        )
        .join("");
    return `
            <div style="background-color: #f7f7f5; padding: 20px 24px; margin: 24px 0;">
                <h3 style="margin: 0 0 4px; font-family: ${MONO_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #78716c;">Chat conversation</h3>
                <p style="margin: 0 0 16px; font-size: 12px; color: #78716c;">Sent by the visitor from the website chat. Replies were written by the automated assistant, not staff, so check them before relying on them.</p>
                ${rows}
            </div>`;
}

function ctaButton(label: string, href: string): string {
    return `
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 28px 0;">
            <tr>
                <td style="background-color: ${AMBER}; padding: 0;">
                    <a href="${href}" style="display: inline-block; padding: 14px 28px; font-family: ${MONO_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; color: #ffffff; text-decoration: none;">${escapeHtml(label)}</a>
                </td>
            </tr>
        </table>
    `;
}

function wrapper(bodyHtml: string): string {
    return `
        <div style="font-family: ${SANS_STACK}; background-color: #ffffff;">
            ${emailHeader()}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #ffffff; background-image: radial-gradient(circle at 50% 0%, rgba(217,119,6,0.06), transparent 60%);">
                <tr>
                    <td align="center" style="padding: 40px 16px;">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px;">
                            <tr>
                                <td style="line-height: 1.6; color: #333333; font-family: ${SANS_STACK};">
                                    ${bodyHtml}
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>
            ${emailFooter()}
        </div>
    `;
}

export const emailTemplates = {
    /**
     * The discount code, delivered to the address that was just captured. This
     * is what makes the lead worth having — a code shown only on screen invites
     * throwaway addresses, which defeats the point of the exchange.
     */
    couponIssued: (lead: PromoLead, campaign: PromoCampaign) => {
        const longDate = (value?: string | null) =>
            value
                ? new Date(value).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                  })
                : "";

        const eligible = longDate(lead.eligibleFrom);
        const notYetLive = lead.eligibleFrom && new Date(lead.eligibleFrom).getTime() > Date.now();

        return wrapper(`
            ${eyebrow("Your Discount Code")}
            ${heading(`Here it is, ${accent(lead.firstName)}`)}
            <p>Thank you for your interest in <strong>Bhutan Upward Travels</strong>. Your <strong style="color: ${AMBER};">${lead.discountPercent}% discount</strong> is reserved under the code below.</p>

            <div style="background-color: #000000; padding: 28px 24px; margin: 28px 0; text-align: center;">
                <div style="font-family: ${MONO_STACK}; font-size: 10px; letter-spacing: 3px; text-transform: uppercase; color: ${AMBER}; margin-bottom: 12px;">
                    // Your Code
                </div>
                <div style="font-family: ${MONO_STACK}; font-size: 28px; letter-spacing: 6px; color: #ffffff; font-weight: 700;">
                    ${escapeHtml(lead.code)}
                </div>
            </div>

            ${detailsBox("The Details", [
                { label: "Discount", value: `${lead.discountPercent}% off your trip` },
                ...(notYetLive ? [{ label: "Redeemable from", value: eligible }] : []),
                ...(lead.expiresAt ? [{ label: "Valid until", value: longDate(lead.expiresAt) }] : []),
            ])}

            <p>Enter the code when you plan your trip and we'll apply the discount to your estimate.</p>

            ${ctaButton(campaign.bannerCtaLabel || "Plan Your Trip", `${siteUrl()}/plan-my-trip`)}

            <p style="margin-top: 32px; font-size: 12px; color: #78716c;">
                You're receiving this because you asked us to send you this code. If you'd rather not hear from us again, just reply to this email and we'll remove you.
            </p>

            <p style="margin-top: 24px;">Warm regards,<br>The Bhutan Upward Travels Team</p>
        `);
    },

    userConfirmation: (data: TourRequest) =>
        wrapper(`
            ${eyebrow(ENQUIRY_CONFIRMATION.eyebrow)}
            ${heading(`Tashi Delek, ${accent(data.firstName)}!`)}
            <p>Thank you for choosing <strong>Bhutan Upward Travels</strong> to plan your journey. We have received your tour request and our team is already working on it.</p>
            <p style="font-size: 14px; color: #57534e;">${escapeHtml(ENQUIRY_CONFIRMATION.notABooking)}</p>

            ${detailsBox("Request Summary", [
                ...(data.reference ? [{ label: "Reference", value: data.reference }] : []),
                tripSummary(data),
                ...tripDateRows(data),
                travelersRow(data),
                ...quoteRows(data),
            ])}

            <p>One of our travel specialists will reach out to you shortly at <strong>${escapeHtml(data.email)}</strong> to discuss your itinerary in detail.</p>

            <p style="margin-top: 32px;">Warm regards,<br>The Bhutan Upward Travels Team</p>
        `),

    operatorNotification: (data: TourRequest) =>
        wrapper(`
            ${eyebrow("Website Lead")}
            ${heading(`New Tour ${accent("Request")} Received`)}
            <p>A new trip request has been submitted through the website.</p>

            ${data.earlierRequest
                ? detailsBox("Possible repeat", [
                      { label: "Same email as", value: describeEarlierRequest(data.earlierRequest, data.createdAt) },
                      { label: "Before replying", value: "Check the earlier enquiry so this traveller isn't answered twice." },
                  ])
                : ""}

            ${data.reference ? detailsBox("Reference", [{ label: "Reference", value: data.reference }]) : ""}

            ${detailsBox("Customer Details", [
                { label: "Name", value: `${data.firstName} ${data.lastName}` },
                { label: "Email", value: data.email },
                { label: "Phone", value: data.phone || "Not provided" },
                ...(data.country ? [{ label: "Country", value: countryName(data.country) || data.country }] : []),
            ])}

            ${detailsBox("Trip Preferences", [
                // A package already names its route, so an empty destination is
                // noise there; only show it when the traveller actually gave one.
                ...(data.destination ? [{ label: "Destination", value: data.destination }] : []),
                ...tripDateRows(data),
                travelersRow(data),
                { label: "Package", value: data.tourName || "Custom Trip" },
                ...quoteRows(data),
            ])}

            <div style="background-color: #f7f7f5; padding: 20px 24px; margin: 24px 0;">
                <h3 style="margin: 0 0 12px; font-family: ${MONO_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #78716c;">Message</h3>
                <p style="margin: 0; font-size: 14px; white-space: pre-wrap;">${escapeHtml(data.message || "No message provided.")}</p>
            </div>

            ${chatTranscriptBox(data)}

            ${
                data._id
                    ? ctaButton("View in Admin Dashboard", `${siteUrl()}/admin/tour-requests/${data._id}`)
                    : ""
            }
        `),

    requestApproved: (data: TourRequest) =>
        wrapper(`
            ${eyebrow("Booking Update")}
            ${heading(`Great news, ${accent(data.firstName)}! &#127881;`)}
            <p>Your tour request with <strong>Bhutan Upward Travels</strong> has been <strong style="color: ${AMBER};">approved</strong>. We're delighted to help bring your journey to life.</p>

            ${detailsBox("Your Request", [
                tripSummary(data),
                ...tripDateRows(data),
                travelersRow(data),
            ])}

            <p>One of our travel specialists will be in touch shortly to finalise the details and next steps. If you have any questions in the meantime, simply reply to this email.</p>

            <p style="margin-top: 32px;">Warm regards,<br>The Bhutan Upward Travels Team</p>
        `),

    requestRejected: (data: TourRequest) =>
        wrapper(`
            ${eyebrow("Booking Update")}
            ${heading(`Update on your ${accent("tour request")}`)}
            <p>Dear ${escapeHtml(data.firstName)},</p>
            <p>Thank you for your interest in travelling with <strong>Bhutan Upward Travels</strong>. After reviewing your request, we're sorry to say we're unable to proceed with it at this time.</p>

            ${detailsBox("Request Reference", [
                tripSummary(data),
                ...tripDateRows(data),
            ])}

            <p>This may be due to availability, timing, or other constraints. We'd genuinely love to help you explore Bhutan another time.</p>

            ${ctaButton("Submit a New Request", `${siteUrl()}/plan-my-trip`)}

            <p style="margin-top: 8px;">Warm regards,<br>The Bhutan Upward Travels Team</p>
        `),
};
