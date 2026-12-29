import type { GraphEdge } from "./graph-bfs";

export const GRAPH_CONFIG_V2_STORAGE_KEY = "nhonvo_graph_config_v2";

export type GraphViewMode = "force" | "flow";
export type FlowDirection = "LR" | "TB";

export interface GraphFiltersConfig {
  showOrphans: boolean;
  showTagHubs: boolean;
  showFolderLinks: boolean;
  singleClickOpens: boolean;
}

export interface GraphForcesConfig {
  /** Gravity toward canvas center (0.05 – 1.0) */
  centerForce: number;
  /** Pairwise node repulsion strength (0.05 – 1.0) */
  repelForce: number;
  /** Spring stiffness along connected links (0.05 – 1.0) */
  linkForce: number;
  /** Target rest length of links in SVG px (25 – 180) */
  linkDistance: number;
}

export interface GraphDisplayConfig {
  linkThickness: number; // 0.5 – 4.0
  nodeScale: number; // 0.7 – 1.6
  textFadeThreshold: number; // 0.3 – 2.0 (zoom threshold below which non-active labels fade)
  showArrows: boolean;
  animateLinks: boolean;
  showAllLabels: boolean;
}

export interface GraphConfigV2 {
  mode: GraphViewMode;
  flowDirection: FlowDirection;
  filters: GraphFiltersConfig;
  forces: GraphForcesConfig;
  display: GraphDisplayConfig;
}

