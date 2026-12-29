import { requireStudioAuth } from "@/lib/bridge-security";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildSkillMarkdown,
  listAllSkills,
  saveGlobalSkill,
} from "@/lib/skills";
import { buildSkillStore } from "@/lib/skill-store";
import { GLOBAL_SKILLS_DIR, isValidSkillSlug, PROJECTS_DIR } from "@/lib/paths";

export const dynamic = "force-dynamic";

const CreateSkillSchema = z.object({
  slug: z.string().min(2).max(64),
  name: z.string().min(1).max(80).optional(),
  description: z.string().min(1).max(400).optional(),
  instructions: z.string().optional(),
  content: z.string().optional(),
});

export async function GET(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  const { skills, store, projects } = await buildSkillStore();
  return NextResponse.json({ skills, store, projects });
}

export async function POST(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  try {
    const body = await request.json();
    const parsed = CreateSkillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid skill payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const slug = parsed.data.slug.trim().toLowerCase();
    if (!isValidSkillSlug(slug)) {
      return NextResponse.json(
        {
          error:
            "Slug must be lowercase letters, numbers, hyphens, or underscores.",
        },
        { status: 400 }
      );
    }

    const content =
      parsed.data.content?.trim() ||
      buildSkillMarkdown(
        parsed.data.name || slug,
        parsed.data.description || "Custom global skill",
        parsed.data.instructions || "# Instructions\n\nAdd your guidelines here."
      );

    const saved = await saveGlobalSkill(slug, content);
    return NextResponse.json(saved, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create skill" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  try {
    const filePath = new URL(request.url).searchParams.get("filePath")?.trim() ?? "";
    if (!filePath || !filePath.endsWith("SKILL.md")) {
      return NextResponse.json({ error: "Invalid skill path" }, { status: 400 });
    }
    const skillDir = path.resolve(path.dirname(filePath));
    const allowedGlobal = skillDir.startsWith(path.resolve(GLOBAL_SKILLS_DIR) + path.sep);
    const allowedProject =
      skillDir.startsWith(path.resolve(PROJECTS_DIR) + path.sep) &&
      (skillDir.includes(`${path.sep}.agent${path.sep}skills${path.sep}`) ||
        skillDir.includes(`${path.sep}.agents${path.sep}skills${path.sep}`) ||
        skillDir.includes(`${path.sep}autonomous-agent-kit${path.sep}skills${path.sep}`));

    if (!allowedGlobal && !allowedProject) {
      return NextResponse.json(
        { error: "Only global or workspace project skills can be deleted" },
        { status: 403 }
      );
    }

    await fs.rm(skillDir, { recursive: true, force: true });
    const skills = await listAllSkills();
    return NextResponse.json({ ok: true, skills });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete skill" },
      { status: 500 }
    );
  }
}
