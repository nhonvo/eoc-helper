import { describe, expect, it } from "vitest";
import {
  getTablePrefsStorageKey,
  loadTablePrefs,
  normalizeVisibleColumns,
  parseTablePrefs,
  saveTablePrefs,
  selectAllColumns,
  TABLE_PREFS_VERSION,
} from "./table-column-prefs";

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    dump: map,
  };
}

describe("table-column-prefs", () => {
  const ALL_COLS = ["id", "project", "priority", "scope", "status", "spec"] as const;
  const DEFAULT_COLS = ["id", "project", "scope", "status"] as const;

  it("saves and reloads visibleCols + wrapText under studio_table_prefs_v1:<tableKey>", () => {
    const store = createMemoryStorage();
    const ok = saveTablePrefs(
      "spec-queue",
      { visibleCols: ["id", "scope", "status"], wrapText: true },
      store
    );
    expect(ok).toBe(true);
    expect(store.dump.has(getTablePrefsStorageKey("spec-queue"))).toBe(true);
    expect(getTablePrefsStorageKey("spec-queue")).toBe(
      "studio_table_prefs_v1:spec-queue"
    );

    const loaded = loadTablePrefs("spec-queue", ALL_COLS, DEFAULT_COLS, {}, store);
    expect(loaded).toEqual({
      visibleCols: ["id", "scope", "status"],
      wrapText: true,
      version: TABLE_PREFS_VERSION,
    });
  });

  it("filters out unknown/stale column IDs and preserves locked columns", () => {
    const raw = JSON.stringify({
      visibleCols: ["removed_col", "scope", "scope", "spec"],
      wrapText: false,
      version: 1,
    });

    const parsed = parseTablePrefs(raw, ALL_COLS, DEFAULT_COLS, {
      lockedColIds: ["id"],
    });
    expect(parsed.visibleCols).toEqual(["id", "scope", "spec"]);
    expect(parsed.wrapText).toBe(false);
  });

  it("guarantees at least 1 visible column and falls back safely on corrupt JSON", () => {
    const fromCorrupt = parseTablePrefs("{not-valid-json", ALL_COLS, DEFAULT_COLS);
    expect(fromCorrupt.visibleCols).toEqual([...DEFAULT_COLS]);
    expect(fromCorrupt.wrapText).toBe(false);

    const fromEmpty = normalizeVisibleColumns([], ALL_COLS, []);
    expect(fromEmpty).toEqual(["id"]);
  });

  it("selectAllColumns returns 100% of unique columns in order", () => {
    const selected = selectAllColumns([
      "id",
      "project",
      "priority",
      "project",
      "status",
    ]);
    expect(selected).toEqual(["id", "project", "priority", "status"]);
  });
});
