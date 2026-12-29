import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { requireStudioAuth } from "@/lib/bridge-security";
import { assertPathWithin, GLOBAL_SKILLS_DIR, isValidSkillSlug } from "@/lib/paths";
import { autoFixSkillFrontmatter, validateSkillFrontmatter } from "@/lib/skill-store";

export const runtime = "nodejs";

interface SkillValidationEntry {
  slug: string;
  filePath: string;
  valid: boolean;
  issues: string[];
}

async function scanGlobalSkills(): Promise<SkillValidationEntry[]> {
  const entries = await fs.readdir(GLOBAL_SKILLS_DIR, { withFileTypes: true }).catch(() => []);
  const results: SkillValidationEntry[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const slug = entry.name;
    if (!isValidSkillSlug(slug)) continue;

    const filePath = path.join(GLOBAL_SKILLS_DIR, slug, "SKILL.md");
    try {
      const content = await fs.readFile(filePath, "utf8");
      const check = validateSkillFrontmatter(content);
      results.push({ slug, filePath, valid: check.valid, issues: check.issues });
    } catch {
      // skip directories without SKILL.md
    }
  }

  return results.sort((a, b) => a.slug.localeCompare(b.slug));
}

export async function GET(req: NextRequest) {
  const denied = requireStudioAuth(req);
  if (denied) return denied;
  const results = await scanGlobalSkills();
  const brokenCount = results.filter((r) => !r.valid).length;
  return NextResponse.json({ total: results.length, brokenCount, results });
}

export async function POST(req: NextRequest) {
  const denied = requireStudioAuth(req);
  if (denied) return denied;
  try {
    const body = (await req.json().catch(() => ({}))) as { slug?: string };
    const targetSlug = body.slug?.trim();

    if (targetSlug && !isValidSkillSlug(targetSlug)) {
      return NextResponse.json({ error: "Invalid skill slug" }, { status: 400 });
    }

    const scanned = await scanGlobalSkills();
    const candidates = targetSlug
      ? scanned.filter((s) => s.slug === targetSlug)
      : scanned.filter((s) => !s.valid);

    const fixedSlugs: string[] = [];

    for (const item of candidates) {
      assertPathWithin(item.filePath, GLOBAL_SKILLS_DIR);
      const raw = await fs.readFile(item.filePath, "utf8");
      const fixed = autoFixSkillFrontmatter(raw);
      if (fixed.changed) {
        await fs.writeFile(item.filePath, fixed.content, "utf8");
        fixedSlugs.push(item.slug);
      }
    }

    return NextResponse.json({ fixedCount: fixedSlugs.length, fixedSlugs });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to validate/fix skills";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
