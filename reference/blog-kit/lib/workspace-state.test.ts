import { describe, expect, it } from "vitest";
import {
  addNoteHighlight,
  addRecentSearch,
  applyLayoutPreset,
  clampLeftWidth,
  createDefaultWorkspaceState,
  createDefaultWorkspaceStateV3,
  deriveLayoutPreset,
  exportWorkspaceJson,
  importWorkspaceJson,
  LEFT_WIDTH_DEFAULT,
  LEFT_WIDTH_MAX,
  LEFT_WIDTH_MIN,
  LEGACY_CMD_RECENT_KEY,
  LEGACY_FONT_SCALE_KEY,
  LEGACY_GRID_SIZE_KEY,
  LEGACY_PREFERRED_CODE_LANG_KEY,
  LEGACY_SCROLL_PREFIX,
  LEGACY_SM2_PROGRESS_KEY,
  LEGACY_SORT_MODE_KEY,
  LEGACY_THEME_MODE_KEY,
  LEGACY_THEME_PRESET_KEY,
  LEGACY_VIEW_MODE_KEY,
  loadWorkspaceState,
  loadWorkspaceStateV3,
  MAX_CHECKLIST_ENTRIES,
  MAX_FOLDED_HEADINGS,
  MAX_HIGHLIGHTS_PER_NOTE,
  MAX_NOTE_STATE_ENTRIES,
  MAX_RECENT_SEARCHES,
  mergeWorkspaceStates,
  parseWorkspaceState,
  parseWorkspaceStateV3,
  removeNoteHighlight,
  resetWorkspaceState,
  saveWorkspaceState,
  saveWorkspaceStateV3,
  type StorageLike,
  touchNoteWorkspaceState,
  WORKSPACE_STORAGE_KEY,
  WORKSPACE_STORAGE_KEY_V3,
} from "./workspace-state";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  const store: StorageLike & { dump: () => Record<string, string> } = {
    get length() {
      return map.size;
    },
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    dump: () => Object.fromEntries(map.entries()),
  };
  return store;
}

describe("T044: Unified Workspace State (nhonvo_workspace_state_v2)", () => {
  it("defaults to minimal preset with unpinned panels and default width", () => {
    const def = createDefaultWorkspaceState();
    expect(def).toEqual({
      version: 2,
      layoutPreset: "minimal",
      expandedPaths: [],
      leftPinned: false,
      leftWidth: LEFT_WIDTH_DEFAULT,
      rightPinned: false,
      rightTab: "toc",
      recentSearches: [],
    });
  });

  it("falls back safely to defaults on corrupt or non-object JSON", () => {
    expect(parseWorkspaceState("{corrupt json")).toEqual(
      createDefaultWorkspaceState()
    );
    expect(parseWorkspaceState("null")).toEqual(createDefaultWorkspaceState());
    expect(parseWorkspaceState("[1,2,3]")).toEqual(
      createDefaultWorkspaceState()
    );
    expect(parseWorkspaceState(undefined)).toEqual(
      createDefaultWorkspaceState()
    );
  });

  it("clamps leftWidth into 240–380 range and handles invalid numbers", () => {
    expect(clampLeftWidth(100)).toBe(LEFT_WIDTH_MIN);
    expect(clampLeftWidth(999)).toBe(LEFT_WIDTH_MAX);
    expect(clampLeftWidth(312.6)).toBe(313);
    expect(clampLeftWidth(Number.NaN)).toBe(LEFT_WIDTH_DEFAULT);
    expect(clampLeftWidth("not-a-number")).toBe(LEFT_WIDTH_DEFAULT);
  });

  it("applies minimal, reader, and workspace layout presets accurately", () => {
    const base = createDefaultWorkspaceState();
    const reader = applyLayoutPreset(base, "reader");
    expect(reader.layoutPreset).toBe("reader");
    expect(reader.leftPinned).toBe(false);
    expect(reader.rightPinned).toBe(true);

    const workspace = applyLayoutPreset(reader, "workspace");
    expect(workspace.layoutPreset).toBe("workspace");
    expect(workspace.leftPinned).toBe(true);
    expect(workspace.rightPinned).toBe(true);

    const minimal = applyLayoutPreset(workspace, "minimal");
    expect(minimal.layoutPreset).toBe("minimal");
    expect(minimal.leftPinned).toBe(false);
    expect(minimal.rightPinned).toBe(false);

    expect(deriveLayoutPreset(false, false)).toBe("minimal");
    expect(deriveLayoutPreset(false, true)).toBe("reader");
    expect(deriveLayoutPreset(true, false)).toBe("workspace");
    expect(deriveLayoutPreset(true, true)).toBe("workspace");
  });

  it("caps recentSearches at 6 items with case-insensitive deduplication", () => {
    let list: string[] = [];
    for (const term of [
      "mermaid",
      "system design",
      "#anthropic",
      "k8s",
      "rust",
      "nextjs",
      "postgres",
      "MERMAID",
    ]) {
      list = addRecentSearch(list, term);
    }
    expect(list).toHaveLength(MAX_RECENT_SEARCHES);
    expect(list[0]).toBe("MERMAID");
    expect(list.filter((x) => x.toLowerCase() === "mermaid")).toHaveLength(1);
    expect(list).not.toContain("system design");
  });

  it("persists and reloads expandedPaths, preset, pin, tab, and recentSearches", () => {
    const storage = createMemoryStorage();
    const state = {
      ...applyLayoutPreset(createDefaultWorkspaceState(), "workspace"),
      expandedPaths: ["00_Meta/03_Certifications", "01_DSA", "01_dsa"],
      leftWidth: 340,
      rightTab: "graph" as const,
      recentSearches: ["agentic workflows", "#anthropic"],
    };

    saveWorkspaceState(state, storage);
    expect(storage.getItem(WORKSPACE_STORAGE_KEY)).toBeTruthy();

    const reloaded = loadWorkspaceState(storage);
    expect(reloaded).toEqual({
      version: 2,
      layoutPreset: "workspace",
      expandedPaths: ["00_meta/03_certifications", "01_dsa"],
      leftPinned: true,
      leftWidth: 340,
      rightPinned: true,
      rightTab: "graph",
      recentSearches: ["agentic workflows", "#anthropic"],
    });
  });

  it("migrates legacy recent searches when v2 key is not yet set", () => {
    const storage = createMemoryStorage({
      [LEGACY_CMD_RECENT_KEY]: JSON.stringify(["graphql", "docker", "GraphQL"]),
    });
    const loaded = loadWorkspaceState(storage);
    expect(loaded.layoutPreset).toBe("minimal");
    expect(loaded.recentSearches).toEqual(["graphql", "docker"]);
  });
});

