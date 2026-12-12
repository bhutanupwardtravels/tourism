/**
 * Traveller age bands used by the trip builder, the SDF cost categories,
 * enquiry emails and the admin. One definition so no two screens can disagree
 * about where an age belongs (T02: "Adults 12+" and "Children 6-12" both
 * claimed age 12).
 *
 * Boundaries follow the Department of Tourism's SDF wording: under 6 exempt,
 * 6 to 12 at the child rate, 13 and over at the adult rate. Which date an age
 * is taken on (e.g. a birthday during the trip) is still for BUT to confirm
 * (T02.4). Changing a boundary here changes every label; the stored
 * column names (adults, children_6_12, children_under_6) stay as they are.
 */
export const AGE_BANDS = {
    adult: { singular: "Adult", plural: "Adults", range: "13+" },
    child_6_12: { singular: "Child", plural: "Children", range: "6–12" },
    child_under_6: { singular: "Infant", plural: "Infants", range: "under 6" },
} as const;

export type AgeBand = keyof typeof AGE_BANDS;

/** "Adults (13+)" — a field or column label. */
export function ageBandLabel(band: AgeBand): string {
    const b = AGE_BANDS[band];
    return `${b.plural} (${b.range})`;
}

/** "2 Children (6–12)", "1 Adult (13+)" — a count with its band. */
export function ageBandCount(band: AgeBand, count: number): string {
    const b = AGE_BANDS[band];
    return `${count} ${count === 1 ? b.singular : b.plural} (${b.range})`;
}
