import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeSlug from "rehype-slug";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import rehypeStringify from "rehype-stringify";
import type { NoteHeading } from "@/types/blog";
import { computeTaskItemId, normalizeTaskText } from "./checklist";

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/[^a-z0-9\u00C0-\u024F\u1E00-\u1EFF\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function extractHeadings(markdown: string): NoteHeading[] {
  const headings: NoteHeading[] = [];
  const lines = markdown.split(/\r?\n/);
  let inCodeFence = false;
  const seen = new Map<string, number>();

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;
    const m = line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const depth = m[1].length;
    const text = m[2].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
    const baseId = slugifyHeading(text) || `section-${headings.length + 1}`;
    const count = seen.get(baseId) ?? 0;
    seen.set(baseId, count + 1);
    const id = count === 0 ? baseId : `${baseId}-${count}`;
    headings.push({ depth, text, id });
  }
  return headings;
}

export function extractWikilinks(markdown: string): string[] {
  const links = new Set<string>();
  const re = /(?<!!)\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(markdown)) !== null) {
    const target = match[1].trim();
    if (target) links.add(target);
  }
  return Array.from(links);
}

const IMAGE_EMBED_EXT_RE = /\.(png|jpe?g|webp|gif|svg|avif)$/i;

function encodeMediaPath(rawTarget: string): string {
  const cleaned = rawTarget
    .trim()
    .replace(/\\/g, "/")
    .replace(/^(?:\.\/|\/)+/, "");
  return (
    "/media/" +
    cleaned
      .split("/")
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join("/")
  );
}

