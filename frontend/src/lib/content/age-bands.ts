/**
 * Traveller age bands used by the trip builder, the SDF cost categories,
 * enquiry emails and the admin. One definition so no two screens can disagree
 * about where an age belongs (T02: "Adults 12+" and "Children 6-12" both
 * claimed age 12).
 *
 * Boundaries follow the Department of Tourism's SDF wording (bhutan.travel/faqs,
 * checked 13 Dec 2026): children "aged between 6 years and who have not yet
 * turned 12" pay the child rate, children who have not yet turned 6 pay no SDF,
 * so a 12-year-old is an adult. The official pages do not say which date an age
 * is taken on. BUT decided (13 Dec 2026, Q1): a traveller's band is their age on
 * the ARRIVAL date, for the whole trip. The site stores counts only, not ages or
 * birth dates, so it cannot check this: the traveller counts themselves, and the
 * help text below tells them how.
 * Changing a boundary here changes every label; the stored column names
 * (adults, children_6_12, children_under_6) stay as they are.
 */
export const AGE_BANDS = {
    adult: { singular: "Adult", plural: "Adults", range: "12+" },
    child_6_12: { singular: "Child", plural: "Children", range: "6–11" },
    child_under_6: { singular: "Infant", plural: "Infants", range: "under 6" },
} as const;

export type AgeBand = keyof typeof AGE_BANDS;

/** "Adults (12+)" — a field or column label. */
export function ageBandLabel(band: AgeBand): string {
    const b = AGE_BANDS[band];
    return `${b.plural} (${b.range})`;
}

/** "2 Children (6–11)", "1 Adult (12+)" — a count with its band. */
export function ageBandCount(band: AgeBand, count: number): string {
    const b = AGE_BANDS[band];
    return `${count} ${count === 1 ? b.singular : b.plural} (${b.range})`;
}

/** Shown wherever travellers are counted (Q1, approved 13 Dec 2026). */
export const AGE_ON_ARRIVAL_HELP = "Count each traveller by their age on the day you arrive.";
