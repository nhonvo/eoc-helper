import fs from "fs/promises";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import {
  AGENTS_SKILLS_DIR,
  BUILTIN_SKILLS_DIR,
  GEMINI_DIR,
  GLOBAL_SKILLS_DIR,
  isValidSkillSlug,
  PROJECTS_DIR,
} from "./paths";

const execFileAsync = promisify(execFile);

export type SkillScope = "global" | "agents" | "builtin" | "workspace";

export interface SkillSummary {
  slug: string;
  name: string;
  description: string;
  scope: SkillScope;
  projectName: string | null;
  filePath: string;
  editable: boolean;
  isSymlink: boolean;
  symlinkTarget: string | null;
  fileCount: number;
  updatedAt: string;
}

export interface SkillDetail extends SkillSummary {
  content: string;
  siblingFiles: string[];
}

export interface RegistrySkillHit {
  spec: string;
  installs: string;
  url: string;
}

export function parseSkillFrontmatter(raw: string): {
  name: string;
  description: string;
  body: string;
} {
  const match = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?([\s\S]*)$/);
  if (!match) {
    return { name: "", description: "", body: raw };
  }

  const fm = match[1];
  const body = match[2];
  let name = "";
  let description = "";

  const nameMatch = fm.match(/^name:\s*(.+)$/m);
  if (nameMatch) {
    name = nameMatch[1].trim().replace(/^["']|["']$/g, "");
  }

  const descMatch = fm.match(/^description:\s*(.*)$/m);
  if (descMatch) {
    const firstVal = descMatch[1].trim();
    if (/^[>|][-+]?$/.test(firstVal)) {
      // Collect indented YAML folded/literal block lines following description: >-
      const lines = fm.split(/\r?\n/);
      const idx = lines.findIndex((l) => /^description:\s*/.test(l));
      const collected: string[] = [];
      for (let i = idx + 1; i < lines.length; i++) {
        const line = lines[i];
        if (/^\s+/.test(line)) {
          collected.push(line.trim());
        } else if (line.trim() === "") {
          if (collected.length > 0) collected.push("");
        } else {
          break;
        }
      }
      description = collected.join(" ").replace(/\s+/g, " ").trim();
    } else {
      description = firstVal.replace(/^["']|["']$/g, "");
    }
  }

  return { name, description, body };
}

export function buildSkillMarkdown(
  name: string,
  description: string,
  instructions: string
): string {
  const safeDesc = description.replace(/\r?\n/g, " ").trim();
  return `---
name: ${name.trim()}
description: ${safeDesc}
---

${instructions.trim()}
`;
}

async function scanSkillsDir(
  dir: string,
  scope: SkillScope,
  projectName: string | null
): Promise<SkillSummary[]> {
  const results: SkillSummary[] = [];
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const skillFolder = path.join(dir, entry.name);
    const skillMd = path.join(skillFolder, "SKILL.md");
    try {
      const [content, stat, children, symlinkTarget] = await Promise.all([
        fs.readFile(skillMd, "utf8"),
        fs.stat(skillMd),
        fs.readdir(skillFolder).catch(() => []),
        entry.isSymbolicLink()
          ? fs.readlink(skillFolder).catch(() => null)
          : Promise.resolve(null),
      ]);
      const parsed = parseSkillFrontmatter(content);
      results.push({
        slug: entry.name,
        name: parsed.name || entry.name,
        description: parsed.description || "No description provided.",
        scope,
        projectName,
        filePath: skillMd,
        editable: scope === "global",
        isSymlink: entry.isSymbolicLink(),
        symlinkTarget,
        fileCount: children.length,
        updatedAt: stat.mtime.toISOString(),
      });
    } catch {
      // Skip folders without SKILL.md
    }
  }

  return results;
}

export async function listAllSkills(): Promise<SkillSummary[]> {
  const [globalSkills, agentsSkills, builtinSkills] = await Promise.all([
    scanSkillsDir(GLOBAL_SKILLS_DIR, "global", null),
    scanSkillsDir(AGENTS_SKILLS_DIR, "agents", null),
    scanSkillsDir(BUILTIN_SKILLS_DIR, "builtin", null),
  ]);

  const globalSlugs = new Set(globalSkills.map((s) => s.slug));
  const uniqueAgentsSkills = agentsSkills.filter((s) => !globalSlugs.has(s.slug));

  // Scan workspace project .agent/skills AND .agents/skills folders
  const workspaceSkills: SkillSummary[] = [];
  try {
    const projectDirs = await fs.readdir(PROJECTS_DIR, { withFileTypes: true });
    for (const p of projectDirs) {
      if (!p.isDirectory() || p.name.startsWith(".")) continue;
      for (const sub of [".agent", ".agents"]) {
        const agentSkillsPath = path.join(PROJECTS_DIR, p.name, sub, "skills");
        const found = await scanSkillsDir(agentSkillsPath, "workspace", p.name);
        workspaceSkills.push(...found);
      }
    }
  } catch {
    // Ignore if ~/projects is unavailable
  }

  return [
    ...globalSkills,
    ...uniqueAgentsSkills,
    ...workspaceSkills,
    ...builtinSkills,
  ].sort((a, b) => a.name.localeCompare(b.name));
}

export async function getGeminiAccountsStatus(): Promise<{
  activeAccount: string | null;
  accounts: string[];
}> {
  let activeAccount: string | null = null;
  let accounts: string[] = [];
  try {
    activeAccount = (
      await fs.readFile(path.join(GEMINI_DIR, "active_account.txt"), "utf8")
    ).trim();
  } catch {
    activeAccount = null;
  }
  try {
    const raw = await fs.readFile(
      path.join(GEMINI_DIR, "agyswitch_accounts.json"),
      "utf8"
    );
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) accounts = parsed.map(String);
  } catch {
    accounts = [];
  }
  return { activeAccount, accounts };
}

export async function readSkillByScopeAndSlug(
  scope: SkillScope,
  slug: string,
  projectName?: string | null
): Promise<SkillDetail | null> {
  if (!isValidSkillSlug(slug)) return null;

  let baseDir = GLOBAL_SKILLS_DIR;
  if (scope === "agents") {
    baseDir = AGENTS_SKILLS_DIR;
  } else if (scope === "builtin") {
    baseDir = BUILTIN_SKILLS_DIR;
  } else if (scope === "workspace" && projectName) {
    if (!/^[a-zA-Z0-9._-]+$/.test(projectName)) return null;
    const dotAgent = path.join(PROJECTS_DIR, projectName, ".agent", "skills");
    const dotAgents = path.join(PROJECTS_DIR, projectName, ".agents", "skills");
    try {
      await fs.stat(path.join(dotAgent, slug, "SKILL.md"));
      baseDir = dotAgent;
    } catch {
      baseDir = dotAgents;
    }
  }

  const skillFolder = path.join(baseDir, slug);
  const skillMd = path.join(skillFolder, "SKILL.md");

  try {
    const [content, stat, children, lstat] = await Promise.all([
      fs.readFile(skillMd, "utf8"),
      fs.stat(skillMd),
      fs.readdir(skillFolder).catch(() => []),
      fs.lstat(skillFolder).catch(() => null),
    ]);
    const isSymlink = Boolean(lstat?.isSymbolicLink());
    const symlinkTarget = isSymlink
      ? await fs.readlink(skillFolder).catch(() => null)
      : null;
    const parsed = parseSkillFrontmatter(content);
    return {
      slug,
      name: parsed.name || slug,
      description: parsed.description || "No description provided.",
      scope,
      projectName: projectName ?? null,
      filePath: skillMd,
      editable: scope === "global",
      isSymlink,
      symlinkTarget,
      fileCount: children.length,
      siblingFiles: children.sort(),
      updatedAt: stat.mtime.toISOString(),
      content,
    };
  } catch {
    return null;
  }
}

export async function saveGlobalSkill(
  slug: string,
  content: string
): Promise<SkillDetail> {
  if (!isValidSkillSlug(slug)) {
    throw new Error(
      "Invalid skill slug. Use lowercase letters, numbers, hyphens, or underscores."
    );
  }

  const skillFolder = path.join(GLOBAL_SKILLS_DIR, slug);
  const skillMd = path.join(skillFolder, "SKILL.md");
  await fs.mkdir(skillFolder, { recursive: true });
  await fs.writeFile(skillMd, content, "utf8");

  const detail = await readSkillByScopeAndSlug("global", slug);
  if (!detail) throw new Error("Failed to read back saved skill");
  return detail;
}

export async function deleteGlobalSkill(slug: string): Promise<boolean> {
  if (!isValidSkillSlug(slug)) {
    throw new Error("Invalid skill slug");
  }
  const skillFolder = path.join(GLOBAL_SKILLS_DIR, slug);
  try {
    await fs.rm(skillFolder, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}


const ANSI_REGEX = /\x1B\[[0-9;]*[a-zA-Z]/g;

export async function searchSkillsRegistry(
  query: string
): Promise<RegistrySkillHit[]> {
  const clean = query.trim().replace(/[^a-zA-Z0-9._\-\s]/g, "");
  if (!clean) return [];

  const { stdout } = await execFileAsync(
    "npx",
    ["-y", "skills", "find", clean],
    { timeout: 25_000 }
  );
  const text = stdout.replace(ANSI_REGEX, "");
  const lines = text.split(/\r?\n/);
  const hits: RegistrySkillHit[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const match = line.match(
      /^([a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+)\s+(.+)$/
    );
    if (match) {
      const nextLine = (lines[i + 1] ?? "").trim();
      const urlMatch = nextLine.match(/https:\/\/\S+/);
      hits.push({
        spec: match[1],
        installs: match[2].trim(),
        url: urlMatch ? urlMatch[0] : `https://skills.sh`,
      });
    }
  }
  return hits;
}

export async function installRegistrySkill(spec: string): Promise<string> {
  const trimmed = spec.trim();
  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+$/.test(trimmed)) {
    throw new Error("Invalid skill spec (expected owner/repo@skill)");
  }
  const { stdout, stderr } = await execFileAsync(
    "npx",
    ["-y", "skills", "add", trimmed, "-g", "-y"],
    { timeout: 60_000 }
  );
  return (stdout || stderr).replace(ANSI_REGEX, "").trim();
}

export async function updateGlobalSkills(): Promise<string> {
  const { stdout, stderr } = await execFileAsync(
    "npx",
    ["-y", "skills", "update", "-g"],
    { timeout: 60_000 }
  );
  return (stdout || stderr).replace(ANSI_REGEX, "").trim();
}


export async function listWorkspaceProjects(): Promise<string[]> {
  try {
    const entries = await fs.readdir(PROJECTS_DIR, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory() && !e.name.startsWith("."))
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}

export async function installRegistrySkillToTarget(
  spec: string,
  targetProject?: string | null
): Promise<string> {
  const trimmed = spec.trim();
  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+$/.test(trimmed)) {
    throw new Error("Invalid skill spec (expected owner/repo@skill)");
  }

  if (targetProject && targetProject !== "global") {
    if (!/^[a-zA-Z0-9._-]+$/.test(targetProject)) {
      throw new Error("Invalid target project name");
    }
    const projectDir = path.join(PROJECTS_DIR, targetProject);
    const { stdout, stderr } = await execFileAsync(
      "npx",
      ["-y", "skills", "add", trimmed, "-y"],
      { cwd: projectDir, timeout: 60_000 }
    );
    return (stdout || stderr).replace(ANSI_REGEX, "").trim();
  }

  return installRegistrySkill(trimmed);
}

export async function copySkillToProject(
  slug: string,
  targetProject: string
): Promise<string> {
  if (!isValidSkillSlug(slug)) throw new Error("Invalid skill slug");
  if (!/^[a-zA-Z0-9._-]+$/.test(targetProject)) {
    throw new Error("Invalid project name");
  }

  const srcDir = path.join(GLOBAL_SKILLS_DIR, slug);
  const realSrc = await fs.realpath(srcDir);
  const destDir = path.join(
    PROJECTS_DIR,
    targetProject,
    ".agents",
    "skills",
    slug
  );
  await fs.mkdir(path.dirname(destDir), { recursive: true });
  await fs.cp(realSrc, destDir, { recursive: true, force: true });
  return destDir;
}
