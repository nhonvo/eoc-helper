import { requireStudioAuth } from "@/lib/bridge-security";
import { NextResponse } from "next/server";
import { inspectMcpServers } from "@/lib/configs";

export const dynamic = "force-dynamic";

const MCP_TTL_MS = 30_000;
let cachedMcp: {
  mcpServers: Awaited<ReturnType<typeof inspectMcpServers>>;
  expiresAt: number;
} | null = null;

export async function GET(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  const force = new URL(request.url).searchParams.get("refresh") === "1";
  if (!force && cachedMcp && cachedMcp.expiresAt > Date.now()) {
    return NextResponse.json({ mcpServers: cachedMcp.mcpServers });
  }
  const mcpServers = await inspectMcpServers();
  cachedMcp = { mcpServers, expiresAt: Date.now() + MCP_TTL_MS };
  return NextResponse.json({ mcpServers });
}
