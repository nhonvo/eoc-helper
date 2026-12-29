/** Pure helpers for inline footnote previews and the "Xm left" reading pill. */

export function footnoteTargetId(href: string | null | undefined): string | null {
  if (!href) return null;
  const hash = href.includes("#") ? href.slice(href.indexOf("#") + 1) : "";
  return /^(?:user-content-)?fn-/.test(hash) ? hash : null;
}

/** Strip back-reference arrows / whitespace and truncate for a compact popover. */
export function cleanFootnoteText(raw: string, max = 280): string {
  const text = raw
    .replace(/[\u21a9\u21a9\ufe0e\u21a9\ufe0f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/**
 * Clamp a popover horizontally so it never leaves the viewport
 * (prevents horizontal overflow on a 360px phone).
 */
export function clampPopoverLeft(
  anchorCenterX: number,
  popoverWidth: number,
  viewportWidth: number,
  margin = 12
): number {
  const ideal = anchorCenterX - popoverWidth / 2;
  const max = viewportWidth - popoverWidth - margin;
  return Math.max(margin, Math.min(ideal, Math.max(margin, max)));
}

/** "Xm left" / "✓ Read" / null (hidden before 5% scrolled). */
export function formatTimeLeft(readingTimeMin: number, progressPct: number): string | null {
  if (!Number.isFinite(progressPct) || progressPct < 5) return null;
  if (progressPct >= 98) return "✓ Read";
  const left = Math.max(1, Math.ceil(readingTimeMin * (1 - progressPct / 100)));
  return `${left}m left`;
}
