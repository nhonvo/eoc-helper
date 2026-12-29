import { requireStudioAuth } from "@/lib/bridge-security";
import { NextResponse } from "next/server";
import {
  copySkillToProject,
  installRegistrySkillToTarget,
  listWorkspaceProjects,
  searchSkillsRegistry,
  updateGlobalSkills,
} from "@/lib/skills";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? "";
  try {
    const [hits, projects] = await Promise.all([
      q.trim() ? searchSkillsRegistry(q) : Promise.resolve([]),
      listWorkspaceProjects(),
    ]);
    return NextResponse.json({ hits, projects });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Search failed" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  try {
    const body = (await request.json()) as {
      action?: "install" | "update" | "copy-to-project";
      spec?: string;
      slug?: string;
      targetProject?: string;
    };
    if (body.action === "update") {
      const output = await updateGlobalSkills();
      return NextResponse.json({ ok: true, output });
    }
    if (body.action === "copy-to-project" && body.slug && body.targetProject) {
      const dest = await copySkillToProject(body.slug, body.targetProject);
      return NextResponse.json({ ok: true, dest });
    }
    if (!body.spec) {
      return NextResponse.json({ error: "Missing skill spec" }, { status: 400 });
    }
    const output = await installRegistrySkillToTarget(
      body.spec,
      body.targetProject
    );
    return NextResponse.json({ ok: true, output });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Install failed" },
      { status: 400 }
    );
  }
}
