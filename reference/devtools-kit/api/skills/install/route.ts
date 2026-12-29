import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStudioAuth } from "@/lib/bridge-security";
import {
  buildSkillStore,
  installSkillToProject,
  uninstallSkillFromProject,
} from "@/lib/skill-store";

export const dynamic = "force-dynamic";

const InstallActionSchema = z.object({
  action: z.enum(["install", "sync-all", "uninstall"]),
  slug: z.string().min(2).max(64),
  project: z.string().min(1).max(120).optional(),
});

export async function POST(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const parsed = InstallActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { action, slug, project } = parsed.data;

    if (action === "install") {
      if (!project) {
        return NextResponse.json(
          { error: "project is required for install" },
          { status: 400 }
        );
      }
      await installSkillToProject(slug, project);
      const data = await buildSkillStore();
      return NextResponse.json({
        ok: true,
        output: `Installed ${slug} into ${project}`,
        ...data,
      });
    }

    if (action === "uninstall") {
      if (!project) {
        return NextResponse.json(
          { error: "project is required for uninstall" },
          { status: 400 }
        );
      }
      await uninstallSkillFromProject(slug, project);
      const data = await buildSkillStore();
      return NextResponse.json({
        ok: true,
        output: `Removed ${slug} from ${project}`,
        ...data,
      });
    }

    // sync-all: reinstall into all outdated installed projects for this slug
    const current = await buildSkillStore();
    const item = current.store.find((s) => s.slug === slug);
    if (!item) {
      return NextResponse.json(
        { error: `Skill '${slug}' not found` },
        { status: 404 }
      );
    }
    const outdated = item.installedProjects.filter((p) => !p.inSync);
    for (const target of outdated) {
      await installSkillToProject(slug, target.project);
    }
    const updated = await buildSkillStore();
    return NextResponse.json({
      ok: true,
      output: `Synced ${slug} across ${outdated.length} outdated project(s)`,
      ...updated,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Skill install action failed" },
      { status: 500 }
    );
  }
}
