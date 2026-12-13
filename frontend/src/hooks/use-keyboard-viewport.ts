"use client";

import { useEffect, useState } from "react";

export interface KeyboardViewport {
    /** Top of the visible area, in layout-viewport pixels. */
    top: number;
    /** Height of the visible area above the on-screen keyboard. */
    height: number;
}

/** True on a phone or tablet, where the on-screen keyboard can cover the page. */
export function isTouchPrimary(): boolean {
    return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

/**
 * The area of the screen left above the on-screen keyboard, or null while no
 * keyboard is showing (and always on computers).
 *
 * Some browsers (older iPhone Safari) do not shrink the page when the keyboard
 * opens: it slides over fixed elements, and a chat panel pinned to the bottom
 * loses its message box and send button behind it. Others shrink the page, and
 * a panel with a fixed offset from the bottom is left too tall to fit. A panel
 * sized to this box stays fully visible either way.
 */
export function useKeyboardViewport(enabled: boolean): KeyboardViewport | null {
    const [box, setBox] = useState<KeyboardViewport | null>(null);

    useEffect(() => {
        const vv = window.visualViewport;
        if (!enabled || !vv || !isTouchPrimary()) return;
        const update = () => {
            // Two ways a browser shows the keyboard: it slides over the page
            // (iPhone Safari: the visual viewport is shorter than the page), or
            // it shrinks the page itself (Android Chrome, newer Safari: the
            // page is short compared with the screen). Pinch-zoom also shrinks
            // the visual viewport, so ignore zoomed states.
            const slidesOver = window.innerHeight - vv.height - vv.offsetTop > 120;
            const shrinks = vv.height < window.screen.height * 0.65;
            if (vv.scale <= 1.01 && (slidesOver || shrinks)) {
                setBox({ top: vv.offsetTop, height: vv.height });
            } else {
                setBox(null);
            }
        };
        update();
        vv.addEventListener("resize", update);
        vv.addEventListener("scroll", update);
        return () => {
            vv.removeEventListener("resize", update);
            vv.removeEventListener("scroll", update);
        };
    }, [enabled]);

    return enabled ? box : null;
}
