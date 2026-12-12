"use client";

import * as React from "react";
import { Pause, Play } from "lucide-react";
import type { CarouselApi } from "@/components/ui/carousel";
import { cn } from "@/lib/utils";

/**
 * Shared autoplay for the site's carousels (T04.1, WCAG 2.2.2 Pause, Stop,
 * Hide). Before this, five of six carousels moved every 5-6 seconds with no
 * way to stop them, ignored reduced motion, and kept moving under the pointer
 * or keyboard focus.
 *
 * Moves only when all of these hold:
 *  - the visitor hasn't pressed Pause
 *  - the OS isn't set to reduce motion (they can still press Play)
 *  - the pointer and keyboard focus are outside the carousel
 *  - the tab is visible (a background tab has no layout, and embla's loop
 *    offset walks off the track if it advances there)
 */
export function useCarouselAutoplay(
    api: CarouselApi | undefined,
    {
        delay = 5000,
        direction = "next",
        hold = false,
        enabled = true,
    }: {
        delay?: number;
        direction?: "next" | "prev";
        /** Extra reason to stand still, e.g. a dialog opened from a slide. */
        hold?: boolean;
        /** False when the carousel shows no controls (too few slides): no
         *  Pause button means it must not move on its own either. */
        enabled?: boolean;
    } = {}
) {
    const [choice, setChoice] = React.useState<"auto" | "paused" | "playing">("auto");
    const [reducedMotion, setReducedMotion] = React.useState(false);
    const [hovered, setHovered] = React.useState(false);
    const [focused, setFocused] = React.useState(false);

    React.useEffect(() => {
        const query = window.matchMedia("(prefers-reduced-motion: reduce)");
        const update = () => setReducedMotion(query.matches);
        update();
        query.addEventListener("change", update);
        return () => query.removeEventListener("change", update);
    }, []);

    const playing = enabled && (choice === "playing" || (choice === "auto" && !reducedMotion));
    const moving = playing && !hovered && !focused && !hold;

    React.useEffect(() => {
        if (!api || !moving) return;
        const interval = setInterval(() => {
            if (document.hidden) return;
            if (direction === "prev") api.scrollPrev();
            else api.scrollNext();
        }, delay);
        return () => clearInterval(interval);
    }, [api, moving, delay, direction]);

    const toggle = React.useCallback(() => setChoice(playing ? "paused" : "playing"), [playing]);

    const handlers = {
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onFocusCapture: () => setFocused(true),
        onBlurCapture: (event: React.FocusEvent<HTMLElement>) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
        },
    };

    return { playing, toggle, handlers };
}

export function CarouselAutoplayButton({
    autoplay,
    className,
}: {
    autoplay: ReturnType<typeof useCarouselAutoplay>;
    className?: string;
}) {
    const label = autoplay.playing ? "Pause slideshow" : "Play slideshow";
    return (
        <button
            type="button"
            onClick={autoplay.toggle}
            aria-label={label}
            title={label}
            className={cn(
                "inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600",
                className
            )}
        >
            {autoplay.playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
        </button>
    );
}
