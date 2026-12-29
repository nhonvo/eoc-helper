import { describe, expect, it } from "vitest";
import {
  computeTrackMastery,
  synthesizeReadingTrail,
  type TrackMasteryNote,
  type TrailEdge,
} from "./path-synthesizer";

const SAMPLE_NOTES: TrackMasteryNote[] = [
  {
    slug: "dsa/01-arrays",
    title: "Arrays Fundamentals",
    trackId: "dsa",
    relPath: "01_DSA/01-arrays.md",
    readingTimeMin: 6,
  },
  {
    slug: "dsa/02-two-pointers",
    title: "Two Pointers",
    trackId: "dsa",
    relPath: "01_DSA/02-two-pointers.md",
    readingTimeMin: 8,
  },
  {
    slug: "dsa/10-sliding-window",
    title: "Sliding Window",
    trackId: "dsa",
    relPath: "01_DSA/10-sliding-window.md",
    readingTimeMin: 10,
  },
  {
    slug: "tech/01-sql",
    title: "SQL Basics",
    trackId: "tech",
    relPath: "02_Tech/01-sql.md",
    readingTimeMin: 5,
  },
  {
    slug: "tech/02-indexes",
    title: "B-Tree Indexes",
    trackId: "tech",
    relPath: "02_Tech/02-indexes.md",
    readingTimeMin: 9,
  },
];

describe("T071: computeTrackMastery", () => {
  it("computes completion percentage, remaining minutes, and natural-order nextUnreadSlug", () => {
    const notesByTrack = {
      dsa: [SAMPLE_NOTES[2], SAMPLE_NOTES[0], SAMPLE_NOTES[1]], // shuffled input
      tech: [SAMPLE_NOTES[3], SAMPLE_NOTES[4]],
    };
    const workspaceNotes = {
      "dsa/01-arrays": { completed: true },
      "tech/01-sql": { completed: true },
      "tech/02-indexes": { completed: true },
    };

    const res = computeTrackMastery(
      [{ id: "dsa" }, { id: "tech" }, { id: "empty" }],
      notesByTrack,
      workspaceNotes
    );

    expect(res[0]).toEqual({
      trackId: "dsa",
      totalNotes: 3,
      completedNotes: 1,
      pct: 33,
      remainingMinutes: 18,
      nextUnreadSlug: "dsa/02-two-pointers",
      nextUnreadTitle: "Two Pointers",
    });

    expect(res[1]).toEqual({
      trackId: "tech",
      totalNotes: 2,
      completedNotes: 2,
      pct: 100,
      remainingMinutes: 0,
      nextUnreadSlug: null,
      nextUnreadTitle: null,
    });

    expect(res[2]).toEqual({
      trackId: "empty",
      totalNotes: 0,
      completedNotes: 0,
      pct: 0,
      remainingMinutes: 0,
      nextUnreadSlug: null,
      nextUnreadTitle: null,
    });
  });
});

