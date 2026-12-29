export interface BacklinkSnippetResult {
  snippet: string;
  matchedLink: string;
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function cleanMarkdownInline(text: string): string {
  return text
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts a concise (<= maxLength) contextual snippet around a `[[wikilink]]`
 * mention in an Obsidian Markdown note, skipping YAML frontmatter and fenced code blocks.
 */
export function extractBacklinkSnippet(
  markdown: string,
  targetSlugOrTitle: string,
  maxLength = 220
): BacklinkSnippetResult | null {
  const target = targetSlugOrTitle.trim();
  if (!target) return null;

  const baseTarget = target.split("/").pop() || target;
  const pattern = new RegExp(
    `\\[\\[(?:[^\\]|]*\\/)?(${escapeRegex(target)}|${escapeRegex(baseTarget)})(?:\\|([^\\]]+))?\\]\\]`,
    "i"
  );

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let inFrontmatter = false;
  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (i === 0 && trimmed === "---") {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (trimmed === "---") inFrontmatter = false;
      continue;
    }
    if (/^(`{3,}|~{3,})/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence || !trimmed) continue;

    const match = trimmed.match(pattern);
    if (!match) continue;

    const matchedLink = (match[2] || match[1]).trim();
    const cleaned = cleanMarkdownInline(trimmed.replace(/^[-*+>#\s]+/, ""));
    const snippet =
      cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 1).trimEnd()}…` : cleaned;

    return { snippet, matchedLink };
  }

  return null;
}