export const DEFAULT_GRAPH_CONFIG_V2: GraphConfigV2 = {
  mode: "force",
  flowDirection: "LR",
  filters: {
    showOrphans: false,
    showTagHubs: true,
    showFolderLinks: true,
    singleClickOpens: false,
  },
  forces: {
    centerForce: 0.22,
    repelForce: 0.72,
    linkForce: 0.45,
    linkDistance: 95,
  },
  display: {
    linkThickness: 1.5,
    nodeScale: 1,
    textFadeThreshold: 0.75,
    showArrows: false,
    animateLinks: true,
    showAllLabels: false,
  },
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export function sanitizeGraphConfigV2(raw: unknown): GraphConfigV2 {
  const base = DEFAULT_GRAPH_CONFIG_V2;
  if (!raw || typeof raw !== "object") return structuredClone(base);
  const obj = raw as Record<string, unknown>;
  const filters = (obj.filters ?? {}) as Record<string, unknown>;
  const forces = (obj.forces ?? {}) as Record<string, unknown>;
  const display = (obj.display ?? {}) as Record<string, unknown>;

  return {
    mode: obj.mode === "flow" ? "flow" : "force",
    flowDirection: obj.flowDirection === "TB" ? "TB" : "LR",
    filters: {
      showOrphans:
        typeof filters.showOrphans === "boolean"
          ? filters.showOrphans
          : base.filters.showOrphans,
      showTagHubs:
        typeof filters.showTagHubs === "boolean"
          ? filters.showTagHubs
          : base.filters.showTagHubs,
      showFolderLinks:
        typeof filters.showFolderLinks === "boolean"
          ? filters.showFolderLinks
          : base.filters.showFolderLinks,
      singleClickOpens:
        typeof filters.singleClickOpens === "boolean"
          ? filters.singleClickOpens
          : base.filters.singleClickOpens,
    },
    forces: {
      centerForce: clamp(
        Number(forces.centerForce ?? base.forces.centerForce),
        0.05,
        1
      ),
      repelForce: clamp(
        Number(forces.repelForce ?? base.forces.repelForce),
        0.05,
        1
      ),
      linkForce: clamp(
        Number(forces.linkForce ?? base.forces.linkForce),
        0.05,
        1
      ),
      linkDistance: clamp(
        Number(forces.linkDistance ?? base.forces.linkDistance),
        25,
        180
      ),
    },
    display: {
      linkThickness: clamp(
        Number(display.linkThickness ?? base.display.linkThickness),
        0.5,
        4
      ),
      nodeScale: clamp(
        Number(display.nodeScale ?? base.display.nodeScale),
        0.7,
        1.6
      ),
      textFadeThreshold: clamp(
        Number(display.textFadeThreshold ?? base.display.textFadeThreshold),
        0.3,
        2
      ),
      showArrows:
        typeof display.showArrows === "boolean"
          ? display.showArrows
          : base.display.showArrows,
      animateLinks:
        typeof display.animateLinks === "boolean"
          ? display.animateLinks
          : base.display.animateLinks,
      showAllLabels:
        typeof display.showAllLabels === "boolean"
          ? display.showAllLabels
          : base.display.showAllLabels,
    },
  };
}

export interface ForceLayoutNodeInput {
  id: string;
  degree?: number;
}

export interface ForceLayoutOptions {
  width?: number;
  height?: number;
  centerId?: string | null;
  forces?: Partial<GraphForcesConfig>;
  iterations?: number;
}

/** Deterministic FNV-1a 32-bit hash for stable seeded initial placement */
function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Deterministic compact Verlet / velocity-damped force-directed layout.
 * Zero external dependencies; tuned for Obsidian-like tight connected clusters.
 */
export function computeForceLayout<T extends ForceLayoutNodeInput>(
  nodes: readonly T[],
  edges: readonly GraphEdge[],
  options: ForceLayoutOptions = {}
): Array<T & { x: number; y: number }> {
  const count = nodes.length;
  if (count === 0) return [];

  const width = options.width ?? 1160;
  const height = options.height ?? 680;
  const cx = width / 2;
  const cy = height / 2;
  const centerId = options.centerId ?? null;

  const centerForce = clamp(
    options.forces?.centerForce ?? DEFAULT_GRAPH_CONFIG_V2.forces.centerForce,
    0.05,
    1
  );
  const repelForce = clamp(
    options.forces?.repelForce ?? DEFAULT_GRAPH_CONFIG_V2.forces.repelForce,
    0.05,
    1
  );
  const linkForce = clamp(
    options.forces?.linkForce ?? DEFAULT_GRAPH_CONFIG_V2.forces.linkForce,
    0.05,
    1
  );
  const linkDistance = clamp(
    options.forces?.linkDistance ?? DEFAULT_GRAPH_CONFIG_V2.forces.linkDistance,
    25,
    180
  );
  const iterations = Math.max(20, Math.min(220, options.iterations ?? 140));

  const idToIdx = new Map<string, number>();
  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  const vxs = new Float64Array(count);
  const vys = new Float64Array(count);
  const degs = new Float64Array(count);
  const radii = new Float64Array(count);

  // Seeded spiral placement around center for fast convergence
  const initialSpread = Math.min(width, height) * 0.42;
  for (let i = 0; i < count; i++) {
    const n = nodes[i];
    idToIdx.set(n.id, i);
    degs[i] = Math.max(0, n.degree ?? 0);
    radii[i] = Math.min(13, 4.5 + Math.sqrt(degs[i]) * 2.1);
    if (centerId && n.id === centerId) {
      xs[i] = cx;
      ys[i] = cy;
    } else {
      const h = hashString(n.id);
      const angle = ((h % 3600) / 3600) * Math.PI * 2;
      const radial =
        0.18 + (((h >>> 12) % 1000) / 1000) * 0.82;
      xs[i] = cx + Math.cos(angle) * initialSpread * radial;
      ys[i] = cy + Math.sin(angle) * initialSpread * radial * 0.78;
    }
  }

  // Pre-index valid edges for tight inner loop
  const edgeSrc: number[] = [];
  const edgeTgt: number[] = [];
  const edgeWeight: number[] = [];
  for (const e of edges) {
    const si = idToIdx.get(e.source);
    const ti = idToIdx.get(e.target);
    if (si === undefined || ti === undefined || si === ti) continue;
    edgeSrc.push(si);
    edgeTgt.push(ti);
    // Wikilinks pull slightly tighter than tag/folder links
    const w = e.kind === "tag" ? 0.55 : e.kind === "folder" ? 0.72 : 1.0;
    edgeWeight.push(w);
  }
  const edgeCount = edgeSrc.length;

  const centerIdx = centerId ? (idToIdx.get(centerId) ?? -1) : -1;
  // T060: Gently boost repulsion & collision on large uncentered global graphs
  // so the default 136-node landing view stays breathable with zero clumping.
  const isLargeGlobal = !centerId && count > 25;
  const repulsionK = (400 + repelForce * 3200) * (isLargeGlobal ? 1.22 : 1);
  const collisionPad = isLargeGlobal ? 24 : 18;
  const gravityK = 0.006 + centerForce * 0.045;
  const springK = 0.02 + linkForce * 0.14;
  const minDistSq = 144; // 12px^2 floor to avoid numerical blowup
  const maxStep = 24;
  const padX = 36;
  const padY = 32;

  for (let iter = 0; iter < iterations; iter++) {
    // Simulated annealing cooling factor
    const alpha = 1 - (iter / iterations) * 0.65;
    const damping = 0.76;

    // 1. Pairwise repulsion (Coulomb-like with soft cutoff for compactness)
    for (let i = 0; i < count; i++) {
      const xi = xs[i];
      const yi = ys[i];
      const r_i = radii[i];
      for (let j = i + 1; j < count; j++) {
        let dx = xi - xs[j];
        let dy = yi - ys[j];
        let distSq = dx * dx + dy * dy;
        if (distSq < 0.01) {
          dx = ((i - j) % 2 === 0 ? 1 : -1) * 0.5;
          dy = 0.5;
          distSq = 0.5;
        }
        const effDistSq = distSq < minDistSq ? minDistSq : distSq;
        const dist = Math.sqrt(effDistSq);
        const force = (repulsionK / effDistSq) * alpha;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        vxs[i] += fx;
        vys[i] += fy;
        vxs[j] -= fx;
        vys[j] -= fy;

        // Dynamic per-pair collision avoidance for overlapping nodes
        const minGap = r_i + radii[j] + collisionPad;
        if (dist < minGap) {
          const push = (minGap - dist) * 0.45 * alpha;
          const px = (dx / dist) * push;
          const py = (dy / dist) * push;
          vxs[i] += px;
          vys[i] += py;
          vxs[j] -= px;
          vys[j] -= py;
        }
      }
    }

    // 2. Spring attraction along edges toward linkDistance
    for (let e = 0; e < edgeCount; e++) {
      const si = edgeSrc[e];
      const ti = edgeTgt[e];
      const dx = xs[ti] - xs[si];
      const dy = ys[ti] - ys[si];
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
      const targetLen =
        edgeWeight[e] < 0.8 ? linkDistance * 1.15 : linkDistance;
      const disp = (dist - targetLen) * springK * edgeWeight[e] * alpha;
      const fx = (dx / dist) * disp;
      const fy = (dy / dist) * disp;
      vxs[si] += fx;
      vys[si] += fy;
      vxs[ti] -= fx;
      vys[ti] -= fy;
    }

    // 3. Center gravity + velocity integration
    for (let i = 0; i < count; i++) {
      if (i === centerIdx) {
        xs[i] = cx;
        ys[i] = cy;
        vxs[i] = 0;
        vys[i] = 0;
        continue;
      }

      // Higher-degree hubs gravitate slightly more toward center
      const hubBoost = 1 + Math.min(0.6, degs[i] * 0.04);
      vxs[i] += (cx - xs[i]) * gravityK * hubBoost * alpha;
      vys[i] += (cy - ys[i]) * gravityK * hubBoost * alpha;

      vxs[i] *= damping;
      vys[i] *= damping;

      const stepLen = Math.hypot(vxs[i], vys[i]);
      if (stepLen > maxStep) {
        const s = maxStep / stepLen;
        vxs[i] *= s;
        vys[i] *= s;
      }

      xs[i] = clamp(xs[i] + vxs[i], padX, width - padX);
      ys[i] = clamp(ys[i] + vys[i], padY, height - padY);
    }
  }

  return nodes.map((n, i) => ({
    ...n,
    x: Math.round(xs[i] * 10) / 10,
    y: Math.round(ys[i] * 10) / 10,
  }));
}

export const GLOBAL_GRAPH_TOP_HUB_LIMIT = 12;
export const GLOBAL_GRAPH_LOD_ZOOM_THRESHOLD = 1.5;
export const GLOBAL_GRAPH_LOD_NODE_THRESHOLD = 25;

/**
 * Deterministically picks the top-N hub node IDs by degree descending
 * (tie-broken by id ascending) for uncentered global graph label LOD.
 */
export function computeTopHubNodeIds(
  nodes: readonly ForceLayoutNodeInput[],
  topN: number = GLOBAL_GRAPH_TOP_HUB_LIMIT
): Set<string> {
  if (topN <= 0 || nodes.length === 0) return new Set();
  const sorted = [...nodes].sort((a, b) => {
    const dDiff = (b.degree ?? 0) - (a.degree ?? 0);
    if (dDiff !== 0) return dDiff;
    return a.id.localeCompare(b.id);
  });
  return new Set(sorted.slice(0, topN).map((n) => n.id));
}

export interface GraphLabelVisibilityInput {
  nodeId: string;
  degree: number;
  showAllLabels: boolean;
  isFocused: boolean;
  isSelected: boolean;
  nodeHop: number | undefined;
  hop2Count: number;
  zoom: number;
  textFadeThreshold: number;
  hasCenter: boolean;
  totalNodes: number;
  topHubIds: ReadonlySet<string>;
}

/**
 * T060 (U64): Zoom-level label LOD for global `/graph`.
 * When uncentered (`!hasCenter`), zoomed out (`zoom < 1.5`), and dense (`totalNodes > 25`),
 * renders labels ONLY for top-N hubs + hovered/selected + 1-hop neighbors unless
 * the user explicitly enables `showAllLabels`.
 */
export function shouldRenderGraphNodeLabel(
  input: GraphLabelVisibilityInput
): boolean {
  if (
    input.showAllLabels ||
    input.isFocused ||
    input.isSelected ||
    input.nodeHop === 1
  ) {
    return true;
  }

  const isGlobalDenseLod =
    !input.hasCenter &&
    input.zoom < GLOBAL_GRAPH_LOD_ZOOM_THRESHOLD &&
    input.totalNodes > GLOBAL_GRAPH_LOD_NODE_THRESHOLD;

  if (isGlobalDenseLod) {
    return input.topHubIds.has(input.nodeId);
  }

  return (
    (input.nodeHop === 2 && input.hop2Count <= 12) ||
    (input.zoom >= input.textFadeThreshold && input.degree >= 4)
  );
}
