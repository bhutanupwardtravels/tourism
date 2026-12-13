import { z } from "@/lib/zod";
import { estimatorFactAmount, RULE_TOPICS } from "./logic";

/** A calendar date typed as YYYY-MM-DD that is a real day. Empty becomes null. */
const day = z
    .string()
    .trim()
    .nullish()
    .transform((v) => (v ? v : null))
    .refine((v) => {
        if (v === null) return true;
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
        if (!m) return false;
        const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
        return d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
    }, "Enter a real date");

export const factSchema = z.object({
    key: z
        .string()
        .trim()
        .regex(/^[a-z0-9_]{1,40}$/, "Use lower-case letters, numbers and underscores"),
    label: z.string().trim().min(1, "Give each figure a label").max(120),
    value: z.string().trim().min(1, "Give each figure a value").max(120),
    useInEstimator: z.boolean().optional(),
}).refine((fact) => !fact.useInEstimator || estimatorFactAmount(fact.value) !== null, {
    path: ["value"], message: "Use a non-negative USD amount with at most two decimal places.",
});

export const draftSchema = z.object({
    answer: z.string().max(4000, "Keep the wording under 4,000 characters"),
    eligibility: z.string().max(1000, "Keep who it applies to under 1,000 characters"),
    facts: z.array(factSchema).max(20, "At most 20 figures"),
    sourceUrl: z
        .string()
        .trim()
        .max(500)
        .nullish()
        .transform((v) => (v ? v : null))
        .refine((v) => v === null || /^https?:\/\//i.test(v), "The source link must start with https://"),
    issuedOn: day,
    lastVerifiedOn: day,
    reviewer: z
        .string()
        .trim()
        .max(120)
        .nullish()
        .transform((v) => (v ? v : null)),
    changeNote: z.string().max(500, "Keep the note under 500 characters"),
});

export type DraftFormValues = z.input<typeof draftSchema>;

export const newRuleSchema = z.object({
    key: z
        .string()
        .trim()
        .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lower-case words joined by hyphens, e.g. visa-and-permit")
        .max(60),
    title: z.string().trim().min(1, "Give the rule a title").max(120),
    topic: z.enum(RULE_TOPICS),
    reviewEveryDays: z.number().int().min(1).max(365),
});

export const ruleSettingsSchema = newRuleSchema.omit({ key: true });
