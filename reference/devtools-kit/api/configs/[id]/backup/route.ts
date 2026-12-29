import { requireStudioAuth } from "@/lib/bridge-security";
import { NextResponse } from "next/server";
import { getConfigBackup, restoreConfigBackup } from "@/lib/configs";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireStudioAuth(_request);
  if (denied) return denied;
  const { id } = await context.params;
  try {
    const backup = await getConfigBackup(id);
    return NextResponse.json(backup);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Not found" },
      { status: 404 }
    );
  }
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireStudioAuth(_request);
  if (denied) return denied;
  const { id } = await context.params;
  try {
    const restored = await restoreConfigBackup(id);
    return NextResponse.json(restored);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Restore failed" },
      { status: 400 }
    );
  }
}
