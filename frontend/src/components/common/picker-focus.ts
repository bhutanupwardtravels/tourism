/**
 * Radix `onOpenAutoFocus` handler for the searchable pickers (month, group
 * size, country, dial code).
 *
 * By default opening a picker focuses its search box. On a phone that raises
 * the on-screen keyboard, which then covers most of the list: seen on iPhone
 * Safari, where only the first three months stayed visible. On touch screens
 * the list takes focus instead (so a hardware keyboard's arrows and Enter
 * still work) and the keyboard stays down until the person taps the search
 * box. Mouse and keyboard on a computer are unchanged.
 */
export function focusListOnTouch(event: Event) {
    if (typeof window === "undefined" || !window.matchMedia("(pointer: coarse)").matches) return;
    const content = event.currentTarget as HTMLElement | null;
    const root = content?.querySelector<HTMLElement>("[cmdk-root]");
    if (!root) return;
    event.preventDefault();
    root.tabIndex = -1;
    // The highlighted row already shows where the keyboard is; Safari would
    // otherwise draw a blue box around the whole list.
    root.style.outline = "none";
    root.focus({ preventScroll: true });
}
