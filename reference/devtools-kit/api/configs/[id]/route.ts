import { requireStudioAuth } from "@/lib/bridge-security";
import { NextResponse } from "next/server";
import { saveManagedConfig } from "@/lib/configs";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  const { id } = await context.params;
  try {
    const body = (await request.json()) as { content?: string };
    if (typeof body.content !== "string") {
      return NextResponse.json(
        { error: "Config content string is required" },
        { status: 400 }
      );
    }

    const updated = await saveManagedConfig(id, body.content);
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save config" },
      { status: 400 }
    );
  }
}
