import {
  MAX_STUDY_LOG_DAYS,
  pruneStudyLog,
  type FsrsCardState,
  type FsrsRating,
  type StudyLogMap,
} from "@/lib/study-analytics";

export const WORKSPACE_STORAGE_KEY = "nhonvo_workspace_state_v2";
export const WORKSPACE_STORAGE_KEY_V3 = "nhonvo_workspace_v3";
export const WORKSPACE_CHANGE_EVENT = "nhonvo-workspace-change";

export const LEGACY_CMD_RECENT_KEY = "nhonvo_cmd_recent_v1";
export const LEGACY_THEME_PRESET_KEY = "nhonvo_blog_theme_preset";
export const LEGACY_THEME_MODE_KEY = "nhonvo_blog_theme";
export const LEGACY_FONT_SCALE_KEY = "nhonvo_blog_font_scale";
export const LEGACY_PREFERRED_CODE_LANG_KEY = "nhonvo_preferred_code_lang";
export const LEGACY_VIEW_MODE_KEY = "nhonvo_view_mode";
export const LEGACY_GRID_SIZE_KEY = "nhonvo_grid_size";
export const LEGACY_SORT_MODE_KEY = "nhonvo_sort_mode";
export const LEGACY_SM2_PROGRESS_KEY = "nhonvo_sm2_progress";
export const LEGACY_SCROLL_PREFIX = "nhonvo_scroll:";

export const LEFT_WIDTH_MIN = 240;
export const LEFT_WIDTH_MAX = 380;
export const LEFT_WIDTH_DEFAULT = 280;
export const MAX_RECENT_SEARCHES = 6;
export const MAX_NOTE_STATE_ENTRIES = 100;
export const MAX_FOLDED_HEADINGS = 40;
export const MAX_CHECKLIST_ENTRIES = 100;
export const MAX_HIGHLIGHTS_PER_NOTE = 20;
export const FONT_SCALE_MIN = 0.8;
export const FONT_SCALE_MAX = 1.5;
export const FONT_SCALE_DEFAULT = 1;
export const TTS_RATE_MIN = 0.8;
export const TTS_RATE_MAX = 1.6;
export const TTS_RATE_DEFAULT = 1.1;

export type LayoutPreset = "minimal" | "reader" | "workspace";
export type InspectorTab = "toc" | "tools" | "graph";
export type WorkspaceViewMode = "grid" | "list" | "compact";
export type WorkspaceGridSize = "S" | "M" | "L";
export type WorkspaceSortMode = "newest" | "oldest" | "az" | "shortest";

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
  key?: (index: number) => string | null;
  readonly length?: number;
}

export interface WorkspaceStateV2 {
  version: 2;
  layoutPreset: LayoutPreset;
  expandedPaths: string[];
  leftPinned: boolean;
  leftWidth: number;
  rightPinned: boolean;
  rightTab: InspectorTab;
  recentSearches: string[];
}

export interface NoteHighlight {
  id: string;
  text: string;
  createdAt: number;
}

export interface NoteWorkspaceEntry {
  scrollPct: number;
  completed: boolean;
  lastVisitedAt: number;
  foldedHeadings: string[];
  checklist: Record<string, boolean>;
}

export interface WorkspaceStateV3 {
  version: 3;
  updatedAt: number;
  layoutPreset: LayoutPreset;
  expandedPaths: string[];
  leftPinned: boolean;
  leftWidth: number;
  rightPinned: boolean;
  rightTab: InspectorTab;
  recentSearches: string[];
  themePreset: string;
  darkMode: boolean | null;
  fontScale: number;
  wrapCode: boolean;
  preferredCodeLang: string;
  ttsRate: number;
  viewMode: WorkspaceViewMode;
  gridSize: WorkspaceGridSize;
  sortMode: WorkspaceSortMode;
  bookmarks: string[];
  sm2Progress: Record<string, string>;
  studyLog: StudyLogMap;
  fsrsProgress: Record<string, FsrsCardState>;
  highlights?: Record<string, NoteHighlight[]>;
  notes: Record<string, NoteWorkspaceEntry>;
}

export const DEFAULT_WORKSPACE_STATE: WorkspaceStateV2 = {
  version: 2,
  layoutPreset: "minimal",
  expandedPaths: [],
  leftPinned: false,
  leftWidth: LEFT_WIDTH_DEFAULT,
  rightPinned: false,
  rightTab: "toc",
  recentSearches: [],
};

export function createDefaultWorkspaceState(): WorkspaceStateV2 {
  return {
    ...DEFAULT_WORKSPACE_STATE,
    expandedPaths: [],
    recentSearches: [],
  };
}

