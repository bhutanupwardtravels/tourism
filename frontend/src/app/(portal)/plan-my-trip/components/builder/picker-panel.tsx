"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";

const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface PickerPanelProps {
    /** id of the heading that names the picker. */
    labelledBy: string;
    onClose: () => void;
    className?: string;
    children: ReactNode;
}

/**
 * The white panel of the builder's full-screen pickers (hotel, experience,
 * next stop). It behaves as a modal dialog for keyboard and screen-reader
 * users: focus starts in the search box, Tab stays inside, Escape closes it,
 * and focus goes back to the button that opened it.
 */
export function PickerPanel({ labelledBy, onClose, className, children }: PickerPanelProps) {
    const panelRef = useRef<HTMLDivElement>(null);
    // Read during the first render, before focus moves into the panel.
    const [opener] = useState(() =>
        typeof document !== "undefined" && document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null
    );
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    });

    useEffect(() => {
        const panel = panelRef.current;
        if (!panel) return;
        const search = panel.querySelector<HTMLElement>("input[type=text]");
        (search ?? panel.querySelector<HTMLElement>(FOCUSABLE))?.focus();

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                onCloseRef.current();
                return;
            }
            if (e.key !== "Tab") return;
            const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
                (el) => el.getClientRects().length > 0
            );
            if (items.length === 0) return;
            const first = items[0];
            const last = items[items.length - 1];
            const active = document.activeElement;
            const outside = !panel.contains(active);
            if (e.shiftKey && (active === first || outside)) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && (active === last || outside)) {
                e.preventDefault();
                first.focus();
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, []);

    // Hand focus back on close, if the opener is still on the page.
    useEffect(() => () => {
        if (opener?.isConnected) opener.focus();
    }, [opener]);

    return (
        <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 20 }}
            className={className}
            onClick={(e) => e.stopPropagation()}
        >
            {children}
        </motion.div>
    );
}
