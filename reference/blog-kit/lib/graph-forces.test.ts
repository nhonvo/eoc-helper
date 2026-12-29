import { describe, expect, it } from "vitest";
import type { GraphEdge } from "./graph-bfs";
import {
  computeForceLayout,
  computeTopHubNodeIds,
  DEFAULT_GRAPH_CONFIG_V2,
  GRAPH_CONFIG_V2_STORAGE_KEY,
  sanitizeGraphConfigV2,
  shouldRenderGraphNodeLabel,
} from "./graph-forces";

const SAMPLE_NODES = [
  { id: "hub", degree: 4 },
  { id: "n1", degree: 2 },
  { id: "n2", degree: 2 },
  { id: "n3", degree: 1 },
  { id: "n4", degree: 1 },
  { id: "n5", degree: 1 },
];

const SAMPLE_EDGES: GraphEdge[] = [
  { source: "hub", target: "n1", kind: "wikilink" },
  { source: "hub", target: "n2", kind: "wikilink" },
  { source: "hub", target: "n3", kind: "folder" },
  { source: "hub", target: "n4", kind: "tag" },
  { source: "n1", target: "n5", kind: "wikilink" },
];

function avgEdgeLength(
  nodes: Array<{ id: string; x: number; y: number }>,
  edges: GraphEdge[]
): number {
  const map = new Map(nodes.map((n) => [n.id, n]));
  let total = 0;
  let count = 0;
  for (const e of edges) {
    const a = map.get(e.source);
    const b = map.get(e.target);
    if (!a || !b) continue;
    total += Math.hypot(b.x - a.x, b.y - a.y);
    count++;
  }
  return count > 0 ? total / count : 0;
}

