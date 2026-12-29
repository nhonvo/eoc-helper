import { describe, expect, it } from "vitest";
import {
  computeNavbarHidden,
  SCROLL_TOP_SHOW_THRESHOLD,
  shouldShowScrollTop,
} from "./shell-chrome";

describe("computeNavbarHidden", () => {
  it("always returns false when disabled", () => {
    expect(
      computeNavbarHidden({
        scrollY: 400,
        prevScrollY: 300,
        currentlyHidden: true,
        enabled: false,
        hasOpenOverlay: false,
      })
    ).toBe(false);
  });

  it("always returns false when an overlay or menu is open", () => {
    expect(
      computeNavbarHidden({
        scrollY: 500,
        prevScrollY: 400,
        currentlyHidden: true,
        enabled: true,
        hasOpenOverlay: true,
      })
    ).toBe(false);
  });

  it("stays visible at or above the 120px threshold", () => {
    expect(
      computeNavbarHidden({
        scrollY: 120,
        prevScrollY: 50,
        currentlyHidden: false,
        enabled: true,
        hasOpenOverlay: false,
      })
    ).toBe(false);
  });

  it("hides when scrolling down by more than 10px past 120px", () => {
    expect(
      computeNavbarHidden({
        scrollY: 160,
        prevScrollY: 140,
        currentlyHidden: false,
        enabled: true,
        hasOpenOverlay: false,
      })
    ).toBe(true);
  });

  it("reveals when scrolling up by more than 8px", () => {
    expect(
      computeNavbarHidden({
        scrollY: 300,
        prevScrollY: 312,
        currentlyHidden: true,
        enabled: true,
        hasOpenOverlay: false,
      })
    ).toBe(false);
  });

  it("preserves current state inside the hysteresis deadzone", () => {
    expect(
      computeNavbarHidden({
        scrollY: 250,
        prevScrollY: 245,
        currentlyHidden: false,
        enabled: true,
        hasOpenOverlay: false,
      })
    ).toBe(false);

    expect(
      computeNavbarHidden({
        scrollY: 245,
        prevScrollY: 250,
        currentlyHidden: true,
        enabled: true,
        hasOpenOverlay: false,
      })
    ).toBe(true);
  });
});

describe("shouldShowScrollTop (U75)", () => {
  it("stays hidden at or below the 320px threshold and shows strictly above it", () => {
    expect(SCROLL_TOP_SHOW_THRESHOLD).toBe(320);
    expect(shouldShowScrollTop(0)).toBe(false);
    expect(shouldShowScrollTop(320)).toBe(false);
    expect(shouldShowScrollTop(321)).toBe(true);
    expect(shouldShowScrollTop(1200)).toBe(true);
    expect(shouldShowScrollTop(Number.NaN)).toBe(false);
  });
});
