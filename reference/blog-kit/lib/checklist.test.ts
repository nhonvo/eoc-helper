import { describe, expect, it } from "vitest";
import { computeChecklistStats, computeTaskItemId } from "./checklist";

describe("checklist", () => {
  it("computes deterministic FNV-1a task IDs independent of whitespace casing", () => {
    const a = computeTaskItemId("Setup", "  Install   Dependencies ", 0);
    const b = computeTaskItemId("setup", "install dependencies", 0);
    expect(a).toBe(b);
    expect(a).toMatch(/^task-[0-9a-f]{8}$/);
  });

  it("differentiates duplicate item text by occurrence and heading", () => {
    const first = computeTaskItemId("phase-1", "Run tests", 0);
    const second = computeTaskItemId("phase-1", "Run tests", 1);
    const otherHeading = computeTaskItemId("phase-2", "Run tests", 0);
    expect(first).not.toBe(second);
    expect(first).not.toBe(otherHeading);
    expect(second).not.toBe(otherHeading);
  });

  it("falls back to root heading when headingId is empty", () => {
    expect(computeTaskItemId("", "Verify build", 0)).toBe(
      computeTaskItemId("root", "Verify build", 0)
    );
  });

  it("computes checklist stats with defaults and user overrides", () => {
    const items = [
      { id: "task-1", defaultChecked: true },
      { id: "task-2", defaultChecked: false },
      { id: "task-3", defaultChecked: false },
      { id: "task-4", defaultChecked: false },
    ];

    expect(computeChecklistStats(items, {})).toEqual({
      total: 4,
      checked: 1,
      pct: 25,
    });

    expect(
      computeChecklistStats(items, { "task-2": true, "task-3": true })
    ).toEqual({
      total: 4,
      checked: 3,
      pct: 75,
    });

    // Override can uncheck a defaultChecked item
    expect(computeChecklistStats(items, { "task-1": false })).toEqual({
      total: 4,
      checked: 0,
      pct: 0,
    });
  });

  it("handles empty item lists cleanly", () => {
    expect(computeChecklistStats([], {})).toEqual({
      total: 0,
      checked: 0,
      pct: 0,
    });
  });
});