export function createDefaultWorkspaceStateV3(now = 0): WorkspaceStateV3 {
  return {
    version: 3,
    updatedAt: now,
    layoutPreset: "workspace",
    expandedPaths: [],
    leftPinned: true,
    leftWidth: LEFT_WIDTH_DEFAULT,
    rightPinned: false,
    rightTab: "toc",
    recentSearches: [],
    themePreset: "obsidian",
    darkMode: null,
    fontScale: FONT_SCALE_DEFAULT,
    wrapCode: false,
    preferredCodeLang: "",
    ttsRate: TTS_RATE_DEFAULT,
    viewMode: "compact",
    gridSize: "M",
    sortMode: "newest",
    bookmarks: [],
    sm2Progress: {},
    studyLog: {},
    fsrsProgress: {},
    highlights: {},
    notes: {},
  };
}

export function clampLeftWidth(width: unknown): number {
  const num = typeof width === "number" ? width : Number(width);
  if (!Number.isFinite(num)) return LEFT_WIDTH_DEFAULT;
  return Math.round(Math.min(LEFT_WIDTH_MAX, Math.max(LEFT_WIDTH_MIN, num)));
}

export function clampFontScale(scale: unknown): number {
  const num = typeof scale === "number" ? scale : Number(scale);
  if (!Number.isFinite(num)) return FONT_SCALE_DEFAULT;
  return (
    Math.round(Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, num)) * 100) /
    100
  );
}

export function clampTtsRate(rate: unknown): number {
  const num = typeof rate === "number" ? rate : Number(rate);
  if (!Number.isFinite(num)) return TTS_RATE_DEFAULT;
  return (
    Math.round(Math.min(TTS_RATE_MAX, Math.max(TTS_RATE_MIN, num)) * 100) / 100
  );
}

export function clampScrollPct(pct: unknown): number {
  const num = typeof pct === "number" ? pct : Number(pct);
  if (!Number.isFinite(num)) return 0;
  return Math.round(Math.min(100, Math.max(0, num)));
}

export function normalizeExpandedPaths(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const clean = item.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function normalizeRecentSearches(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    const raw =
      typeof item === "string"
        ? item
        : typeof item === "object" && item !== null && "query" in item
          ? String((item as { query?: unknown }).query ?? "")
          : "";
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= MAX_RECENT_SEARCHES) break;
  }
  return out;
}

export function addRecentSearch(current: string[], term: string): string[] {
  const clean = term.trim();
  if (!clean) return normalizeRecentSearches(current);
  return normalizeRecentSearches([clean, ...current]);
}

function isLayoutPreset(v: unknown): v is LayoutPreset {
  return v === "minimal" || v === "reader" || v === "workspace";
}

function isInspectorTab(v: unknown): v is InspectorTab {
  return v === "toc" || v === "tools" || v === "graph";
}

function isViewMode(v: unknown): v is WorkspaceViewMode {
  return v === "grid" || v === "list" || v === "compact";
}

function isGridSize(v: unknown): v is WorkspaceGridSize {
  return v === "S" || v === "M" || v === "L";
}

function isSortMode(v: unknown): v is WorkspaceSortMode {
  return v === "newest" || v === "oldest" || v === "az" || v === "shortest";
}

function normalizeStringList(input: unknown, maxLen: number): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const clean = item.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxLen) break;
  }
  return out;
}

function normalizeChecklist(input: unknown): Record<string, boolean> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const out: Record<string, boolean> = {};
  let count = 0;
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || typeof val !== "boolean") continue;
    out[cleanKey] = val;
    count += 1;
    if (count >= MAX_CHECKLIST_ENTRIES) break;
  }
  return out;
}

function normalizeSm2Progress(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || typeof val !== "string" || !val.trim()) continue;
    out[cleanKey] = val.trim();
  }
  return out;
}

function normalizeStudyLog(input: unknown): StudyLogMap {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const raw: StudyLogMap = {};
  for (const [date, val] of Object.entries(input as Record<string, unknown>)) {
    const num = typeof val === "number" ? val : Number(val);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(num) && num > 0) {
      raw[date] = Math.floor(num);
    }
  }
  return pruneStudyLog(raw, MAX_STUDY_LOG_DAYS);
}

function isFsrsRating(v: unknown): v is FsrsRating {
  return v === "again" || v === "hard" || v === "good" || v === "easy";
}

function normalizeFsrsProgress(input: unknown): Record<string, FsrsCardState> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const out: Record<string, FsrsCardState> = {};
  let count = 0;
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || !val || typeof val !== "object" || Array.isArray(val)) continue;
    const obj = val as Record<string, unknown>;
    const stability = Number(obj.stability);
    const difficulty = Number(obj.difficulty);
    const reps = Number(obj.reps);
    const lapses = Number(obj.lapses);
    const dueDate = typeof obj.dueDate === "string" ? obj.dueDate.trim() : "";
    const lastReviewedAt =
      typeof obj.lastReviewedAt === "string" ? obj.lastReviewedAt.trim() : "";
    if (
      !Number.isFinite(stability) ||
      !Number.isFinite(difficulty) ||
      !Number.isFinite(reps) ||
      !Number.isFinite(lapses) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(lastReviewedAt)
    ) {
      continue;
    }
    out[cleanKey] = {
      stability: Math.max(0.5, Number(stability.toFixed(2))),
      difficulty: Math.min(10, Math.max(1, Number(difficulty.toFixed(2)))),
      reps: Math.max(0, Math.floor(reps)),
      lapses: Math.max(0, Math.floor(lapses)),
      dueDate,
      lastReviewedAt,
      lastRating: isFsrsRating(obj.lastRating) ? obj.lastRating : "good",
    };
    count += 1;
    if (count >= 1000) break;
  }
  return out;
}

