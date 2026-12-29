import type { NoteWorkspaceEntry } from "@/lib/workspace-state";
import type { TrackSummary } from "@/types/blog";

export interface TrackMasteryNote {
  slug: string;
  title: string;
  trackId: string;
  relPath: string;
  readingTimeMin: number;
  subgroup?: string;
}

export interface TrackMasteryResult {
  trackId: string;
  totalNotes: number;
  completedNotes: number;
  pct: number;
  remainingMinutes: number;
  nextUnreadSlug: string | null;
  nextUnreadTitle: string | null;
}

export interface TrailEdge {
  source: string;
  target: string;
  kind: "wikilink" | "folder" | "tag";
}

export interface TrailNode {
  slug: string;
  title: string;
  trackId: string;
  readingTimeMin: number;
  completed: boolean;
  isTarget: boolean;
  step: number;
  relation: "prerequisite" | "series" | "target";
}

const naturalCollator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

function compareNotesNatural(a: TrackMasteryNote, b: TrackMasteryNote): number {
  return (
    naturalCollator.compare(a.relPath, b.relPath) ||
    naturalCollator.compare(a.slug, b.slug)
  );
}

/**
 * Compute live mastery stats per learning track from local reader workspace state.
 */
export function computeTrackMastery(
  tracks: Pick<TrackSummary, "id">[],
  notesByTrack: Record<string, TrackMasteryNote[]>,
  workspaceNotes: Record<string, Pick<NoteWorkspaceEntry, "completed">>
): TrackMasteryResult[] {
  return tracks.map((track) => {
    const rawList = notesByTrack[track.id] ?? [];
    const sorted = [...rawList].sort(compareNotesNatural);
    const totalNotes = sorted.length;

    let completedNotes = 0;
    let remainingMinutes = 0;
    let nextUnreadSlug: string | null = null;
    let nextUnreadTitle: string | null = null;

    for (const note of sorted) {
      const isDone = Boolean(workspaceNotes[note.slug]?.completed);
      if (isDone) {
        completedNotes += 1;
      } else {
        remainingMinutes += Math.max(1, Math.round(note.readingTimeMin || 1));
        if (!nextUnreadSlug) {
          nextUnreadSlug = note.slug;
          nextUnreadTitle = note.title;
        }
      }
    }

    const pct =
      totalNotes > 0 ? Math.round((completedNotes / totalNotes) * 100) : 0;

    return {
      trackId: track.id,
      totalNotes,
      completedNotes,
      pct,
      remainingMinutes,
      nextUnreadSlug,
      nextUnreadTitle,
    };
  });
}

/**
 * Synthesize an ordered prerequisite reading trail leading to `targetSlug`.
 * Uses reverse-BFS over `wikilink` and `folder` predecessor edges, then Kahn's
 * topological sort with deterministic natural-order tie/cycle breaking.
 */
