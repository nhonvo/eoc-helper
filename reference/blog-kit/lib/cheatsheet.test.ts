import { describe, expect, it } from "vitest";
import { extractCheatsheetHtml, extractCheatsheetItems } from "./cheatsheet";

describe("cheatsheet extractor (T074)", () => {
  it("preserves headings, callouts, tables, and code blocks while stripping long prose", () => {
    const html = `
      <h2 id="overview">Overview</h2>
      <p>This is a long narrative explanation paragraph that dives deep into historical context, motivations, edge cases, and architectural tradeoffs that you do not need when scanning a quick cheat sheet before an interview.</p>
      <details class="callout callout-summary" open><summary>Key Takeaway</summary><div class="callout-body"><p>Sliding window runs in O(n).</p></div></details>
      <pre><code class="language-ts">function solve(nums: number[]) { return nums.length; }</code></pre>
      <table><thead><tr><th>Op</th><th>Time</th></tr></thead><tbody><tr><td>Lookup</td><td>O(1)</td></tr></tbody></table>
      <p><strong>Invariant:</strong> Keep window sum <= target.</p>
    `;

    const items = extractCheatsheetItems(html);
    expect(items.map((i) => i.kind)).toEqual([
      "heading",
      "callout",
      "code",
      "table",
      "summary",
    ]);

    const compact = extractCheatsheetHtml(html);
    expect(compact).toContain("Overview");
    expect(compact).toContain("Sliding window runs in O(n).");
    expect(compact).toContain("function solve");
    expect(compact).toContain("<table>");
    expect(compact).toContain("Invariant:");
    expect(compact).not.toContain("historical context");
  });

  it("handles nested divs inside callouts without truncating early", () => {
    const html = `
      <div class="callout callout-tip"><div class="callout-title">Tip</div><div class="callout-body"><p>Use binary search.</p></div></div>
      <p>Another long narrative paragraph without bold terms that should be stripped out of the cheat sheet mode completely.</p>
    `;

    const compact = extractCheatsheetHtml(html);
    expect(compact).toContain("Use binary search.");
    expect(compact).not.toContain("narrative paragraph");
  });

  it("returns empty string for empty or prose-only input", () => {
    expect(extractCheatsheetHtml("")).toBe("");
    expect(
      extractCheatsheetHtml("<p>Just a plain prose paragraph with no bold or code.</p>")
    ).toBe("");
  });
});