describe("graph-forces (T045 Obsidian Force Physics)", () => {
  it("exports stable defaults and storage key", () => {
    expect(GRAPH_CONFIG_V2_STORAGE_KEY).toBe("nhonvo_graph_config_v2");
    expect(DEFAULT_GRAPH_CONFIG_V2.filters.showOrphans).toBe(false);
    expect(DEFAULT_GRAPH_CONFIG_V2.forces.centerForce).toBe(0.22);
    expect(DEFAULT_GRAPH_CONFIG_V2.forces.repelForce).toBe(0.72);
    expect(DEFAULT_GRAPH_CONFIG_V2.forces.linkForce).toBe(0.45);
    expect(DEFAULT_GRAPH_CONFIG_V2.forces.linkDistance).toBe(95);
    expect(DEFAULT_GRAPH_CONFIG_V2.mode).toBe("force");
  });

  it("is 100% deterministic for identical inputs", () => {
    const runA = computeForceLayout(SAMPLE_NODES, SAMPLE_EDGES, {
      centerId: "hub",
    });
    const runB = computeForceLayout(SAMPLE_NODES, SAMPLE_EDGES, {
      centerId: "hub",
    });
    expect(runA).toEqual(runB);
    const hub = runA.find((n) => n.id === "hub")!;
    expect(hub.x).toBe(580);
    expect(hub.y).toBe(340);
  });

  it("visibly expands spacing when linkDistance and repelForce increase", () => {
    const tight = computeForceLayout(SAMPLE_NODES, SAMPLE_EDGES, {
      centerId: "hub",
      forces: { linkDistance: 40, repelForce: 0.2, linkForce: 0.85 },
    });
    const wide = computeForceLayout(SAMPLE_NODES, SAMPLE_EDGES, {
      centerId: "hub",
      forces: { linkDistance: 140, repelForce: 0.85, linkForce: 0.85 },
    });

    const tightAvg = avgEdgeLength(tight, SAMPLE_EDGES);
    const wideAvg = avgEdgeLength(wide, SAMPLE_EDGES);
    expect(wideAvg).toBeGreaterThan(tightAvg + 20);
  });

  it("sanitizes corrupted or partial config payloads safely", () => {
    const clean = sanitizeGraphConfigV2({
      mode: "flow",
      flowDirection: "TB",
      filters: { showOrphans: true, singleClickOpens: true },
      forces: { linkDistance: 999, centerForce: -5 },
      display: { linkThickness: 12, nodeScale: 0.1 },
    });
    expect(clean.mode).toBe("flow");
    expect(clean.flowDirection).toBe("TB");
    expect(clean.filters.showOrphans).toBe(true);
    expect(clean.filters.singleClickOpens).toBe(true);
    expect(clean.forces.linkDistance).toBe(180);
    expect(clean.forces.centerForce).toBe(0.05);
    expect(clean.display.linkThickness).toBe(4);
    expect(clean.display.nodeScale).toBe(0.7);
  });

  it("spreads a dense 40-node star cluster cleanly without collapsing into an overlap ball", () => {
    const starNodes = [
      { id: "star-hub", degree: 39 },
      ...Array.from({ length: 39 }, (_, i) => ({
        id: `leaf-${i + 1}`,
        degree: 1,
      })),
    ];
    const starEdges: GraphEdge[] = starNodes.slice(1).map((n) => ({
      source: "star-hub",
      target: n.id,
      kind: "wikilink",
    }));

    const laidOut = computeForceLayout(starNodes, starEdges, {
      centerId: "star-hub",
    });

    const xs = laidOut.map((n) => n.x);
    const ys = laidOut.map((n) => n.y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    expect(spanX).toBeGreaterThan(220);
    expect(spanY).toBeGreaterThan(200);

    // Ensure no two nodes collapse on top of each other (< node diameter)
    let minPairDist = Infinity;
    for (let i = 0; i < laidOut.length; i++) {
      for (let j = i + 1; j < laidOut.length; j++) {
        const d = Math.hypot(
          laidOut[i].x - laidOut[j].x,
          laidOut[i].y - laidOut[j].y
        );
        if (d < minPairDist) minPairDist = d;
      }
    }
    expect(minPairDist).toBeGreaterThanOrEqual(20);
  });

  it("T060: selects deterministic top-N hub IDs and enforces zoom-level label LOD on dense global graphs", () => {
    const denseNodes = Array.from({ length: 40 }, (_, i) => ({
      id: `node-${String(i).padStart(2, "0")}`,
      degree: 40 - i, // node-00 (40) ... node-11 (29) are top 12
    }));
    const topHubs = computeTopHubNodeIds(denseNodes, 12);
    expect(topHubs.size).toBe(12);
    expect(topHubs.has("node-00")).toBe(true);
    expect(topHubs.has("node-11")).toBe(true);
    expect(topHubs.has("node-12")).toBe(false);

    // Uncentered global view at 1.0x zoom with 40 nodes:
    // Top-12 hub shows label, non-hub with high degree (28) is suppressed
    expect(
      shouldRenderGraphNodeLabel({
        nodeId: "node-05",
        degree: 35,
        showAllLabels: false,
        isFocused: false,
        isSelected: false,
        nodeHop: undefined,
        hop2Count: 0,
        zoom: 1.0,
        textFadeThreshold: 0.75,
        hasCenter: false,
        totalNodes: 40,
        topHubIds: topHubs,
      })
    ).toBe(true);

    expect(
      shouldRenderGraphNodeLabel({
        nodeId: "node-15",
        degree: 25,
        showAllLabels: false,
        isFocused: false,
        isSelected: false,
        nodeHop: undefined,
        hop2Count: 0,
        zoom: 1.0,
        textFadeThreshold: 0.75,
        hasCenter: false,
        totalNodes: 40,
        topHubIds: topHubs,
      })
    ).toBe(false);

    // Hovered/selected/1-hop neighbor or Show All Labels always renders
    expect(
      shouldRenderGraphNodeLabel({
        nodeId: "node-30",
        degree: 2,
        showAllLabels: false,
        isFocused: false,
        isSelected: false,
        nodeHop: 1,
        hop2Count: 0,
        zoom: 1.0,
        textFadeThreshold: 0.75,
        hasCenter: false,
        totalNodes: 40,
        topHubIds: topHubs,
      })
    ).toBe(true);

    expect(
      shouldRenderGraphNodeLabel({
        nodeId: "node-30",
        degree: 2,
        showAllLabels: true,
        isFocused: false,
        isSelected: false,
        nodeHop: undefined,
        hop2Count: 0,
        zoom: 1.0,
        textFadeThreshold: 0.75,
        hasCenter: false,
        totalNodes: 40,
        topHubIds: topHubs,
      })
    ).toBe(true);

    // Zooming in >= 1.5x lifts global LOD so high-degree non-hubs appear
    expect(
      shouldRenderGraphNodeLabel({
        nodeId: "node-15",
        degree: 25,
        showAllLabels: false,
        isFocused: false,
        isSelected: false,
        nodeHop: undefined,
        hop2Count: 0,
        zoom: 1.5,
        textFadeThreshold: 0.75,
        hasCenter: false,
        totalNodes: 40,
        topHubIds: topHubs,
      })
    ).toBe(true);
  });
});
