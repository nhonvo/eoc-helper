import { requireStudioAuth } from "@/lib/bridge-security";
import { NextResponse } from "next/server";
import {
  deleteGlobalSkill,
  readSkillByScopeAndSlug,
  saveGlobalSkill,
  type SkillScope,
} from "@/lib/skills";

export const dynamic = "force-dynamic";

function isSkillScope(v: string): v is SkillScope {
  return (
    v === "global" || v === "agents" || v === "builtin" || v === "workspace"
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ scope: string; slug: string }> }
) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  const { scope, slug } = await context.params;
  if (!isSkillScope(scope)) {
    return NextResponse.json({ error: "Invalid skill scope" }, { status: 400 });
  }

  const url = new URL(request.url);
  const project = url.searchParams.get("project");
  const detail = await readSkillByScopeAndSlug(scope, slug, project);
  if (!detail) {
    return NextResponse.json({ error: "Skill not found" }, { status: 404 });
  }
  return NextResponse.json(detail);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ scope: string; slug: string }> }
) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  const { scope, slug } = await context.params;
  if (scope !== "global") {
    return NextResponse.json(
      { error: "Only global skills (~/.gemini/config/skills) can be edited" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { content?: string };
    if (typeof body.content !== "string" || !body.content.trim()) {
      return NextResponse.json(
        { error: "Skill markdown content is required" },
        { status: 400 }
      );
    }

    const saved = await saveGlobalSkill(slug, body.content);
    return NextResponse.json(saved);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save skill" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ scope: string; slug: string }> }
) {
  const denied = requireStudioAuth(_request);
  if (denied) return denied;
  const { scope, slug } = await context.params;
  if (scope !== "global") {
    return NextResponse.json(
      { error: "Only global skills can be deleted" },
      { status: 403 }
    );
  }

  try {
    const deleted = await deleteGlobalSkill(slug);
    return NextResponse.json({ deleted, slug });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 400 }
    );
  }
}