export function synthesizeReadingTrail(
  targetSlug: string,
  edges: TrailEdge[],
  notes: TrackMasteryNote[],
  completedSlugs: ReadonlySet<string>,
  maxNodes = 12
): TrailNode[] {
  const noteBySlug = new Map<string, TrackMasteryNote>();
  for (const n of notes) {
    noteBySlug.set(n.slug, n);
  }
  const targetNote = noteBySlug.get(targetSlug);
  if (!targetNote || maxNodes <= 0) return [];
  const targetTrackId = targetNote.trackId;
  const targetSubgroup = (targetNote.subgroup ?? "").trim().toLowerCase();

  // Build reverse adjacency (`target -> predecessors`) over wikilink & folder edges
  const predecessors = new Map<
    string,
    Array<{ slug: string; kind: "wikilink" | "folder" }>
  >();

  for (const e of edges) {
    if (e.kind !== "wikilink" && e.kind !== "folder") continue;
    if (e.source === e.target) continue;
    const sourceNote = noteBySlug.get(e.source);
    const destNote = noteBySlug.get(e.target);
    if (!sourceNote || !destNote) continue;

    // T073: Scope series (folder) edges strictly to the target note's trackId (and subgroup when available)
    if (e.kind === "folder") {
      if (sourceNote.trackId !== targetTrackId || destNote.trackId !== targetTrackId) {
        continue;
      }
      const srcSub = (sourceNote.subgroup ?? "").trim().toLowerCase();
      if (targetSubgroup && srcSub && srcSub !== targetSubgroup) {
        continue;
      }
    }

    const list = predecessors.get(e.target) ?? [];
    // Deduplicate same predecessor, prioritizing wikilink over folder
    const existingIdx = list.findIndex((item) => item.slug === e.source);
    if (existingIdx === -1) {
      list.push({ slug: e.source, kind: e.kind });
    } else if (list[existingIdx].kind !== "wikilink" && e.kind === "wikilink") {
      list[existingIdx] = { slug: e.source, kind: "wikilink" };
    }
    predecessors.set(e.target, list);
  }

  // Reverse-BFS from targetSlug to collect up to maxNodes nodes
  const selected = new Set<string>([targetSlug]);
  const relationBySlug = new Map<string, "prerequisite" | "series" | "target">([
    [targetSlug, "target"],
  ]);
  const queue: string[] = [targetSlug];

  while (queue.length > 0 && selected.size < maxNodes) {
    const curr = queue.shift()!;
    const preds = [...(predecessors.get(curr) ?? [])].sort((a, b) => {
      // Prioritize direct wikilink prerequisites over sequential folder edges
      if (a.kind !== b.kind) return a.kind === "wikilink" ? -1 : 1;
      return compareNotesNatural(
        noteBySlug.get(a.slug)!,
        noteBySlug.get(b.slug)!
      );
    });

    for (const p of preds) {
      if (selected.size >= maxNodes) break;
      if (selected.has(p.slug)) continue;
      selected.add(p.slug);
      relationBySlug.set(
        p.slug,
        p.kind === "folder" ? "series" : "prerequisite"
      );
      queue.push(p.slug);
    }
  }

  // Build induced directed subgraph for Kahn's topological sort
  const inDegree = new Map<string, number>();
  const adj = new Map<string, Set<string>>();
  for (const slug of selected) {
    inDegree.set(slug, 0);
    adj.set(slug, new Set());
  }

  for (const target of selected) {
    const preds = predecessors.get(target) ?? [];
    for (const p of preds) {
      if (!selected.has(p.slug)) continue;
      // Avoid outgoing edges from targetSlug so target stays at the end of the trail
      if (p.slug === targetSlug) continue;
      const out = adj.get(p.slug)!;
      if (!out.has(target)) {
        out.add(target);
        inDegree.set(target, (inDegree.get(target) ?? 0) + 1);
      }
    }
  }

  const compareBySlug = (a: string, b: string) => {
    // Always keep targetSlug last if tied
    if (a === targetSlug) return 1;
    if (b === targetSlug) return -1;
    return compareNotesNatural(noteBySlug.get(a)!, noteBySlug.get(b)!);
  };

  const ordered: string[] = [];
  const remaining = new Set<string>(selected);

  while (remaining.size > 0) {
    const zeroIn = Array.from(remaining)
      .filter((s) => (inDegree.get(s) ?? 0) === 0)
      .sort(compareBySlug);

    let nextSlug: string;
    if (zeroIn.length > 0) {
      nextSlug = zeroIn[0];
    } else {
      // Deterministic cycle breaking: lowest in-degree, then natural order (target last)
      const candidates = Array.from(remaining).sort((a, b) => {
        if (a === targetSlug) return 1;
        if (b === targetSlug) return -1;
        const degDiff = (inDegree.get(a) ?? 0) - (inDegree.get(b) ?? 0);
        if (degDiff !== 0) return degDiff;
        return compareBySlug(a, b);
      });
      nextSlug = candidates[0];
    }

    remaining.delete(nextSlug);
    ordered.push(nextSlug);

    for (const nb of adj.get(nextSlug) ?? []) {
      if (remaining.has(nb)) {
        inDegree.set(nb, Math.max(0, (inDegree.get(nb) ?? 0) - 1));
      }
    }
  }

  return ordered.map((slug, idx) => {
    const note = noteBySlug.get(slug)!;
    return {
      slug: note.slug,
      title: note.title,
      trackId: note.trackId,
      readingTimeMin: Math.max(1, Math.round(note.readingTimeMin || 1)),
      completed: completedSlugs.has(slug),
      isTarget: slug === targetSlug,
      step: idx + 1,
      relation: relationBySlug.get(slug) ?? "prerequisite",
    };
  });
}
