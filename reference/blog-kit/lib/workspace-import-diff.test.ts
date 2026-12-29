import { describe, expect, it } from "vitest";
import { createDefaultWorkspaceStateV3 } from "./workspace-state";
import type { CachedDocSummary } from "./doc-cache";
import {
  computeCacheQuotaUsage,
  computeWorkspaceImportDiff,
  DEFAULT_CACHE_SOFT_CAP_BYTES,
} from "./workspace-import-diff";

function makeCachedDoc(slug: string, pinned: boolean, sizeBytes = 4096): CachedDocSummary {
  return {
    slug,
    title: slug,
    description: "",
    trackId: "dsa",
    trackLabel: "DSA",
    subgroup: "Graphs",
    tags: ["graph"],
    readingTimeMin: 3,
    updatedAt: "2026-01-01T00:00:00.000Z",
    cachedAt: "2026-01-01T00:00:00.000Z",
    pinned,
    sizeBytes,
  };
}

describe("computeWorkspaceImportDiff", () => {
  it("computes exact counts of new bookmarks, updated notes, and pinned docs with zero warnings on valid v3 payload", () => {
    const current = createDefaultWorkspaceStateV3(1000);
    current.bookmarks = ["dsa/existing"];
    current.notes = {
      "dsa/unchanged": {
        scrollPct: 40,
        completed: false,
        lastVisitedAt: 1000,
        foldedHeadings: [],
        checklist: {},
      },
      "dsa/modified": {
        scrollPct: 20,
        completed: false,
        lastVisitedAt: 1000,
        foldedHeadings: [],
        checklist: {},
      },
    };

    const incoming = {
      version: 3,
      layoutPreset: "minimal",
      bookmarks: ["dsa/existing", "dsa/new-1", "tech/new-2"],
      notes: {
        "dsa/unchanged": {
          scrollPct: 40,
          completed: false,
          lastVisitedAt: 1000,
          foldedHeadings: [],
          checklist: {},
        },
        "dsa/modified": {
          scrollPct: 95,
          completed: true,
          lastVisitedAt: 2000,
          foldedHeadings: [],
          checklist: {},
        },
        "tech/brand-new": {
          scrollPct: 10,
          completed: false,
          lastVisitedAt: 2000,
          foldedHeadings: [],
          checklist: {},
        },
      },
      sm2Progress: {
        "dsa/modified": "2026-02-01",
      },
    };

    const cachedDocs = [
      makeCachedDoc("dsa/pinned-a", true),
      makeCachedDoc("dsa/unpinned-b", false),
      makeCachedDoc("tech/pinned-c", true),
    ];

    const res = computeWorkspaceImportDiff(
      JSON.stringify(incoming),
      current,
      cachedDocs
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.diff.newBookmarks).toBe(2);
    expect(res.diff.updatedNotes).toBe(2); // 1 modified + 1 brand-new
    expect(res.diff.newNotes).toBe(1);
    expect(res.diff.pinnedDocs).toBe(2);
    expect(res.diff.sm2Records).toBe(1);
    expect(res.diff.warnings).toHaveLength(0);
  });

  it("surfaces validation warnings for legacy v2 payloads, unknown fields, and invalid layoutPreset", () => {
    const current = createDefaultWorkspaceStateV3(1000);
    const raw = JSON.stringify({
      version: 2,
      layoutPreset: "ultra-wide-legacy",
      extraFoo: 123,
      bookmarks: ["dsa/a"],
    });

    const res = computeWorkspaceImportDiff(raw, current, []);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.diff.newBookmarks).toBe(1);
    expect(res.diff.warnings.length).toBeGreaterThanOrEqual(3);
    expect(res.diff.warnings.some((w) => w.includes("v2"))).toBe(true);
    expect(res.diff.warnings.some((w) => w.includes("extraFoo"))).toBe(true);
    expect(res.diff.warnings.some((w) => w.includes("layoutPreset"))).toBe(true);
  });

  it("rejects malformed JSON, non-object payloads, and unsupported versions", () => {
    const current = createDefaultWorkspaceStateV3(1000);

    expect(computeWorkspaceImportDiff("{broken", current).ok).toBe(false);
    expect(computeWorkspaceImportDiff("[]", current).ok).toBe(false);
    expect(computeWorkspaceImportDiff(JSON.stringify({ version: 99 }), current).ok).toBe(false);
  });
});

describe("computeCacheQuotaUsage", () => {
  it("computes KB, MB cap, percentage, and semantic severity thresholds", () => {
    const low = computeCacheQuotaUsage(512 * 1024, DEFAULT_CACHE_SOFT_CAP_BYTES);
    expect(low.usedKb).toBe(512);
    expect(low.capMb).toBe(5);
    expect(low.pct).toBe(10);
    expect(low.level).toBe("ok");

    const warn = computeCacheQuotaUsage(4 * 1024 * 1024, DEFAULT_CACHE_SOFT_CAP_BYTES);
    expect(warn.pct).toBe(80);
    expect(warn.level).toBe("warn");

    const danger = computeCacheQuotaUsage(6 * 1024 * 1024, DEFAULT_CACHE_SOFT_CAP_BYTES);
    expect(danger.pct).toBe(100);
    expect(danger.level).toBe("danger");
  });
});
