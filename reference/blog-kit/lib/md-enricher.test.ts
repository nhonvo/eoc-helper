import { describe, expect, it } from "vitest";
import {
  deriveDefaultIcon,
  deriveStatusFromBody,
  deriveTrackFromPath,
  enrichMarkdownFrontmatter,
  extractExtractiveSummary,
  lintMarkdownQuality,
  sanitizeUnquotedYamlTitle,
  splitFrontmatter,
} from "./md-enricher";
import { preprocessObsidianMarkdown, renderMarkdownToHtml } from "./markdown";

describe("md-enricher core & quality linter (T050)", () => {
  it("enforces strict additions-only body invariance when adding frontmatter to a raw note", () => {
    const originalBody = [
      "# Binary Search Patterns",
      "",
      "Binary search halves the search space on each iteration, achieving logarithmic time complexity for monotonic predicates.",
      "",
      "```python",
      "def lower_bound(nums, target):",
      "    lo, hi = 0, len(nums)",
      "    while lo < hi:",
      "        mid = (lo + hi) // 2",
      "        if nums[mid] < target: lo = mid + 1",
      "        else: hi = mid",
      "    return lo",
      "```",
    ].join("\n");

    const res = enrichMarkdownFrontmatter(
      originalBody,
      "01_DSA/03_Binary_Search/binary_search.md",
      { mtimeIsoDate: "2026-12-01", todayIsoDate: "2026-12-18" }
    );

    expect(res.changed).toBe(true);
    expect(res.kind).toBe("added-frontmatter");
    expect(res.track).toBe("dsa");
    expect(res.status).toBe("seedling");
    expect(res.icon).toBe("binary");
    expect(res.summary.length).toBeGreaterThan(20);
    expect(res.summary.length).toBeLessThanOrEqual(180);
    expect(res.tags).toContain("binary");

    // Byte-for-byte body invariance check
    const split = splitFrontmatter(res.content);
    expect(split.hasFrontmatter).toBe(true);
    expect(split.body).toBe(originalBody);
    expect(split.fm).toContain('title: "Binary Search Patterns"');
    expect(split.fm).toContain('icon: "binary"');
    expect(split.fm).toContain("track: dsa");
    expect(split.fm).toContain("status: seedling");
    expect(split.fm).toContain("created: 2026-12-01");
    expect(split.fm).toContain("updated: 2026-12-18");
    expect(split.fm).toContain("draft: false");
  });

  it("fixes unquoted YAML colons in title: while preserving body byte-for-byte", () => {
    const body = "\n## Architecture\n\nBounded queues prevent cascading retry storms across microservices.\n";
    const raw = [
      "---",
      "title: Module 24: Idempotency & Backpressure",
      "tags: [system-design, distributed-systems]",
      "---",
      body,
    ].join("\n");

    const res = enrichMarkdownFrontmatter(
      raw,
      "02_Technical_Skills/04_System_Design/module_24.md",
      { mtimeIsoDate: "2026-12-01", todayIsoDate: "2026-12-18" }
    );

    expect(res.changed).toBe(true);
    expect(res.fixedFields).toContain("title");
    expect(res.addedFields).toContain("icon");
    expect(res.addedFields).toContain("status");
    expect(res.addedFields).toContain("summary");

    const split = splitFrontmatter(res.content);
    expect(split.fm).toContain('title: "Module 24: Idempotency & Backpressure"');
    expect(split.body).toBe(splitFrontmatter(raw).body);
  });

  it("sanitizeUnquotedYamlTitle leaves already-quoted titles untouched", () => {
    const alreadyQuoted = 'title: "Already: Quoted"\ntags: [tech]';
    const r1 = sanitizeUnquotedYamlTitle(alreadyQuoted);
    expect(r1.changed).toBe(false);
    expect(r1.fm).toBe(alreadyQuoted);

    const broken = "title: Crash: Unquoted Colon\ntags: [tech]";
    const r2 = sanitizeUnquotedYamlTitle(broken);
    expect(r2.changed).toBe(true);
    expect(r2.fm).toContain('title: "Crash: Unquoted Colon"');
  });

  it("derives status thresholds (<300 seedling, 300-900 budding, >900 evergreen), track, icon, and summary", () => {
    expect(deriveStatusFromBody("word ".repeat(120))).toBe("seedling");
    expect(deriveStatusFromBody("word ".repeat(350))).toBe("budding");
    expect(deriveStatusFromBody("word ".repeat(950))).toBe("evergreen");

    expect(deriveTrackFromPath("01_DSA/graphs.md")).toBe("dsa");
    expect(deriveTrackFromPath("02_Technical_Skills/sql.md")).toBe("tech");
    expect(deriveTrackFromPath("03_Languages/japanese.md")).toBe("languages");
    expect(deriveTrackFromPath("00_Meta/03_certifications/anthropic/cca.md")).toBe("certs");

    expect(deriveDefaultIcon("02_Technical_Skills/postgres.md", "tech", ["sql"])).toBe("database");
    expect(deriveDefaultIcon("02_Technical_Skills/docker.md", "tech", ["devops"])).toBe("server");
    expect(deriveDefaultIcon("01_DSA/trees.md", "dsa", ["bst"])).toBe("git-branch");

    const longPara =
      "PostgreSQL MVCC allows concurrent readers and writers to operate without blocking each other by maintaining row version tuples with xmin and xmax transaction identifiers across active snapshots.";
    const summary = extractExtractiveSummary(`# Title\n\n${longPara}\n`, 120);
    expect(summary.length).toBeLessThanOrEqual(120);
    expect(summary.endsWith("…")).toBe(true);
  });

  it("is idempotent when a note already conforms to the standard", () => {
    const validNote = [
      "---",
      'title: "Clean Note"',
      'icon: "cpu"',
      "tags: [system-design]",
      "track: tech",
      "status: seedling",
      'summary: "A concise summary for testing idempotency."',
      "created: 2026-12-01",
      "updated: 2026-12-18",
      "draft: false",
      "---",
      "",
      "## Overview",
      "",
      "Already compliant.",
    ].join("\n");

    const res = enrichMarkdownFrontmatter(validNote, "02_Technical_Skills/clean.md");
    expect(res.changed).toBe(false);
    expect(res.kind).toBe("already-valid");
    expect(res.content).toBe(validNote);
  });

  it("lintMarkdownQuality detects unquoted title colons, unescaped currency, heading skips, duplicate H1, and unclosed fences", () => {
    const flawed = [
      "---",
      "title: Pricing: Cloud Costs",
      "---",
      "",
      "# Pricing: Cloud Costs",
      "",
      "## Cost Estimate",
      "",
      "The plan costs $100 per month, while valid math $O(n \\log n)$ and inline `$50` are fine.",
      "",
      "#### Skipped H3 Heading",
      "",
      "```ts",
      "const unclosed = true;",
    ].join("\n");

    const report = lintMarkdownQuality(flawed, "02_Technical_Skills/pricing.md");
    const codes = report.issues.map((i) => i.code);

    expect(report.valid).toBe(false);
    expect(codes).toContain("unquoted-title-colon");
    expect(codes).toContain("missing-tags");
    expect(codes).toContain("missing-icon");
    expect(codes).toContain("missing-summary");
    expect(codes).toContain("missing-status");
    expect(codes).toContain("duplicate-leading-h1");
    expect(codes).toContain("heading-level-skip");
    expect(codes).toContain("unescaped-currency-dollar");
    expect(codes).toContain("unclosed-code-fence");
  });

  it("renders Obsidian ![[image.webp|500]] embeds into responsive <img> while ignoring code fences", async () => {
    const md = [
      "Here is the diagram:",
      "",
      "![[system-flow.webp|500]]",
      "",
      "And a plain embed:",
      "",
      "![[diagrams/cache-layer.png]]",
      "",
      "```markdown",
      "![[do-not-transform-in-code.webp|600]]",
      "```",
    ].join("\n");

    const preprocessed = preprocessObsidianMarkdown(md, () => null);
    expect(preprocessed).toContain('![system flow](/media/system-flow.webp "obsidian-width=500")');
    expect(preprocessed).toContain("![cache layer](/media/diagrams/cache-layer.png)");
    expect(preprocessed).toContain("![[do-not-transform-in-code.webp|600]]");

    const html = await renderMarkdownToHtml(md);
    expect(html).toContain('<img src="/media/system-flow.webp"');
    expect(html).toContain('width="500"');
    expect(html).toContain("max-width:500px;width:100%;height:auto");
    expect(html).toContain('src="/media/diagrams/cache-layer.png"');
    expect(html).toContain('loading="lazy"');
    // Code block remains untouched literal text
    expect(html).toContain("![[do-not-transform-in-code.webp|600]]");
  });

  it("flags C07 nonstandard filenames, C16 decorative heading emojis, and C17 excessive blank lines", () => {
    const noisy = [
      "---",
      'title: "Clean Architecture"',
      'description: "Compact note"',
      "tags: [engineering]",
      "status: budding",
      'icon: "layers"',
      "---",
      "",
      "## 💡 Core Idea",
      "",
      "",
      "Short paragraph.",
    ].join("\n");

    const report = lintMarkdownQuality(noisy, "02_engineering/01.Bad File Name.md");
    const codes = report.issues.map((i) => i.code);
    expect(codes).toContain("nonstandard-filename");
    expect(codes).toContain("decorative-heading-emoji");
    expect(codes).toContain("excessive-blank-lines");
    expect(report.valid).toBe(true); // info-level style hints do not block build
  });
});
