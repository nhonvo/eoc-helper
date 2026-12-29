"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export const TABLE_PREFS_VERSION = 1 as const;
export const TABLE_PREFS_STORAGE_PREFIX = "studio_table_prefs_v1:";

export interface TableColumnPrefsPayload<T extends string = string> {
  visibleCols: T[];
  wrapText: boolean;
  version: typeof TABLE_PREFS_VERSION;
}

export interface TableColumnPrefsOptions<T extends string = string> {
  lockedColIds?: readonly T[];
  defaultWrapText?: boolean;
}

export function getTablePrefsStorageKey(tableKey: string): string {
  return `${TABLE_PREFS_STORAGE_PREFIX}${tableKey}`;
}

/**
 * Pure helper: returns a deduplicated array of all column IDs.
 */
export function selectAllColumns<T extends string>(
  allColIds: readonly T[]
): T[] {
  const seen = new Set<T>();
  const out: T[] = [];
  for (const id of allColIds) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Pure helper: validates and normalizes a list of column IDs against `allColIds`,
 * ensures `lockedColIds` are always present, and guarantees at least 1 column stays visible.
 */
export function normalizeVisibleColumns<T extends string>(
  candidate: unknown,
  allColIds: readonly T[],
  defaultColIds: readonly T[],
  lockedColIds: readonly T[] = []
): T[] {
  const allSet = new Set<T>(allColIds);
  const validLocked = lockedColIds.filter((id) => allSet.has(id));

  const pickValid = (list: readonly unknown[]): T[] => {
    const seen = new Set<T>();
    const out: T[] = [];
    for (const raw of list) {
      if (typeof raw !== "string") continue;
      const id = raw as T;
      if (allSet.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  };

  let cols = Array.isArray(candidate) ? pickValid(candidate) : [];
  if (cols.length === 0) {
    cols = pickValid(defaultColIds);
  }
  if (cols.length === 0 && allColIds.length > 0) {
    cols = [allColIds[0]];
  }

  for (let i = validLocked.length - 1; i >= 0; i--) {
    const lockedId = validLocked[i];
    if (!cols.includes(lockedId)) {
      cols = [lockedId, ...cols];
    }
  }

  return cols;
}

export function serializeTablePrefs<T extends string>(
  prefs: Pick<TableColumnPrefsPayload<T>, "visibleCols" | "wrapText">
): string {
  const payload: TableColumnPrefsPayload<T> = {
    visibleCols: prefs.visibleCols,
    wrapText: Boolean(prefs.wrapText),
    version: TABLE_PREFS_VERSION,
  };
  return JSON.stringify(payload);
}

export function parseTablePrefs<T extends string>(
  raw: string | null | undefined,
  allColIds: readonly T[],
  defaultColIds: readonly T[],
  options: TableColumnPrefsOptions<T> = {}
): TableColumnPrefsPayload<T> {
  const defaultWrap = Boolean(options.defaultWrapText);
  const fallback: TableColumnPrefsPayload<T> = {
    visibleCols: normalizeVisibleColumns(
      defaultColIds,
      allColIds,
      defaultColIds,
      options.lockedColIds
    ),
    wrapText: defaultWrap,
    version: TABLE_PREFS_VERSION,
  };

  if (!raw) return fallback;

  try {
    const parsed = JSON.parse(raw) as Partial<TableColumnPrefsPayload<T>> | null;
    if (!parsed || typeof parsed !== "object") return fallback;

    const visibleCols = normalizeVisibleColumns(
      parsed.visibleCols,
      allColIds,
      defaultColIds,
      options.lockedColIds
    );
    const wrapText =
      typeof parsed.wrapText === "boolean" ? parsed.wrapText : defaultWrap;

    return {
      visibleCols,
      wrapText,
      version: TABLE_PREFS_VERSION,
    };
  } catch {
    return fallback;
  }
}

export function loadTablePrefs<T extends string>(
  tableKey: string,
  allColIds: readonly T[],
  defaultColIds: readonly T[],
  options: TableColumnPrefsOptions<T> = {},
  storage?: Pick<Storage, "getItem"> | null
): TableColumnPrefsPayload<T> {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;

  if (!store) {
    return parseTablePrefs(null, allColIds, defaultColIds, options);
  }

  try {
    const raw = store.getItem(getTablePrefsStorageKey(tableKey));
    return parseTablePrefs(raw, allColIds, defaultColIds, options);
  } catch {
    return parseTablePrefs(null, allColIds, defaultColIds, options);
  }
}

export function saveTablePrefs<T extends string>(
  tableKey: string,
  prefs: Pick<TableColumnPrefsPayload<T>, "visibleCols" | "wrapText">,
  storage?: Pick<Storage, "setItem"> | null
): boolean {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;

  if (!store) return false;

  try {
    store.setItem(getTablePrefsStorageKey(tableKey), serializeTablePrefs(prefs));
    return true;
  } catch {
    return false;
  }
}

export function useTableColumnPrefs<T extends string>(
  tableKey: string,
  allColIds: readonly T[],
  defaultColIds: readonly T[],
  options: TableColumnPrefsOptions<T> = {}
) {
  const allKey = allColIds.join("\u0000");
  const defaultKey = defaultColIds.join("\u0000");
  const lockedKey = (options.lockedColIds ?? []).join("\u0000");
  const defaultWrapText = Boolean(options.defaultWrapText);

  const stableAllCols = useMemo(
    () => selectAllColumns(allColIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allKey]
  );
  const stableLockedCols = useMemo(
    () => (options.lockedColIds ? [...options.lockedColIds] : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lockedKey]
  );
  const stableDefaultCols = useMemo(
    () =>
      normalizeVisibleColumns(
        defaultColIds,
        stableAllCols,
        defaultColIds,
        stableLockedCols
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [defaultKey, stableAllCols, stableLockedCols]
  );

  const [prefs, setPrefs] = useState<TableColumnPrefsPayload<T>>(() => ({
    visibleCols: stableDefaultCols,
    wrapText: defaultWrapText,
    version: TABLE_PREFS_VERSION,
  }));

  // SSR-safe client hydration from localStorage
  useEffect(() => {
    const loaded = loadTablePrefs(tableKey, stableAllCols, stableDefaultCols, {
      lockedColIds: stableLockedCols,
      defaultWrapText,
    });
    setPrefs(loaded);
  }, [tableKey, stableAllCols, stableDefaultCols, stableLockedCols, defaultWrapText]);

  const updateAndSave = useCallback(
    (
      updater: (
        prev: TableColumnPrefsPayload<T>
      ) => Pick<TableColumnPrefsPayload<T>, "visibleCols" | "wrapText">
    ) => {
      setPrefs((prev) => {
        const nextRaw = updater(prev);
        const next: TableColumnPrefsPayload<T> = {
          visibleCols: normalizeVisibleColumns(
            nextRaw.visibleCols,
            stableAllCols,
            stableDefaultCols,
            stableLockedCols
          ),
          wrapText: Boolean(nextRaw.wrapText),
          version: TABLE_PREFS_VERSION,
        };
        saveTablePrefs(tableKey, next);
        return next;
      });
    },
    [tableKey, stableAllCols, stableDefaultCols, stableLockedCols]
  );

  const hasCol = useCallback(
    (id: T) => prefs.visibleCols.includes(id),
    [prefs.visibleCols]
  );

  const toggleCol = useCallback(
    (id: T) => {
      if (stableLockedCols.includes(id)) return;
      updateAndSave((prev) => {
        const exists = prev.visibleCols.includes(id);
        if (exists) {
          if (prev.visibleCols.length <= 1) return prev;
          return {
            visibleCols: prev.visibleCols.filter((c) => c !== id),
            wrapText: prev.wrapText,
          };
        }
        return {
          visibleCols: [...prev.visibleCols, id],
          wrapText: prev.wrapText,
        };
      });
    },
    [stableLockedCols, updateAndSave]
  );

  const selectAllCols = useCallback(() => {
    updateAndSave((prev) => ({
      visibleCols: selectAllColumns(stableAllCols),
      wrapText: prev.wrapText,
    }));
  }, [stableAllCols, updateAndSave]);

  const resetCols = useCallback(() => {
    updateAndSave((prev) => ({
      visibleCols: [...stableDefaultCols],
      wrapText: prev.wrapText,
    }));
  }, [stableDefaultCols, updateAndSave]);

  const setWrapText = useCallback(
    (nextWrap: boolean) => {
      updateAndSave((prev) => ({
        visibleCols: prev.visibleCols,
        wrapText: nextWrap,
      }));
    },
    [updateAndSave]
  );

  const toggleWrapText = useCallback(() => {
    updateAndSave((prev) => ({
      visibleCols: prev.visibleCols,
      wrapText: !prev.wrapText,
    }));
  }, [updateAndSave]);

  const allSelected = useMemo(
    () =>
      stableAllCols.length > 0 &&
      stableAllCols.every((id) => prefs.visibleCols.includes(id)),
    [stableAllCols, prefs.visibleCols]
  );

  return {
    visibleCols: prefs.visibleCols,
    hasCol,
    toggleCol,
    selectAllCols,
    resetCols,
    allSelected,
    wrapText: prefs.wrapText,
    setWrapText,
    toggleWrapText,
  };
}
