export const MIN_MERMAID_ZOOM = 0.5;
export const MAX_MERMAID_ZOOM = 8.0;
export const MAX_EXPORT_DIMENSION = 4096;

export interface DiagramTransform {
  zoom: number;
  tx: number;
  ty: number;
}

export interface SvgDimensions {
  width: number;
  height: number;
  minX: number;
  minY: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function clampMermaidZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return round2(Math.min(MAX_MERMAID_ZOOM, Math.max(MIN_MERMAID_ZOOM, zoom)));
}

/**
 * Smart step zoom clamped to [0.5, 8.0]:
 *  - < 2x:  step 0.25
 *  - 2x-4x: step 0.5
 *  - 4x-8x: step 1.0
 */
export function computeZoomStep(
  current: number,
  direction: "in" | "out"
): number {
  const safe = clampMermaidZoom(current);
  if (direction === "in") {
    const step = safe < 2 ? 0.25 : safe < 4 ? 0.5 : 1.0;
    return clampMermaidZoom(safe + step);
  }
  const step = safe > 4 ? 1.0 : safe > 2 ? 0.5 : 0.25;
  return clampMermaidZoom(safe - step);
}

/**
 * Compute zoom and translation to fit & center an SVG inside a viewport.
 * Fit zoom is clamped to [0.5, 4.0] so tiny diagrams don't over-magnify.
 */
export function computeFitTransform(
  svgW: number,
  svgH: number,
  viewportW: number,
  viewportH: number,
  padding = 32
): DiagramTransform {
  if (
    !Number.isFinite(svgW) ||
    !Number.isFinite(svgH) ||
    !Number.isFinite(viewportW) ||
    !Number.isFinite(viewportH) ||
    svgW <= 0 ||
    svgH <= 0 ||
    viewportW <= 0 ||
    viewportH <= 0
  ) {
    return { zoom: 1, tx: 0, ty: 0 };
  }

  const availW = Math.max(1, viewportW - padding * 2);
  const availH = Math.max(1, viewportH - padding * 2);
  const rawScale = Math.min(availW / svgW, availH / svgH);
  const zoom = round2(Math.min(4.0, Math.max(MIN_MERMAID_ZOOM, rawScale)));
  const tx = Math.round((viewportW - svgW * zoom) / 2);
  const ty = Math.round((viewportH - svgH * zoom) / 2);
  return { zoom, tx, ty };
}

/**
 * Cursor-centered zoom: keeps the diagram coordinate under (cursorX, cursorY)
 * anchored to the same screen pixel when zoom changes.
 */
export function computeWheelZoomTransform(
  current: DiagramTransform,
  nextZoom: number,
  cursorX: number,
  cursorY: number
): DiagramTransform {
  const zoom = clampMermaidZoom(nextZoom);
  if (zoom === current.zoom || current.zoom <= 0) {
    return { ...current, zoom };
  }
  const contentX = (cursorX - current.tx) / current.zoom;
  const contentY = (cursorY - current.ty) / current.zoom;
  return {
    zoom,
    tx: Math.round(cursorX - contentX * zoom),
    ty: Math.round(cursorY - contentY * zoom),
  };
}

