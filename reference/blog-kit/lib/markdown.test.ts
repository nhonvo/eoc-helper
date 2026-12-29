import { describe, expect, it } from "vitest";
import {
  extractHeadings,
  extractWikilinks,
  parseQuizBlockPayload,
  preprocessObsidianMarkdown,
  renderMarkdownToHtml,
  stripLeadingTitleH1Html,
} from "./markdown";

describe("markdown & obsidian pipeline", () => {
  it("extracts h2/h3 headings while skipping fenced code blocks", () => {
    const md = [
      "# Main Title",
      "## Overview",
      "```bash",
      "## Not a heading",
      "```",
      "### Deep Dive",
    ].join("\n");
    const headings = extractHeadings(md);
    expect(headings).toHaveLength(2);
    expect(headings[0]).toEqual({ depth: 2, text: "Overview", id: "overview" });
    expect(headings[1]).toEqual({ depth: 3, text: "Deep Dive", id: "deep-dive" });
  });

  it("extracts and resolves Obsidian wikilinks safely", () => {
    const md = "See [[Big O Notation|Big O]] and [[Missing Note]].";
    expect(extractWikilinks(md)).toEqual(["Big O Notation", "Missing Note"]);
    const resolved = preprocessObsidianMarkdown(md, (t) =>
      t === "Big O Notation" ? "01_dsa/big-o" : null
    );
    expect(resolved).toContain("[Big O](/notes/01_dsa/big-o)");
    expect(resolved).toContain("**Missing Note**");
  });

  it("renders GFM tables, KaTeX math, Mermaid containers, and Obsidian callouts", async () => {
    const md = [
      "Inline $O(n \\log n)$",
      "",
      "> [!TIP] Fast Lookup",
      "> Use a hash map for O(1) average time.",
      "",
      "```mermaid",
      "graph LR",
      "  A --> B",
      "```",
      "",
      "| A | B |",
      "|---|---|",
      "| 1 | 2 |",
    ].join("\n");
    const html = await renderMarkdownToHtml(md);
    expect(html).toContain("katex");
    expect(html).toContain("table-scroll-wrap");
    expect(html).toContain("callout-tip");
    expect(html).toContain("mermaid-diagram");
    expect(html).toContain("data-mermaid=");
  });

  it("strips duplicate leading # H1 matching expectedTitle case-insensitively while preserving non-matching H1", async () => {
    const md = ["# Binary Search & Trees", "", "## Complexity", "Runs in O(log n)."].join("\n");

    const stripped = await renderMarkdownToHtml(md, () => null, "binary search & trees");
    expect(stripped).not.toContain("<h1");
    expect(stripped).toContain("<h2");
    expect(stripped).toContain("Complexity");

    const preserved = await renderMarkdownToHtml(md, () => null, "Different Note Title");
    expect(preserved).toContain("<h1");

    const defaultPreserved = await renderMarkdownToHtml(md);
    expect(defaultPreserved).toContain("<h1");

    expect(
      stripLeadingTitleH1Html(
        '<h1 id="binary-search--trees">Binary Search &#x26; Trees</h1>\n<p>Body</p>',
        "Binary Search & Trees"
      )
    ).toBe("<p>Body</p>");
  });

  it("parses both JSON and Obsidian checklist ```quiz payloads cleanly", async () => {
    const jsonQuiz = parseQuizBlockPayload(
      JSON.stringify({
        question: "Average lookup complexity of a hash table?",
        options: ["O(n)", "O(1)", "O(log n)"],
        answerIndex: 1,
        explanation: "Direct bucket indexing achieves O(1) expected time.",
      })
    );
    expect(jsonQuiz).toEqual({
      question: "Average lookup complexity of a hash table?",
      options: ["O(n)", "O(1)", "O(log n)"],
      answerIndex: 1,
      explanation: "Direct bucket indexing achieves O(1) expected time.",
    });

    const checklistQuiz = parseQuizBlockPayload(
      [
        "Q: Which traversal visits BST nodes in sorted order?",
        "- [ ] Pre-order",
        "- [x] In-order",
        "- [ ] Post-order",
        "> Explanation: Left -> Node -> Right yields non-decreasing keys.",
      ].join("\n")
    );
    expect(checklistQuiz).toEqual({
      question: "Which traversal visits BST nodes in sorted order?",
      options: ["Pre-order", "In-order", "Post-order"],
      answerIndex: 1,
      explanation: "Left -> Node -> Right yields non-decreasing keys.",
    });

    expect(parseQuizBlockPayload("Not enough options")).toBeNull();

    const html = await renderMarkdownToHtml(
      ["```quiz", "Q: Test?", "- [x] Yes", "- [ ] No", "```"].join("\n")
    );
    expect(html).toContain("inline-quiz-block");
    expect(html).toContain("data-quiz=");
  });

  it("round-trips multi-subgraph UTF-8 mermaid blocks via data-mermaid base64", async () => {
    const diagram = [
      "flowchart TD",
      '    subgraph S1["Pattern 1: Prompt Chaining → Validated"]',
      "        direction LR",
      "        A[User Input] -->|JSON| B{Gate}",
      "    end",
    ].join("\n");
    const html = await renderMarkdownToHtml(["```mermaid", diagram, "```"].join("\n"));
    const match = html.match(/data-mermaid="([^"]+)"/);
    expect(match).not.toBeNull();
    const decoded = Buffer.from(match![1], "base64").toString("utf-8");
    expect(decoded).toBe(diagram);
  });
});
