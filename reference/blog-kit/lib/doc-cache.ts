/**
 * Client-side Offline & Old-Doc Cache (localStorage LRU, up to 60 full notes).
 * Automatically caches every opened document so users can browse, pin, and
 * read older notes instantly even when offline on mobile/tablet.
 */
import type { NoteDetail, NoteHeading } from "@/types/blog";

export interface CachedDocRecord {
  slug: string;
  title: string;
  description: string;
  trackId: string;
  trackLabel: string;
  subgroup: string;
  tags: string[];
  readingTimeMin: number;
  updatedAt: string;
  html: string;
  headings: NoteHeading[];
  backlinks: Array<{ slug: string; title: string; trackLabel: string }>;
  prevNote: { slug: string; title: string } | null;
  nextNote: { slug: string; title: string } | null;
  cachedAt: string;
  pinned: boolean;
  sizeBytes: number;
}

const INDEX_KEY = "nhonvo_blog_cache_index_v1";
const DOC_PREFIX = "nhonvo_blog_doc_v1:";
const MAX_CACHED_DOCS = 60;

export type CachedDocSummary = Omit<CachedDocRecord, "html" | "headings" | "backlinks" | "prevNote" | "nextNote">;

function safeReadIndex(): CachedDocSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CachedDocSummary[]) : [];
  } catch {
    return [];
  }
}

function safeWriteIndex(items: CachedDocSummary[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function listCachedDocs(): CachedDocSummary[] {
  return safeReadIndex().sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.cachedAt).getTime() - new Date(a.cachedAt).getTime();
  });
}

export function getCachedDoc(slug: string): CachedDocRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${DOC_PREFIX}${slug}`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedDocRecord;
  } catch {
    return null;
  }
}

export function saveDocToCache(note: NoteDetail, preservePin = true): CachedDocRecord | null {
  if (typeof window === "undefined") return null;
  const existing = getCachedDoc(note.slug);
  const pinned = preservePin ? Boolean(existing?.pinned) : false;

  const payload: CachedDocRecord = {
    slug: note.slug,
    title: note.title,
    description: note.description,
    trackId: note.trackId,
    trackLabel: note.trackLabel,
    subgroup: note.subgroup,
    tags: note.tags,
    readingTimeMin: note.readingTimeMin,
    updatedAt: note.updatedAt,
    html: note.html,
    headings: note.headings,
    backlinks: note.backlinks,
    prevNote: note.prevNote,
    nextNote: note.nextNote,
    cachedAt: new Date().toISOString(),
    pinned,
    sizeBytes: 0,
  };

  const serialized = JSON.stringify(payload);
  payload.sizeBytes = new Blob([serialized]).size;

  try {
    window.localStorage.setItem(`${DOC_PREFIX}${note.slug}`, JSON.stringify(payload));
  } catch {
    // Evict oldest unpinned docs if storage is full
    const current = safeReadIndex().filter((d) => !d.pinned);
    for (const old of current.slice(-5)) {
      window.localStorage.removeItem(`${DOC_PREFIX}${old.slug}`);
    }
    try {
      window.localStorage.setItem(`${DOC_PREFIX}${note.slug}`, JSON.stringify(payload));
    } catch {
      return null;
    }
  }

  const summary: CachedDocSummary = {
    slug: payload.slug,
    title: payload.title,
    description: payload.description,
    trackId: payload.trackId,
    trackLabel: payload.trackLabel,
    subgroup: payload.subgroup,
    tags: payload.tags,
    readingTimeMin: payload.readingTimeMin,
    updatedAt: payload.updatedAt,
    cachedAt: payload.cachedAt,
    pinned: payload.pinned,
    sizeBytes: payload.sizeBytes,
  };

  let idx = safeReadIndex().filter((d) => d.slug !== note.slug);
  idx.unshift(summary);

  // Enforce LRU cap (never evict pinned docs)
  if (idx.length > MAX_CACHED_DOCS) {
    const pinnedItems = idx.filter((d) => d.pinned);
    const unpinnedItems = idx.filter((d) => !d.pinned);
    const keepUnpinned = unpinnedItems.slice(0, Math.max(0, MAX_CACHED_DOCS - pinnedItems.length));
    const evict = unpinnedItems.slice(keepUnpinned.length);
    for (const e of evict) {
      window.localStorage.removeItem(`${DOC_PREFIX}${e.slug}`);
    }
    idx = [...pinnedItems, ...keepUnpinned];
  }

  safeWriteIndex(idx);
  return payload;
}

export function togglePinCachedDoc(slug: string): boolean {
  const doc = getCachedDoc(slug);
  if (!doc) return false;
  doc.pinned = !doc.pinned;
  try {
    window.localStorage.setItem(`${DOC_PREFIX}${slug}`, JSON.stringify(doc));
  } catch {
    return false;
  }
  const idx = safeReadIndex().map((d) =>
    d.slug === slug ? { ...d, pinned: doc.pinned } : d
  );
  safeWriteIndex(idx);
  return doc.pinned;
}

export function removeCachedDoc(slug: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(`${DOC_PREFIX}${slug}`);
  safeWriteIndex(safeReadIndex().filter((d) => d.slug !== slug));
}

export function setPinCachedDocs(slugs: readonly string[], pinned: boolean): number {
  if (typeof window === "undefined" || slugs.length === 0) return 0;
  const targetSet = new Set(slugs);
  let updated = 0;
  const idx = safeReadIndex().map((d) => {
    if (!targetSet.has(d.slug)) return d;
    const doc = getCachedDoc(d.slug);
    if (doc) {
      doc.pinned = pinned;
      try {
        window.localStorage.setItem(`${DOC_PREFIX}${d.slug}`, JSON.stringify(doc));
      } catch {
        // Ignore quota error
      }
    }
    updated += 1;
    return { ...d, pinned };
  });
  safeWriteIndex(idx);
  return updated;
}

export function removeCachedDocs(slugs: readonly string[]): number {
  if (typeof window === "undefined" || slugs.length === 0) return 0;
  const targetSet = new Set(slugs);
  for (const slug of targetSet) {
    window.localStorage.removeItem(`${DOC_PREFIX}${slug}`);
  }
  const prev = safeReadIndex();
  const next = prev.filter((d) => !targetSet.has(d.slug));
  safeWriteIndex(next);
  return prev.length - next.length;
}

export function clearUnpinnedCache(): number {
  if (typeof window === "undefined") return 0;
  const all = safeReadIndex();
  const pinned = all.filter((d) => d.pinned);
  const removed = all.filter((d) => !d.pinned);
  for (const r of removed) {
    window.localStorage.removeItem(`${DOC_PREFIX}${r.slug}`);
  }
  safeWriteIndex(pinned);
  return removed.length;
}
