/**
 * Shared Pure-TypeScript Markdown Frontmatter Enricher & Quality Linter (`T050`).
 *
 * Usable by both Admin Studio v2 (`POST /api/manage/enrich`) and CLI batch scripts.
 *
 * Additions-Only Guarantee:
 *   NEVER modifies or reformats a single character of the Markdown body.
 *   Every enrichment strictly asserts `verify.body === originalBody` before returning.
 */

export type NoteTrackId = "dsa" | "tech" | "languages" | "certs";
export type NoteMaturityStatus = "seedling" | "budding" | "evergreen";

export interface FrontmatterSplit {
  hasFrontmatter: boolean;
  open: string;
  fm: string;
  close: string;
  body: string;
}

export interface EnrichOptions {
  mtimeIsoDate?: string;
  todayIsoDate?: string;
}

export type EnrichKind = "already-valid" | "added-frontmatter" | "updated-frontmatter";

export interface EnrichResult {
  changed: boolean;
  kind: EnrichKind;
  addedFields: string[];
  fixedFields: string[];
  title: string;
  icon: string;
  track: NoteTrackId;
  status: NoteMaturityStatus;
  summary: string;
  tags: string[];
  content: string;
}

export type LintSeverity = "error" | "warning" | "info";

export type LintIssueCode =
  | "missing-frontmatter"
  | "unquoted-title-colon"
  | "missing-tags"
  | "missing-icon"
  | "missing-summary"
  | "missing-status"
  | "unescaped-currency-dollar"
  | "heading-level-skip"
  | "duplicate-leading-h1"
  | "unclosed-code-fence"
  | "decorative-heading-emoji"
  | "excessive-blank-lines"
  | "nonstandard-filename";

export interface LintIssue {
  code: LintIssueCode;
  severity: LintSeverity;
  message: string;
  line?: number;
}

export interface LintReport {
  relPath: string;
  valid: boolean;
  issues: LintIssue[];
}

const STOPWORDS = new Set([
  "about", "after", "also", "and", "are", "because", "before", "between", "both",
  "build", "building", "code", "concepts", "core", "data", "deep", "dive", "each",
  "every", "example", "examples", "file", "files", "folder", "from", "general",
  "guide", "have", "here", "into", "just", "like", "make", "many", "meta", "more",
  "most", "node", "nodes", "note", "notes", "only", "other", "over", "overview",
  "parent", "part", "readme", "section", "skills", "some", "such", "summary",
  "technical", "than", "that", "the", "their", "them", "then", "theory", "there",
  "these", "they", "this", "through", "using", "very", "what", "when", "where",
  "which", "while", "with",
]);

const NON_TAG_LANGS = new Set([
  "text", "txt", "plain", "plaintext", "mermaid", "chart", "quiz", "console", "output",
]);

