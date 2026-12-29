import type { GraphEdge, GraphEdgeKind, GraphHopDepth } from "./graph-bfs";
import type { FlowDirection } from "./graph-forces";

export interface FlowNodeInput {
  id: string;
  title: string;
  trackId: string;
  degree: number;
  subgroup?: string;
}

export type FlowLayerRole =
  | "incoming"
  | "focus"
  | "outgoing"
  | "downstream2"
  | "downstream3";

export interface FlowNodeLayout extends FlowNodeInput {
  layer: FlowLayerRole;
  layerIndex: number;
  hop: 0 | 1 | 2 | 3;
  /** Center X of the node card */
  x: number;
  /** Center Y of the node card */
  y: number;
  width: number;
  height: number;
}

export interface FlowEdgeLayout {
  id: string;
  source: string;
  target: string;
  kind: GraphEdgeKind;
  hop: 1 | 2 | 3;
  path: string;
}

export interface FlowLayerHeader {
  role: FlowLayerRole;
  label: string;
  count: number;
  x: number;
  y: number;
}

export interface FlowLayoutResult {
  focusId: string | null;
  direction: FlowDirection;
  width: number;
  height: number;
  headers: FlowLayerHeader[];
  nodes: FlowNodeLayout[];
  edges: FlowEdgeLayout[];
}

export interface FlowLayoutOptions {
  centerId?: string | null;
  direction?: FlowDirection;
  maxDepth?: GraphHopDepth;
  maxPerLayer?: number;
}

const LAYER_LABELS: Record<FlowLayerRole, string> = {
  incoming: "Incoming (1-Hop)",
  focus: "Focus (0-Hop)",
  outgoing: "Outgoing (1-Hop)",
  downstream2: "Downstream (2-Hop)",
  downstream3: "Extended (3-Hop)",
};

export function buildBezierEdgePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  direction: FlowDirection
): string {
  const rx1 = Math.round(x1 * 10) / 10;
  const ry1 = Math.round(y1 * 10) / 10;
  const rx2 = Math.round(x2 * 10) / 10;
  const ry2 = Math.round(y2 * 10) / 10;

  if (direction === "LR") {
    const dx = Math.max(36, Math.abs(rx2 - rx1) * 0.48);
    const c1x = Math.round((rx1 + dx) * 10) / 10;
    const c2x = Math.round((rx2 - dx) * 10) / 10;
    return `M ${rx1} ${ry1} C ${c1x} ${ry1}, ${c2x} ${ry2}, ${rx2} ${ry2}`;
  }

  const dy = Math.max(28, Math.abs(ry2 - ry1) * 0.48);
  const c1y = Math.round((ry1 + dy) * 10) / 10;
  const c2y = Math.round((ry2 - dy) * 10) / 10;
  return `M ${rx1} ${ry1} C ${rx1} ${c1y}, ${rx2} ${c2y}, ${rx2} ${ry2}`;
}