function cleanImageAltFromPath(rawTarget: string): string {
  const base = rawTarget.trim().replace(/\\/g, "/").split("/").pop() || rawTarget;
  return base
    .replace(IMAGE_EMBED_EXT_RE, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim() || "image";
}

function transformObsidianEmbedsAndLinks(
  segment: string,
  resolveSlug: (target: string) => string | null
): string {
  // 1. Obsidian image embeds: ![[asset.webp]] or ![[asset.webp|500]] or ![[asset.webp|Alt text|600]]
  const withImages = segment.replace(
    /!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
    (full, rawTarget: string, rawAlias?: string) => {
      const target = rawTarget.trim();
      if (!IMAGE_EMBED_EXT_RE.test(target)) return full;

      const src = encodeMediaPath(target);
      let alt = cleanImageAltFromPath(target);
      let width: string | null = null;

      if (rawAlias && rawAlias.trim()) {
        const aliasParts = rawAlias
          .split("|")
          .map((p) => p.trim())
          .filter(Boolean);
        for (const part of aliasParts) {
          const dimMatch = part.match(/^(\d{2,4})(?:x\d{2,4})?$/i);
          if (dimMatch) {
            width = dimMatch[1];
          } else {
            alt = part;
          }
        }
      }

      const safeAlt = alt.replace(/[\[\]]/g, "");
      if (width) {
        return `![${safeAlt}](${src} "obsidian-width=${width}")`;
      }
      return `![${safeAlt}](${src})`;
    }
  );

  // 2. Obsidian note wikilinks: [[Target#Anchor|Alias]]
  return withImages.replace(
    /(?<!!)\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g,
    (_full, rawTarget: string, rawAnchor?: string, rawAlias?: string) => {
      const target = rawTarget.trim();
      const label = (rawAlias || target.split("/").pop() || target).trim();
      const resolved = resolveSlug(target);
      if (!resolved) return `**${label}**`;
      const anchor = rawAnchor ? `#${slugifyHeading(rawAnchor)}` : "";
      return `[${label}](/notes/${resolved}${anchor})`;
    }
  );
}

export function preprocessObsidianMarkdown(
  markdown: string,
  resolveSlug: (target: string) => string | null
): string {
  const parts = markdown.split(/(```[\s\S]*?```)/g);
  return parts
    .map((segment, idx) => {
      if (idx % 2 === 1) return segment;
      // Also preserve inline code spans (`...`) untouched
      const inlineParts = segment.split(/(`[^`\n]+`)/g);
      return inlineParts
        .map((sub, subIdx) =>
          subIdx % 2 === 1 ? sub : transformObsidianEmbedsAndLinks(sub, resolveSlug)
        )
        .join("");
    })
    .join("");
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const CALLOUT_TYPES = new Set([
  "note",
  "info",
  "tip",
  "hint",
  "important",
  "warning",
  "caution",
  "danger",
  "example",
  "summary",
  "tldr",
  "question",
]);

function toBase64Utf8(str: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(str, "utf8").toString("base64");
  }
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function postProcessHtml(
  html: string,
  mermaidBlocks: Map<string, string>,
  chartBlocks: Map<string, string>,
  quizBlocks: Map<string, string>
): string {
  let out = html;

  for (const [token, code] of mermaidBlocks.entries()) {
    const b64 = toBase64Utf8(code);
    const replacement = `<div class="mermaid-diagram" data-mermaid="${escapeAttr(b64)}"><div class="mermaid-loading">Rendering diagram…</div></div>`;
    out = out.replace(new RegExp(`<p>${token}</p>|${token}`, "g"), replacement);
  }

  for (const [token, code] of chartBlocks.entries()) {
    const b64 = toBase64Utf8(code);
    const replacement = `<div class="inline-chart-block" data-chart="${escapeAttr(b64)}"><div class="mermaid-loading">Rendering chart…</div></div>`;
    out = out.replace(new RegExp(`<p>${token}</p>|${token}`, "g"), replacement);
  }

  for (const [token, code] of quizBlocks.entries()) {
    const b64 = toBase64Utf8(code);
    const replacement = `<div class="inline-quiz-block" data-quiz="${escapeAttr(b64)}"></div>`;
    out = out.replace(new RegExp(`<p>${token}</p>|${token}`, "g"), replacement);
  }

  // Obsidian Callouts (supports foldable > [!NOTE]- and > [!TIP]+)
  out = out.replace(
    /<blockquote>\s*<p>\[!([a-zA-Z]+)\]([+-])?\s*([^<\n]*)(?:<br\s*\/?>|\n)?([\s\S]*?)<\/blockquote>/g,
    (_m, rawType: string, foldSign: string | undefined, rawTitle: string, rest: string) => {
      const kind = rawType.toLowerCase();
      const norm = CALLOUT_TYPES.has(kind) ? kind : "note";
      const label = (rawTitle || norm.toUpperCase()).trim();
      if (foldSign === "-" || foldSign === "+") {
        const openAttr = foldSign === "+" ? " open" : "";
        return `<details class="callout callout-${norm}"${openAttr}><summary class="callout-title cursor-pointer select-none"><span class="callout-badge">${norm.toUpperCase()}</span><span>${label}</span></summary><div class="callout-body"><p>${rest}</div></details>`;
      }
      return `<div class="callout callout-${norm}"><div class="callout-title"><span class="callout-badge">${norm.toUpperCase()}</span><span>${label}</span></div><div class="callout-body"><p>${rest}</div></div>`;
    }
  );

  // Bounded responsive table scroll wrapper
  out = out.replace(
    /<table>([\s\S]*?)<\/table>/g,
    '<div class="table-scroll-wrap"><table>$1</table></div>'
  );

  // Responsive Obsidian embedded images (![[asset.webp|500]])
  out = out.replace(
    /<img\b([^>]*?)\btitle="obsidian-width=(\d{2,4})"([^>]*?)\/?>/gi,
    (_m, before: string, width: string, after: string) =>
      `<img${before}width="${width}" style="max-width:${width}px;width:100%;height:auto" loading="lazy" decoding="async" class="obsidian-embed-img"${after}>`
  );
  out = out.replace(
    /<img\b(?![^>]*\bloading=)([^>]*\bsrc="\/media\/[^"]+"[^>]*?)\/?>/gi,
    '<img$1 loading="lazy" decoding="async" class="obsidian-embed-img">'
  );

  // Deterministic GFM task-list item IDs (outside .inline-quiz-block)
  let currentHeadingId = "root";
  const taskOccurrences = new Map<string, number>();
  out = out.replace(
    /<h[1-6]\b[^>]*\bid="([^"]+)"[^>]*>|<li\b([^>]*\bclass="[^"]*\btask-list-item\b[^"]*"[^>]*)>([\s\S]*?)(?=<\/li>|<ul\b|<ol\b)/gi,
    (
      full,
      headingId: string | undefined,
      liAttrs: string | undefined,
      liInner: string | undefined
    ) => {
      if (headingId !== undefined) {
        currentHeadingId = headingId.trim() || "root";
        return full;
      }
      if (liAttrs === undefined || liInner === undefined) return full;
      if (/\bdata-task-id=/.test(liAttrs)) return full;
      const checkboxMatch = liInner.match(/<input\b[^>]*type="checkbox"[^>]*>/i);
      if (!checkboxMatch) return full;
      const defaultChecked = /\bchecked\b/i.test(checkboxMatch[0]) ? "1" : "0";
      const plainText = decodeBasicEntities(liInner).trim();
      const occKey = `${currentHeadingId}::${normalizeTaskText(plainText)}`;
      const occ = taskOccurrences.get(occKey) ?? 0;
      taskOccurrences.set(occKey, occ + 1);
      const taskId = computeTaskItemId(currentHeadingId, plainText, occ);
      return `<li${liAttrs} data-task-id="${escapeAttr(taskId)}" data-task-default="${defaultChecked}">${liInner}`;
    }
  );

  return out;
}

function normalizeTitleForCompare(title: string): string {
  return title
    .replace(/[`*_~]/g, "")
    .replace(/\s+#+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function stripLeadingTitleH1(
  markdown: string,
  expectedTitle?: string
): string {
  if (!expectedTitle || !expectedTitle.trim()) return markdown;
  const match = markdown.match(/^(\s*)#\s+([^\r\n]+)(?:\r?\n|$)/);
  if (!match) return markdown;
  const rawHeading = match[2].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  if (
    normalizeTitleForCompare(rawHeading) ===
    normalizeTitleForCompare(expectedTitle)
  ) {
    return markdown.slice(match[0].length).replace(/^\s*\r?\n/, "");
  }
  return markdown;
}

function decodeBasicEntities(s: string): string {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&#x26;/gi, "&");
}

export function stripLeadingTitleH1Html(
  html: string,
  expectedTitle?: string
): string {
  if (!expectedTitle || !expectedTitle.trim()) return html;
  const match = html.match(/^\s*<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1>\s*/i);
  if (!match) return html;
  const innerText = decodeBasicEntities(match[1]);
  if (
    normalizeTitleForCompare(innerText) ===
    normalizeTitleForCompare(expectedTitle)
  ) {
    return html.slice(match[0].length);
  }
  return html;
}

export interface QuizBlockPayload {
  question: string;
  options: string[];
  answerIndex: number;
  explanation?: string;
}

export function parseQuizBlockPayload(raw: string): QuizBlockPayload | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. JSON format: { question, options: string[], answerIndex?: number, answer?: number | string, explanation?: string }
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        question?: unknown;
        options?: unknown;
        answerIndex?: unknown;
        answer?: unknown;
        explanation?: unknown;
      };
      const question =
        typeof parsed.question === "string" ? parsed.question.trim() : "";
      const options = Array.isArray(parsed.options)
        ? parsed.options
            .map((o) => String(o ?? "").trim())
            .filter((o) => o.length > 0)
        : [];
      if (!question || options.length < 2) return null;

      let answerIndex = 0;
      if (
        typeof parsed.answerIndex === "number" &&
        Number.isInteger(parsed.answerIndex) &&
        parsed.answerIndex >= 0 &&
        parsed.answerIndex < options.length
      ) {
        answerIndex = parsed.answerIndex;
      } else if (
        typeof parsed.answer === "number" &&
        Number.isInteger(parsed.answer) &&
        parsed.answer >= 0 &&
        parsed.answer < options.length
      ) {
        answerIndex = parsed.answer;
      } else if (typeof parsed.answer === "string") {
        const found = options.findIndex(
          (o) => o.toLowerCase() === String(parsed.answer).trim().toLowerCase()
        );
        if (found >= 0) answerIndex = found;
      }

      const explanation =
        typeof parsed.explanation === "string" && parsed.explanation.trim()
          ? parsed.explanation.trim()
          : undefined;

      return { question, options, answerIndex, explanation };
    } catch {
      // Fall through to checklist parser
    }
  }

  // 2. Obsidian Markdown checklist format:
  // Q: What is the time complexity of binary search?
  // - [ ] O(n)
  // - [x] O(log n)
  // > Explanation: Halves the search space each step.
  const lines = trimmed.split(/\r?\n/);
  const questionParts: string[] = [];
  const options: string[] = [];
  const explanationParts: string[] = [];
  let answerIndex = -1;
  let seenOption = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const optMatch = line.match(/^[-*+]\s*\[([ xX])\]\s+(.+)$/);
    if (optMatch) {
      seenOption = true;
      const isCorrect = optMatch[1].toLowerCase() === "x";
      if (isCorrect && answerIndex === -1) {
        answerIndex = options.length;
      }
      options.push(optMatch[2].trim());
      continue;
    }

    const explPrefix = line.match(/^(?:explanation|why|rationale)\s*:\s*(.+)$/i);
    if (explPrefix) {
      explanationParts.push(explPrefix[1].trim());
      continue;
    }

    if (line.startsWith(">")) {
      const cleanedQuote = line
        .replace(/^>\s*(?:\[![A-Za-z]+\][+-]?\s*)?/, "")
        .replace(/^(?:explanation|why)\s*:\s*/i, "")
        .trim();
      if (cleanedQuote) explanationParts.push(cleanedQuote);
      continue;
    }

    if (!seenOption) {
      const cleanedQ = line
        .replace(/^#{1,6}\s+/, "")
        .replace(/^(?:q|question)\s*:\s*/i, "")
        .trim();
      if (cleanedQ) questionParts.push(cleanedQ);
    } else {
      explanationParts.push(line);
    }
  }

  const question = questionParts.join(" ").trim();
  if (!question || options.length < 2) return null;

  return {
    question,
    options,
    answerIndex: answerIndex >= 0 ? answerIndex : 0,
    explanation:
      explanationParts.length > 0
        ? explanationParts.join(" ").trim()
        : undefined,
  };
}

