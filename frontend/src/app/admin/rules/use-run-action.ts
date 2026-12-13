"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { RuleActionResult } from "./actions";

/**
 * Run a rules action, show its message, and refresh the page on success so
 * the lists and buttons match what the database now says.
 */
export function useRunAction() {
    const router = useRouter();
    const [pending, startTransition] = useTransition();

    function run(action: () => Promise<RuleActionResult>, after?: (result: RuleActionResult) => void) {
        startTransition(async () => {
            try {
                const result = await action();
                if (result.success) {
                    toast.success(result.message);
                    router.refresh();
                    after?.(result);
                } else {
                    toast.error(result.message);
                }
            } catch {
                toast.error("An unexpected error occurred");
            }
        });
    }

    return { run, pending };
}
