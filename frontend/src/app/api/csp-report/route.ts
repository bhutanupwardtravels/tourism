/**
 * Receives Content-Security-Policy violation reports while the policy runs in
 * Report-Only mode (T07.4; the policy is in next.config.ts).
 *
 * Each report becomes one line in the Vercel function logs, searchable for
 * "[csp]". Nothing is stored, and the database is not touched, so a flood of
 * reports costs log lines only. Query strings are dropped from the URLs so no
 * form values or references end up in the logs.
 */

const MAX_BODY = 8 * 1024;

type Violation = {
    page: string;
    blocked: string;
    directive: string;
};

function stripQuery(value: unknown): string {
    if (typeof value !== "string" || !value) return "";
    try {
        const url = new URL(value);
        return `${url.origin}${url.pathname}`;
    } catch {
        // "inline", "eval", "data" and similar keywords are not URLs.
        return value.slice(0, 100);
    }
}

function toViolations(payload: unknown): Violation[] {
    // Older format (report-uri): { "csp-report": { ... } } with kebab-case keys.
    if (payload && typeof payload === "object" && "csp-report" in payload) {
        const r = (payload as Record<string, Record<string, unknown>>)["csp-report"] ?? {};
        return [{
            page: stripQuery(r["document-uri"]),
            blocked: stripQuery(r["blocked-uri"]),
            directive: String(r["effective-directive"] ?? r["violated-directive"] ?? "").slice(0, 60),
        }];
    }
    // Reporting API format: [{ type: "csp-violation", body: { ... } }].
    if (Array.isArray(payload)) {
        return payload
            .filter((item) => item && item.type === "csp-violation" && item.body)
            .slice(0, 20)
            .map((item) => ({
                page: stripQuery(item.body.documentURL),
                blocked: stripQuery(item.body.blockedURL),
                directive: String(item.body.effectiveDirective ?? "").slice(0, 60),
            }));
    }
    return [];
}

export async function POST(request: Request) {
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > MAX_BODY) return new Response(null, { status: 413 });

    let payload: unknown;
    try {
        const text = await request.text();
        if (text.length > MAX_BODY) return new Response(null, { status: 413 });
        payload = JSON.parse(text);
    } catch {
        return new Response(null, { status: 400 });
    }

    for (const v of toViolations(payload)) {
        console.warn(`[csp] ${v.directive} blocked ${v.blocked || "(none)"} on ${v.page || "(unknown)"}`);
    }
    return new Response(null, { status: 204 });
}
