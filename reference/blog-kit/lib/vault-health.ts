import type { NoteMeta } from "@/types/blog";

const ASSET_EXT_RE = /\.(?:png|jpe?g|gif|webp|svg|pdf|mp4|mp3|zip)$/i;

export interface BrokenWikilinkItem {
  sourceSlug: string;
  sourceTitle: string;
  trackLabel: string;
  subgroup: string;
  targetRaw: string;
  draft: boolean;
}

export interface OrphanNoteItem {
  slug: string;
  title: string;
  trackLabel: string;
  subgroup: string;
  wordCount: number;
  updatedAt: string;
  draft: boolean;
}

export interface MissingMetadataItem {
  slug: string;
  title: string;
  trackLabel: string;
  subgroup: string;
  missingTags: boolean;
  missingDescription: boolean;
  updatedAt: string;
  draft: boolean;
}

export interface VaultHealthSummary {
  totalNotes: number;
  healthScorePct: number;
  brokenLinkCount: number;
  orphanCount: number;
  missingTagsCount: number;
}

export interface VaultHealthReport {
  summary: VaultHealthSummary;
  brokenWikilinks: BrokenWikilinkItem[];
  orphanNotes: OrphanNoteItem[];
  missingTagsNotes: MissingMetadataItem[];
}

export function analyzeVaultHealth(notes: readonly NoteMeta[]): VaultHealthReport {
  const totalNotes = notes.length;
  if (totalNotes === 0) {
    return {
      summary: {
        totalNotes: 0,
        healthScorePct: 100,
        brokenLinkCount: 0,
        orphanCount: 0,
        missingTagsCount: 0,
      },
      brokenWikilinks: [],
      orphanNotes: [],
      missingTagsNotes: [],
    };
  }

  const slugSet = new Set<string>();
  const baseToSlug = new Map<string, string>();
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();

  for (const n of notes) {
    const cleanSlug = n.slug.toLowerCase();
    slugSet.add(cleanSlug);
    inDegree.set(cleanSlug, 0);
    outDegree.set(cleanSlug, 0);

    const relBase = n.relPath.split("/").pop()?.replace(/\.md$/i, "").toLowerCase();
    if (relBase && !baseToSlug.has(relBase)) {
      baseToSlug.set(relBase, cleanSlug);
    }
    const slugBase = cleanSlug.split("/").pop();
    if (slugBase && !baseToSlug.has(slugBase)) {
      baseToSlug.set(slugBase, cleanSlug);
    }
    const titleKey = n.title.trim().toLowerCase();
    if (titleKey && !baseToSlug.has(titleKey)) {
      baseToSlug.set(titleKey, cleanSlug);
    }
  }

  const brokenWikilinks: BrokenWikilinkItem[] = [];
  const notesWithBrokenLinks = new Set<string>();

  for (const n of notes) {
    const srcSlug = n.slug.toLowerCase();
    for (const rawTarget of n.wikilinks) {
      const trimmed = rawTarget.trim();
      if (!trimmed || ASSET_EXT_RE.test(trimmed)) continue;

      const exact = trimmed.replace(/\.md$/i, "").toLowerCase();
      const base = exact.split("/").pop() ?? exact;
      const resolved = slugSet.has(exact) ? exact : baseToSlug.get(base);

      if (resolved) {
        if (resolved !== srcSlug) {
          outDegree.set(srcSlug, (outDegree.get(srcSlug) ?? 0) + 1);
          inDegree.set(resolved, (inDegree.get(resolved) ?? 0) + 1);
        }
      } else {
        notesWithBrokenLinks.add(srcSlug);
        brokenWikilinks.push({
          sourceSlug: n.slug,
          sourceTitle: n.title,
          trackLabel: n.trackLabel,
          subgroup: n.subgroup,
          targetRaw: trimmed,
          draft: n.draft,
        });
      }
    }
  }

  const orphanNotes: OrphanNoteItem[] = [];
  const missingTagsNotes: MissingMetadataItem[] = [];

  for (const n of notes) {
    const key = n.slug.toLowerCase();
    if ((inDegree.get(key) ?? 0) === 0 && (outDegree.get(key) ?? 0) === 0) {
      orphanNotes.push({
        slug: n.slug,
        title: n.title,
        trackLabel: n.trackLabel,
        subgroup: n.subgroup,
        wordCount: n.wordCount,
        updatedAt: n.updatedAt,
        draft: n.draft,
      });
    }

    const noTags = !n.tags || n.tags.length === 0;
    const noDesc = !n.description?.trim() && !n.excerpt?.trim();
    if (noTags || noDesc) {
      missingTagsNotes.push({
        slug: n.slug,
        title: n.title,
        trackLabel: n.trackLabel,
        subgroup: n.subgroup,
        missingTags: noTags,
        missingDescription: noDesc,
        updatedAt: n.updatedAt,
        draft: n.draft,
      });
    }
  }

  const brokenPenalty = (notesWithBrokenLinks.size / totalNotes) * 45;
  const missingPenalty = (missingTagsNotes.length / totalNotes) * 35;
  const orphanPenalty = (orphanNotes.length / totalNotes) * 20;
  const healthScorePct = Math.max(
    0,
    Math.min(100, Math.round(100 - brokenPenalty - missingPenalty - orphanPenalty))
  );

  return {
    summary: {
      totalNotes,
      healthScorePct,
      brokenLinkCount: brokenWikilinks.length,
      orphanCount: orphanNotes.length,
      missingTagsCount: missingTagsNotes.length,
    },
    brokenWikilinks,
    orphanNotes,
    missingTagsNotes,
  };
}
