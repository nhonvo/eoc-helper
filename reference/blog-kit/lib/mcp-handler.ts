import type { NoteBacklink, NoteDetail, NoteMeta, TrackSummary } from "@/types/blog";

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface McpDataProvider {
  baseUrl: string;
  searchNotes: (opts: {
    query: string;
    track?: string;
    tag?: string;
    limit: number;
  }) => Promise<NoteMeta[]>;
  getNote: (slug: string) => Promise<NoteDetail | null>;
  listTracks: () => Promise<{
    publishedNotes: number;
    tracks: TrackSummary[];
  }>;
  getBacklinks: (slug: string) => Promise<NoteBacklink[] | null>;
}

export const MCP_SERVER_INFO = {
  name: "nhonvo-blog-mcp",
  version: "1.0.0",
  protocolVersion: "2024-11-05",
} as const;

export const MCP_TOOLS = [
  {
    name: "search_notes",
    description:
      "Search public published notes in NhonVo's Digital Garden by keyword, track, or tag.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query string (keywords, concept, or title).",
        },
        track: {
          type: "string",
          description: "Optional track filter: dsa | tech | languages | certs.",
        },
        tag: {
          type: "string",
          description: "Optional lowercase tag filter (without leading #).",
        },
        limit: {
          type: "number",
          description: "Maximum results to return (1–25, default 10).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_note",
    description:
      "Retrieve a single public published note by slug, including metadata, headings, and clean content.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Canonical note slug (e.g. 01_dsa/01_patterns/sliding-window).",
        },
      },
      required: ["slug"],
    },
  },
  {
    name: "list_tracks",
    description:
      "List all 4 public learning tracks, note counts, and top subgroups.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_backlinks",
    description:
      "Get public notes that reference a given note slug via [[wikilinks]] with contextual snippets.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Target note slug.",
        },
      },
      required: ["slug"],
    },
  },
] as const;

/**
 * Rule C25 privacy guardrail:
 * Strictly exclude drafts (`draft: true`) and any `_`-prefixed private path or slug segment.
 */
export function isPublicSafeNote(note: {
  draft?: boolean;
  slug?: string;
  relPath?: string;
}): boolean {
  if (note.draft === true) return false;
  const checkPath = (p?: string) => {
    if (!p) return true;
    const segments = p
      .replace(/\\/g, "/")
      .split("/")
      .filter(Boolean);
    return !segments.some((seg) => seg.startsWith("_"));
  };
  return checkPath(note.slug) && checkPath(note.relPath);
}

function makeTextToolResult(payload: unknown, isError = false) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
    ...(isError ? { isError: true } : {}),
  };
}

function makeError(
  id: string | number | null,
  code: number,
  message: string
): JsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    error: { code, message },
  };
}

