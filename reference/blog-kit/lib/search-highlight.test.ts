import { describe, expect, it } from "vitest";
import {
  buildMatchedSnippet,
  splitHighlightSegments,
} from "./search-highlight";

describe("search-highlight", () => {
  it("highlights single and multi-term queries case-insensitively", () => {
    const segs = splitHighlightSegments(
      "Distributed Consensus with Raft and Paxos",
      "raft paxos"
    );
    expect(segs).toEqual([
      { text: "Distributed Consensus with ", match: false },
      { text: "Raft", match: true },
      { text: " and ", match: false },
      { text: "Paxos", match: true },
    ]);
  });

  it("handles regex special characters safely without throwing", () => {
    const segs = splitHighlightSegments("Use C++ (v20) & [array]?", "c++ [array]?");
    expect(segs.filter((s) => s.match).map((s) => s.text)).toEqual([
      "C++",
      "[array]?",
    ]);
  });

  it("returns unhighlighted segment when query is empty or whitespace", () => {
    expect(splitHighlightSegments("Hello world", "")).toEqual([
      { text: "Hello world", match: false },
    ]);
    expect(splitHighlightSegments("Hello world", "   ")).toEqual([
      { text: "Hello world", match: false },
    ]);
    expect(splitHighlightSegments("", "hello")).toEqual([]);
  });

  it("strips leading # or / scope prefixes before matching", () => {
    const segs = splitHighlightSegments("System Design Notes", "#system");
    expect(segs[0]).toEqual({ text: "System", match: true });
  });

  it("builds a centered snippet around a deep match with ellipses", () => {
    const longText =
      "Introduction paragraph with lots of background context about databases, storage engines, write-ahead logs, and compaction strategies. Later we explain Raft leader election and log replication in detail for production clusters.";
    const snippet = buildMatchedSnippet(longText, "raft", 90);
    expect(snippet.startsWith("…")).toBe(true);
    expect(snippet.toLowerCase()).toContain("raft");
    expect(snippet.length).toBeLessThanOrEqual(95);
  });

  it("returns full text unchanged when shorter than maxLen", () => {
    const shortText = "Binary search runs in O(log n).";
    expect(buildMatchedSnippet(shortText, "binary", 150)).toBe(shortText);
  });

  it("falls back to leading truncation when query has no match", () => {
    const longText = "Alpha beta gamma ".repeat(15);
    const snippet = buildMatchedSnippet(longText, "nonexistent", 50);
    expect(snippet.endsWith("…")).toBe(true);
    expect(snippet.startsWith("Alpha")).toBe(true);
    expect(snippet.length).toBeLessThanOrEqual(50);
  });
});
