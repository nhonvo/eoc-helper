import { describe, expect, it } from "vitest";
import type { NoteMeta } from "@/types/blog";
import {
  computeRrfFusion,
  rankNotesHybridRrf,
  tokenizeSearchQuery,
} from "./hybrid-rrf";

function makeNote(partial: Partial<NoteMeta> & { slug: string; title: string }): NoteMeta {
  return {
    slug: partial.slug,
    relPath: partial.relPath ?? `dsa/${partial.slug}.md`,
    title: partial.title,
    summary: partial.summary,
    description: partial.description ?? "",
    trackId: partial.trackId ?? "dsa",
    trackLabel: partial.trackLabel ?? "DSA & Algorithms",
    subgroup: partial.subgroup ?? "Graphs",
    tags: partial.tags ?? [],
    status: partial.status ?? "evergreen",
    draft: partial.draft ?? false,
    publish: partial.publish ?? true,
    createdAt: partial.createdAt ?? "2026-01-01T00:00:00.000Z",
    updatedAt: partial.updatedAt ?? "2026-01-01T00:00:00.000Z",
    wordCount: partial.wordCount ?? 400,
    readingTimeMin: partial.readingTimeMin ?? 2,
    excerpt: partial.excerpt ?? "",
    headings: partial.headings ?? [],
    wikilinks: partial.wikilinks ?? [],
  };
}

describe("computeRrfFusion", () => {
  it("boosts documents appearing in both lexical and semantic/title lists", () => {
    const lexical = [
      { id: "note-a", rank: 1 },
      { id: "note-b", rank: 2 },
    ];
    const titleMatch = [
      { id: "note-b", rank: 1 },
      { id: "note-c", rank: 2 },
    ];

    const merged = computeRrfFusion([{ items: lexical }, { items: titleMatch }]);
    expect(merged[0].id).toBe("note-b");
    expect(merged[0].sourcesMatched).toBe(2);
    expect(merged).toHaveLength(3);
  });

  it("respects custom weights and deduplicates duplicate IDs within a single list", () => {
    const merged = computeRrfFusion([
      { weight: 2, items: [{ id: "exact", rank: 1 }, { id: "exact", rank: 2 }] },
      { weight: 1, items: [{ id: "body", rank: 1 }] },
    ]);
    expect(merged[0].id).toBe("exact");
    expect(merged[0].sourcesMatched).toBe(1);
    expect(merged[0].score).toBeGreaterThan(merged[1].score);
  });
});

describe("rankNotesHybridRrf", () => {
  const sampleNotes: NoteMeta[] = [
    makeNote({
      slug: "graph-intro",
      title: "Graph Theory Overview",
      tags: ["graph", "bfs"],
      description: "Basic traversal notes.",
      headings: [{ depth: 2, text: "Adjacency List", id: "adj" }],
    }),
    makeNote({
      slug: "dijkstra-shortest-path",
      title: "Dijkstra Shortest Path",
      tags: ["graph", "shortest-path", "priority-queue"],
      summary: "Weighted shortest path algorithm using a min-heap.",
      headings: [
        { depth: 2, text: "Relaxation Step", id: "relax" },
        { depth: 2, text: "Priority Queue Complexity", id: "pq" },
      ],
    }),
    makeNote({
      slug: "caching-strategies",
      title: "Distributed Cache Patterns",
      trackId: "tech",
      trackLabel: "Engineering & System Design",
      subgroup: "Caching",
      tags: ["redis", "cache", "lru"],
      description: "Write-through, write-behind, and LRU eviction.",
      headings: [{ depth: 2, text: "Cache Invalidation", id: "inv" }],
    }),
  ];

  it("boosts multi-signal notes (title + tag + heading/summary overlap) over single-field matches", () => {
    const ranked = rankNotesHybridRrf(sampleNotes, "graph shortest path", "all");
    expect(ranked[0].slug).toBe("dijkstra-shortest-path");
    expect(ranked.map((n) => n.slug)).toContain("graph-intro");
    expect(ranked.map((n) => n.slug)).not.toContain("caching-strategies");
  });

  it("recalls conceptual multi-word queries across tags and headings even without exact substring match", () => {
    // Neither title nor description contains the exact phrase "redis invalidation"
    const ranked = rankNotesHybridRrf(sampleNotes, "redis invalidation", "all");
    expect(ranked).toHaveLength(1);
    expect(ranked[0].slug).toBe("caching-strategies");
  });

  it("respects scope='tag' and falls back cleanly on empty or punctuation-only queries", () => {
    const tagOnly = rankNotesHybridRrf(sampleNotes, "lru", "tag");
    expect(tagOnly.map((n) => n.slug)).toEqual(["caching-strategies"]);

    const fallback = rankNotesHybridRrf(sampleNotes, "   !!!  ", "all");
    expect(fallback.map((n) => n.slug)).toEqual(sampleNotes.map((n) => n.slug));
    expect(tokenizeSearchQuery("LRU / Cache-Policy")).toEqual([
      "lru",
      "cache",
      "policy",
    ]);
  });
});