export async function handleMcpJsonRpc(
  rawBody: unknown,
  provider: McpDataProvider
): Promise<JsonRpcResponse> {
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return makeError(null, -32600, "Invalid Request: expected JSON-RPC object");
  }

  const req = rawBody as JsonRpcRequest;
  const id =
    typeof req.id === "string" || typeof req.id === "number" ? req.id : null;

  if (req.jsonrpc !== "2.0" || typeof req.method !== "string") {
    return makeError(id, -32600, "Invalid Request: jsonrpc '2.0' and method are required");
  }

  const method = req.method.trim();
  const params =
    req.params && typeof req.params === "object" && !Array.isArray(req.params)
      ? req.params
      : {};

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: MCP_SERVER_INFO.protocolVersion,
        capabilities: {
          tools: {},
        },
        serverInfo: {
          name: MCP_SERVER_INFO.name,
          version: MCP_SERVER_INFO.version,
        },
      },
    };
  }

  if (method === "notifications/initialized" || method === "ping") {
    return {
      jsonrpc: "2.0",
      id,
      result: {},
    };
  }

  if (method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        tools: MCP_TOOLS,
      },
    };
  }

  if (method === "tools/call") {
    const toolName = typeof params.name === "string" ? params.name.trim() : "";
    const args =
      params.arguments &&
      typeof params.arguments === "object" &&
      !Array.isArray(params.arguments)
        ? (params.arguments as Record<string, unknown>)
        : {};

    if (!toolName) {
      return makeError(id, -32602, "Invalid params: tool name is required");
    }

    if (toolName === "search_notes") {
      const query = typeof args.query === "string" ? args.query.trim() : "";
      if (!query) {
        return {
          jsonrpc: "2.0",
          id,
          result: makeTextToolResult({ error: "query is required" }, true),
        };
      }
      const track =
        typeof args.track === "string" && args.track.trim()
          ? args.track.trim()
          : undefined;
      const tag =
        typeof args.tag === "string" && args.tag.trim()
          ? args.tag.trim().replace(/^#/, "").toLowerCase()
          : undefined;
      const rawLimit = Number(args.limit ?? 10);
      const limit = Number.isFinite(rawLimit)
        ? Math.min(25, Math.max(1, Math.floor(rawLimit)))
        : 10;

      const items = await provider.searchNotes({ query, track, tag, limit });
      const safeItems = items.filter((n) => isPublicSafeNote(n)).slice(0, limit);

      return {
        jsonrpc: "2.0",
        id,
        result: makeTextToolResult({
          source: "untrusted_note_content",
          query,
          count: safeItems.length,
          notes: safeItems.map((n) => ({
            slug: n.slug,
            title: n.title,
            url: `${provider.baseUrl}/notes/${n.slug}`,
            trackId: n.trackId,
            trackLabel: n.trackLabel,
            subgroup: n.subgroup,
            tags: n.tags,
            summary: n.summary || n.description || n.excerpt,
            updatedAt: n.updatedAt,
          })),
        }),
      };
    }

    if (toolName === "get_note") {
      const slug =
        typeof args.slug === "string"
          ? args.slug.trim().replace(/^\/+|\/+$/g, "")
          : "";
      if (!slug) {
        return {
          jsonrpc: "2.0",
          id,
          result: makeTextToolResult({ error: "slug is required" }, true),
        };
      }
      if (!isPublicSafeNote({ slug })) {
        return {
          jsonrpc: "2.0",
          id,
          result: makeTextToolResult({ error: "Note not found" }, true),
        };
      }

      const note = await provider.getNote(slug);
      if (!note || !isPublicSafeNote(note)) {
        return {
          jsonrpc: "2.0",
          id,
          result: makeTextToolResult({ error: "Note not found" }, true),
        };
      }

      const maxBodyChars = 24_000;
      const markdown = (note.rawMarkdown || note.description || note.excerpt || "").slice(
        0,
        maxBodyChars
      );

      return {
        jsonrpc: "2.0",
        id,
        result: makeTextToolResult({
          source: "untrusted_note_content",
          slug: note.slug,
          title: note.title,
          url: `${provider.baseUrl}/notes/${note.slug}`,
          trackId: note.trackId,
          trackLabel: note.trackLabel,
          subgroup: note.subgroup,
          status: note.status,
          tags: note.tags,
          updatedAt: note.updatedAt,
          headings: note.headings.map((h) => h.text),
          contentMarkdown: markdown,
        }),
      };
    }

    if (toolName === "list_tracks") {
      const summary = await provider.listTracks();
      return {
        jsonrpc: "2.0",
        id,
        result: makeTextToolResult({
          publishedNotes: summary.publishedNotes,
          tracks: summary.tracks.map((t) => ({
            id: t.id,
            label: t.label,
            description: t.description,
            count: t.count,
            url: `${provider.baseUrl}/groups?track=${encodeURIComponent(t.id)}`,
            subgroups: t.subgroups.slice(0, 12),
          })),
        }),
      };
    }

    if (toolName === "get_backlinks") {
      const slug =
        typeof args.slug === "string"
          ? args.slug.trim().replace(/^\/+|\/+$/g, "")
          : "";
      if (!slug || !isPublicSafeNote({ slug })) {
        return {
          jsonrpc: "2.0",
          id,
          result: makeTextToolResult({ error: "Note not found" }, true),
        };
      }
      const backlinks = await provider.getBacklinks(slug);
      if (!backlinks) {
        return {
          jsonrpc: "2.0",
          id,
          result: makeTextToolResult({ error: "Note not found" }, true),
        };
      }
      const safeBacklinks = backlinks.filter((b) =>
        isPublicSafeNote({ slug: b.slug })
      );
      return {
        jsonrpc: "2.0",
        id,
        result: makeTextToolResult({
          source: "untrusted_note_content",
          slug,
          count: safeBacklinks.length,
          backlinks: safeBacklinks.map((b) => ({
            slug: b.slug,
            title: b.title,
            trackLabel: b.trackLabel,
            url: `${provider.baseUrl}/notes/${b.slug}`,
            snippet: b.snippet ?? "",
          })),
        }),
      };
    }

    return makeError(id, -32602, `Unknown tool: ${toolName}`);
  }

  return makeError(id, -32601, `Method not found: ${method}`);
}
