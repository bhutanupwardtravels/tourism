import { revalidatePath } from "next/cache";

/**
 * Refresh every public page that shows FAQ answers. Used when the FAQ itself
 * is saved and when a rule that FAQ items follow goes live or is rolled back.
 */
export function revalidateFaqPages() {
    revalidatePath("/");
    revalidatePath("/bhutan-travel-guide");
    revalidatePath("/llms.txt");
    // Every tour page renders the FAQ too. They're pre-built, so without this
    // a change stayed stale there until the next deploy.
    revalidatePath("/tours/[slug]", "page");
}