export function normalizeHighlights(
  input: unknown
): Record<string, NoteHighlight[]> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const out: Record<string, NoteHighlight[]> = {};
  for (const [slug, list] of Object.entries(input as Record<string, unknown>)) {
    const cleanSlug = slug.trim();
    if (!cleanSlug || !Array.isArray(list)) continue;
    const seen = new Set<string>();
    const normalized: NoteHighlight[] = [];
    for (const item of list) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const obj = item as Record<string, unknown>;
      const id = typeof obj.id === "string" ? obj.id.trim() : "";
      const text =
        typeof obj.text === "string"
          ? obj.text.replace(/\s+/g, " ").trim().slice(0, 600)
          : "";
      const rawCreated =
        typeof obj.createdAt === "number" ? obj.createdAt : Number(obj.createdAt);
      const createdAt =
        Number.isFinite(rawCreated) && rawCreated >= 0 ? Math.round(rawCreated) : 0;
      if (!id || !text || seen.has(id)) continue;
      seen.add(id);
      normalized.push({ id, text, createdAt });
      if (normalized.length >= MAX_HIGHLIGHTS_PER_NOTE) break;
    }
    if (normalized.length > 0) {
      out[cleanSlug] = normalized;
    }
  }
  return out;
}

export function addNoteHighlight(
  state: WorkspaceStateV3,
  slug: string,
  text: string,
  now = Date.now()
): WorkspaceStateV3 {
  const cleanSlug = slug.trim();
  const cleanText = text.replace(/\s+/g, " ").trim().slice(0, 600);
  if (!cleanSlug || !cleanText) return state;

  const existing = state.highlights?.[cleanSlug] ?? [];
  const filtered = existing.filter(
    (h) => h.text.toLowerCase() !== cleanText.toLowerCase()
  );
  const nextItem: NoteHighlight = {
    id: `hl-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    text: cleanText,
    createdAt: now,
  };
  const nextList = [nextItem, ...filtered].slice(0, MAX_HIGHLIGHTS_PER_NOTE);
  return {
    ...state,
    updatedAt: Math.max(state.updatedAt, now),
    highlights: {
      ...(state.highlights ?? {}),
      [cleanSlug]: nextList,
    },
  };
}

export function removeNoteHighlight(
  state: WorkspaceStateV3,
  slug: string,
  highlightId: string,
  now = Date.now()
): WorkspaceStateV3 {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return state;
  const existing = state.highlights?.[cleanSlug] ?? [];
  const nextList = existing.filter((h) => h.id !== highlightId);
  const nextHighlights = { ...(state.highlights ?? {}) };
  if (nextList.length === 0) {
    delete nextHighlights[cleanSlug];
  } else {
    nextHighlights[cleanSlug] = nextList;
  }
  return {
    ...state,
    updatedAt: Math.max(state.updatedAt, now),
    highlights: nextHighlights,
  };
}

export function normalizeNoteWorkspaceEntry(
  input: unknown,
  fallbackNow = 0
): NoteWorkspaceEntry {
  const obj =
    input && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  const scrollPct = clampScrollPct(obj.scrollPct);
  const completed =
    typeof obj.completed === "boolean"
      ? obj.completed || scrollPct >= 90
      : scrollPct >= 90;
  const rawVisited =
    typeof obj.lastVisitedAt === "number"
      ? obj.lastVisitedAt
      : Number(obj.lastVisitedAt);
  const lastVisitedAt =
    Number.isFinite(rawVisited) && rawVisited >= 0
      ? Math.round(rawVisited)
      : fallbackNow;

  return {
    scrollPct,
    completed,
    lastVisitedAt,
    foldedHeadings: normalizeStringList(obj.foldedHeadings, MAX_FOLDED_HEADINGS),
    checklist: normalizeChecklist(obj.checklist),
  };
}

function hasActiveChecklist(entry: NoteWorkspaceEntry): boolean {
  return Object.keys(entry.checklist).length > 0;
}

export function enforceNoteLru(
  notes: Record<string, NoteWorkspaceEntry>,
  maxEntries = MAX_NOTE_STATE_ENTRIES
): Record<string, NoteWorkspaceEntry> {
  const entries = Object.entries(notes);
  if (entries.length <= maxEntries) {
    const out: Record<string, NoteWorkspaceEntry> = {};
    for (const [slug, entry] of entries) {
      out[slug] = entry;
    }
    return out;
  }

  // Keep entries with active checklists prioritized; within each bucket keep newest lastVisitedAt
  const sorted = [...entries].sort((a, b) => {
    const aHasChecklist = hasActiveChecklist(a[1]) ? 1 : 0;
    const bHasChecklist = hasActiveChecklist(b[1]) ? 1 : 0;
    if (aHasChecklist !== bHasChecklist) return bHasChecklist - aHasChecklist;
    if (b[1].lastVisitedAt !== a[1].lastVisitedAt) {
      return b[1].lastVisitedAt - a[1].lastVisitedAt;
    }
    return a[0].localeCompare(b[0]);
  });

  const kept = sorted.slice(0, Math.max(0, maxEntries));
  const out: Record<string, NoteWorkspaceEntry> = {};
  for (const [slug, entry] of kept) {
    out[slug] = entry;
  }
  return out;
}

export function touchNoteWorkspaceState(
  state: WorkspaceStateV3,
  slug: string,
  patch: Partial<NoteWorkspaceEntry>,
  now = Date.now()
): WorkspaceStateV3 {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return state;

  const existing = state.notes[cleanSlug] ?? {
    scrollPct: 0,
    completed: false,
    lastVisitedAt: now,
    foldedHeadings: [],
    checklist: {},
  };

  const nextScrollPct =
    patch.scrollPct !== undefined
      ? clampScrollPct(patch.scrollPct)
      : existing.scrollPct;

  const nextCompleted =
    patch.completed !== undefined
      ? Boolean(patch.completed)
      : existing.completed || nextScrollPct >= 90;

  const nextFolded =
    patch.foldedHeadings !== undefined
      ? normalizeStringList(patch.foldedHeadings, MAX_FOLDED_HEADINGS)
      : existing.foldedHeadings;

  const nextChecklist =
    patch.checklist !== undefined
      ? normalizeChecklist(patch.checklist)
      : existing.checklist;

  const nextVisited =
    patch.lastVisitedAt !== undefined && Number.isFinite(patch.lastVisitedAt)
      ? Math.round(patch.lastVisitedAt)
      : now;

  const nextNotes = enforceNoteLru(
    {
      ...state.notes,
      [cleanSlug]: {
        scrollPct: nextScrollPct,
        completed: nextCompleted,
        lastVisitedAt: nextVisited,
        foldedHeadings: nextFolded,
        checklist: nextChecklist,
      },
    },
    MAX_NOTE_STATE_ENTRIES
  );

  return {
    ...state,
    updatedAt: Math.max(state.updatedAt, now),
    notes: nextNotes,
  };
}

export function applyLayoutPreset<
  T extends Pick<WorkspaceStateV2, "layoutPreset" | "leftPinned" | "rightPinned">,
>(state: T, preset: LayoutPreset): T {
  if (preset === "minimal") {
    return {
      ...state,
      layoutPreset: "minimal",
      leftPinned: false,
      rightPinned: false,
    };
  }
  if (preset === "reader") {
    return {
      ...state,
      layoutPreset: "reader",
      leftPinned: false,
      rightPinned: true,
    };
  }
  return {
    ...state,
    layoutPreset: "workspace",
    leftPinned: true,
    rightPinned: true,
  };
}

export function deriveLayoutPreset(
  leftPinned: boolean,
  rightPinned: boolean
): LayoutPreset {
  if (leftPinned) return "workspace";
  if (rightPinned) return "reader";
  return "minimal";
}

export function parseWorkspaceState(
  raw: string | null | undefined
): WorkspaceStateV2 {
  if (!raw || typeof raw !== "string") return createDefaultWorkspaceState();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return createDefaultWorkspaceState();
    }
    const obj = parsed as Record<string, unknown>;
    const preset: LayoutPreset = isLayoutPreset(obj.layoutPreset)
      ? obj.layoutPreset
      : "minimal";
    const leftPinned =
      typeof obj.leftPinned === "boolean"
        ? obj.leftPinned
        : preset === "workspace";
    const rightPinned =
      typeof obj.rightPinned === "boolean"
        ? obj.rightPinned
        : preset === "reader" || preset === "workspace";
    const rightTab: InspectorTab = isInspectorTab(obj.rightTab)
      ? obj.rightTab
      : "toc";

    return {
      version: 2,
      layoutPreset: preset,
      expandedPaths: normalizeExpandedPaths(obj.expandedPaths),
      leftPinned,
      leftWidth: clampLeftWidth(obj.leftWidth),
      rightPinned,
      rightTab,
      recentSearches: normalizeRecentSearches(obj.recentSearches),
    };
  } catch {
    return createDefaultWorkspaceState();
  }
}

export function sanitizeWorkspaceStateV3(
  input: Partial<WorkspaceStateV3> | Record<string, unknown>
): WorkspaceStateV3 {
  const obj = input as Record<string, unknown>;
  const preset: LayoutPreset = isLayoutPreset(obj.layoutPreset)
    ? obj.layoutPreset
    : "minimal";
  const leftPinned =
    typeof obj.leftPinned === "boolean"
      ? obj.leftPinned
      : preset === "workspace";
  const rightPinned =
    typeof obj.rightPinned === "boolean"
      ? obj.rightPinned
      : preset === "reader" || preset === "workspace";
  const rightTab: InspectorTab = isInspectorTab(obj.rightTab)
    ? obj.rightTab
    : "toc";

  const rawUpdatedAt =
    typeof obj.updatedAt === "number" ? obj.updatedAt : Number(obj.updatedAt);
  const updatedAt =
    Number.isFinite(rawUpdatedAt) && rawUpdatedAt >= 0
      ? Math.round(rawUpdatedAt)
      : 0;

  const rawNotes =
    obj.notes && typeof obj.notes === "object" && !Array.isArray(obj.notes)
      ? (obj.notes as Record<string, unknown>)
      : {};
  const normalizedNotes: Record<string, NoteWorkspaceEntry> = {};
  for (const [slug, entry] of Object.entries(rawNotes)) {
    const cleanSlug = slug.trim();
    if (!cleanSlug) continue;
    normalizedNotes[cleanSlug] = normalizeNoteWorkspaceEntry(entry, updatedAt);
  }

  return {
    version: 3,
    updatedAt,
    layoutPreset: preset,
    expandedPaths: normalizeExpandedPaths(obj.expandedPaths),
    leftPinned,
    leftWidth: clampLeftWidth(obj.leftWidth),
    rightPinned,
    rightTab,
    recentSearches: normalizeRecentSearches(obj.recentSearches),
    themePreset:
      typeof obj.themePreset === "string" && obj.themePreset.trim()
        ? obj.themePreset.trim()
        : "obsidian",
    darkMode: typeof obj.darkMode === "boolean" ? obj.darkMode : null,
    fontScale: clampFontScale(obj.fontScale),
    wrapCode: Boolean(obj.wrapCode),
    preferredCodeLang:
      typeof obj.preferredCodeLang === "string"
        ? obj.preferredCodeLang.trim().slice(0, 40)
        : "",
    ttsRate: clampTtsRate(obj.ttsRate),
    viewMode: isViewMode(obj.viewMode) ? obj.viewMode : "compact",
    gridSize: isGridSize(obj.gridSize) ? obj.gridSize : "M",
    sortMode: isSortMode(obj.sortMode) ? obj.sortMode : "newest",
    bookmarks: normalizeStringList(obj.bookmarks, 500),
    sm2Progress: normalizeSm2Progress(obj.sm2Progress),
    studyLog: normalizeStudyLog(obj.studyLog),
    fsrsProgress: normalizeFsrsProgress(obj.fsrsProgress),
    highlights: normalizeHighlights(obj.highlights),
    notes: enforceNoteLru(normalizedNotes, MAX_NOTE_STATE_ENTRIES),
  };
}

export function parseWorkspaceStateV3(
  raw: string | null | undefined
): WorkspaceStateV3 {
  if (!raw || typeof raw !== "string") return createDefaultWorkspaceStateV3();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return createDefaultWorkspaceStateV3();
    }
    return sanitizeWorkspaceStateV3(parsed as Record<string, unknown>);
  } catch {
    return createDefaultWorkspaceStateV3();
  }
}

function collectStorageKeys(storage: StorageLike): string[] {
  const keys: string[] = [];
  if (typeof storage.length === "number" && typeof storage.key === "function") {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (typeof k === "string") keys.push(k);
    }
    return keys;
  }
  return Object.keys(storage);
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; code?: number; message?: string };
  if (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED"
  ) {
    return true;
  }
  if (e.code === 22 || e.code === 1014) return true;
  if (typeof e.message === "string" && /quota/i.test(e.message)) return true;
  return false;
}

function evictOldestNonChecklistQuarter(
  notes: Record<string, NoteWorkspaceEntry>
): { nextNotes: Record<string, NoteWorkspaceEntry>; evictedCount: number } {
  const entries = Object.entries(notes);
  const nonChecklist = entries
    .filter(([, entry]) => !hasActiveChecklist(entry))
    .sort((a, b) => a[1].lastVisitedAt - b[1].lastVisitedAt);

  if (nonChecklist.length === 0) {
    return { nextNotes: notes, evictedCount: 0 };
  }

  const dropCount = Math.max(1, Math.ceil(nonChecklist.length * 0.25));
  const dropSet = new Set(nonChecklist.slice(0, dropCount).map(([slug]) => slug));

  const nextNotes: Record<string, NoteWorkspaceEntry> = {};
  for (const [slug, entry] of entries) {
    if (!dropSet.has(slug)) {
      nextNotes[slug] = entry;
    }
  }
  return { nextNotes, evictedCount: dropSet.size };
}

function mirrorThemeKeys(state: WorkspaceStateV3, storage: StorageLike): void {
  try {
    if (state.themePreset) {
      storage.setItem(LEGACY_THEME_PRESET_KEY, state.themePreset);
    }
    if (state.darkMode === true) {
      storage.setItem(LEGACY_THEME_MODE_KEY, "dark");
    } else if (state.darkMode === false) {
      storage.setItem(LEGACY_THEME_MODE_KEY, "light");
    }
  } catch {
    // Ignore mirror write failures
  }
}

export function saveWorkspaceStateV3(
  state: WorkspaceStateV3,
  storage?: StorageLike,
  options?: { dispatchEvent?: boolean }
): WorkspaceStateV3 {
  const store =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  let candidate = sanitizeWorkspaceStateV3({
    ...state,
    updatedAt: state.updatedAt > 0 ? state.updatedAt : Date.now(),
  });

  if (!store) return candidate;

  let saved = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      store.setItem(WORKSPACE_STORAGE_KEY_V3, JSON.stringify(candidate));
      saved = true;
      break;
    } catch (err) {
      if (!isQuotaExceededError(err)) break;
      const { nextNotes, evictedCount } = evictOldestNonChecklistQuarter(
        candidate.notes
      );
      if (evictedCount === 0) break;
      candidate = { ...candidate, notes: nextNotes };
    }
  }

  if (saved) {
    mirrorThemeKeys(candidate, store);
    if (
      options?.dispatchEvent !== false &&
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function"
    ) {
      const detail = candidate;
      const emit = () =>
        window.dispatchEvent(
          new CustomEvent<WorkspaceStateV3>(WORKSPACE_CHANGE_EVENT, {
            detail,
          })
        );
      if (typeof queueMicrotask === "function") {
        queueMicrotask(emit);
      } else {
        setTimeout(emit, 0);
      }
    }
  }

  return candidate;
}

export function migrateLegacyStorageToV3(
  storage: StorageLike,
  now = Date.now()
): { state: WorkspaceStateV3; migrated: boolean } {
  const base = createDefaultWorkspaceStateV3(now);
  let migrated = false;

  // 1. v2 workspace state
  const rawV2 = storage.getItem(WORKSPACE_STORAGE_KEY);
  if (rawV2) {
    const v2 = parseWorkspaceState(rawV2);
    base.layoutPreset = v2.layoutPreset;
    base.expandedPaths = v2.expandedPaths;
    base.leftPinned = v2.leftPinned;
    base.leftWidth = v2.leftWidth;
    base.rightPinned = v2.rightPinned;
    base.rightTab = v2.rightTab;
    base.recentSearches = v2.recentSearches;
    migrated = true;
  }

  // 2. Legacy recent searches (if v2 didn't already have them)
  if (base.recentSearches.length === 0) {
    const legacyRecent = storage.getItem(LEGACY_CMD_RECENT_KEY);
    if (legacyRecent) {
      try {
        base.recentSearches = normalizeRecentSearches(JSON.parse(legacyRecent));
        migrated = true;
      } catch {}
    }
  }

  // 3. Theme preset & dark mode
  const themePreset = storage.getItem(LEGACY_THEME_PRESET_KEY);
  if (themePreset && themePreset.trim()) {
    base.themePreset = themePreset.trim();
    migrated = true;
  }
  const themeMode = storage.getItem(LEGACY_THEME_MODE_KEY);
  if (themeMode === "dark") {
    base.darkMode = true;
    migrated = true;
  } else if (themeMode === "light") {
    base.darkMode = false;
    migrated = true;
  }

  // 4. Reader preferences
  const fontScale = storage.getItem(LEGACY_FONT_SCALE_KEY);
  if (fontScale !== null) {
    base.fontScale = clampFontScale(fontScale);
    migrated = true;
  }
  const prefLang = storage.getItem(LEGACY_PREFERRED_CODE_LANG_KEY);
  if (prefLang && prefLang.trim()) {
    base.preferredCodeLang = prefLang.trim();
    migrated = true;
  }

  // 5. Collection view preferences
  const viewMode = storage.getItem(LEGACY_VIEW_MODE_KEY);
  if (isViewMode(viewMode)) {
    base.viewMode = viewMode;
    migrated = true;
  }
  const gridSize = storage.getItem(LEGACY_GRID_SIZE_KEY);
  if (isGridSize(gridSize)) {
    base.gridSize = gridSize;
    migrated = true;
  }
  const sortMode = storage.getItem(LEGACY_SORT_MODE_KEY);
  if (isSortMode(sortMode)) {
    base.sortMode = sortMode;
    migrated = true;
  }

  // 6. SM-2 study progress
  const rawSm2 = storage.getItem(LEGACY_SM2_PROGRESS_KEY);
  if (rawSm2) {
    try {
      base.sm2Progress = normalizeSm2Progress(JSON.parse(rawSm2));
      migrated = true;
    } catch {}
  }

  // 7. Legacy nhonvo_scroll:* keys (import top 100, prune all migrated scroll keys)
  const scrollKeys = collectStorageKeys(storage).filter((k) =>
    k.startsWith(LEGACY_SCROLL_PREFIX)
  );
  if (scrollKeys.length > 0) {
    const scrollEntries: Array<{ slug: string; pct: number; order: number }> = [];
    scrollKeys.forEach((fullKey, index) => {
      const slug = fullKey.slice(LEGACY_SCROLL_PREFIX.length).trim();
      if (!slug) return;
      const pct = clampScrollPct(storage.getItem(fullKey));
      scrollEntries.push({ slug, pct, order: index });
    });

    // Prioritize higher scroll progress when capping legacy scroll keys to 100
    scrollEntries.sort((a, b) => b.pct - a.pct || a.order - b.order);
    const topScrolls = scrollEntries.slice(0, MAX_NOTE_STATE_ENTRIES);
    topScrolls.forEach((item, idx) => {
      base.notes[item.slug] = {
        scrollPct: item.pct,
        completed: item.pct >= 90,
        lastVisitedAt: Math.max(1, now - idx),
        foldedHeadings: [],
        checklist: {},
      };
    });

    // Prune legacy nhonvo_scroll:* keys to reclaim localStorage quota
    if (typeof storage.removeItem === "function") {
      for (const fullKey of scrollKeys) {
        try {
          storage.removeItem(fullKey);
        } catch {}
      }
    }
    migrated = true;
  }

  return { state: sanitizeWorkspaceStateV3(base), migrated };
}

export function loadWorkspaceStateV3(storage?: StorageLike): WorkspaceStateV3 {
  const store =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!store) return createDefaultWorkspaceStateV3();
  try {
    const rawV3 = store.getItem(WORKSPACE_STORAGE_KEY_V3);
    if (rawV3) {
      return parseWorkspaceStateV3(rawV3);
    }
    const { state, migrated } = migrateLegacyStorageToV3(store);
    if (migrated) {
      return saveWorkspaceStateV3(state, store, { dispatchEvent: false });
    }
    return createDefaultWorkspaceStateV3();
  } catch {
    return createDefaultWorkspaceStateV3();
  }
}

export function patchWorkspaceStateV3(
  updater: (prev: WorkspaceStateV3) => WorkspaceStateV3,
  storage?: StorageLike
): WorkspaceStateV3 {
  const current = loadWorkspaceStateV3(storage);
  const next = updater(current);
  return saveWorkspaceStateV3(
    {
      ...next,
      updatedAt: Date.now(),
    },
    storage
  );
}

export function mergeWorkspaceStates(
  local: WorkspaceStateV3,
  incoming: WorkspaceStateV3
): WorkspaceStateV3 {
  const incomingWins = incoming.updatedAt >= local.updatedAt;
  const primary = incomingWins ? incoming : local;
  const secondary = incomingWins ? local : incoming;

  // Merge per-note entries by lastVisitedAt without clobbering sibling tabs
  const mergedNotes: Record<string, NoteWorkspaceEntry> = {};
  const allSlugs = new Set([
    ...Object.keys(local.notes),
    ...Object.keys(incoming.notes),
  ]);
  for (const slug of allSlugs) {
    const a = local.notes[slug];
    const b = incoming.notes[slug];
    if (a && !b) {
      mergedNotes[slug] = a;
    } else if (!a && b) {
      mergedNotes[slug] = b;
    } else if (a && b) {
      const winner = b.lastVisitedAt >= a.lastVisitedAt ? b : a;
      const loser = winner === b ? a : b;
      mergedNotes[slug] = {
        scrollPct: winner.scrollPct,
        completed: a.completed || b.completed || winner.scrollPct >= 90,
        lastVisitedAt: Math.max(a.lastVisitedAt, b.lastVisitedAt),
        foldedHeadings: winner.foldedHeadings,
        checklist: normalizeChecklist({
          ...loser.checklist,
          ...winner.checklist,
        }),
      };
    }
  }

  return sanitizeWorkspaceStateV3({
    ...primary,
    updatedAt: Math.max(local.updatedAt, incoming.updatedAt),
    bookmarks: normalizeStringList(
      [...primary.bookmarks, ...secondary.bookmarks],
      500
    ),
    sm2Progress: {
      ...secondary.sm2Progress,
      ...primary.sm2Progress,
    },
    studyLog: (() => {
      const merged: StudyLogMap = { ...(secondary.studyLog ?? {}) };
      for (const [date, count] of Object.entries(primary.studyLog ?? {})) {
        merged[date] = Math.max(merged[date] ?? 0, count);
      }
      return merged;
    })(),
    fsrsProgress: {
      ...(secondary.fsrsProgress ?? {}),
      ...(primary.fsrsProgress ?? {}),
    },
    highlights: (() => {
      const merged: Record<string, NoteHighlight[]> = {};
      const slugs = new Set([
        ...Object.keys(secondary.highlights ?? {}),
        ...Object.keys(primary.highlights ?? {}),
      ]);
      for (const slug of slugs) {
        const combined = [
          ...(primary.highlights?.[slug] ?? []),
          ...(secondary.highlights?.[slug] ?? []),
        ];
        const seen = new Set<string>();
        const deduped: NoteHighlight[] = [];
        for (const h of combined) {
          const key = h.text.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          deduped.push(h);
          if (deduped.length >= MAX_HIGHLIGHTS_PER_NOTE) break;
        }
        if (deduped.length > 0) merged[slug] = deduped;
      }
      return merged;
    })(),
    notes: enforceNoteLru(mergedNotes, MAX_NOTE_STATE_ENTRIES),
  });
}

export function subscribeWorkspaceState(
  onChange: (next: WorkspaceStateV3) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== WORKSPACE_STORAGE_KEY_V3) return;
    const incoming = e.newValue
      ? parseWorkspaceStateV3(e.newValue)
      : loadWorkspaceStateV3();
    onChange(incoming);
  };

  const onLocalChange = (e: Event) => {
    const detail = (e as CustomEvent<WorkspaceStateV3>).detail;
    if (detail && typeof detail === "object") {
      onChange(sanitizeWorkspaceStateV3(detail));
    } else {
      onChange(loadWorkspaceStateV3());
    }
  };

  window.addEventListener("storage", onStorage);
  window.addEventListener(WORKSPACE_CHANGE_EVENT, onLocalChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(WORKSPACE_CHANGE_EVENT, onLocalChange);
  };
}

export function exportWorkspaceJson(state: WorkspaceStateV3): string {
  return JSON.stringify(sanitizeWorkspaceStateV3(state), null, 2);
}

export function importWorkspaceJson(
  raw: string,
  storage?: StorageLike
): { ok: true; state: WorkspaceStateV3 } | { ok: false; error: string } {
  if (!raw || typeof raw !== "string") {
    return { ok: false, error: "Workspace backup JSON is empty." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Invalid JSON syntax." };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Workspace backup must be a JSON object." };
  }
  const obj = parsed as Record<string, unknown>;
  if (
    obj.version !== undefined &&
    obj.version !== 2 &&
    obj.version !== 3
  ) {
    return {
      ok: false,
      error: `Unsupported workspace version: ${String(obj.version)}.`,
    };
  }

  const sanitized = sanitizeWorkspaceStateV3({
    ...obj,
    updatedAt: Date.now(),
  });
  const saved = saveWorkspaceStateV3(sanitized, storage);
  return { ok: true, state: saved };
}

export function resetWorkspaceState(storage?: StorageLike): WorkspaceStateV3 {
  const fresh = createDefaultWorkspaceStateV3(Date.now());
  return saveWorkspaceStateV3(fresh, storage);
}

// ---------------------------------------------------------------------------
// Backwards-compatible v2 API (preserved for existing callers & v2 unit tests)
// ---------------------------------------------------------------------------

export function loadWorkspaceState(
  storage?: Pick<Storage, "getItem">
): WorkspaceStateV2 {
  const store =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!store) return createDefaultWorkspaceState();
  try {
    const rawV3 = store.getItem(WORKSPACE_STORAGE_KEY_V3);
    if (rawV3) {
      const v3 = parseWorkspaceStateV3(rawV3);
      return {
        version: 2,
        layoutPreset: v3.layoutPreset,
        expandedPaths: v3.expandedPaths,
        leftPinned: v3.leftPinned,
        leftWidth: v3.leftWidth,
        rightPinned: v3.rightPinned,
        rightTab: v3.rightTab,
        recentSearches: v3.recentSearches,
      };
    }
    const raw = store.getItem(WORKSPACE_STORAGE_KEY);
    if (raw) {
      return parseWorkspaceState(raw);
    }
    const legacyRaw = store.getItem(LEGACY_CMD_RECENT_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw) as unknown;
      return {
        ...createDefaultWorkspaceState(),
        recentSearches: normalizeRecentSearches(legacyParsed),
      };
    }
  } catch {
    return createDefaultWorkspaceState();
  }
  return createDefaultWorkspaceState();
}

export function saveWorkspaceState(
  state: WorkspaceStateV2,
  storage?: Pick<Storage, "setItem">
): void {
  const store =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!store) return;
  try {
    const sanitized: WorkspaceStateV2 = {
      version: 2,
      layoutPreset: isLayoutPreset(state.layoutPreset)
        ? state.layoutPreset
        : "minimal",
      expandedPaths: normalizeExpandedPaths(state.expandedPaths),
      leftPinned: Boolean(state.leftPinned),
      leftWidth: clampLeftWidth(state.leftWidth),
      rightPinned: Boolean(state.rightPinned),
      rightTab: isInspectorTab(state.rightTab) ? state.rightTab : "toc",
      recentSearches: normalizeRecentSearches(state.recentSearches),
    };
    store.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
