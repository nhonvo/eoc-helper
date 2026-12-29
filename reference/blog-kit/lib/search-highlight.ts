export interface HighlightSegment {
  text: string;
  match: boolean;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function tokenizeSearchQuery(query: string): string[] {
  const cleaned = query.trim().replace(/^[#/]+/, "").trim();
  if (!cleaned) return [];
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const part of cleaned.split(/\s+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    terms.push(trimmed);
  }
  // Sort longest first so overlapping prefixes highlight the longest match
  return terms.sort((a, b) => b.length - a.length);
}

/**
 * Extracts a concise window around the first matched query term (or start of text).
 */
export function buildMatchedSnippet(
  text: string,
  query: string,
  maxLen = 150
): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  const limit = Math.max(20, Math.floor(maxLen));
  if (normalized.length <= limit) return normalized;

  const terms = tokenizeSearchQuery(query);
  if (terms.length === 0) {
    return `${normalized.slice(0, limit - 1).trimEnd()}…`;
  }

  const lower = normalized.toLowerCase();
  let firstMatchIdx = -1;
  let firstMatchLen = 0;

  for (const term of terms) {
    const idx = lower.indexOf(term.toLowerCase());
    if (idx !== -1 && (firstMatchIdx === -1 || idx < firstMatchIdx)) {
      firstMatchIdx = idx;
      firstMatchLen = term.length;
    }
  }

  if (firstMatchIdx === -1) {
    return `${normalized.slice(0, limit - 1).trimEnd()}…`;
  }

  const contextBefore = Math.floor((limit - firstMatchLen) * 0.35);
  let start = Math.max(0, firstMatchIdx - contextBefore);
  let end = start + limit;

  if (end > normalized.length) {
    end = normalized.length;
    start = Math.max(0, end - limit);
  }

  // Nudge start to a word boundary when not cutting into the match itself
  if (start > 0) {
    const nextSpace = normalized.indexOf(" ", start);
    if (nextSpace !== -1 && nextSpace < firstMatchIdx) {
      start = nextSpace + 1;
    }
  }

  // Nudge end to a word boundary when truncating the tail
  if (end < normalized.length) {
    const prevSpace = normalized.lastIndexOf(" ", end);
    if (prevSpace > firstMatchIdx + firstMatchLen) {
      end = prevSpace;
    }
  }

  const prefix = start > 0 ? "…" : "";
  const suffix = end < normalized.length ? "…" : "";
  return `${prefix}${normalized.slice(start, end).trim()}${suffix}`;
}

/**
 * Splits text into safe React-renderable segments with case-insensitive multi-term matching.
 * Zero dangerouslySetInnerHTML required.
 */
export function splitHighlightSegments(
  text: string,
  query: string
): HighlightSegment[] {
  if (!text) return [];
  const terms = tokenizeSearchQuery(query);
  if (terms.length === 0) {
    return [{ text, match: false }];
  }

  const pattern = new RegExp(`(${terms.map(escapeRegex).join("|")})`, "gi");
  const rawParts = text.split(pattern);
  const segments: HighlightSegment[] = [];

  for (let i = 0; i < rawParts.length; i++) {
    const part = rawParts[i];
    if (!part) continue;
    const isMatch = i % 2 === 1;
    const prev = segments[segments.length - 1];
    if (prev && prev.match === isMatch) {
      prev.text += part;
    } else {
      segments.push({ text: part, match: isMatch });
    }
  }

  return segments.length > 0 ? segments : [{ text, match: false }];
}
