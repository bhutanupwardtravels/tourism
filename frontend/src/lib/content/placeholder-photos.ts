/**
 * Stock photos the first seed script put on real records. None of them shows
 * Bhutan, so the public site must not present them as if they did. An editor
 * replacing the photo in Admin is the lasting fix; this keeps them off the
 * public pages until then. Admin still reads the stored value.
 */
const PLACEHOLDER_PHOTO_IDS = [
    "photo-1426604966848-d7adac402bff", // Yosemite, USA
    "photo-1506905925346-21bda4d32df4", // Alps above cloud
    "photo-1548013146-72479768bada", // Taj Mahal, India
    "photo-1528127269322-539801943592", // Ha Long Bay, Vietnam
    "photo-1528493366411-96860956903e", // no longer available
    // The same Alps and Taj Mahal photos after they were copied to our storage.
    "d4f64733-5413-5022-b468-15868e93364f",
    "f27e5688-ed51-5ed1-9c28-fbd3caa9a315",
];

/** Real Bhutan photographs that ship with the site. */
export const BHUTAN_PHOTOS = {
    jakarDzong: "/images/Bhutan-Travel-Guide.jpg",
    tigersNest: "/uploads/425a0fe0-ec02-4b62-8acb-53f93645e2a1.jpg",
    thimphuValley: "/images/hero-poster.jpg",
    maskedDance: "/uploads/aa2ee2ec-81ee-405c-afa7-ddf3d140fb17.jpg",
} as const;

export function isPlaceholderPhoto(value: unknown): boolean {
    return typeof value === "string" && PLACEHOLDER_PHOTO_IDS.some((id) => value.includes(id));
}

/** `src`, unless it is missing or a placeholder; then `fallback`. */
export function realPhoto(src: string | null | undefined, fallback = ""): string {
    return src && !isPlaceholderPhoto(src) ? src : fallback;
}

/**
 * A copy of `value` with every placeholder photo removed, at any depth: dropped
 * from lists (galleries) and blanked in single fields, which cards and heroes
 * already treat as "no photo".
 */
export function withoutPlaceholderPhotos<T>(value: T): T {
    if (Array.isArray(value)) {
        return value.filter((item) => !isPlaceholderPhoto(item)).map(withoutPlaceholderPhotos) as T;
    }
    if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
        return Object.fromEntries(
            Object.entries(value).map(([key, item]) => [key, withoutPlaceholderPhotos(item)])
        ) as T;
    }
    return (isPlaceholderPhoto(value) ? "" : value) as T;
}

/**
 * The same for a tour, which needs a lead photo wherever it is sold. Tours cover
 * several places, so a real photo of Bhutan stands in without claiming to be
 * one particular property.
 */
export function withTourPhoto<T extends { slug?: string; image?: string }>(tour: T): T {
    const fallback = tour.slug?.startsWith("paro-") ? BHUTAN_PHOTOS.thimphuValley : BHUTAN_PHOTOS.maskedDance;
    return { ...withoutPlaceholderPhotos(tour), image: realPhoto(tour.image, tour.image ? fallback : "") };
}
