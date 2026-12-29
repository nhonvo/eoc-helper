import {
  MAX_NOTE_STATE_ENTRIES,
  sanitizeWorkspaceStateV3,
  type NoteWorkspaceEntry,
  type WorkspaceStateV3,
} from "./workspace-state";
import type { CachedDocSummary } from "./doc-cache";

export const DEFAULT_CACHE_SOFT_CAP_BYTES = 5 * 1024 * 1024; // 5 MB soft cap

export interface CacheQuotaUsage {
  usedBytes: number;
  usedKb: number;
  capBytes: number;
  capKb: number;
  capMb: number;
  pct: number;
  level: "ok" | "warn" | "danger";
}

export function computeCacheQuotaUsage(
  totalBytes: number,
  softCapBytes = DEFAULT_CACHE_SOFT_CAP_BYTES
): CacheQuotaUsage {
  const safeBytes = Math.max(0, Number.isFinite(totalBytes) ? totalBytes : 0);
  const safeCap = Math.max(
    1024,
    Number.isFinite(softCapBytes) ? softCapBytes : DEFAULT_CACHE_SOFT_CAP_BYTES
  );
  const usedKb = Math.round(safeBytes / 1024);
  const capKb = Math.round(safeCap / 1024);
  const capMb = Number((safeCap / (1024 * 1024)).toFixed(1));
  const rawPct = (safeBytes / safeCap) * 100;
  const pct = Math.min(100, Math.max(0, Math.round(rawPct)));
  const level: CacheQuotaUsage["level"] =
    pct >= 90 ? "danger" : pct >= 75 ? "warn" : "ok";

  return {
    usedBytes: safeBytes,
    usedKb,
    capBytes: safeCap,
    capKb,
    capMb,
    pct,
    level,
  };
}

export interface WorkspaceImportDiff {
  newBookmarks: number;
  updatedNotes: number;
  newNotes: number;
  pinnedDocs: number;
  sm2Records: number;
  warnings: string[];
}

export type WorkspaceImportDiffResult =
  | {
      ok: true;
      diff: WorkspaceImportDiff;
      rawJson: string;
      incomingState: WorkspaceStateV3;
    }
  | {
      ok: false;
      error: string;
    };

const KNOWN_WORKSPACE_KEYS = new Set([
  "version",
  "updatedAt",
  "layoutPreset",
  "expandedPaths",
  "leftPinned",
  "leftWidth",
  "rightPinned",
  "rightTab",
  "recentSearches",
  "themePreset",
  "darkMode",
  "fontScale",
  "wrapCode",
  "preferredCodeLang",
  "ttsRate",
  "viewMode",
  "gridSize",
  "sortMode",
  "bookmarks",
  "notes",
  "sm2Progress",
  "pinnedDocs",
]);

function noteEntriesEqual(a: NoteWorkspaceEntry, b: NoteWorkspaceEntry): boolean {
  if (
    a.scrollPct !== b.scrollPct ||
    a.completed !== b.completed ||
    a.lastVisitedAt !== b.lastVisitedAt
  ) {
    return false;
  }
  if (a.foldedHeadings.length !== b.foldedHeadings.length) return false;
  for (let i = 0; i < a.foldedHeadings.length; i += 1) {
    if (a.foldedHeadings[i] !== b.foldedHeadings[i]) return false;
  }
  const aKeys = Object.keys(a.checklist);
  const bKeys = Object.keys(b.checklist);
  if (aKeys.length !== bKeys.length) return false;
  for (const k of aKeys) {
    if (a.checklist[k] !== b.checklist[k]) return false;
  }
  return true;
}

/**
 * Pure dry-run analyzer for Workspace JSON backups before applying importWorkspaceJson().
 * Computes exact counts of New Bookmarks, Updated Notes, Pinned Docs, and Validation Warnings.
 */
export function computeWorkspaceImportDiff(
  rawJson: string,
  currentState: WorkspaceStateV3,
  currentCachedDocs: readonly CachedDocSummary[] = []
): WorkspaceImportDiffResult {
  if (!rawJson || typeof rawJson !== "string" || !rawJson.trim()) {
    return { ok: false, error: "Workspace backup JSON is empty." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "Invalid JSON syntax." };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Workspace backup must be a JSON object." };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== undefined && obj.version !== 2 && obj.version !== 3) {
    return {
      ok: false,
      error: `Unsupported workspace version: ${String(obj.version)}.`,
    };
  }

  const warnings: string[] = [];

  if (obj.version === 2) {
    warnings.push("Legacy v2 backup detected — will be upgraded to v3 format.");
  } else if (obj.version === undefined) {
    warnings.push("Missing schema version field — defaulting to v3 sanitization.");
  }

  const unknownKeys = Object.keys(obj).filter((k) => !KNOWN_WORKSPACE_KEYS.has(k));
  if (unknownKeys.length > 0) {
    warnings.push(
      `Ignored ${unknownKeys.length} unrecognized field${unknownKeys.length === 1 ? "" : "s"}: ${unknownKeys.slice(0, 3).join(", ")}${unknownKeys.length > 3 ? "…" : ""}.`
    );
  }

  if (
    obj.notes &&
    typeof obj.notes === "object" &&
    !Array.isArray(obj.notes) &&
    Object.keys(obj.notes as Record<string, unknown>).length > MAX_NOTE_STATE_ENTRIES
  ) {
    warnings.push(
      `Backup contains more than ${MAX_NOTE_STATE_ENTRIES} notes — oldest entries will be trimmed by LRU cap.`
    );
  }

  const sanitized = sanitizeWorkspaceStateV3({
    ...obj,
    updatedAt: Date.now(),
  });

  if (
    obj.layoutPreset !== undefined &&
    obj.layoutPreset !== sanitized.layoutPreset
  ) {
    warnings.push(
      `Invalid layoutPreset "${String(obj.layoutPreset)}" will fall back to "${sanitized.layoutPreset}".`
    );
  }

  const existingBookmarks = new Set(currentState.bookmarks);
  const newBookmarks = sanitized.bookmarks.filter(
    (slug) => !existingBookmarks.has(slug)
  ).length;

  let updatedNotes = 0;
  let newNotes = 0;
  for (const [slug, incomingEntry] of Object.entries(sanitized.notes)) {
    const existingEntry = currentState.notes[slug];
    if (!existingEntry) {
      updatedNotes += 1;
      newNotes += 1;
    } else if (!noteEntriesEqual(existingEntry, incomingEntry)) {
      updatedNotes += 1;
    }
  }

  const pinnedInCache = currentCachedDocs.filter((d) => d.pinned).length;
  const pinnedInPayload = Array.isArray(obj.pinnedDocs)
    ? obj.pinnedDocs.filter((x): x is string => typeof x === "string" && x.trim().length > 0).length
    : 0;
  const pinnedDocs = Math.max(pinnedInCache, pinnedInPayload);

  const sm2Records = Object.keys(sanitized.sm2Progress).length;

  if (
    sanitized.bookmarks.length === 0 &&
    Object.keys(sanitized.notes).length === 0 &&
    sm2Records === 0
  ) {
    warnings.push("Backup has 0 bookmarks, 0 notes, and 0 study records.");
  }

  return {
    ok: true,
    rawJson,
    incomingState: sanitized,
    diff: {
      newBookmarks,
      updatedNotes,
      newNotes,
      pinnedDocs,
      sm2Records,
      warnings,
    },
  };
}