describe("T071: synthesizeReadingTrail", () => {
  it("orders a diamond DAG topologically from prerequisites to target and flags completed nodes", () => {
    const notes: TrackMasteryNote[] = [
      { slug: "a", title: "A", trackId: "dsa", relPath: "01-a.md", readingTimeMin: 4 },
      { slug: "b", title: "B", trackId: "dsa", relPath: "02-b.md", readingTimeMin: 5 },
      { slug: "c", title: "C", trackId: "dsa", relPath: "03-c.md", readingTimeMin: 6 },
      { slug: "d", title: "D", trackId: "dsa", relPath: "04-d.md", readingTimeMin: 7 },
      { slug: "unrelated", title: "U", trackId: "dsa", relPath: "05-u.md", readingTimeMin: 3 },
    ];
    const edges: TrailEdge[] = [
      { source: "a", target: "b", kind: "wikilink" },
      { source: "a", target: "c", kind: "folder" },
      { source: "b", target: "d", kind: "wikilink" },
      { source: "c", target: "d", kind: "wikilink" },
      { source: "unrelated", target: "d", kind: "tag" }, // ignored
    ];

    const trail = synthesizeReadingTrail("d", edges, notes, new Set(["a", "c"]), 12);
    expect(trail.map((n) => n.slug)).toEqual(["a", "b", "c", "d"]);
    expect(trail[0].completed).toBe(true);
    expect(trail[1].completed).toBe(false);
    expect(trail[3].isTarget).toBe(true);
    expect(trail[3].relation).toBe("target");
    expect(trail.map((n) => n.step)).toEqual([1, 2, 3, 4]);
  });

  it("breaks cycles deterministically without infinite loops and keeps target last", () => {
    const notes: TrackMasteryNote[] = [
      { slug: "x", title: "X", trackId: "dsa", relPath: "01-x.md", readingTimeMin: 4 },
      { slug: "y", title: "Y", trackId: "dsa", relPath: "02-y.md", readingTimeMin: 5 },
      { slug: "z", title: "Z", trackId: "dsa", relPath: "03-z.md", readingTimeMin: 6 },
    ];
    const edges: TrailEdge[] = [
      { source: "x", target: "y", kind: "wikilink" },
      { source: "y", target: "x", kind: "wikilink" },
      { source: "y", target: "z", kind: "wikilink" },
      { source: "z", target: "x", kind: "wikilink" },
    ];

    const trail = synthesizeReadingTrail("z", edges, notes, new Set(), 12);
    expect(trail).toHaveLength(3);
    expect(trail[trail.length - 1].slug).toBe("z");
    expect(trail.map((n) => n.slug)).toEqual(["x", "y", "z"]);
  });

  it("enforces maxNodes cap and returns empty array for unknown target", () => {
    const notes: TrackMasteryNote[] = Array.from({ length: 6 }, (_, i) => ({
      slug: `n${i}`,
      title: `Note ${i}`,
      trackId: "dsa",
      relPath: `0${i}-n.md`,
      readingTimeMin: 3,
    }));
    const edges: TrailEdge[] = [
      { source: "n0", target: "n1", kind: "folder" },
      { source: "n1", target: "n2", kind: "folder" },
      { source: "n2", target: "n3", kind: "folder" },
      { source: "n3", target: "n4", kind: "folder" },
      { source: "n4", target: "n5", kind: "folder" },
    ];

    const capped = synthesizeReadingTrail("n5", edges, notes, new Set(), 3);
    expect(capped).toHaveLength(3);
    expect(capped.map((n) => n.slug)).toEqual(["n3", "n4", "n5"]);
    expect(synthesizeReadingTrail("missing", edges, notes, new Set(), 12)).toEqual([]);
  });

  it("T073: scopes series folder edges strictly to target trackId and subgroup", () => {
    const notes: TrackMasteryNote[] = [
      {
        slug: "tech/dotnet-1",
        title: ".NET 9 Part 1",
        trackId: "tech",
        subgroup: "dotnet",
        relPath: "02_engineering/dotnet/01.md",
        readingTimeMin: 6,
      },
      {
        slug: "tech/dotnet-2",
        title: ".NET 9 Part 2",
        trackId: "tech",
        subgroup: "dotnet",
        relPath: "02_engineering/dotnet/02.md",
        readingTimeMin: 7,
      },
      {
        slug: "tech/redis-1",
        title: "Redis Caching",
        trackId: "tech",
        subgroup: "redis",
        relPath: "02_engineering/redis/01.md",
        readingTimeMin: 5,
      },
      {
        slug: "languages/mandarin-1",
        title: "Part 1: Theory",
        trackId: "languages",
        subgroup: "mandarin",
        relPath: "03_languages/04_mandarin/01.md",
        readingTimeMin: 4,
      },
    ];
    const edges: TrailEdge[] = [
      { source: "tech/dotnet-1", target: "tech/dotnet-2", kind: "folder" },
      { source: "tech/redis-1", target: "tech/dotnet-2", kind: "folder" }, // different subgroup -> filtered
      { source: "languages/mandarin-1", target: "tech/dotnet-2", kind: "folder" }, // cross-track -> filtered
    ];

    const trail = synthesizeReadingTrail("tech/dotnet-2", edges, notes, new Set(), 12);
    expect(trail.map((n) => n.slug)).toEqual(["tech/dotnet-1", "tech/dotnet-2"]);
  });
});
