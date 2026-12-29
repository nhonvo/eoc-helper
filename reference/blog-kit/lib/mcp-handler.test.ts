import { describe, expect, it } from "vitest";
import {
  handleMcpJsonRpc,
  isPublicSafeNote,
  type McpDataProvider,
} from "./mcp-handler";
import type { NoteDetail, NoteMeta } from "@/types/blog";

const SAMPLE_PUBLIC_NOTE: NoteMeta = {
  slug: "01_dsa/01_patterns/sliding-window",
  relPath: "01_dsa/01_patterns/sliding-window.md",
  title: "Sliding Window Pattern",
  description: "O(n) subarray optimization pattern.",
  trackId: "dsa",
  trackLabel: "DSA & Algorithms",
  subgroup: "Patterns",
  tags: ["dsa", "two-pointers"],
  status: "evergreen",
  draft: false,
  publish: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-06-01T00:00:00.000Z",
  wordCount: 500,
  readingTimeMin: 3,
  excerpt: "Sliding window overview",
  headings: [{ depth: 2, text: "Template", id: "template" }],
  wikilinks: [],
};

const SAMPLE_DRAFT_NOTE: NoteMeta = {
  ...SAMPLE_PUBLIC_NOTE,
  slug: "01_dsa/01_patterns/wip-draft",
  relPath: "01_dsa/01_patterns/wip-draft.md",
  title: "WIP Draft",
  draft: true,
  publish: false,
};

const SAMPLE_PRIVATE_NOTE: NoteMeta = {
  ...SAMPLE_PUBLIC_NOTE,
  slug: "02_engineering/_private/secrets",
  relPath: "02_engineering/_private/secrets.md",
  title: "Private Secrets",
  draft: false,
  publish: true,
};

function createMockProvider(): McpDataProvider {
  const allNotes = [SAMPLE_PUBLIC_NOTE, SAMPLE_DRAFT_NOTE, SAMPLE_PRIVATE_NOTE];
  return {
    baseUrl: "http://127.0.0.1:3400",
    searchNotes: async () => allNotes,
    getNote: async (slug) => {
      const found = allNotes.find((n) => n.slug === slug);
      if (!found) return null;
      const detail: NoteDetail = {
        ...found,
        html: "<h2>Template</h2>",
        rawMarkdown: "## Template\nUse two pointers.",
        backlinks: [],
        prevNote: null,
        nextNote: null,
      };
      return detail;
    },
    listTracks: async () => ({
      publishedNotes: 1,
      tracks: [
        {
          id: "dsa",
          label: "DSA & Algorithms",
          description: "Algorithms",
          count: 1,
          draftCount: 1,
          subgroups: [{ name: "Patterns", count: 1 }],
        },
      ],
    }),
    getBacklinks: async (slug) => {
      if (slug !== SAMPLE_PUBLIC_NOTE.slug) return null;
      return [
        {
          slug: "01_dsa/02_neetcode/longest-substring",
          title: "Longest Substring",
          trackLabel: "DSA & Algorithms",
          snippet: "Uses [[sliding-window]] technique.",
        },
        {
          slug: "01_dsa/_private/hidden-ref",
          title: "Hidden Ref",
          trackLabel: "DSA & Algorithms",
          snippet: "Should be filtered out.",
        },
      ];
    },
  };
}

describe("MCP JSON-RPC handler (T075)", () => {
  it("enforces C25 privacy filter for drafts and underscore-prefixed paths", () => {
    expect(isPublicSafeNote(SAMPLE_PUBLIC_NOTE)).toBe(true);
    expect(isPublicSafeNote(SAMPLE_DRAFT_NOTE)).toBe(false);
    expect(isPublicSafeNote(SAMPLE_PRIVATE_NOTE)).toBe(false);
    expect(isPublicSafeNote({ slug: "_journal/2026-01-01" })).toBe(false);
  });

  it("handles initialize and tools/list", async () => {
    const provider = createMockProvider();
    const initRes = await handleMcpJsonRpc(
      { jsonrpc: "2.0", id: 1, method: "initialize" },
      provider
    );
    expect(initRes.error).toBeUndefined();
    expect((initRes.result as { serverInfo: { name: string } }).serverInfo.name).toBe(
      "nhonvo-blog-mcp"
    );

    const listRes = await handleMcpJsonRpc(
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
      provider
    );
    const tools = (listRes.result as { tools: Array<{ name: string }> }).tools;
    expect(tools.map((t) => t.name)).toEqual([
      "search_notes",
      "get_note",
      "list_tracks",
      "get_backlinks",
    ]);
  });

  it("filters drafts and _private notes out of search_notes, get_note, and get_backlinks", async () => {
    const provider = createMockProvider();

    // search_notes
    const searchRes = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "search_notes", arguments: { query: "window" } },
      },
      provider
    );
    const searchPayload = JSON.parse(
      (searchRes.result as { content: Array<{ text: string }> }).content[0].text
    );
    expect(searchPayload.count).toBe(1);
    expect(searchPayload.notes[0].slug).toBe(SAMPLE_PUBLIC_NOTE.slug);

    // get_note on draft -> blocked
    const draftRes = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "get_note", arguments: { slug: SAMPLE_DRAFT_NOTE.slug } },
      },
      provider
    );
    expect((draftRes.result as { isError?: boolean }).isError).toBe(true);

    // get_note on _private -> blocked
    const privRes = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 5,
        method: "tools/call",
        params: { name: "get_note", arguments: { slug: SAMPLE_PRIVATE_NOTE.slug } },
      },
      provider
    );
    expect((privRes.result as { isError?: boolean }).isError).toBe(true);

    // get_note on public -> allowed
    const pubRes = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 6,
        method: "tools/call",
        params: { name: "get_note", arguments: { slug: SAMPLE_PUBLIC_NOTE.slug } },
      },
      provider
    );
    const pubPayload = JSON.parse(
      (pubRes.result as { content: Array<{ text: string }> }).content[0].text
    );
    expect(pubPayload.title).toBe("Sliding Window Pattern");

    // get_backlinks filters _private backlinks
    const blRes = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 7,
        method: "tools/call",
        params: { name: "get_backlinks", arguments: { slug: SAMPLE_PUBLIC_NOTE.slug } },
      },
      provider
    );
    const blPayload = JSON.parse(
      (blRes.result as { content: Array<{ text: string }> }).content[0].text
    );
    expect(blPayload.count).toBe(1);
    expect(blPayload.backlinks[0].slug).toBe("01_dsa/02_neetcode/longest-substring");
  });

  it("returns standard JSON-RPC errors for invalid method or unknown tool", async () => {
    const provider = createMockProvider();
    const badMethod = await handleMcpJsonRpc(
      { jsonrpc: "2.0", id: 9, method: "nonexistent/method" },
      provider
    );
    expect(badMethod.error?.code).toBe(-32601);

    const badTool = await handleMcpJsonRpc(
      {
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: { name: "delete_everything", arguments: {} },
      },
      provider
    );
    expect(badTool.error?.code).toBe(-32602);
  });
});
