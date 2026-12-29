export type CheatsheetItemKind = "heading" | "callout" | "table" | "code" | "summary";

export interface CheatsheetItem {
  kind: CheatsheetItemKind;
  html: string;
}

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Scan top-level HTML elements in a balanced, regex-safe single pass.
 * Works identically in Node SSR and Browser without needing a DOM parser.
 */
function splitTopLevelElements(html: string): Array<{ tag: string; openTag: string; outerHtml: string }> {
  const results: Array<{ tag: string; openTag: string; outerHtml: string }> = [];
  const len = html.length;
  let i = 0;

  while (i < len) {
    const start = html.indexOf("<", i);
    if (start === -1) break;

    // Skip HTML comments
    if (html.startsWith("<!--", start)) {
      const commentEnd = html.indexOf("-->", start + 4);
      i = commentEnd === -1 ? len : commentEnd + 3;
      continue;
    }

    // Skip stray closing tags
    if (html[start + 1] === "/") {
      const closeEnd = html.indexOf(">", start + 2);
      i = closeEnd === -1 ? len : closeEnd + 1;
      continue;
    }

    const openEnd = html.indexOf(">", start + 1);
    if (openEnd === -1) break;

    const openTag = html.slice(start, openEnd + 1);
    const tagMatch = openTag.match(/^<([a-zA-Z][a-zA-Z0-9-]*)/);
    if (!tagMatch) {
      i = openEnd + 1;
      continue;
    }

    const tag = tagMatch[1].toLowerCase();
    const selfClosing = openTag.endsWith("/>") || VOID_TAGS.has(tag);
    if (selfClosing) {
      results.push({ tag, openTag, outerHtml: openTag });
      i = openEnd + 1;
      continue;
    }

    // Balance nested tags of the same tag name
    let depth = 1;
    let cursor = openEnd + 1;
    const tagRe = new RegExp(`<(\\/)?${tag}(?=[\\s/>])[^>]*>`, "gi");
    tagRe.lastIndex = cursor;

    let match: RegExpExecArray | null;
    let endPos = len;
    while ((match = tagRe.exec(html)) !== null) {
      const isClosing = Boolean(match[1]);
      const isSelf = !isClosing && match[0].endsWith("/>");
      if (isSelf) continue;
      depth += isClosing ? -1 : 1;
      if (depth === 0) {
        endPos = match.index + match[0].length;
        break;
      }
    }

    results.push({
      tag,
      openTag,
      outerHtml: html.slice(start, endPos),
    });
    i = endPos;
  }

  return results;
}

function isCalloutOpenTag(tag: string, openTag: string): boolean {
  if (tag === "blockquote") return true;
  if (tag === "details") return true;
  if (tag === "div") {
    return /\bclass\s*=\s*["'][^"']*\b(callout|admonition|summary|mermaid-block|code-block)\b/i.test(
      openTag
    );
  }
  return false;
}

function isCodeWrapper(tag: string, openTag: string, outerHtml: string): boolean {
  if (tag === "pre") return true;
  if (tag === "figure" && /<pre[\s>]/i.test(outerHtml)) return true;
  if (tag === "div" && /\bdata-rehype-pretty-code-fragment\b/i.test(openTag)) return true;
  return false;
}

function isTableWrapper(tag: string, outerHtml: string): boolean {
  if (tag === "table") return true;
  if (tag === "div" && /<table[\s>]/i.test(outerHtml) && !/<p[\s>]/i.test(outerHtml)) {
    return true;
  }
  return false;
}

function isShortDefinitionParagraph(tag: string, outerHtml: string): boolean {
  if (tag !== "p") return false;
  if (!/<(strong|b|code|mark)[\s>]/i.test(outerHtml)) return false;
  const plain = stripHtmlTags(outerHtml);
  return plain.length > 0 && plain.length <= 160;
}

/**
 * Extracts high-signal Cheat-Sheet blocks (headings, callouts/summaries,
 * tables, code blocks, and short bold/code definitions) while stripping
 * long narrative prose paragraphs.
 */
export function extractCheatsheetItems(html: string): CheatsheetItem[] {
  if (!html || typeof html !== "string") return [];

  const blocks = splitTopLevelElements(html);
  const items: CheatsheetItem[] = [];

  for (const block of blocks) {
    const { tag, openTag, outerHtml } = block;

    if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") {
      items.push({ kind: "heading", html: outerHtml });
    } else if (isCodeWrapper(tag, openTag, outerHtml)) {
      items.push({ kind: "code", html: outerHtml });
    } else if (isTableWrapper(tag, outerHtml)) {
      items.push({ kind: "table", html: outerHtml });
    } else if (isCalloutOpenTag(tag, openTag)) {
      items.push({ kind: "callout", html: outerHtml });
    } else if (isShortDefinitionParagraph(tag, outerHtml)) {
      items.push({ kind: "summary", html: outerHtml });
    }
  }

  return items;
}

/**
 * Returns compact Cheat-Sheet HTML combining all extracted high-signal blocks.
 */
export function extractCheatsheetHtml(html: string): string {
  const items = extractCheatsheetItems(html);
  if (items.length === 0) return "";
  return items.map((item) => item.html).join("\n");
}
