import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const HOME_DIR = os.homedir();
export const STUDIO_CONFIG_DIR = path.join(HOME_DIR, ".config", "devtools-studio");
export const STUDIO_RUN_DIR = path.join(STUDIO_CONFIG_DIR, "run");
export const GEMINI_DIR = path.join(HOME_DIR, ".gemini");
export const GEMINI_CONFIG_DIR = path.join(GEMINI_DIR, "config");
export const GLOBAL_SKILLS_DIR = path.join(GEMINI_CONFIG_DIR, "skills");
export const BUILTIN_SKILLS_DIR = path.join(
  GEMINI_DIR,
  "antigravity",
  "builtin",
  "skills"
);
export const MCP_SCHEMAS_DIR = path.join(GEMINI_DIR, "antigravity", "mcp");
export const AGENTS_SKILLS_DIR = path.join(HOME_DIR, ".agents", "skills");
export const DOTFILES_DIR = path.join(HOME_DIR, "dotfiles");
export const PROJECTS_DIR = path.resolve(
  process.env.PROJECTS_ROOT ||
    process.env.DEV_TOOLS_PROJECTS_DIR ||
    path.join(HOME_DIR, "projects")
);
export const DEV_TOOLS_DIR = path.join(PROJECTS_DIR, "dev-tools");
export const DEV_TOOLS_SCRIPT = path.join(DEV_TOOLS_DIR, "dev-tools.sh");

export interface PortablePathOptions {
  projectsDir?: string;
  homeDir?: string;
}

/**
 * Expands portable path tokens (${PROJECTS_DIR}, ${PROJECTS_ROOT}, $PROJECTS_ROOT,
 * $PROJECTS_DIR, and leading ~/) into an absolute path for the current machine.
 */
export function resolvePortablePath(
  rawPath: string,
  opts: PortablePathOptions = {}
): string {
  const projectsDir = path.resolve(opts.projectsDir || PROJECTS_DIR);
  const homeDir = path.resolve(opts.homeDir || HOME_DIR);
  let trimmed = (rawPath || "").trim();
  if (!trimmed) return projectsDir;

  trimmed = trimmed
    .replace(/\$\{PROJECTS_DIR\}/g, projectsDir)
    .replace(/\$\{PROJECTS_ROOT\}/g, projectsDir)
    .replace(/\$PROJECTS_ROOT(?=\/|$)/g, projectsDir)
    .replace(/\$PROJECTS_DIR(?=\/|$)/g, projectsDir);

  if (trimmed === "~") {
    return homeDir;
  }
  if (trimmed.startsWith("~/")) {
    return path.resolve(homeDir, trimmed.slice(2));
  }
  return path.resolve(trimmed);
}

/**
 * Compacts an absolute path into a portable token form (${PROJECTS_DIR}/... or ~/...)
 * suitable for storing in apps.json across machines.
 */
export function compactPortablePath(
  absPath: string,
  opts: PortablePathOptions = {}
): string {
  const trimmed = (absPath || "").trim();
  if (!trimmed) return "${PROJECTS_DIR}";

  const projectsDir = path.resolve(opts.projectsDir || PROJECTS_DIR);
  const homeDir = path.resolve(opts.homeDir || HOME_DIR);
  const resolved = resolvePortablePath(trimmed, { projectsDir, homeDir });

  if (resolved === projectsDir) {
    return "${PROJECTS_DIR}";
  }
  if (resolved.startsWith(projectsDir + path.sep)) {
    const rel = resolved.slice(projectsDir.length + 1).split(path.sep).join("/");
    return `\${PROJECTS_DIR}/${rel}`;
  }
  if (resolved === homeDir) {
    return "~";
  }
  if (resolved.startsWith(homeDir + path.sep)) {
    const rel = resolved.slice(homeDir.length + 1).split(path.sep).join("/");
    return `~/${rel}`;
  }
  return resolved;
}

export interface ManagedConfigFile {
  id: string;
  label: string;
  description: string;
  filePath: string;
  format: "markdown" | "json";
  editable: boolean;
}

// Explicit allowlist — OAuth tokens & credential files are NEVER accessible
export const MANAGED_CONFIG_FILES: ManagedConfigFile[] = [
  {
    id: "gemini-md",
    label: "GEMINI.md (Global Rules)",
    description: "Global Antigravity & Gemini behavioral rules applied across all projects",
    filePath: path.join(GEMINI_CONFIG_DIR, "GEMINI.md"),
    format: "markdown",
    editable: true,
  },
  {
    id: "mcp-config",
    label: "mcp_config.json (MCP Servers)",
    description: "Configured MCP servers (Docker, GitHub, Puppeteer, Memory, Desktop Screenshot)",
    filePath: path.join(GEMINI_CONFIG_DIR, "mcp_config.json"),
    format: "json",
    editable: true,
  },
  {
    id: "settings-json",
    label: "settings.json (Gemini CLI)",
    description: "Top-level ~/.gemini/settings.json preferences",
    filePath: path.join(GEMINI_DIR, "settings.json"),
    format: "json",
    editable: true,
  },
  {
    id: "config-json",
    label: "config.json (Workspace Config)",
    description: "~/.gemini/config/config.json metadata & settings",
    filePath: path.join(GEMINI_CONFIG_DIR, "config.json"),
    format: "json",
    editable: true,
  },
];

export function isValidSkillSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-_]{1,63}$/.test(slug);
}

/**
 * Hardened path containment guard:
 * - Resolves symlinks via realpathSync (when target exists)
 * - Enforces strict path.sep boundary to block sibling-prefix bypasses
 *   (e.g. /home/user2 when base is /home/user)
 */
export function assertPathWithin(
  targetPath: string,
  baseDir: string = HOME_DIR,
  opts: { mustExist?: boolean } = { mustExist: true }
): string {
  if (!targetPath || targetPath.includes("\0")) {
    throw new Error("Invalid path");
  }
  const resolvedBase = fs.existsSync(baseDir)
    ? fs.realpathSync(baseDir)
    : path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);

  if (opts.mustExist !== false && !fs.existsSync(resolvedTarget)) {
    throw new Error(`Path does not exist: ${targetPath}`);
  }

  const canonicalTarget = fs.existsSync(resolvedTarget)
    ? fs.realpathSync(resolvedTarget)
    : resolvedTarget;

  const isInside =
    canonicalTarget === resolvedBase ||
    canonicalTarget.startsWith(resolvedBase + path.sep);

  if (!isInside) {
    throw new Error("Access denied: path escapes allowed boundary");
  }
  return canonicalTarget;
}

export function ensurePrivateRunDir(): string {
  fs.mkdirSync(STUDIO_RUN_DIR, { recursive: true, mode: 0o700 });
  return STUDIO_RUN_DIR;
}
