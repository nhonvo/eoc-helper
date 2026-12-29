import { describe, expect, it } from "vitest";
import { extractBacklinkSnippet } from "./backlink-snippets";

describe("extractBacklinkSnippet", () => {
  it("extracts clean contextual snippet around a wikilink mention", () => {
    const md = [
      "---",
      "title: Notes",
      "---",
      "We use [[neon-postgres|Neon Postgres]] for serverless branching and hybrid search.",
    ].join("\n");

    const res = extractBacklinkSnippet(md, "neon-postgres");
    expect(res).not.toBeNull();
    expect(res?.matchedLink).toBe("Neon Postgres");
    expect(res?.snippet).toBe(
      "We use Neon Postgres for serverless branching and hybrid search."
    );
  });

  it("skips wikilinks inside fenced code blocks and truncates long paragraphs", () => {
    const longText = `See [[target-note]] for details. ${"word ".repeat(60)}`;
    const md = ["```md", "[[target-note]]", "```", longText].join("\n");

    const res = extractBacklinkSnippet(md, "target-note", 80);
    expect(res).not.toBeNull();
    expect(res!.snippet.length).toBeLessThanOrEqual(80);
    expect(res!.snippet.endsWith("…")).toBe(true);
  });

  it("returns null when no matching wikilink is found", () => {
    expect(extractBacklinkSnippet("Just plain text.", "missing-note")).toBeNull();
  });
});