describe("T047: Unified Workspace State v3 (nhonvo_workspace_v3)", () => {
  it("migrates v2 + all legacy preference keys + top 100 nhonvo_scroll:* and prunes scroll keys", () => {
    const initial: Record<string, string> = {
      [WORKSPACE_STORAGE_KEY]: JSON.stringify({
        version: 2,
        layoutPreset: "workspace",
        expandedPaths: ["01_DSA"],
        leftPinned: true,
        leftWidth: 330,
        rightPinned: true,
        rightTab: "graph",
        recentSearches: ["postgres"],
      }),
      [LEGACY_THEME_PRESET_KEY]: "catppuccin",
      [LEGACY_THEME_MODE_KEY]: "dark",
      [LEGACY_FONT_SCALE_KEY]: "1.15",
      [LEGACY_PREFERRED_CODE_LANG_KEY]: "typescript",
      [LEGACY_VIEW_MODE_KEY]: "list",
      [LEGACY_GRID_SIZE_KEY]: "L",
      [LEGACY_SORT_MODE_KEY]: "shortest",
      [LEGACY_SM2_PROGRESS_KEY]: JSON.stringify({
        "dsa/trees": "good:2026-12-01",
      }),
    };

    // Seed 115 legacy scroll keys to verify cap at 100 + full pruning
    for (let i = 0; i < 115; i++) {
      initial[`${LEGACY_SCROLL_PREFIX}note-${i}`] = String(
        i === 0 ? 95 : (i % 89) + 1
      );
    }

    const storage = createMemoryStorage(initial);
    const v3 = loadWorkspaceStateV3(storage);

    expect(v3.version).toBe(3);
    expect(v3.layoutPreset).toBe("workspace");
    expect(v3.leftWidth).toBe(330);
    expect(v3.rightTab).toBe("graph");
    expect(v3.expandedPaths).toEqual(["01_dsa"]);
    expect(v3.recentSearches).toEqual(["postgres"]);
    expect(v3.themePreset).toBe("catppuccin");
    expect(v3.darkMode).toBe(true);
    expect(v3.fontScale).toBe(1.15);
    expect(v3.preferredCodeLang).toBe("typescript");
    expect(v3.viewMode).toBe("list");
    expect(v3.gridSize).toBe("L");
    expect(v3.sortMode).toBe("shortest");
    expect(v3.sm2Progress).toEqual({ "dsa/trees": "good:2026-12-01" });

    // Bounded at 100 notes; high-scroll note-0 is retained and marked completed
    expect(Object.keys(v3.notes)).toHaveLength(MAX_NOTE_STATE_ENTRIES);
    expect(v3.notes["note-0"]?.scrollPct).toBe(95);
    expect(v3.notes["note-0"]?.completed).toBe(true);

    // Persisted v3 key and pruned all legacy nhonvo_scroll:* keys
    expect(storage.getItem(WORKSPACE_STORAGE_KEY_V3)).toBeTruthy();
    const remainingScrollKeys = Object.keys(storage.dump()).filter((k) =>
      k.startsWith(LEGACY_SCROLL_PREFIX)
    );
    expect(remainingScrollKeys).toHaveLength(0);
  });

  it("enforces bounded 100-note LRU and prioritizes keeping notes with active checklists", () => {
    let state = createDefaultWorkspaceStateV3(1000);

    // Oldest note has an active checklist — must survive LRU eviction
    state = touchNoteWorkspaceState(
      state,
      "checklist-note",
      { scrollPct: 40, checklist: { "task-1": true } },
      100
    );

    // Add 105 regular notes with newer timestamps
    for (let i = 1; i <= 105; i++) {
      state = touchNoteWorkspaceState(
        state,
        `regular-${i}`,
        { scrollPct: i === 105 ? 92 : 25 },
        1000 + i
      );
    }

    expect(Object.keys(state.notes)).toHaveLength(MAX_NOTE_STATE_ENTRIES);
    expect(state.notes["checklist-note"]).toBeDefined();
    expect(state.notes["checklist-note"]?.checklist).toEqual({ "task-1": true });
    // Oldest regular notes were evicted
    expect(state.notes["regular-1"]).toBeUndefined();
    expect(state.notes["regular-6"]).toBeUndefined();
    // Newest regular note kept & auto-completed at scrollPct >= 90
    expect(state.notes["regular-105"]?.completed).toBe(true);
  });

  it("caps foldedHeadings at 40 and checklist entries at 100", () => {
    const manyHeadings = Array.from({ length: 60 }, (_, i) => `h-${i}`);
    const manyTasks: Record<string, boolean> = {};
    for (let i = 0; i < 130; i++) {
      manyTasks[`t-${i}`] = i % 2 === 0;
    }

    const next = touchNoteWorkspaceState(
      createDefaultWorkspaceStateV3(1),
      "big-note",
      { foldedHeadings: manyHeadings, checklist: manyTasks },
      5000
    );

    expect(next.notes["big-note"]?.foldedHeadings).toHaveLength(
      MAX_FOLDED_HEADINGS
    );
    expect(Object.keys(next.notes["big-note"]?.checklist ?? {})).toHaveLength(
      MAX_CHECKLIST_ENTRIES
    );
  });

  it("recovers from QuotaExceededError by evicting oldest 25% of non-checklist notes and retrying", () => {
    let state = createDefaultWorkspaceStateV3(1000);
    state.themePreset = "nord";
    state.darkMode = true;

    state = touchNoteWorkspaceState(
      state,
      "keep-checklist",
      { scrollPct: 30, checklist: { "c-1": true } },
      50
    );
    for (let i = 1; i <= 8; i++) {
      state = touchNoteWorkspaceState(
        state,
        `note-${i}`,
        { scrollPct: 20 },
        1000 + i
      );
    }

    const baseStore = createMemoryStorage();
    let v3Writes = 0;
    const quotaStore: StorageLike = {
      getItem: (k) => baseStore.getItem(k),
      removeItem: (k) => baseStore.removeItem?.(k),
      setItem: (k, v) => {
        if (k === WORKSPACE_STORAGE_KEY_V3) {
          v3Writes += 1;
          if (v3Writes === 1) {
            const err = new Error("QuotaExceededError");
            err.name = "QuotaExceededError";
            throw err;
          }
        }
        baseStore.setItem(k, v);
      },
    };

    const saved = saveWorkspaceStateV3(state, quotaStore, {
      dispatchEvent: false,
    });

    expect(v3Writes).toBe(2);
    // 25% of 8 non-checklist notes = 2 oldest evicted (note-1, note-2)
    expect(saved.notes["note-1"]).toBeUndefined();
    expect(saved.notes["note-2"]).toBeUndefined();
    expect(saved.notes["note-3"]).toBeDefined();
    expect(saved.notes["keep-checklist"]).toBeDefined();
    // Theme fast-path keys mirrored for layout.tsx zero-flash script
    expect(baseStore.getItem(LEGACY_THEME_PRESET_KEY)).toBe("nord");
    expect(baseStore.getItem(LEGACY_THEME_MODE_KEY)).toBe("dark");
  });

  it("merges cross-tab workspace states by lastVisitedAt without clobbering sibling tabs", () => {
    let tabA = createDefaultWorkspaceStateV3(2000);
    tabA.bookmarks = ["note-a"];
    tabA = touchNoteWorkspaceState(
      tabA,
      "shared-note",
      { scrollPct: 45, checklist: { "t-a": true } },
      2000
    );
    tabA = touchNoteWorkspaceState(tabA, "only-a", { scrollPct: 70 }, 2100);

    let tabB = createDefaultWorkspaceStateV3(2500);
    tabB.layoutPreset = "reader";
    tabB.bookmarks = ["note-b"];
    tabB = touchNoteWorkspaceState(
      tabB,
      "shared-note",
      { scrollPct: 80, checklist: { "t-b": true } },
      2400
    );
    tabB = touchNoteWorkspaceState(tabB, "only-b", { scrollPct: 35 }, 2500);

    const merged = mergeWorkspaceStates(tabA, tabB);

    expect(merged.layoutPreset).toBe("reader");
    expect(merged.notes["only-a"]?.scrollPct).toBe(70);
    expect(merged.notes["only-b"]?.scrollPct).toBe(35);
    expect(merged.notes["shared-note"]?.scrollPct).toBe(80);
    expect(merged.notes["shared-note"]?.checklist).toEqual({
      "t-a": true,
      "t-b": true,
    });
    expect(merged.bookmarks).toEqual(
      expect.arrayContaining(["note-a", "note-b"])
    );
  });

  it("validates exportWorkspaceJson, importWorkspaceJson (clamping + errors), and resetWorkspaceState", () => {
    const storage = createMemoryStorage();
    let state = createDefaultWorkspaceStateV3(5000);
    state.leftWidth = 350;
    state.fontScale = 1.2;
    state.viewMode = "compact";
    state = touchNoteWorkspaceState(state, "alpha", { scrollPct: 64 }, 5000);

    const exported = exportWorkspaceJson(state);
    const imported = importWorkspaceJson(exported, storage);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.leftWidth).toBe(350);
      expect(imported.state.fontScale).toBe(1.2);
      expect(imported.state.viewMode).toBe("compact");
      expect(imported.state.notes["alpha"]?.scrollPct).toBe(64);
    }

    // Clamps out-of-range values on import
    const clamped = importWorkspaceJson(
      JSON.stringify({
        version: 3,
        leftWidth: 999,
        fontScale: 5.0,
        ttsRate: 0.1,
        notes: { beta: { scrollPct: 250, lastVisitedAt: 10 } },
      }),
      storage
    );
    expect(clamped.ok).toBe(true);
    if (clamped.ok) {
      expect(clamped.state.leftWidth).toBe(LEFT_WIDTH_MAX);
      expect(clamped.state.fontScale).toBe(1.5);
      expect(clamped.state.ttsRate).toBe(0.8);
      expect(clamped.state.notes["beta"]?.scrollPct).toBe(100);
      expect(clamped.state.notes["beta"]?.completed).toBe(true);
    }

    // Rejects invalid JSON, arrays, and unsupported versions
    expect(importWorkspaceJson("{bad", storage).ok).toBe(false);
    expect(importWorkspaceJson("[]", storage).ok).toBe(false);
    expect(importWorkspaceJson(JSON.stringify({ version: 99 }), storage).ok).toBe(
      false
    );

    // Reset restores clean defaults
    const reset = resetWorkspaceState(storage);
    expect(reset.layoutPreset).toBe("workspace");
    expect(Object.keys(reset.notes)).toHaveLength(0);
    expect(loadWorkspaceStateV3(storage).notes).toEqual({});
  });

  it("persists private inline highlights bounded to 20 per note (T074)", () => {
    let state = createDefaultWorkspaceStateV3(1000);
    for (let i = 0; i < 25; i++) {
      state = addNoteHighlight(state, "01_dsa/sliding-window", `Key insight #${i}`, 2000 + i);
    }
    const list = state.highlights?.["01_dsa/sliding-window"] ?? [];
    expect(list).toHaveLength(MAX_HIGHLIGHTS_PER_NOTE);
    expect(list[0]?.text).toBe("Key insight #24");

    const removed = removeNoteHighlight(state, "01_dsa/sliding-window", list[0].id, 3000);
    expect(removed.highlights?.["01_dsa/sliding-window"]).toHaveLength(MAX_HIGHLIGHTS_PER_NOTE - 1);

    // Backwards-compatible when highlights field is absent in older v3 JSON
    const parsedLegacyV3 = parseWorkspaceStateV3(
      JSON.stringify({ version: 3, layoutPreset: "minimal", notes: {} })
    );
    expect(parsedLegacyV3.highlights).toEqual({});
  });
});