export function computeFlowLayout(
  nodes: readonly FlowNodeInput[],
  edges: readonly GraphEdge[],
  options: FlowLayoutOptions = {}
): FlowLayoutResult {
  const direction: FlowDirection = options.direction ?? "LR";
  const maxDepth: GraphHopDepth = options.maxDepth ?? 2;
  const maxPerLayer = Math.max(3, Math.min(14, options.maxPerLayer ?? 8));

  if (nodes.length === 0) {
    return {
      focusId: null,
      direction,
      width: 920,
      height: 540,
      headers: [],
      nodes: [],
      edges: [],
    };
  }

  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  // Pick focus node: explicit centerId, or highest-degree node
  let focusNode = options.centerId ? nodeById.get(options.centerId) : undefined;
  if (!focusNode) {
    focusNode = [...nodes].sort(
      (a, b) => b.degree - a.degree || a.title.localeCompare(b.title)
    )[0];
  }
  const focusId = focusNode.id;

  const outAdj = new Map<string, Set<string>>();
  const inAdj = new Map<string, Set<string>>();
  for (const e of edges) {
    if (!nodeById.has(e.source) || !nodeById.has(e.target)) continue;
    if (e.source === e.target) continue;
    if (!outAdj.has(e.source)) outAdj.set(e.source, new Set());
    if (!inAdj.has(e.target)) inAdj.set(e.target, new Set());
    outAdj.get(e.source)!.add(e.target);
    inAdj.get(e.target)!.add(e.source);
  }

  const sortNodes = (ids: Iterable<string>): FlowNodeInput[] =>
    Array.from(ids)
      .map((id) => nodeById.get(id))
      .filter((n): n is FlowNodeInput => Boolean(n))
      .sort((a, b) => b.degree - a.degree || a.title.localeCompare(b.title));

  const placed = new Set<string>([focusId]);

  const incomingIds = new Set<string>();
  for (const src of inAdj.get(focusId) ?? []) {
    if (!placed.has(src)) incomingIds.add(src);
  }
  const incomingNodes = sortNodes(incomingIds).slice(0, maxPerLayer);
  for (const n of incomingNodes) placed.add(n.id);

  const outgoingIds = new Set<string>();
  for (const tgt of outAdj.get(focusId) ?? []) {
    if (!placed.has(tgt)) outgoingIds.add(tgt);
  }
  // If focus only has incoming edges, allow undirected fallback to outgoing for visual balance
  if (outgoingIds.size === 0 && incomingNodes.length > 2) {
    const moved = incomingNodes.splice(Math.ceil(incomingNodes.length / 2));
    for (const m of moved) outgoingIds.add(m.id);
  }
  const outgoingNodes = sortNodes(outgoingIds).slice(0, maxPerLayer);
  for (const n of outgoingNodes) placed.add(n.id);

  let downstream2Nodes: FlowNodeInput[] = [];
  if (maxDepth >= 2) {
    const d2Ids = new Set<string>();
    const frontier1 = [...outgoingNodes, ...incomingNodes];
    for (const f1 of frontier1) {
      for (const next of outAdj.get(f1.id) ?? []) {
        if (!placed.has(next)) d2Ids.add(next);
      }
      for (const prev of inAdj.get(f1.id) ?? []) {
        if (!placed.has(prev)) d2Ids.add(prev);
      }
    }
    downstream2Nodes = sortNodes(d2Ids).slice(0, maxPerLayer);
    for (const n of downstream2Nodes) placed.add(n.id);
  }

  let downstream3Nodes: FlowNodeInput[] = [];
  if (maxDepth >= 3 && downstream2Nodes.length > 0) {
    const d3Ids = new Set<string>();
    for (const f2 of downstream2Nodes) {
      for (const next of outAdj.get(f2.id) ?? []) {
        if (!placed.has(next)) d3Ids.add(next);
      }
      for (const prev of inAdj.get(f2.id) ?? []) {
        if (!placed.has(prev)) d3Ids.add(prev);
      }
    }
    downstream3Nodes = sortNodes(d3Ids).slice(0, maxPerLayer);
    for (const n of downstream3Nodes) placed.add(n.id);
  }

  const rawLayers: Array<{
    role: FlowLayerRole;
    hop: 0 | 1 | 2 | 3;
    items: FlowNodeInput[];
  }> = [];

  if (incomingNodes.length > 0) {
    rawLayers.push({ role: "incoming", hop: 1, items: incomingNodes });
  }
  rawLayers.push({ role: "focus", hop: 0, items: [focusNode] });
  if (outgoingNodes.length > 0) {
    rawLayers.push({ role: "outgoing", hop: 1, items: outgoingNodes });
  }
  if (downstream2Nodes.length > 0) {
    rawLayers.push({ role: "downstream2", hop: 2, items: downstream2Nodes });
  }
  if (downstream3Nodes.length > 0) {
    rawLayers.push({ role: "downstream3", hop: 3, items: downstream3Nodes });
  }

  const cardW = direction === "LR" ? 176 : 168;
  const cardH = 52;
  const gapX = direction === "LR" ? 64 : 20;
  const gapY = direction === "LR" ? 16 : 64;
  const padX = 36;
  const padTop = 54;
  const padBottom = 32;

  const maxItemsInLayer = Math.max(1, ...rawLayers.map((l) => l.items.length));

  let width: number;
  let height: number;
  const headers: FlowLayerHeader[] = [];
  const laidOutNodes: FlowNodeLayout[] = [];

  if (direction === "LR") {
    width = Math.max(
      920,
      padX * 2 + rawLayers.length * cardW + Math.max(0, rawLayers.length - 1) * gapX
    );
    height = Math.max(
      540,
      padTop + padBottom + maxItemsInLayer * cardH + Math.max(0, maxItemsInLayer - 1) * gapY
    );

    const totalColsW =
      rawLayers.length * cardW + Math.max(0, rawLayers.length - 1) * gapX;
    const startX = (width - totalColsW) / 2 + cardW / 2;

    rawLayers.forEach((layer, colIdx) => {
      const colX = startX + colIdx * (cardW + gapX);
      headers.push({
        role: layer.role,
        label: LAYER_LABELS[layer.role],
        count: layer.items.length,
        x: Math.round(colX),
        y: 26,
      });

      const colH =
        layer.items.length * cardH + Math.max(0, layer.items.length - 1) * gapY;
      const startY = padTop + (height - padTop - padBottom - colH) / 2 + cardH / 2;

      layer.items.forEach((item, rowIdx) => {
        laidOutNodes.push({
          ...item,
          layer: layer.role,
          layerIndex: colIdx,
          hop: layer.hop,
          x: Math.round(colX),
          y: Math.round(startY + rowIdx * (cardH + gapY)),
          width: cardW,
          height: cardH,
        });
      });
    });
  } else {
    // TB (Top-to-Bottom) — ideal for narrow mobile viewports (S23 360x780)
    const maxCols = Math.min(3, maxItemsInLayer);
    width = Math.max(
      560,
      padX * 2 + maxCols * cardW + Math.max(0, maxCols - 1) * gapX
    );

    let cursorY = padTop;
    rawLayers.forEach((layer, layerIdx) => {
      headers.push({
        role: layer.role,
        label: LAYER_LABELS[layer.role],
        count: layer.items.length,
        x: Math.round(width / 2),
        y: Math.round(cursorY - 18),
      });

      const rows = Math.ceil(layer.items.length / maxCols);
      for (let r = 0; r < rows; r++) {
        const slice = layer.items.slice(r * maxCols, (r + 1) * maxCols);
        const rowW =
          slice.length * cardW + Math.max(0, slice.length - 1) * gapX;
        const startX = (width - rowW) / 2 + cardW / 2;
        const rowY = cursorY + cardH / 2;

        slice.forEach((item, cIdx) => {
          laidOutNodes.push({
            ...item,
            layer: layer.role,
            layerIndex: layerIdx,
            hop: layer.hop,
            x: Math.round(startX + cIdx * (cardW + gapX)),
            y: Math.round(rowY),
            width: cardW,
            height: cardH,
          });
        });
        cursorY += cardH + 14;
      }
      cursorY += gapY - 14;
    });

    height = Math.max(540, Math.round(cursorY + padBottom));
  }

  const layoutMap = new Map(laidOutNodes.map((n) => [n.id, n]));
  const flowEdges: FlowEdgeLayout[] = [];
  const seenPairs = new Set<string>();

  for (const e of edges) {
    const a = layoutMap.get(e.source);
    const b = layoutMap.get(e.target);
    if (!a || !b || a.id === b.id) continue;

    // Orient edge from left/top layer -> right/bottom layer for clean DAG curves
    const [from, to] =
      a.layerIndex <= b.layerIndex ? [a, b] : [b, a];
    const pairKey = `${from.id}->${to.id}`;
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);

    const x1 =
      direction === "LR" ? from.x + from.width / 2 : from.x;
    const y1 =
      direction === "LR" ? from.y : from.y + from.height / 2;
    const x2 =
      direction === "LR" ? to.x - to.width / 2 : to.x;
    const y2 =
      direction === "LR" ? to.y : to.y - to.height / 2;

    const minHop = Math.min(from.hop, to.hop);
    const hop: 1 | 2 | 3 = minHop === 0 ? 1 : minHop === 1 ? 2 : 3;

    flowEdges.push({
      id: pairKey,
      source: from.id,
      target: to.id,
      kind: e.kind ?? "wikilink",
      hop,
      path: buildBezierEdgePath(x1, y1, x2, y2, direction),
    });
  }

  return {
    focusId,
    direction,
    width,
    height,
    headers,
    nodes: laidOutNodes,
    edges: flowEdges,
  };
}
