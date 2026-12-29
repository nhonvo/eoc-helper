import { describe, expect, it } from "vitest";
import type { FolderTreeNode } from "@/db/blog-db";
import {
  collectAllFolderPaths,
  computeAncestorPaths,
  foldBigFolders,
  revealActiveFilePaths,
} from "./folder-tree-state";

const SAMPLE_TREE: FolderTreeNode[] = [
  {
    name: "00_Meta",
    path: "00_Meta",
    trackId: "certs",
    noteCount: 2,
    draftCount: 0,
    notes: [],
    children: [
      {
        name: "03_certifications",
        path: "00_Meta/03_certifications",
        trackId: "certs",
        noteCount: 2,
        draftCount: 0,
        notes: [
          {
            slug: "00_meta/03_certifications/claude_architect",
            title: "Claude Architect",
            draft: false,
            readingTimeMin: 5,
            updatedAt: "2026-12-18",
          },
        ],
        children: [],
      },
    ],
  },
  {
    name: "01_DSA",
    path: "01_DSA",
    trackId: "dsa",
    noteCount: 1,
    draftCount: 0,
    notes: [
      {
        slug: "01_dsa/big_o",
        title: "Big O",
        draft: false,
        readingTimeMin: 3,
        updatedAt: "2026-12-18",
      },
    ],
    children: [],
  },
];

describe("T041 folder-tree-state controlled explorer helpers", () => {
  it("collects all folder paths for Unfold All", () => {
    const all = collectAllFolderPaths(SAMPLE_TREE);
    expect(Array.from(all).sort()).toEqual([
      "00_meta",
      "00_meta/03_certifications",
      "01_dsa",
    ]);
  });

  it("folds only top-level big folders via foldBigFolders", () => {
    const all = collectAllFolderPaths(SAMPLE_TREE);
    const folded = foldBigFolders(all, SAMPLE_TREE);
    expect(folded.has("00_meta")).toBe(false);
    expect(folded.has("01_dsa")).toBe(false);
    expect(folded.has("00_meta/03_certifications")).toBe(true);
  });

  it("reveals ONLY the ancestor chain to the currently active note", () => {
    const revealed = revealActiveFilePaths(
      SAMPLE_TREE,
      "00_meta/03_certifications/claude_architect"
    );
    expect(Array.from(revealed).sort()).toEqual([
      "00_meta",
      "00_meta/03_certifications",
    ]);
    expect(revealed.has("01_dsa")).toBe(false);
  });

  it("computes normalized ancestor prefixes", () => {
    expect(computeAncestorPaths("/00_Meta/03_certifications/")).toEqual([
      "00_meta",
      "00_meta/03_certifications",
    ]);
  });
});