export function extractSvgDimensions(svgHtml: string): SvgDimensions {
  const openTagMatch = svgHtml.match(/<svg\b[^>]*>/i);
  const openTag = openTagMatch?.[0] ?? "";

  const vbMatch = openTag.match(
    /\bviewBox\s*=\s*["']\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i
  );
  if (vbMatch) {
    const minX = Number(vbMatch[1]);
    const minY = Number(vbMatch[2]);
    const width = Number(vbMatch[3]);
    const height = Number(vbMatch[4]);
    if (
      Number.isFinite(width) &&
      Number.isFinite(height) &&
      width > 0 &&
      height > 0
    ) {
      return {
        width,
        height,
        minX: Number.isFinite(minX) ? minX : 0,
        minY: Number.isFinite(minY) ? minY : 0,
      };
    }
  }

  const widthMatch = openTag.match(/\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  const heightMatch = openTag.match(/\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  const parsedW = widthMatch ? Number(widthMatch[1]) : NaN;
  const parsedH = heightMatch ? Number(heightMatch[1]) : NaN;

  return {
    width: Number.isFinite(parsedW) && parsedW > 0 ? parsedW : 800,
    height: Number.isFinite(parsedH) && parsedH > 0 ? parsedH : 400,
    minX: 0,
    minY: 0,
  };
}

/**
 * Ensures standalone SVG XML with explicit xmlns, numeric width/height from viewBox,
 * and a solid theme-matched background <rect> so exported PNGs look crisp in Light & Dark themes.
 */
export function prepareSvgForExport(
  svgHtml: string,
  bgHex: string
): { svg: string; width: number; height: number } {
  const safeBg = /^#[0-9a-fA-F]{3,8}$/.test(bgHex.trim())
    ? bgHex.trim()
    : "#FAFAFA";
  const dims = extractSvgDimensions(svgHtml);
  const width = Math.ceil(dims.width);
  const height = Math.ceil(dims.height);

  const openTagMatch = svgHtml.match(/<svg\b[^>]*>/i);
  if (!openTagMatch) {
    return { svg: svgHtml, width, height };
  }

  let openTag = openTagMatch[0];
  if (!/\bxmlns\s*=/i.test(openTag)) {
    openTag = openTag.replace(
      /^<svg\b/i,
      '<svg xmlns="http://www.w3.org/2000/svg"'
    );
  }
  if (!/\bxmlns:xlink\s*=/i.test(openTag)) {
    openTag = openTag.replace(
      /^<svg\b/i,
      '<svg xmlns:xlink="http://www.w3.org/1999/xlink"'
    );
  }

  if (/\bwidth\s*=\s*["'][^"']*["']/i.test(openTag)) {
    openTag = openTag.replace(
      /\bwidth\s*=\s*["'][^"']*["']/i,
      `width="${width}"`
    );
  } else {
    openTag = openTag.replace(/>$/, ` width="${width}">`);
  }

  if (/\bheight\s*=\s*["'][^"']*["']/i.test(openTag)) {
    openTag = openTag.replace(
      /\bheight\s*=\s*["'][^"']*["']/i,
      `height="${height}"`
    );
  } else {
    openTag = openTag.replace(/>$/, ` height="${height}">`);
  }

  if (!/\bviewBox\s*=/i.test(openTag)) {
    openTag = openTag.replace(
      />$/,
      ` viewBox="${dims.minX} ${dims.minY} ${dims.width} ${dims.height}">`
    );
  }

  const bgRect = `<rect x="${dims.minX}" y="${dims.minY}" width="${dims.width}" height="${dims.height}" fill="${safeBg}" />`;
  const svg = svgHtml.replace(openTagMatch[0], `${openTag}${bgRect}`);
  return { svg, width, height };
}

export function computeExportScale(
  width: number,
  height: number,
  maxDim = MAX_EXPORT_DIMENSION
): number {
  const maxSide = Math.max(1, width, height);
  const desired = maxSide <= 1200 ? 3 : 2;
  return Math.max(1, Math.min(desired, maxDim / maxSide));
}

export async function renderSvgToPngBlob(
  svgHtml: string,
  bgHex: string
): Promise<Blob> {
  const { svg, width, height } = prepareSvgForExport(svgHtml, bgHex);
  const scale = computeExportScale(width, height);
  const canvasW = Math.max(1, Math.round(width * scale));
  const canvasH = Math.max(1, Math.round(height * scale));
  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Failed to rasterize SVG image"));
    image.src = dataUri;
  });

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  const safeBg = /^#[0-9a-fA-F]{3,8}$/.test(bgHex.trim())
    ? bgHex.trim()
    : "#FAFAFA";
  ctx.fillStyle = safeBg;
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.drawImage(img, 0, 0, canvasW, canvasH);

  return await new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Canvas toBlob returned null"));
        }
      }, "image/png");
    } catch (err) {
      reject(err instanceof Error ? err : new Error("Canvas export failed"));
    }
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadMermaidSvgAsPng(
  svgHtml: string,
  bgHex: string,
  filename = "mermaid-diagram.png"
): Promise<void> {
  try {
    const blob = await renderSvgToPngBlob(svgHtml, bgHex);
    triggerBlobDownload(blob, filename);
  } catch {
    const { svg } = prepareSvgForExport(svgHtml, bgHex);
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    triggerBlobDownload(svgBlob, filename.replace(/\.png$/i, ".svg"));
  }
}

export async function copyMermaidSvgAsPng(
  svgHtml: string,
  bgHex: string,
  filename = "mermaid-diagram.png"
): Promise<"copied" | "downloaded"> {
  try {
    const blob = await renderSvgToPngBlob(svgHtml, bgHex);
    if (
      typeof ClipboardItem !== "undefined" &&
      typeof navigator !== "undefined" &&
      typeof navigator.clipboard?.write === "function"
    ) {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        return "copied";
      } catch {
        // Clipboard permission denied or insecure context -> fall back to download
      }
    }
    triggerBlobDownload(blob, filename);
    return "downloaded";
  } catch {
    // Tainted canvas or rasterization failure -> fall back to standalone SVG download
    const { svg } = prepareSvgForExport(svgHtml, bgHex);
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    triggerBlobDownload(svgBlob, filename.replace(/\.png$/i, ".svg"));
    return "downloaded";
  }
}

/**
 * Sanitizes Mermaid v11 flowchart/graph node labels that contain unquoted
 * parentheses (e.g. Big-O notation like `Greedy[Greedy Algorithm - O(N log N)]`),
 * which Mermaid v11's stricter parser rejects unless quoted.
 * Preserves stadium `([...])`, cylinder `[(...)]`, subroutine `[[...]]`,
 * trapezoid `[/.../]`, already-quoted `["..."]`, and non-flowchart diagrams.
 */
export function sanitizeMermaidDiagramSource(code: string): string {
  const lines = code.split(/\r?\n/);
  const firstDirective = lines.find((line) => {
    const trimmed = line.trim();
    return trimmed.length > 0 && !trimmed.startsWith("%%");
  });

  if (!firstDirective || !/^\s*(?:flowchart|graph)\b/i.test(firstDirective)) {
    return code;
  }

  return lines
    .map((line) => {
      if (/^\s*%%/.test(line)) return line;
      return line.replace(
        /(\b[A-Za-z_][A-Za-z0-9_-]*)\[([^\]\r\n]+)\]/g,
        (full, id: string, inner: string) => {
          if (!/[()]/.test(inner)) return full;
          if (/^["([/\\]/.test(inner)) return full;
          const escaped = inner.replace(/"/g, "#quot;");
          return `${id}["${escaped}"]`;
        }
      );
    })
    .join("\n");
}
