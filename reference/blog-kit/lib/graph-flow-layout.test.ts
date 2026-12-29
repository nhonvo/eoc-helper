import { describe, expect, it } from "vitest";
import type { GraphEdge } from "./graph-bfs";
import {
  buildBezierEdgePath,
  computeFlowLayout,
  type FlowNodeInput,
} from "./graph-flow-layout";

const FLOW_NODES: FlowNodeInput[] = [
  { id: "overview", title: "00 Overview", trackId: "certs", degree: 3 },
  { id: "agentic", title: "01 Agentic Workflows", trackId: "certs", degree: 5 },
  { id: "tool-use", title: "02 Tool Use", trackId: "certs", degree: 3 },
  { id: "mcp", title: "03 MCP Protocol", trackId: "certs", degree: 2 },
  { id: "claude-code", title: "04 Claude Code", trackId: "certs", degree: 2 },
  { id: "hooks", title: "05 Claude Hooks", trackId: "certs", degree: 1 },
];

const FLOW_EDGES: GraphEdge[] = [
  { source: "overview", target: "agentic", kind: "wikilink" },
  { source: "agentic", target: "tool-use", kind: "wikilink" },
  { source: "agentic", target: "mcp", kind: "folder" },
  { source: "mcp", target: "claude-code", kind: "wikilink" },
  { source: "claude-code", target: "hooks", kind: "folder" },
];

describe("graph-flow-layout (T045 Layered Flow Graph)", () => {
  it("arranges Incoming -> Focus -> Outgoing -> Downstream (2-Hop) in LR order", () => {
    const res = computeFlowLayout(FLOW_NODES, FLOW_EDGES, {
      centerId: "agentic",
      direction: "LR",
      maxDepth: 2,
    });

    expect(res.focusId).toBe("agentic");
    expect(res.direction).toBe("LR");

    const byId = new Map(res.nodes.map((n) => [n.id, n]));
    expect(byId.get("overview")?.layer).toBe("incoming");
    expect(byId.get("agentic")?.layer).toBe("focus");
    expect(byId.get("tool-use")?.layer).toBe("outgoing");
    expect(byId.get("mcp")?.layer).toBe("outgoing");
    expect(byId.get("claude-code")?.layer).toBe("downstream2");
    expect(byId.has("hooks")).toBe(false);

    // Strictly left-to-right column X progression
    expect(byId.get("overview")!.x).toBeLessThan(byId.get("agentic")!.x);
    expect(byId.get("agentic")!.x).toBeLessThan(byId.get("mcp")!.x);
    expect(byId.get("mcp")!.x).toBeLessThan(byId.get("claude-code")!.x);

    // Cubic Bezier edges generated
    expect(res.edges.length).toBeGreaterThanOrEqual(4);
    for (const e of res.edges) {
      expect(e.path).toMatch(/^M [\d.-]+ [\d.-]+ C /);
    }
  });

  it("supports TB vertical stacking and 3-hop downstream expansion", () => {
    const res = computeFlowLayout(FLOW_NODES, FLOW_EDGES, {
      centerId: "agentic",
      direction: "TB",
      maxDepth: 3,
    });

    const byId = new Map(res.nodes.map((n) => [n.id, n]));
    expect(byId.get("hooks")?.layer).toBe("downstream3");
    expect(byId.get("overview")!.y).toBeLessThan(byId.get("agentic")!.y);
    expect(byId.get("agentic")!.y).toBeLessThan(byId.get("mcp")!.y);
    expect(byId.get("mcp")!.y).toBeLessThan(byId.get("claude-code")!.y);
    expect(byId.get("claude-code")!.y).toBeLessThan(byId.get("hooks")!.y);
  });

  it("builds valid cubic Bezier curves for both LR and TB directions", () => {
    const lr = buildBezierEdgePath(100, 200, 300, 260, "LR");
    const tb = buildBezierEdgePath(200, 100, 260, 300, "TB");
    expect(lr).toContain("M 100 200 C ");
    expect(lr).toContain("300 260");
    expect(tb).toContain("M 200 100 C ");
    expect(tb).toContain("260 300");
  });
});
