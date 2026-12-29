export const NAVBAR_HIDE_MIN_SCROLL_Y = 120;
export const NAVBAR_HIDE_DOWN_DELTA = 10;
export const NAVBAR_REVEAL_UP_DELTA = 8;
export const SCROLL_TOP_SHOW_THRESHOLD = 320;

export function shouldShowScrollTop(scrollY: number): boolean {
  return Number.isFinite(scrollY) && scrollY > SCROLL_TOP_SHOW_THRESHOLD;
}

export interface NavbarHideInput {
  scrollY: number;
  prevScrollY: number;
  currentlyHidden: boolean;
  enabled: boolean;
  hasOpenOverlay: boolean;
}

/**
 * Pure scroll-direction state machine for Focus-First note navbar auto-hide.
 * - Always visible when disabled, any overlay/menu is open, or near top (<= 120px).
 * - Hides when scrolling down > 10px past 120px.
 * - Reveals when scrolling up > 8px.
 * - Preserves current state inside the hysteresis deadzone to prevent jitter.
 */
export function computeNavbarHidden({
  scrollY,
  prevScrollY,
  currentlyHidden,
  enabled,
  hasOpenOverlay,
}: NavbarHideInput): boolean {
  if (!enabled || hasOpenOverlay || scrollY <= NAVBAR_HIDE_MIN_SCROLL_Y) {
    return false;
  }

  const delta = scrollY - prevScrollY;
  if (delta > NAVBAR_HIDE_DOWN_DELTA) {
    return true;
  }
  if (-delta > NAVBAR_REVEAL_UP_DELTA) {
    return false;
  }

  return currentlyHidden;
}
