const isApple =
  typeof navigator !== "undefined" &&
  /mac|iphone|ipad|ipod/i.test(navigator.userAgent);

/** Shortcut label for the command palette, matching the user's keyboard. */
export const COMMAND_KEY_LABEL = isApple ? "⌘K" : "Ctrl K";
