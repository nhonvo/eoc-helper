import { describe, expect, it } from "vitest";
import {
  computeDailyActivityGrid,
  computeStabilityBuckets,
  computeStreakDays,
  pruneStudyLog,
  scheduleFsrsLite,
  type FsrsCardState,
} from "./study-analytics";

describe("T058: scheduleFsrsLite", () => {
  it("schedules new cards across Again/Hard/Good/Easy deterministically", () => {
    const today = "2026-04-10";
    const again = scheduleFsrsLite(undefined, "again", today);
    expect(again.dueDate).toBe(today);
    expect(again.lapses).toBe(1);
    expect(again.reps).toBe(1);

    const hard = scheduleFsrsLite(undefined, "hard", today);
    expect(hard.dueDate).toBe("2026-04-11");
    expect(hard.stability).toBe(1);

    const good = scheduleFsrsLite(undefined, "good", today);
    expect(good.dueDate).toBe("2026-04-12");
    expect(good.stability).toBe(2);

    const easy = scheduleFsrsLite(undefined, "easy", today);
    expect(easy.dueDate).toBe("2026-04-14");
    expect(easy.stability).toBe(4);
  });

  it("grows stability on consecutive Good/Easy reviews and resets interval on Again", () => {
    const s1 = scheduleFsrsLite(undefined, "good", "2026-04-01");
    const s2 = scheduleFsrsLite(s1, "good", "2026-04-03");
    const s3 = scheduleFsrsLite(s2, "easy", "2026-04-07");
    expect(s3.stability).toBeGreaterThanOrEqual(7);
    expect(s3.reps).toBe(3);

    const lapsed = scheduleFsrsLite(s3, "again", "2026-04-20");
    expect(lapsed.dueDate).toBe("2026-04-20");
    expect(lapsed.lapses).toBe(1);
    expect(lapsed.stability).toBeLessThan(s3.stability);
  });
});

describe("T058: computeDailyActivityGrid & computeStreakDays", () => {
  it("builds a 12-week x 7-day grid with 5 semantic intensity levels (0..4)", () => {
    const log = {
      "2026-04-10": 12,
      "2026-04-09": 6,
      "2026-04-08": 3,
      "2026-04-07": 1,
    };
    const grid = computeDailyActivityGrid(log, 12, "2026-04-10");
    expect(grid).toHaveLength(12);
    expect(grid[0]).toHaveLength(7);
    const lastCol = grid[11];
    expect(lastCol[6]).toEqual({ date: "2026-04-10", count: 12, level: 4 });
    expect(lastCol[5]).toEqual({ date: "2026-04-09", count: 6, level: 3 });
    expect(lastCol[4]).toEqual({ date: "2026-04-08", count: 3, level: 2 });
    expect(lastCol[3]).toEqual({ date: "2026-04-07", count: 1, level: 1 });
    expect(lastCol[2].level).toBe(0);
  });

  it("computes consecutive streaks including yesterday grace window", () => {
    expect(
      computeStreakDays(
        { "2026-04-10": 2, "2026-04-09": 5, "2026-04-08": 1 },
        "2026-04-10"
      )
    ).toBe(3);

    expect(
      computeStreakDays(
        { "2026-04-09": 4, "2026-04-08": 2 },
        "2026-04-10"
      )
    ).toBe(2);

    expect(computeStreakDays({ "2026-04-07": 4 }, "2026-04-10")).toBe(0);
  });
});

describe("T058: computeStabilityBuckets & pruneStudyLog", () => {
  it("buckets cards into dueToday, learning, and stable", () => {
    const progress: Record<string, FsrsCardState> = {
      c1: {
        stability: 12,
        difficulty: 4,
        reps: 4,
        lapses: 0,
        dueDate: "2026-04-22",
        lastReviewedAt: "2026-04-10",
        lastRating: "easy",
      },
      c2: {
        stability: 2,
        difficulty: 5,
        reps: 1,
        lapses: 0,
        dueDate: "2026-04-10",
        lastReviewedAt: "2026-04-08",
        lastRating: "good",
      },
    };
    const buckets = computeStabilityBuckets(
      ["c1", "c2", "c3"],
      progress,
      "2026-04-10"
    );
    expect(buckets).toEqual({
      dueToday: 2, // c2 (due) + c3 (new)
      learning: 1, // c2
      stable: 1, // c1
      total: 3,
    });
  });

  it("prunes studyLog entries older than 180 days", () => {
    const pruned = pruneStudyLog(
      {
        "2025-01-01": 5,
        "2026-04-09": 3,
        "2026-04-10": 7,
      },
      180,
      "2026-04-10"
    );
    expect(pruned).toEqual({
      "2026-04-09": 3,
      "2026-04-10": 7,
    });
  });
});
