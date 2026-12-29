import { describe, expect, it } from "vitest";
import {
  cleanFootnoteText,
  clampPopoverLeft,
  footnoteTargetId,
  formatTimeLeft,
} from "./footnote-preview";

describe("footnote preview helpers", () => {
  it("resolves GFM footnote target ids only", () => {
    expect(footnoteTargetId("#user-content-fn-1")).toBe("user-content-fn-1");
    expect(footnoteTargetId("#fn-note")).toBe("fn-note");
    expect(footnoteTargetId("#section-2")).toBeNull();
    expect(footnoteTargetId(null)).toBeNull();
  });

  it("strips back-reference arrows and truncates", () => {
    expect(cleanFootnoteText("The  note text. \u21a9")).toBe("The note text.");
    const long = cleanFootnoteText("x".repeat(500), 50);
    expect(long.length).toBe(50);
    expect(long.endsWith("…")).toBe(true);
  });

  it("keeps the popover inside a 360px viewport", () => {
    const left = clampPopoverLeft(340, 300, 360);
    expect(left).toBeGreaterThanOrEqual(12);
    expect(left + 300).toBeLessThanOrEqual(360 - 12 + 0.0001);
    expect(clampPopoverLeft(10, 300, 360)).toBe(12);
  });

  it("formats the time-left pill", () => {
    expect(formatTimeLeft(10, 2)).toBeNull();
    expect(formatTimeLeft(10, 50)).toBe("5m left");
    expect(formatTimeLeft(1, 60)).toBe("1m left");
    expect(formatTimeLeft(10, 99)).toBe("✓ Read");
  });
});
