import { describe, expect, it } from "vitest";
import {
  MAX_MERMAID_ZOOM,
  MIN_MERMAID_ZOOM,
  computeExportScale,
  computeFitTransform,
  computeWheelZoomTransform,
  computeZoomStep,
  extractSvgDimensions,
  prepareSvgForExport,
  sanitizeMermaidDiagramSource,
} from "./mermaid-export";

describe("mermaid-export helpers", () => {
  it("steps zoom cleanly across [0.5, 8.0] with smart increments", () => {
    expect(computeZoomStep(1.0, "in")).toBe(1.25);
    expect(computeZoomStep(1.75, "in")).toBe(2.0);
    expect(computeZoomStep(2.0, "in")).toBe(2.5);
    expect(computeZoomStep(3.5, "in")).toBe(4.0);
    expect(computeZoomStep(4.0, "in")).toBe(5.0);
    expect(computeZoomStep(8.0, "in")).toBe(MAX_MERMAID_ZOOM);

    expect(computeZoomStep(8.0, "out")).toBe(7.0);
    expect(computeZoomStep(5.0, "out")).toBe(4.0);
    expect(computeZoomStep(4.0, "out")).toBe(3.5);
    expect(computeZoomStep(2.5, "out")).toBe(2.0);
    expect(computeZoomStep(2.0, "out")).toBe(1.75);
    expect(computeZoomStep(0.5, "out")).toBe(MIN_MERMAID_ZOOM);
  });

  it("computes fit-to-viewport transform clamped to [0.5, 4.0] and centered", () => {
    const wide = computeFitTransform(1600, 200, 864, 600, 32);
    expect(wide.zoom).toBe(0.5);
    expect(wide.tx).toBe(Math.round((864 - 1600 * 0.5) / 2));
    expect(wide.ty).toBe(Math.round((600 - 200 * 0.5) / 2));

    const small = computeFitTransform(100, 50, 1000, 800, 32);
    expect(small.zoom).toBe(4.0);
    expect(small.tx).toBe(Math.round((1000 - 100 * 4.0) / 2));
    expect(small.ty).toBe(Math.round((800 - 50 * 4.0) / 2));

    const invalid = computeFitTransform(0, 100, 800, 600);
    expect(invalid).toEqual({ zoom: 1, tx: 0, ty: 0 });
  });

  it("keeps cursor anchor stable during wheel zoom", () => {
    const next = computeWheelZoomTransform(
      { zoom: 1, tx: 100, ty: 50 },
      2,
      300,
      150
    );
    expect(next.zoom).toBe(2);
    // Point (200, 100) in content space remains at screen (300, 150)
    expect(next.tx).toBe(-100);
    expect(next.ty).toBe(-50);
  });

  it("extracts dimensions from viewBox or numeric attributes", () => {
    const vb = extractSvgDimensions(
      '<svg id="mmd-1" width="100%" viewBox="-8 -8 1240.5 180.2"><g/></svg>'
    );
    expect(vb).toEqual({ width: 1240.5, height: 180.2, minX: -8, minY: -8 });

    const attrs = extractSvgDimensions(
      '<svg width="640" height="320"><g/></svg>'
    );
    expect(attrs).toEqual({ width: 640, height: 320, minX: 0, minY: 0 });
  });

  it("prepares standalone SVG with xmlns, numeric width/height, and theme background rect", () => {
    const raw =
      '<svg id="mmd-test" width="100%" style="max-width: 1200px;" viewBox="0 0 1200 150"><g><text>Agent</text></g></svg>';
    const prepared = prepareSvgForExport(raw, "#0B0D11");

    expect(prepared.width).toBe(1200);
    expect(prepared.height).toBe(150);
    expect(prepared.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(prepared.svg).toContain('width="1200"');
    expect(prepared.svg).toContain('height="150"');
    expect(prepared.svg).toContain(
      '<rect x="0" y="0" width="1200" height="150" fill="#0B0D11" />'
    );
  });

  it("caps high-DPI export scale at 4096px max dimension", () => {
    expect(computeExportScale(800, 200)).toBe(3);
    expect(computeExportScale(1800, 400)).toBe(2);
    expect(computeExportScale(3000, 500)).toBeCloseTo(4096 / 3000, 5);
  });

  it("quotes unquoted flowchart node labels containing Big-O parentheses", () => {
    const src = [
      "flowchart TD",
      "    Start([Problem Instance]) --> Q1{Optimal Substructure?}",
      "    Q2 -- Yes --> Greedy[Greedy Algorithm - O(N log N) or O(N)]",
    ].join("\n");

    const sanitized = sanitizeMermaidDiagramSource(src);
    expect(sanitized).toContain(
      'Q2 -- Yes --> Greedy["Greedy Algorithm - O(N log N) or O(N)"]'
    );
    expect(sanitized).toContain("Start([Problem Instance])");
  });

  it("preserves already-quoted labels, stadium, cylinder, subroutine, and trapezoid shapes", () => {
    const src = [
      "graph LR",
      '    Subsets["Ground Set E with Weights w(e)"] --> DB[(Cache (v2))]',
      "    DB --> Sub[[Helper f(x)]]",
      "    Sub --> Trap[/Input (raw)/]",
      "    Trap --> End([Done (ok)])",
    ].join("\n");

    expect(sanitizeMermaidDiagramSource(src)).toBe(src);
  });

  it("escapes internal double quotes when auto-quoting unquoted labels with parens", () => {
    const src = 'flowchart LR\n  A[Compute "fast" O(N)] --> B[Plain Label]';
    expect(sanitizeMermaidDiagramSource(src)).toBe(
      'flowchart LR\n  A["Compute #quot;fast#quot; O(N)"] --> B[Plain Label]'
    );
  });

  it("leaves non-flowchart diagrams (mindmap, classDiagram) untouched", () => {
    const mindmap = "mindmap\n  root((Algorithms))\n    Greedy[O(N log N)]";
    const classDiag = "classDiagram\n  class Solver {\n    +solve(n)\n  }";
    expect(sanitizeMermaidDiagramSource(mindmap)).toBe(mindmap);
    expect(sanitizeMermaidDiagramSource(classDiag)).toBe(classDiag);
  });
});
