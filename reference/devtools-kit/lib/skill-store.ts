import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  AGENTS_SKILLS_DIR,
  assertPathWithin,
  BUILTIN_SKILLS_DIR,
  DEV_TOOLS_DIR,
  GLOBAL_SKILLS_DIR,
  isValidSkillSlug,
  PROJECTS_DIR,
} from "./paths";
import {
  listAllSkills,
  listWorkspaceProjects,
  parseSkillFrontmatter,
  type SkillSummary,
} from "./skills";

export type CanonicalSource = "core-kit" | "global" | "builtin" | "project";

export interface SkillStoreInput extends SkillSummary {
  contentHash?: string | null;
  isCoreKit?: boolean;
}

export interface InstalledProjectStatus {
  project: string;
  filePath: string;
  inSync: boolean;
  updatedAt: string;
}

export interface SkillStoreItem {
  slug: string;
  name: string;
  description: string;
  canonicalSource: CanonicalSource;
  canonicalPath: string;
  canonicalHash: string | null;
  installedProjects: InstalledProjectStatus[];
  availableProjects: string[];
  outdatedCount: number;
  updatedAt: string;
}

const SOURCE_PRIORITY: Record<CanonicalSource, number> = {
  "core-kit": 4,
  global: 3,
  builtin: 2,
  project: 1,
};

export function computeSkillHash(content: string): string {
  return crypto
    .createHash("sha256")
    .update(content.replace(/\r\n/g, "\n").trim())
    .digest("hex")
    .slice(0, 16);
}

export interface FrontmatterValidationResult {
  valid: boolean;
  issues: string[];
}

/**
 * Validates YAML frontmatter in SKILL.md files.
 * Flags unquoted colons (`: `) inside scalar values (e.g. `description: foo: bar`)
 * which cause Antigravity's YAML skill loader to fail on startup.
 */
export function validateSkillFrontmatter(content: string): FrontmatterValidationResult {
  const normalized = content.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---/);
  if (!match) {
    return { valid: false, issues: ["Missing YAML frontmatter block (--- ... ---)"] };
  }

  const issues: string[] = [];
  const lines = match[1].split("\n");
  let hasName = false;
  let hasDescription = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;

    const [, key, rawVal] = kv;
    if (key === "name" && rawVal.trim()) hasName = true;
    if (key === "description" && rawVal.trim()) hasDescription = true;

    const val = rawVal.trim();
    if (!val) continue;

    const isQuoted =
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"));
    const isBlockScalar = val === "|" || val === ">" || val === "|-" || val === ">-";

    if (!isQuoted && !isBlockScalar && val.includes(": ")) {
      issues.push(`Line ${i + 2}: unquoted colon in "${key}" value`);
    }
  }

  if (!hasName) issues.push('Missing required "name" field');
  if (!hasDescription) issues.push('Missing required "description" field');

  return { valid: issues.length === 0, issues };
}

/**
 * Safely wraps unquoted YAML scalar values containing `: ` in double quotes
 * so Antigravity's skill loader parses SKILL.md cleanly.
 */
export function autoFixSkillFrontmatter(content: string): {
  content: string;
  changed: boolean;
} {
  const normalized = content.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return { content, changed: false };

  let changed = false;
  const fixedLines = match[1].split("\n").map((line) => {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.+)$/);
    if (!kv) return line;
    const [, key, rawVal] = kv;
    const val = rawVal.trim();
    const isQuoted =
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"));
    const isBlockScalar = val === "|" || val === ">" || val === "|-" || val === ">-";

    if (!isQuoted && !isBlockScalar && val.includes(": ")) {
      changed = true;
      const escaped = val.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
      return `${key}: "${escaped}"`;
    }
    return line;
  });

  if (!changed) return { content, changed: false };

  const rebuilt = normalized.replace(
    /^---\n[\s\S]*?\n---/,
    `---\n${fixedLines.join("\n")}\n---`
  );
  return { content: rebuilt, changed: true };
}

function classifySource(item: SkillStoreInput): CanonicalSource {
  if (item.isCoreKit) return "core-kit";
  if (item.scope === "global" || item.scope === "agents") return "global";
  if (item.scope === "builtin") return "builtin";
  return "project";
}

/**
 * Pure deduplicator: groups raw SkillSummary entries by `slug`, picks the
 * highest-priority canonical source (`core-kit` > `global` > `builtin` > `project`),
 * and computes per-project SHA-256 sync status + availableProjects.
 */
export function groupSkillsIntoStore(
  rawSkills: readonly SkillStoreInput[],
  allProjects: readonly string[]
): SkillStoreItem[] {
  const bySlug = new Map<string, SkillStoreInput[]>();
  for (const s of rawSkills) {
    const list = bySlug.get(s.slug) ?? [];
    list.push(s);
    bySlug.set(s.slug, list);
  }

  const uniqueProjects = Array.from(new Set(allProjects)).sort();
  const items: SkillStoreItem[] = [];

  for (const [slug, entries] of bySlug.entries()) {
    let canonical = entries[0];
    let bestPriority = SOURCE_PRIORITY[classifySource(canonical)];

    for (const entry of entries.slice(1)) {
      const p = SOURCE_PRIORITY[classifySource(entry)];
      if (p > bestPriority) {
        canonical = entry;
        bestPriority = p;
      }
    }

    const canonicalSource = classifySource(canonical);
    const canonicalHash = canonical.contentHash ?? null;

    const installedMap = new Map<string, InstalledProjectStatus>();
    for (const entry of entries) {
      if (entry.scope !== "workspace" || !entry.projectName) continue;
      const inSync =
        canonicalHash && entry.contentHash
          ? entry.contentHash === canonicalHash
          : true;
      const existing = installedMap.get(entry.projectName);
      if (!existing || !inSync) {
        installedMap.set(entry.projectName, {
          project: entry.projectName,
          filePath: entry.filePath,
          inSync,
          updatedAt: entry.updatedAt,
        });
      }
    }

    const installedProjects = Array.from(installedMap.values()).sort((a, b) =>
      a.project.localeCompare(b.project)
    );
    const outdatedCount = installedProjects.filter((p) => !p.inSync).length;
    const availableProjects = uniqueProjects.filter(
      (p) => !installedMap.has(p)
    );

    items.push({
      slug,
      name: canonical.name || slug,
      description: canonical.description || "No description provided.",
      canonicalSource,
      canonicalPath: canonical.filePath,
      canonicalHash,
      installedProjects,
      availableProjects,
      outdatedCount,
      updatedAt: canonical.updatedAt,
    });
  }

  return items.sort((a, b) => {
    const pDiff =
      SOURCE_PRIORITY[b.canonicalSource] - SOURCE_PRIORITY[a.canonicalSource];
    if (pDiff !== 0) return pDiff;
    return a.name.localeCompare(b.name);
  });
}