export function normalizeTag(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/c\+\+|cplusplus/g, "cpp")
    .replace(/c#|csharp/g, "csharp")
    .replace(/\.net|dotnet/g, "dotnet")
    .replace(/^#+/, "")
    .replace(/^\d+[_-]+/, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 28);
}

export function cleanHumanTitle(raw: string): string {
  let stripped = String(raw || "")
    .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/gu, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\.md$/i, "")
    .trim();

  const nodeMatch = stripped.match(/^node_.*?_\d+_(.+)$/i);
  if (nodeMatch) stripped = nodeMatch[1];

  const isSlug = stripped.includes("_") && !/\s/.test(stripped);
  if (isSlug) stripped = stripped.replace(/_+/g, " ");

  stripped = stripped
    .replace(/[`*~]/g, "")
    .replace(/^(?:\d+[\s_-]+)+/, "")
    .trim();

  const humanized = isSlug
    ? stripped
        .replace(/\bCPlusPlus\b/gi, "C++")
        .replace(/\bDotNet\b/gi, ".NET")
        .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    : stripped;

  return humanized.replace(/\s+/g, " ").trim() || "Untitled Note";
}

export function splitFrontmatter(raw: string): FrontmatterSplit {
  const match = raw.match(/^(---\r?\n)([\s\S]*?)(\r?\n---(?:\r?\n|$))/);
  if (!match) {
    return { hasFrontmatter: false, open: "", fm: "", close: "", body: raw };
  }
  const fullPrefixLen = match[0].length;
  return {
    hasFrontmatter: true,
    open: match[1],
    fm: match[2],
    close: match[3],
    body: raw.slice(fullPrefixLen),
  };
}

export function quoteYamlString(val: string): string {
  const escaped = val
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');
  return `"${escaped}"`;
}

/**
 * Fixes unquoted YAML `title:` values containing `:` (e.g. `title: Module 1: Intro`)
 * or YAML-special characters (`#`, `[`, `]`, `{`, `}`) that crash `gray-matter` / js-yaml.
 */
export function sanitizeUnquotedYamlTitle(fmRaw: string): {
  fm: string;
  changed: boolean;
} {
  let changed = false;
  const lines = fmRaw.split(/\r?\n/);
  const newline = fmRaw.includes("\r\n") ? "\r\n" : "\n";

  const updated = lines.map((line) => {
    const match = line.match(/^(title\s*:\s*)(.+?)(\s*)$/i);
    if (!match) return line;
    const prefix = match[1];
    const rawVal = match[2].trim();
    if (!rawVal) return line;

    // Already properly single- or double-quoted
    const isDoubleQuoted = rawVal.startsWith('"') && rawVal.endsWith('"') && rawVal.length >= 2;
    const isSingleQuoted = rawVal.startsWith("'") && rawVal.endsWith("'") && rawVal.length >= 2;
    if (isDoubleQuoted || isSingleQuoted) return line;

    // Needs quoting if it contains `: `, trailing `:`, `#`, `[`, `]`, `{`, `}`, or leading special YAML chars
    if (
      /:\s|:$|#|\{|}|\[|\]|^[*&!|>%@`]/.test(rawVal)
    ) {
      changed = true;
      return `${prefix}${quoteYamlString(rawVal)}`;
    }
    return line;
  });

  return { fm: updated.join(newline), changed };
}

export function deriveTrackFromPath(relPath: string): NoteTrackId {
  const norm = relPath.replace(/\\/g, "/").toLowerCase();
  if (norm.startsWith("01_dsa/") || /(^|\/)(dsa|leetcode|neetcode|algorithms?)\//.test(norm)) {
    return "dsa";
  }
  if (norm.startsWith("03_languages/") || /(^|\/)(languages?|japanese|english|mandarin)\//.test(norm)) {
    return "languages";
  }
  if (
    norm.startsWith("00_meta/03_certifications") ||
    /(^|\/)(certifications?|anthropic|claude-certified)\//.test(norm)
  ) {
    return "certs";
  }
  return "tech";
}

export function deriveDefaultIcon(
  relPath: string,
  track: NoteTrackId,
  tags: string[] = []
): string {
  const hay = `${relPath} ${tags.join(" ")}`.toLowerCase();
  if (/\b(sql|postgres|database|db|mysql|redis|mongo)\b/.test(hay)) return "database";
  if (/\b(docker|kubernetes|k8s|devops|ci-cd|nginx|linux|cloud|aws|vercel)\b/.test(hay)) return "server";
  if (/\b(security|auth|oauth|jwt|crypto|tls)\b/.test(hay)) return "shield";
  if (/\b(graph|tree|trie|bst|dfs|bfs)\b/.test(hay)) return "git-branch";
  if (/\b(dp|dynamic-programming|algorithm|binary|sorting|dsa|leetcode|neetcode)\b/.test(hay)) return "binary";
  if (/\b(ai|llm|claude|anthropic|agent|prompt|ml)\b/.test(hay)) return "sparkles";
  if (/\b(system-design|architecture|distributed|microservices|kafka|queue)\b/.test(hay)) return "cpu";
  if (/\b(react|nextjs|css|html|frontend|ui|tailwind)\b/.test(hay)) return "layout";
  if (/\b(japanese|english|mandarin|grammar|vocab|kanji)\b/.test(hay)) return "languages";

  switch (track) {
    case "dsa":
      return "binary";
    case "languages":
      return "languages";
    case "certs":
      return "award";
    case "tech":
    default:
      return "cpu";
  }
}

export function deriveStatusFromBody(body: string): NoteMaturityStatus {
  const wordCount = body.split(/\s+/).filter(Boolean).length;
  if (wordCount > 900) return "evergreen";
  if (wordCount >= 300) return "budding";
  return "seedling";
}

export function extractExtractiveSummary(body: string, maxLen = 180): string {
  // Strip fenced code blocks first
  const withoutCode = body.replace(/```[\s\S]*?```/g, "\n\n");
  const blocks = withoutCode.split(/\r?\n\s*\r?\n/);

  for (const rawBlock of blocks) {
    const trimmed = rawBlock.trim();
    if (!trimmed) continue;
    // Skip headings, horizontal rules, callout headers, tables, pure images/embeds, HTML comments
    if (/^(#{1,6}\s|---|===|\*\*\*|<!--|!\[|!\[\[|\|)/.test(trimmed)) continue;
    // Skip pure bullet/task lists if there's prose later, unless we fall back
    if (/^([-*+]|\d+\.)\s/.test(trimmed)) continue;
    if (/^>\s*\[!/.test(trimmed)) continue;

    const cleaned = cleanMarkdownForSummary(trimmed);
    if (cleaned.length >= 24) {
      return truncateSummary(cleaned, maxLen);
    }
  }

  // Fallback: clean the whole body
  const fallback = cleanMarkdownForSummary(withoutCode);
  return truncateSummary(fallback, maxLen);
}

function cleanMarkdownForSummary(text: string): string {
  return text
    .replace(/`[^`]+`/g, (m) => m.slice(1, -1))
    .replace(/!\[\[[^\]]+\]\]/g, " ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g, (_m, a: string, b?: string) => b || a)
    .replace(/^>\s*/gm, "")
    .replace(/^#+\s+/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateSummary(text: string, maxLen: number): string {
  if (!text) return "";
  if (text.length <= maxLen) return text;
  const cut = text.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${base.replace(/[.,;:!?-]+$/, "")}…`;
}

export function deriveDeterministicTags(input: {
  relPath: string;
  title: string;
  body: string;
}): string[] {
  const scores = new Map<string, number>();

  const addWord = (raw: string, weight: number) => {
    const tag = normalizeTag(raw);
    if (!tag || tag.length < 2 || /^\d+$/.test(tag) || STOPWORDS.has(tag)) {
      return;
    }
    scores.set(tag, (scores.get(tag) ?? 0) + weight);
  };

  const normalizedRel = input.relPath.replace(/\\/g, "/");
  const lastSlash = normalizedRel.lastIndexOf("/");
  const dirPath = lastSlash >= 0 ? normalizedRel.slice(0, lastSlash) : "";
  for (const seg of dirPath.split("/")) {
    if (!seg || seg === ".") continue;
    const withoutNum = seg.replace(/^\d+[_-]+/, "");
    for (const token of withoutNum.split(/[_-\s]+/)) {
      addWord(token, 7);
    }
  }

  for (const token of input.title.split(/[^a-zA-Z0-9+#.]+/)) {
    addWord(token, 9);
  }

  const fenceRe = /```([a-zA-Z0-9+#_-]+)/g;
  let fmMatch: RegExpExecArray | null;
  while ((fmMatch = fenceRe.exec(input.body)) !== null) {
    const lang = fmMatch[1].toLowerCase();
    if (!NON_TAG_LANGS.has(lang)) addWord(lang, 8);
  }

  const headingRe = /^#{2,3}\s+(.+)$/gm;
  let hm: RegExpExecArray | null;
  while ((hm = headingRe.exec(input.body)) !== null) {
    for (const token of hm[1].split(/[^a-zA-Z0-9+#.]+/)) {
      if (token.length >= 3) addWord(token, 4);
    }
  }

  const wikiRe = /(?<!!)\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
  let wm: RegExpExecArray | null;
  let wikiCount = 0;
  while ((wm = wikiRe.exec(input.body)) !== null && wikiCount < 15) {
    wikiCount++;
    const base = wm[1].split("/").pop() || wm[1];
    for (const token of base.split(/[^a-zA-Z0-9+#.]+/)) {
      if (token.length >= 3) addWord(token, 2);
    }
  }

  const sorted = Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([t]) => t);

  return sorted.length > 0 ? sorted : ["study-notes"];
}

function getBasenameWithoutMd(relPath: string): string {
  const norm = relPath.replace(/\\/g, "/");
  const base = norm.split("/").pop() || norm;
  return base.replace(/\.md$/i, "");
}

function hasYamlKey(fm: string, keyPattern: string): boolean {
  return new RegExp(`^(${keyPattern})\\s*:`, "im").test(fm);
}

function getYamlScalar(fm: string, key: string): string | null {
  const m = fm.match(new RegExp(`^${key}\\s*:\\s*(.+?)\\s*$`, "im"));
  if (!m) return null;
  const val = m[1].trim();
  if (!val) return null;
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    return val.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return val;
}

function hasNonEmptyTagsInFrontmatter(fm: string): boolean {
  const inlineMatch = fm.match(/^tags\s*:\s*\[([^\]]*)\]/im);
  if (inlineMatch) {
    return inlineMatch[1].trim().length > 0;
  }
  const blockMatch = fm.match(/^tags\s*:\s*\r?\n((?:[ \t]*-[ \t]+\S+.*(?:\r?\n|$))+)/im);
  if (blockMatch) return true;

  const scalarMatch = fm.match(/^tags\s*:\s*([^\s[\]#][^\r\n]*)$/im);
  if (scalarMatch) return scalarMatch[1].trim().length > 0;

  return false;
}

/**
 * Enrich Markdown frontmatter using the Additions-Only Guarantee.
 * Strictly preserves `body === originalBody`.
 */
export function enrichMarkdownFrontmatter(
  raw: string,
  relPath: string,
  options: EnrichOptions = {}
): EnrichResult {
  const parts = splitFrontmatter(raw);
  const todayIso = options.todayIsoDate || new Date().toISOString().slice(0, 10);
  const mtimeIso = options.mtimeIsoDate || todayIso;

  const firstH1 = parts.body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const fallbackName = getBasenameWithoutMd(relPath);
  const derivedTitle = cleanHumanTitle(firstH1 || fallbackName);
  const derivedTags = deriveDeterministicTags({
    relPath,
    title: derivedTitle,
    body: parts.body,
  });
  const derivedTrack = deriveTrackFromPath(relPath);
  const derivedStatus = deriveStatusFromBody(parts.body);
  const derivedSummary = extractExtractiveSummary(parts.body, 180);
  const derivedIcon = deriveDefaultIcon(relPath, derivedTrack, derivedTags);

  if (!parts.hasFrontmatter) {
    const lines = [
      "---",
      `title: ${quoteYamlString(derivedTitle)}`,
      `icon: ${quoteYamlString(derivedIcon)}`,
      `tags: [${derivedTags.join(", ")}]`,
      `track: ${derivedTrack}`,
      `status: ${derivedStatus}`,
      ...(derivedSummary ? [`summary: ${quoteYamlString(derivedSummary)}`] : []),
      `created: ${mtimeIso}`,
      `updated: ${todayIso}`,
      "draft: false",
      "---",
      "",
    ];
    const header = lines.join("\n");
    const enriched = `${header}${raw}`;
    if (enriched.slice(header.length) !== raw) {
      throw new Error(`Additions-only body integrity check failed for ${relPath}`);
    }
    const addedFields = [
      "title",
      "icon",
      "tags",
      "track",
      "status",
      ...(derivedSummary ? ["summary"] : []),
      "created",
      "updated",
      "draft",
    ];
    return {
      changed: true,
      kind: "added-frontmatter",
      addedFields,
      fixedFields: [],
      title: derivedTitle,
      icon: derivedIcon,
      track: derivedTrack,
      status: derivedStatus,
      summary: derivedSummary,
      tags: derivedTags,
      content: enriched,
    };
  }

  const newline = parts.open.includes("\r\n") ? "\r\n" : "\n";
  let updatedFm = parts.fm;
  const addedFields: string[] = [];
  const fixedFields: string[] = [];

  // 1. Fix unquoted YAML colons/specials in existing `title:`
  const sanitized = sanitizeUnquotedYamlTitle(updatedFm);
  if (sanitized.changed) {
    updatedFm = sanitized.fm;
    fixedFields.push("title");
  }

  const existingTitle = getYamlScalar(updatedFm, "title") || derivedTitle;
  const existingTrackRaw = (getYamlScalar(updatedFm, "track") || "").toLowerCase();
  const effectiveTrack: NoteTrackId =
    existingTrackRaw === "dsa" ||
    existingTrackRaw === "tech" ||
    existingTrackRaw === "languages" ||
    existingTrackRaw === "certs"
      ? existingTrackRaw
      : derivedTrack;
  const effectiveIcon =
    getYamlScalar(updatedFm, "icon") ||
    deriveDefaultIcon(relPath, effectiveTrack, derivedTags);
  const existingStatusRaw = (getYamlScalar(updatedFm, "status") || "").toLowerCase();
  const effectiveStatus: NoteMaturityStatus =
    existingStatusRaw === "seedling" ||
    existingStatusRaw === "budding" ||
    existingStatusRaw === "evergreen"
      ? existingStatusRaw
      : derivedStatus;
  const effectiveSummary =
    getYamlScalar(updatedFm, "summary") ||
    getYamlScalar(updatedFm, "description") ||
    derivedSummary;

  const appendLines: string[] = [];

  if (!hasYamlKey(updatedFm, "title")) {
    appendLines.push(`title: ${quoteYamlString(existingTitle)}`);
    addedFields.push("title");
  }

  if (!hasYamlKey(updatedFm, "icon")) {
    appendLines.push(`icon: ${quoteYamlString(effectiveIcon)}`);
    addedFields.push("icon");
  }

  if (!hasNonEmptyTagsInFrontmatter(updatedFm)) {
    const tagsLine = `tags: [${derivedTags.join(", ")}]`;
    if (/^tags\s*:.*$/im.test(updatedFm)) {
      updatedFm = updatedFm.replace(/^tags\s*:.*$/im, tagsLine);
    } else {
      appendLines.push(tagsLine);
    }
    addedFields.push("tags");
  }

  if (!hasYamlKey(updatedFm, "track")) {
    appendLines.push(`track: ${effectiveTrack}`);
    addedFields.push("track");
  }

  if (!hasYamlKey(updatedFm, "status")) {
    appendLines.push(`status: ${effectiveStatus}`);
    addedFields.push("status");
  }

  if (!hasYamlKey(updatedFm, "summary|description") && effectiveSummary) {
    appendLines.push(`summary: ${quoteYamlString(effectiveSummary)}`);
    addedFields.push("summary");
  }

  if (!hasYamlKey(updatedFm, "created|created_at|date")) {
    appendLines.push(`created: ${mtimeIso}`);
    addedFields.push("created");
  }

  if (!hasYamlKey(updatedFm, "updated|updated_at|lastmod|last_updated|modified")) {
    appendLines.push(`updated: ${todayIso}`);
    addedFields.push("updated");
  }

  if (!hasYamlKey(updatedFm, "draft|publish")) {
    appendLines.push("draft: false");
    addedFields.push("draft");
  }

  if (addedFields.length === 0 && fixedFields.length === 0) {
    return {
      changed: false,
      kind: "already-valid",
      addedFields: [],
      fixedFields: [],
      title: existingTitle,
      icon: effectiveIcon,
      track: effectiveTrack,
      status: effectiveStatus,
      summary: effectiveSummary,
      tags: derivedTags,
      content: raw,
    };
  }

  if (appendLines.length > 0) {
    updatedFm = updatedFm.trimEnd() + newline + appendLines.join(newline);
  }

  const enriched = `${parts.open}${updatedFm}${parts.close}${parts.body}`;
  const verify = splitFrontmatter(enriched);
  if (!verify.hasFrontmatter || verify.body !== parts.body) {
    throw new Error(`Additions-only body integrity check failed for ${relPath}`);
  }

  return {
    changed: true,
    kind: "updated-frontmatter",
    addedFields,
    fixedFields,
    title: existingTitle,
    icon: effectiveIcon,
    track: effectiveTrack,
    status: effectiveStatus,
    summary: effectiveSummary,
    tags: derivedTags,
    content: enriched,
  };
}

/**
 * Strip inline code spans and KaTeX math blocks from a single line
 * so currency `$100` detection does not produce false positives on `$O(n)$` or `` `$100` ``.
 */
function stripInlineCodeAndMath(line: string): string {
  // Remove inline code spans first
  let out = line.replace(/`[^`]*`/g, " ");
  // Remove display math $$...$$ on single line
  out = out.replace(/\$\$[^$]+\$\$/g, " ");
  // Remove valid LaTeX inline math $...$ where content contains LaTeX symbols or letters/operators
  // (e.g. $O(n)$, $x + y$, $\alpha$, $2^n$) but NOT currency pairs like "$100 to $500"
  out = out.replace(/\$(?!\d+(?:[.,]\d+)?(?:\s|$|[^\\a-zA-Z^_{}]))([^$\n]+?)\$/g, (full, inner: string) => {
    // If inner starts with a digit followed by space/punctuation and text (currency sentence), keep it for linting
    if (/^\d+(?:[.,]\d+)?\s+[a-zA-Z]/.test(inner)) return full;
    return " ";
  });
  return out;
}

/**
 * Lint a Markdown note against `docs/MD_CONTENT_STANDARD.md`.
 */
export function lintMarkdownQuality(raw: string, relPath: string): LintReport {
  const issues: LintIssue[] = [];
  const parts = splitFrontmatter(raw);

  let fmTitle: string | null = null;

  if (!parts.hasFrontmatter) {
    issues.push({
      code: "missing-frontmatter",
      severity: "warning",
      message: "Missing YAML frontmatter block.",
      line: 1,
    });
  } else {
    const fmLines = parts.fm.split(/\r?\n/);
    for (let i = 0; i < fmLines.length; i++) {
      const m = fmLines[i].match(/^title\s*:\s*(.+?)\s*$/i);
      if (m) {
        const val = m[1].trim();
        const isQuoted =
          (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
          (val.startsWith("'") && val.endsWith("'") && val.length >= 2);
        if (!isQuoted && /:\s|:$/.test(val)) {
          issues.push({
            code: "unquoted-title-colon",
            severity: "error",
            message: `Unquoted colon in YAML title: ${val}`,
            line: i + 2,
          });
        }
        fmTitle = isQuoted ? val.slice(1, -1) : val;
      }
    }

    if (!hasNonEmptyTagsInFrontmatter(parts.fm)) {
      issues.push({
        code: "missing-tags",
        severity: "warning",
        message: "Frontmatter is missing non-empty `tags`.",
      });
    }
    if (!hasYamlKey(parts.fm, "icon")) {
      issues.push({
        code: "missing-icon",
        severity: "info",
        message: "Frontmatter is missing `icon`.",
      });
    }
    if (!hasYamlKey(parts.fm, "summary|description")) {
      issues.push({
        code: "missing-summary",
        severity: "info",
        message: "Frontmatter is missing `summary`.",
      });
    }
    if (!hasYamlKey(parts.fm, "status")) {
      issues.push({
        code: "missing-status",
        severity: "info",
        message: "Frontmatter is missing `status`.",
      });
    }
  }

  // Line-by-line body checks
  const fmLineOffset = parts.hasFrontmatter
    ? (parts.open + parts.fm + parts.close).split(/\r?\n/).length - 1
    : 0;
  const bodyLines = parts.body.split(/\r?\n/);

  let inCodeFence = false;
  let fenceCount = 0;
  let inDisplayMath = false;
  let lastHeadingLevel = 0;
  let checkedFirstNonEmpty = false;
  let consecutiveBlankLines = 0;
  let reportedBlankLineGap = false;

  const baseFile = relPath.split("/").pop() || "";
  if (baseFile.endsWith(".md") && (/\s/.test(baseFile) || /^\d+\./.test(baseFile))) {
    issues.push({
      code: "nonstandard-filename",
      severity: "info",
      message: `Filename "${baseFile}" violates C07 (use NN_kebab-case.md or kebab-case.md without spaces/dots).`,
    });
  }

  for (let i = 0; i < bodyLines.length; i++) {
    const line = bodyLines[i];
    const lineNo = fmLineOffset + i + 1;

    if (/^\s*```/.test(line)) {
      fenceCount++;
      inCodeFence = !inCodeFence;
      consecutiveBlankLines = 0;
      continue;
    }
    if (inCodeFence) continue;

    if (line.trim() === "") {
      consecutiveBlankLines++;
      if (consecutiveBlankLines >= 2 && !reportedBlankLineGap) {
        reportedBlankLineGap = true;
        issues.push({
          code: "excessive-blank-lines",
          severity: "info",
          message: "Multiple consecutive blank lines detected (C17: max 1 blank line).",
          line: lineNo,
        });
      }
      continue;
    }
    consecutiveBlankLines = 0;

    if (/^\s*\$\$\s*$/.test(line)) {
      inDisplayMath = !inDisplayMath;
      continue;
    }
    if (inDisplayMath) continue;

    // Duplicate leading H1 check
    if (!checkedFirstNonEmpty && line.trim().length > 0) {
      checkedFirstNonEmpty = true;
      const h1Match = line.match(/^#\s+(.+)$/);
      if (h1Match && fmTitle) {
        const normH1 = h1Match[1].replace(/[`*_~]/g, "").trim().toLowerCase();
        const normTitle = fmTitle.replace(/[`*_~]/g, "").trim().toLowerCase();
        if (normH1 === normTitle) {
          issues.push({
            code: "duplicate-leading-h1",
            severity: "info",
            message: `Leading H1 duplicates frontmatter title "${fmTitle}".`,
            line: lineNo,
          });
        }
      }
    }

    // Heading level skip & decorative emoji check (C16 / C20)
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      if (/\p{Extended_Pictographic}/u.test(headingMatch[2])) {
        issues.push({
          code: "decorative-heading-emoji",
          severity: "info",
          message: "Decorative emoji in heading (C16: keep headings content-focused).",
          line: lineNo,
        });
      }
      if (lastHeadingLevel > 0 && level > lastHeadingLevel + 1) {
        issues.push({
          code: "heading-level-skip",
          severity: "warning",
          message: `Heading level skipped from H${lastHeadingLevel} to H${level}.`,
          line: lineNo,
        });
      }
      lastHeadingLevel = level;
    }

    // Unescaped currency `$100` check outside code/math
    const scrubbed = stripInlineCodeAndMath(line);
    if (/(?:^|[^\\$])\$\d+(?:,\d{3})*(?:\.\d+)?(?=\b|\s|$|[.,;:!?)])/.test(scrubbed)) {
      issues.push({
        code: "unescaped-currency-dollar",
        severity: "warning",
        message: "Unescaped currency `$digit` outside code/math may trigger broken KaTeX spans.",
        line: lineNo,
      });
    }
  }

  if (fenceCount % 2 !== 0) {
    issues.push({
      code: "unclosed-code-fence",
      severity: "error",
      message: "Unclosed fenced code block detected.",
    });
  }

  const hasErrors = issues.some((i) => i.severity === "error");
  return {
    relPath,
    valid: !hasErrors,
    issues,
  };
}
