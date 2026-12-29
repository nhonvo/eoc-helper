import { requireStudioAuth } from "@/lib/bridge-security";
import { NextResponse } from "next/server";
import { getMcpToolSchema } from "@/lib/configs";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ server: string; tool: string }> }
) {
  const denied = requireStudioAuth(_request);
  if (denied) return denied;
  const { server, tool } = await context.params;
  const schema = await getMcpToolSchema(server, tool);
  if (!schema) {
    return NextResponse.json({ error: "Schema not found" }, { status: 404 });
  }
  return NextResponse.json({ server, tool, schema });
}