async function readHashSafe(filePath: string): Promise<string | null> {
  try {
    const content = await fs.readFile(filePath, "utf8");
    return computeSkillHash(content);
  } catch {
    return null;
  }
}

async function scanCoreKitSkills(): Promise<SkillStoreInput[]> {
  const coreDir = path.join(DEV_TOOLS_DIR, "autonomous-agent-kit", "skills");
  const results: SkillStoreInput[] = [];
  let entries;
  try {
    entries = await fs.readdir(coreDir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const skillFolder = path.join(coreDir, entry.name);
    const skillMd = path.join(skillFolder, "SKILL.md");
    try {
      const [content, stat, children] = await Promise.all([
        fs.readFile(skillMd, "utf8"),
        fs.stat(skillMd),
        fs.readdir(skillFolder).catch(() => []),
      ]);
      const parsed = parseSkillFrontmatter(content);
      results.push({
        slug: entry.name,
        name: parsed.name || entry.name,
        description: parsed.description || "No description provided.",
        scope: "global",
        projectName: null,
        filePath: skillMd,
        editable: true,
        isSymlink: entry.isSymbolicLink(),
        symlinkTarget: null,
        fileCount: children.length,
        updatedAt: stat.mtime.toISOString(),
        contentHash: computeSkillHash(content),
        isCoreKit: true,
      });
    } catch {
      // Skip folders without SKILL.md
    }
  }
  return results;
}

export async function buildSkillStore(): Promise<{
  store: SkillStoreItem[];
  projects: string[];
  skills: SkillSummary[];
}> {
  const [skills, projects, coreKitSkills] = await Promise.all([
    listAllSkills(),
    listWorkspaceProjects(),
    scanCoreKitSkills(),
  ]);

  const enriched: SkillStoreInput[] = await Promise.all(
    skills.map(async (s) => ({
      ...s,
      contentHash: await readHashSafe(s.filePath),
    }))
  );

  const store = groupSkillsIntoStore([...coreKitSkills, ...enriched], projects);
  return { store, projects, skills };
}

async function resolveCanonicalSkillDir(slug: string): Promise<string | null> {
  const candidates = [
    path.join(DEV_TOOLS_DIR, "autonomous-agent-kit", "skills", slug),
    path.join(GLOBAL_SKILLS_DIR, slug),
    path.join(AGENTS_SKILLS_DIR, slug),
    path.join(BUILTIN_SKILLS_DIR, slug),
  ];

  for (const dir of candidates) {
    try {
      await fs.stat(path.join(dir, "SKILL.md"));
      return await fs.realpath(dir);
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function assertValidProjectName(projectName: string): void {
  if (!/^[a-zA-Z0-9._-]+$/.test(projectName)) {
    throw new Error("Invalid project name");
  }
}

export async function installSkillToProject(
  slug: string,
  projectName: string
): Promise<string> {
  if (!isValidSkillSlug(slug)) {
    throw new Error("Invalid skill slug");
  }
  assertValidProjectName(projectName);

  const srcDir = await resolveCanonicalSkillDir(slug);
  if (!srcDir) {
    throw new Error(`Canonical skill '${slug}' not found`);
  }

  const destDir = path.join(
    PROJECTS_DIR,
    projectName,
    ".agents",
    "skills",
    slug
  );
  assertPathWithin(destDir, PROJECTS_DIR, { mustExist: false });
  await fs.mkdir(destDir, { recursive: true });

  // Copy SKILL.md + optional references/ and templates/
  await fs.copyFile(
    path.join(srcDir, "SKILL.md"),
    path.join(destDir, "SKILL.md")
  );
  for (const sub of ["references", "templates"]) {
    const subSrc = path.join(srcDir, sub);
    try {
      const st = await fs.stat(subSrc);
      if (st.isDirectory()) {
        await fs.cp(subSrc, path.join(destDir, sub), {
          recursive: true,
          force: true,
        });
      }
    } catch {
      // Optional folder not present
    }
  }

  return destDir;
}

export async function uninstallSkillFromProject(
  slug: string,
  projectName: string
): Promise<boolean> {
  if (!isValidSkillSlug(slug)) {
    throw new Error("Invalid skill slug");
  }
  assertValidProjectName(projectName);

  let removed = false;
  for (const dotDir of [".agents", ".agent"]) {
    const destDir = path.join(
      PROJECTS_DIR,
      projectName,
      dotDir,
      "skills",
      slug
    );
    assertPathWithin(destDir, PROJECTS_DIR, { mustExist: false });
    try {
      await fs.stat(destDir);
      await fs.rm(destDir, { recursive: true, force: true });
      removed = true;
    } catch {
      // Not present in this folder
    }
  }
  return removed;
}
