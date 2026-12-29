import { describe, expect, it } from "vitest";
import { computeGraphHopNeighborhood, type GraphEdge } from "./graph-bfs";

const SAMPLE_EDGES: GraphEdge[] = [
  { source: "dijkstra", target: "bfs", kind: "wikilink" },
  { source: "dijkstra", target: "heap", kind: "wikilink" },
  { source: "bfs", target: "queue", kind: "folder" },
  { source: "heap", target: "priority-queue", kind: "tag" },
  { source: "queue", target: "linked-list", kind: "wikilink" },
  { source: "linked-list", target: "pointers", kind: "wikilink" },
];

describe("computeGraphHopNeighborhood (T030 + T045)", () => {
  it("computes strict 1-hop nodes and primary edges when depth=1", () => {
    const res = computeGraphHopNeighborhood("dijkstra", SAMPLE_EDGES, 1);
    expect(res.nodeHopMap.get("dijkstra")).toBe(0);
    expect(res.nodeHopMap.get("bfs")).toBe(1);
    expect(res.nodeHopMap.get("heap")).toBe(1);
    expect(res.nodeHopMap.has("queue")).toBe(false);
    expect(res.hop1Count).toBe(2);
    expect(res.hop2Count).toBe(0);
    expect(res.hop3Count).toBe(0);
    expect(res.edgeHopMap.get(0)).toBe(1);
    expect(res.edgeHopMap.get(1)).toBe(1);
    expect(res.edgeHopMap.has(2)).toBe(false);
  });

  it("expands to 2-hop BFS neighbors when depth=2", () => {
    const res = computeGraphHopNeighborhood("dijkstra", SAMPLE_EDGES, 2);
    expect(res.nodeHopMap.get("dijkstra")).toBe(0);
    expect(res.nodeHopMap.get("bfs")).toBe(1);
    expect(res.nodeHopMap.get("heap")).toBe(1);
    expect(res.nodeHopMap.get("queue")).toBe(2);
    expect(res.nodeHopMap.get("priority-queue")).toBe(2);
    expect(res.nodeHopMap.has("linked-list")).toBe(false);
    expect(res.hop1Count).toBe(2);
    expect(res.hop2Count).toBe(2);
    expect(res.hop3Count).toBe(0);
    expect(res.edgeHopMap.get(0)).toBe(1);
    expect(res.edgeHopMap.get(1)).toBe(1);
    expect(res.edgeHopMap.get(2)).toBe(2);
    expect(res.edgeHopMap.get(3)).toBe(2);
    expect(res.edgeHopMap.has(4)).toBe(false);
  });

  it("expands to 3-hop BFS neighbors when depth=3", () => {
    const res = computeGraphHopNeighborhood("dijkstra", SAMPLE_EDGES, 3);
    expect(res.nodeHopMap.get("linked-list")).toBe(3);
    expect(res.nodeHopMap.has("pointers")).toBe(false);
    expect(res.hop1Count).toBe(2);
    expect(res.hop2Count).toBe(2);
    expect(res.hop3Count).toBe(1);
    expect(res.edgeHopMap.get(4)).toBe(3);
    expect(res.edgeHopMap.has(5)).toBe(false);
  });

  it("filters traversal by allowed edge kinds", () => {
    const wikilinkOnly = computeGraphHopNeighborhood(
      "dijkstra",
      SAMPLE_EDGES,
      3,
      ["wikilink"]
    );
    expect(wikilinkOnly.hop1Count).toBe(2);
    expect(wikilinkOnly.hop2Count).toBe(0);
    expect(wikilinkOnly.nodeHopMap.has("queue")).toBe(false);
    expect(wikilinkOnly.nodeHopMap.has("priority-queue")).toBe(false);

    const wikiAndFolder = computeGraphHopNeighborhood(
      "dijkstra",
      SAMPLE_EDGES,
      3,
      ["wikilink", "folder"]
    );
    expect(wikiAndFolder.nodeHopMap.get("queue")).toBe(2);
    expect(wikiAndFolder.nodeHopMap.get("linked-list")).toBe(3);
    expect(wikiAndFolder.nodeHopMap.has("priority-queue")).toBe(false);
  });
});
