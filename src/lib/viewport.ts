/** Smaller changes come from toolbars, not from the on-screen keyboard. */
const KEYBOARD_MIN = 120;

export interface VisibleArea {
  height: number;
  offsetTop: number;
  scale: number;
}

/** How much of the page's bottom the on-screen keyboard covers, or null without one. */
export function keyboardCover(pageHeight: number, visible: VisibleArea, typing: boolean): number | null {
  // Pinch-zoom also makes the visible part smaller
  if (!typing || visible.scale > 1.01) return null;
  const hidden = pageHeight - visible.height;
  return hidden > KEYBOARD_MIN ? Math.max(0, Math.round(hidden - visible.offsetTop)) : null;
}

const isTyping = () =>
  document.activeElement instanceof HTMLElement &&
  document.activeElement.matches("input, textarea, select, [contenteditable='true']");

/**
 * Tells the styles where the keyboard is, so pop-ups stay above it. iPhones can
 * leave the page pushed up after the keyboard closes, and this puts it back.
 */
export function trackViewport(): void {
  const viewport = window.visualViewport;
  if (!viewport || !matchMedia("(pointer: coarse)").matches) return;
  const root = document.documentElement;
  let wasOpen = false;

  const settle = () => {
    if (root.dataset.keyboard !== undefined || viewport.scale > 1.01) return;
    if (window.scrollY !== 0 || viewport.offsetTop !== 0) window.scrollTo(0, 0);
  };

  const update = () => {
    const cover = keyboardCover(root.clientHeight, viewport, isTyping());
    if (cover === null) {
      delete root.dataset.keyboard;
      root.style.removeProperty("--keyboard");
      root.style.removeProperty("--visible-height");
      // Once now, and once after the closing animation
      if (wasOpen) for (const ms of [0, 350]) window.setTimeout(settle, ms);
    } else {
      root.dataset.keyboard = "";
      root.style.setProperty("--keyboard", `${cover}px`);
      root.style.setProperty("--visible-height", `${Math.round(viewport.height)}px`);
      if (!wasOpen) {
        // The pop-up just got shorter, so the field may have left its visible part
        requestAnimationFrame(() => {
          const field = document.activeElement;
          if (field?.closest("[data-sheet]")) field.scrollIntoView({ block: "nearest" });
        });
      }
    }
    wasOpen = cover !== null;
  };

  viewport.addEventListener("resize", update);
  viewport.addEventListener("scroll", update);
  document.addEventListener("focusout", () => {
    // Moving on to the next field keeps the keyboard open
    window.setTimeout(update, 60);
    window.setTimeout(settle, 400);
  });
  document.addEventListener("visibilitychange", () => window.setTimeout(settle, 100));
  update();
}