export async function renderMarkdownToHtml(
  markdown: string,
  resolveSlug: (target: string) => string | null = () => null,
  expectedTitle?: string
): Promise<string> {
  const mermaidBlocks = new Map<string, string>();
  const chartBlocks = new Map<string, string>();
  const quizBlocks = new Map<string, string>();
  let idx = 0;

  const cleanedMarkdown = stripLeadingTitleH1(markdown, expectedTitle);

  let staged = cleanedMarkdown.replace(
    /```mermaid[ \t]*\r?\n([\s\S]*?)```/gi,
    (_match, code: string) => {
      const token = `MERMAIDPLACEHOLDER${idx++}END`;
      mermaidBlocks.set(token, code.trim());
      return `\n\n${token}\n\n`;
    }
  );

  staged = staged.replace(
    /```chart[ \t]*\r?\n([\s\S]*?)```/gi,
    (_match, code: string) => {
      const token = `CHARTPLACEHOLDER${idx++}END`;
      chartBlocks.set(token, code.trim());
      return `\n\n${token}\n\n`;
    }
  );

  staged = staged.replace(
    /```quiz[ \t]*\r?\n([\s\S]*?)```/gi,
    (_match, code: string) => {
      const token = `QUIZPLACEHOLDER${idx++}END`;
      quizBlocks.set(token, code.trim());
      return `\n\n${token}\n\n`;
    }
  );

  const preprocessed = preprocessObsidianMarkdown(staged, resolveSlug);

  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype, { allowDangerousHtml: false })
    .use(rehypeSlug)
    .use(rehypeKatex, { strict: false, throwOnError: false })
    .use(rehypeHighlight, { detect: true, ignoreMissing: true })
    .use(rehypeStringify)
    .process(preprocessed);

  return postProcessHtml(String(file), mermaidBlocks, chartBlocks, quizBlocks);
}
