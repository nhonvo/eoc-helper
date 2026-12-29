export type GraphHopDepth = 1 | 2 | 3;

export type GraphEdgeKind = "wikilink" | "tag" | "folder";

export interface GraphEdge {
  source: string;
  target: string;
  kind?: GraphEdgeKind;
}

export interface GraphHopNeighborhood {
  /** Map of nodeId -> hop distance from focusId (0 = focus, 1 = 1-hop, 2 = 2-hop, 3 = 3-hop) */
  nodeHopMap: Map<string, 0 | 1 | 2 | 3>;
  /** Map of edge index -> 1 (direct 1-hop edge) | 2 (2-hop edge) | 3 (3-hop edge) */
  edgeHopMap: Map<number, 1 | 2 | 3>;
  hop1Count: number;
  hop2Count: number;
  hop3Count: number;
}

export function computeGraphHopNeighborhood(
  focusId: string | null,
  edges: readonly GraphEdge[],
  maxDepth: GraphHopDepth,
  allowedKinds?: ReadonlySet<GraphEdgeKind> | readonly GraphEdgeKind[]
): GraphHopNeighborhood {
  const nodeHopMap = new Map<string, 0 | 1 | 2 | 3>();
  const edgeHopMap = new Map<number, 1 | 2 | 3>();

  if (!focusId) {
    return {
      nodeHopMap,
      edgeHopMap,
      hop1Count: 0,
      hop2Count: 0,
      hop3Count: 0,
    };
  }

  const kindFilter = allowedKinds
    ? allowedKinds instanceof Set
      ? allowedKinds
      : new Set(allowedKinds)
    : null;

  const isEdgeAllowed = (e: GraphEdge): boolean => {
    if (!kindFilter) return true;
    const k: GraphEdgeKind = e.kind ?? "wikilink";
    return kindFilter.has(k);
  };

  const adj = new Map<string, Set<string>>();
  for (const e of edges) {
    if (!isEdgeAllowed(e)) continue;
    if (!adj.has(e.source)) adj.set(e.source, new Set());
    if (!adj.has(e.target)) adj.set(e.target, new Set());
    adj.get(e.source)!.add(e.target);
    adj.get(e.target)!.add(e.source);
  }

  nodeHopMap.set(focusId, 0);

  const hop1Nodes: string[] = [];
  for (const nb of adj.get(focusId) ?? []) {
    if (!nodeHopMap.has(nb)) {
      nodeHopMap.set(nb, 1);
      hop1Nodes.push(nb);
    }
  }

  const hop2Nodes: string[] = [];
  if (maxDepth >= 2) {
    for (const h1 of hop1Nodes) {
      for (const nb2 of adj.get(h1) ?? []) {
        if (!nodeHopMap.has(nb2)) {
          nodeHopMap.set(nb2, 2);
          hop2Nodes.push(nb2);
        }
      }
    }
  }

  let hop3Count = 0;
  if (maxDepth >= 3) {
    for (const h2 of hop2Nodes) {
      for (const nb3 of adj.get(h2) ?? []) {
        if (!nodeHopMap.has(nb3)) {
          nodeHopMap.set(nb3, 3);
          hop3Count++;
        }
      }
    }
  }

  edges.forEach((e, idx) => {
    if (!isEdgeAllowed(e)) return;
    const da = nodeHopMap.get(e.source);
    const db = nodeHopMap.get(e.target);
    if (da === undefined || db === undefined) return;
    const minHop = Math.min(da, db);
    if (minHop === 0) {
      edgeHopMap.set(idx, 1);
    } else if (minHop === 1 && maxDepth >= 2) {
      edgeHopMap.set(idx, 2);
    } else if (minHop === 2 && maxDepth >= 3) {
      edgeHopMap.set(idx, 3);
    }
  });

  return {
    nodeHopMap,
    edgeHopMap,
    hop1Count: hop1Nodes.length,
    hop2Count: hop2Nodes.length,
    hop3Count,
  };
}
