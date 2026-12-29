import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import { requireStudioAuth } from "@/lib/bridge-security";
import { PROJECTS_DIR } from "@/lib/paths";

const execFileAsync = promisify(execFile);

interface ProjectTarget {
  id: string;
  label: string;
  rootDir: string;
  gitDir: string;
  tscDir: string;
  appRouteSlug: string;
}

const TRACKED_PROJECTS: readonly ProjectTarget[] = [
  {
    id: "agent-pulse",
    label: "Agent Pulse",
    rootDir: path.join(PROJECTS_DIR, "agent-pulse"),
    gitDir: path.join(PROJECTS_DIR, "agent-pulse"),
    tscDir: path.join(PROJECTS_DIR, "agent-pulse"),
    appRouteSlug: "agent-pulse",
  },
  {
    id: "dev-hub",
    label: "DevHub",
    rootDir: path.join(PROJECTS_DIR, "dev-hub"),
    gitDir: path.join(PROJECTS_DIR, "dev-hub"),
    tscDir: path.join(PROJECTS_DIR, "dev-hub"),
    appRouteSlug: "dev-hub",
  },
  {
    id: "dev-tools",
    label: "DevTools Studio",
    rootDir: path.join(PROJECTS_DIR, "dev-tools"),
    gitDir: path.join(PROJECTS_DIR, "dev-tools"),
    tscDir: path.join(PROJECTS_DIR, "dev-tools", "studio"),
    appRouteSlug: "studio",
  },
  {
    id: "finance-dashboard",
    label: "Finance Dashboard",
    rootDir: path.join(PROJECTS_DIR, "finance-dashboard"),
    gitDir: path.join(PROJECTS_DIR, "finance-dashboard"),
    tscDir: path.join(PROJECTS_DIR, "finance-dashboard", "src", "web"),
    appRouteSlug: "finance-ui",
  },
  {
    id: "nhonvo-blog",
    label: "NhonVo Blog",
    rootDir: path.join(PROJECTS_DIR, "nhonvo-blog"),
    gitDir: path.join(PROJECTS_DIR, "nhonvo-blog"),
    tscDir: path.join(PROJECTS_DIR, "nhonvo-blog"),
    appRouteSlug: "nhonvo-blog",
  },
  {
    id: "uni-career-compass-platform",
    label: "Uni Career Compass",
    rootDir: path.join(PROJECTS_DIR, "uni-career-compass-platform"),
    gitDir: path.join(PROJECTS_DIR, "uni-career-compass-platform", "uni-career-compass"),
    tscDir: path.join(PROJECTS_DIR, "uni-career-compass-platform", "uni-career-compass"),
    appRouteSlug: "uni-web",
  },
];

async function getGitHeadSha(gitDir: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync(
      "git",
      ["-C", gitDir, "rev-parse", "--short", "HEAD"],
      { timeout: 3000 }
    );
    return stdout.trim();
  } catch {
    return "unknown";
  }
}

function readJsonSafe<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

export interface StoredTestMetrics {
  app: string;
  commitSha: string;
  updatedAt: string;
  gates: {
    typecheck: { status: string; errors?: number; durationMs?: number };
    unit?: { status: string; total?: number; passed?: number; failed?: number };
    build?: { status: string };
    secretScan?: { status: string; hits?: number };
  };
  uiProbes: {
    capturesCount: number;
    s23OverflowX: number;
    iosZoomInputs: number;
    sidebarDockedAt1024: boolean;
    mobileBottomNav: boolean;
    darkModeParity: boolean;
    p0Issues: number;
    p1Issues: number;
    p2Issues: number;
  };
  checklist: Record<string, "pass" | "fail" | "warn" | "pending">;
}

export async function GET(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  const projects = await Promise.all(
    TRACKED_PROJECTS.map(async (proj) => {
      const metricsPath = path.join(proj.rootDir, "docs", "spec", "TEST_METRICS.json");
      const metrics = readJsonSafe<StoredTestMetrics>(metricsPath);
      const headSha = await getGitHeadSha(proj.gitDir);
      const fresh = Boolean(metrics && metrics.commitSha === headSha);
      const checklistEntries = Object.entries(metrics?.checklist ?? {});
      const checklistPassed = checklistEntries.filter(([, v]) => v === "pass").length;
      const checklistTotal = checklistEntries.length || 12;

      return {
        id: proj.id,
        label: proj.label,
        appRouteSlug: proj.appRouteSlug,
        headSha,
        fresh,
        checklistPassed,
        checklistTotal,
        checklistPct: Math.round((checklistPassed / checklistTotal) * 100),
        metrics,
      };
    })
  );

  const global = {
    totalProjects: projects.length,
    passingAll: projects.filter((p) => p.checklistPassed === p.checklistTotal).length,
    freshCount: projects.filter((p) => p.fresh).length,
    staleCount: projects.filter((p) => !p.fresh).length,
    totalCaptures: projects.reduce((s, p) => s + (p.metrics?.uiProbes.capturesCount ?? 0), 0),
    openP0: projects.reduce((s, p) => s + (p.metrics?.uiProbes.p0Issues ?? 0), 0),
    openP1: projects.reduce((s, p) => s + (p.metrics?.uiProbes.p1Issues ?? 0), 0),
    avgChecklistPct: Math.round(
      projects.reduce((s, p) => s + p.checklistPct, 0) / Math.max(1, projects.length)
    ),
  };

  return NextResponse.json({ global, projects });
}

export async function POST(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  let body: { projectId?: string };
  try {
    body = (await request.json()) as { projectId?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const proj = TRACKED_PROJECTS.find((p) => p.id === body.projectId);
  if (!proj) {
    return NextResponse.json({ error: "Unknown projectId" }, { status: 404 });
  }

  const metricsPath = path.join(proj.rootDir, "docs", "spec", "TEST_METRICS.json");
  const existing = readJsonSafe<StoredTestMetrics>(metricsPath);
  const headSha = await getGitHeadSha(proj.gitDir);

  const startedAt = Date.now();
  let tscOk = true;
  let tscErrorOutput = "";
  try {
    await execFileAsync("npx", ["tsc", "--noEmit"], {
      cwd: proj.tscDir,
      timeout: 60000,
    });
  } catch (err) {
    tscOk = false;
    tscErrorOutput = err instanceof Error ? err.message.slice(0, 400) : "tsc failed";
  }
  const durationMs = Date.now() - startedAt;

  const updated: StoredTestMetrics = {
    app: proj.id,
    commitSha: headSha,
    updatedAt: new Date().toISOString(),
    gates: {
      ...(existing?.gates ?? {}),
      typecheck: {
        status: tscOk ? "pass" : "fail",
        errors: tscOk ? 0 : 1,
        durationMs,
      },
    },
    uiProbes: existing?.uiProbes ?? {
      capturesCount: 0,
      s23OverflowX: 0,
      iosZoomInputs: 0,
      sidebarDockedAt1024: true,
      mobileBottomNav: true,
      darkModeParity: true,
      p0Issues: 0,
      p1Issues: 0,
      p2Issues: 0,
    },
    checklist: {
      ...(existing?.checklist ?? {}),
      C01_typecheck: tscOk ? "pass" : "fail",
    },
  };

  fs.mkdirSync(path.dirname(metricsPath), { recursive: true });
  fs.writeFileSync(metricsPath, JSON.stringify(updated, null, 2) + "\n", "utf8");

  return NextResponse.json({
    ok: tscOk,
    projectId: proj.id,
    commitSha: headSha,
    durationMs,
    error: tscOk ? null : tscErrorOutput,
    metrics: updated,
  });
}
