"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Play,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { PaginationBar } from "./PaginationBar";
import { CollectionToolbar } from "./CollectionToolbar";

interface ProjectTestSummary {
  id: string;
  label: string;
  appRouteSlug: string;
  headSha: string;
  fresh: boolean;
  checklistPassed: number;
  checklistTotal: number;
  checklistPct: number;
  metrics: {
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
    checklist: Record<string, string>;
  } | null;
}

interface GlobalTestMetrics {
  totalProjects: number;
  passingAll: number;
  freshCount: number;
  staleCount: number;
  totalCaptures: number;
  openP0: number;
  openP1: number;
  avgChecklistPct: number;
}

const TESTS_PREFS_KEY = "studio.tests.prefs.v1";

type TestsViewMode = "grid" | "table";
type TestsSortKey =
  | "project"
  | "typecheck"
  | "unit"
  | "build"
  | "visual"
  | "checklist"
  | "updated";
type TestsColKey =
  | "project"
  | "typecheck"
  | "unit"
  | "build"
  | "visual"
  | "checklist"
  | "updated";

const DEFAULT_TESTS_COLS: TestsColKey[] = [
  "project",
  "typecheck",
  "unit",
  "build",
  "visual",
  "checklist",
  "updated",
];

const ALL_TESTS_COLS: Array<{
  key: TestsColKey;
  label: string;
  locked?: boolean;
}> = [
  { key: "project", label: "Project", locked: true },
  { key: "typecheck", label: "Typecheck" },
  { key: "unit", label: "Unit Tests" },
  { key: "build", label: "Build" },
  { key: "visual", label: "Visual / Overflow" },
  { key: "checklist", label: "Checklist" },
  { key: "updated", label: "Updated" },
];

interface TestsViewPrefs {
  viewMode: TestsViewMode;
  visibleCols: TestsColKey[];
  sortKey: TestsSortKey;
  sortDir: "asc" | "desc";
  wrapText: boolean;
  pageSize: number;
}

function readTestsPrefs(): Partial<TestsViewPrefs> | null {
  try {
    const raw =
      window.sessionStorage.getItem(TESTS_PREFS_KEY) ??
      window.localStorage.getItem(TESTS_PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TestsViewPrefs>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeTestsPrefs(prefs: TestsViewPrefs) {
  try {
    const serialized = JSON.stringify(prefs);
    window.sessionStorage.setItem(TESTS_PREFS_KEY, serialized);
    window.localStorage.setItem(TESTS_PREFS_KEY, serialized);
  } catch {
    // ignore storage errors
  }
}

function statusRank(status?: string): number {
  if (status === "pass") return 3;
  if (status === "warn") return 2;
  if (status === "fail") return 1;
  return 0;
}

function formatUpdatedAt(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function GateBadge({ status, detail }: { status?: string; detail?: string }) {
  if (!status) {
    return (
      <span className="inline-flex items-center rounded-md bg-surface-subtle px-2 py-0.5 font-mono text-[10px] text-text-muted">
        —
      </span>
    );
  }
  const isPass = status === "pass";
  const isFail = status === "fail";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
        isPass
          ? "bg-ok-surface text-ok"
          : isFail
            ? "bg-danger-surface text-danger"
            : "bg-warn-surface text-warn"
      }`}
    >
      {isPass ? (
        <CheckCircle2 className="h-3 w-3 shrink-0" />
      ) : isFail ? (
        <XCircle className="h-3 w-3 shrink-0" />
      ) : null}
      <span>{detail ?? status.toUpperCase()}</span>
    </span>
  );
}

export function TestMetricsPanel({ filterProjectId }: { filterProjectId?: string }) {
  const [global, setGlobal] = useState<GlobalTestMetrics | null>(null);
  const [projects, setProjects] = useState<ProjectTestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runMsg, setRunMsg] = useState<Record<string, string>>({});

  // Grid | Table preferences (sessionStorage + localStorage)
  const [viewMode, setViewMode] = useState<TestsViewMode>("grid");
  const [visibleCols, setVisibleCols] = useState<TestsColKey[]>(DEFAULT_TESTS_COLS);
  const [sortKey, setSortKey] = useState<TestsSortKey>("checklist");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [wrapText, setWrapText] = useState(false);
  const [colsOpen, setColsOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const prefsHydrated = useRef(false);

  useEffect(() => {
    const saved = readTestsPrefs();
    if (saved) {
      if (saved.viewMode === "grid" || saved.viewMode === "table") {
        setViewMode(saved.viewMode);
      }
      if (Array.isArray(saved.visibleCols) && saved.visibleCols.length > 0) {
        const valid = saved.visibleCols.filter((c): c is TestsColKey =>
          ALL_TESTS_COLS.some((def) => def.key === c)
        );
        if (valid.length > 0) {
          setVisibleCols(valid.includes("project") ? valid : ["project", ...valid]);
        }
      }
      if (
        saved.sortKey === "project" ||
        saved.sortKey === "typecheck" ||
        saved.sortKey === "unit" ||
        saved.sortKey === "build" ||
        saved.sortKey === "visual" ||
        saved.sortKey === "checklist" ||
        saved.sortKey === "updated"
      ) {
        setSortKey(saved.sortKey);
      }
      if (saved.sortDir === "asc" || saved.sortDir === "desc") {
        setSortDir(saved.sortDir);
      }
      if (typeof saved.wrapText === "boolean") {
        setWrapText(saved.wrapText);
      }
      if (typeof saved.pageSize === "number" && saved.pageSize >= 5) {
        setPageSize(saved.pageSize);
      }
    }
    prefsHydrated.current = true;
  }, []);

  useEffect(() => {
    if (!prefsHydrated.current) return;
    writeTestsPrefs({
      viewMode,
      visibleCols,
      sortKey,
      sortDir,
      wrapText,
      pageSize,
    });
  }, [viewMode, visibleCols, sortKey, sortDir, wrapText, pageSize]);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/test-metrics", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        global: GlobalTestMetrics;
        projects: ProjectTestSummary[];
      };
      setGlobal(data.global);
      setProjects(
        filterProjectId
          ? data.projects.filter(
              (p) => p.id === filterProjectId || p.appRouteSlug === filterProjectId
            )
          : data.projects
      );
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [filterProjectId]);

  useEffect(() => {
    void loadMetrics();
    const onGlobalRefresh = () => void loadMetrics();
    window.addEventListener("studio:global-refresh", onGlobalRefresh);
    return () => window.removeEventListener("studio:global-refresh", onGlobalRefresh);
  }, [loadMetrics]);

  async function runFastGate(projectId: string) {
    setRunningId(projectId);
    setRunMsg((prev) => ({ ...prev, [projectId]: "Running tsc --noEmit..." }));
    try {
      const res = await fetch("/api/test-metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        durationMs?: number;
        error?: string | null;
      };
      setRunMsg((prev) => ({
        ...prev,
        [projectId]: data.ok
          ? `Pass (${((data.durationMs ?? 0) / 1000).toFixed(1)}s)`
          : data.error || "Gate failed",
      }));
      await loadMetrics();
    } catch {
      setRunMsg((prev) => ({ ...prev, [projectId]: "Request failed" }));
    } finally {
      setRunningId(null);
    }
  }

  const hasCol = (k: TestsColKey) => visibleCols.includes(k);

  const toggleCol = (k: TestsColKey) => {
    if (k === "project") return;
    setVisibleCols((prev) =>
      prev.includes(k) ? prev.filter((c) => c !== k) : [...prev, k]
    );
  };

  const toggleSort = (key: TestsSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "project" ? "asc" : "desc");
    }
    setPage(1);
  };

  const renderSortIcon = (k: TestsSortKey) => {
    if (sortKey !== k) return <ArrowUpDown className="h-3 w-3 opacity-45" />;
    return sortDir === "asc" ? (
      <ArrowUp className="h-3 w-3 text-accent" />
    ) : (
      <ArrowDown className="h-3 w-3 text-accent" />
    );
  };

  const sortedProjects = useMemo(() => {
    return [...projects].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      let cmp = 0;
      if (sortKey === "project") {
        cmp = a.label.localeCompare(b.label);
      } else if (sortKey === "typecheck") {
        cmp =
          statusRank(a.metrics?.gates.typecheck?.status) -
            statusRank(b.metrics?.gates.typecheck?.status) ||
          a.label.localeCompare(b.label);
      } else if (sortKey === "unit") {
        cmp =
          (a.metrics?.gates.unit?.passed ?? -1) -
            (b.metrics?.gates.unit?.passed ?? -1) ||
          statusRank(a.metrics?.gates.unit?.status) -
            statusRank(b.metrics?.gates.unit?.status);
      } else if (sortKey === "build") {
        cmp =
          statusRank(a.metrics?.gates.build?.status) -
            statusRank(b.metrics?.gates.build?.status) ||
          a.label.localeCompare(b.label);
      } else if (sortKey === "visual") {
        const scoreA = a.metrics
          ? (a.metrics.uiProbes.s23OverflowX === 0 ? 100 : -a.metrics.uiProbes.s23OverflowX) -
            a.metrics.uiProbes.p0Issues * 50 -
            a.metrics.uiProbes.p1Issues * 10
          : -999;
        const scoreB = b.metrics
          ? (b.metrics.uiProbes.s23OverflowX === 0 ? 100 : -b.metrics.uiProbes.s23OverflowX) -
            b.metrics.uiProbes.p0Issues * 50 -
            b.metrics.uiProbes.p1Issues * 10
          : -999;
        cmp = scoreA - scoreB || a.label.localeCompare(b.label);
      } else if (sortKey === "checklist") {
        cmp = a.checklistPct - b.checklistPct || a.label.localeCompare(b.label);
      } else if (sortKey === "updated") {
        const timeA = a.metrics?.updatedAt ? Date.parse(a.metrics.updatedAt) : 0;
        const timeB = b.metrics?.updatedAt ? Date.parse(b.metrics.updatedAt) : 0;
        cmp = timeA - timeB || a.label.localeCompare(b.label);
      }
      return cmp * dir;
    });
  }, [projects, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedProjects.length / Math.max(1, pageSize)));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pagedProjects = sortedProjects.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <div className="space-y-4">
      {/* Global KPI Rollup (hidden when filtering to 1 project) */}
      {!filterProjectId && global && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border bg-surface p-3.5">
            <div className="text-[11px] font-medium text-text-muted">12-Point QA Avg</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ok">
              {global.avgChecklistPct}%
            </div>
            <div className="text-[11px] text-text-muted">
              {global.passingAll}/{global.totalProjects} full pass
            </div>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3.5">
            <div className="text-[11px] font-medium text-text-muted">Commit Freshness</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-text-primary">
              {global.freshCount}/{global.totalProjects}
            </div>
            <div className="text-[11px] text-text-muted">
              {global.staleCount} stale need delta
            </div>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3.5">
            <div className="text-[11px] font-medium text-text-muted">UI Drift (P0 / P1)</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-text-primary">
              <span className={global.openP0 > 0 ? "text-danger" : "text-ok"}>
                {global.openP0}
              </span>
              <span className="mx-1 text-text-muted">/</span>
              <span className={global.openP1 > 0 ? "text-warn" : "text-ok"}>
                {global.openP1}
              </span>
            </div>
            <div className="text-[11px] text-text-muted">
              {global.totalCaptures} screenshots tracked
            </div>
          </div>
        </div>
      )}

      {/* Unified Collection Surface (U05 Flat Hairline Grid | U06/U29 Sortable Table) */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <CollectionToolbar
          countLabel={
            <>
              <strong className="text-text-primary">{sortedProjects.length}</strong>{" "}
              {sortedProjects.length === 1 ? "project" : "projects"}
            </>
          }
          viewMode={viewMode}
          onViewModeChange={(mode) => {
            setViewMode(mode);
            setColsOpen(false);
          }}
          viewModeAriaLabel="Tests and QA view mode"
          wrapText={wrapText}
          onToggleWrapText={() => setWrapText((v) => !v)}
          columns={ALL_TESTS_COLS}
          visibleColumns={visibleCols}
          onToggleColumn={(k) => toggleCol(k as TestsColKey)}
          onResetColumns={() => setVisibleCols(DEFAULT_TESTS_COLS)}
          columnsAriaLabel="Manage Tests & QA table fields"
        />

        {pagedProjects.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-text-muted">
            {loading ? "Loading test metrics..." : "No tracked QA projects found."}
          </div>
        ) : viewMode === "grid" ? (
          /* Grid Mode (U05): Clean flat hairline-divided grid, zero nested double borders */
          <div className="grid grid-cols-1 divide-y divide-border/60 md:grid-cols-2 md:divide-y-0 md:gap-px md:bg-border/60">
            {pagedProjects.map((proj) => {
              const isRunning = runningId === proj.id;
              const m = proj.metrics;
              return (
                <div
                  key={proj.id}
                  className="flex flex-col justify-between gap-3 bg-surface p-4 transition-colors hover:bg-surface-subtle/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/apps/${proj.appRouteSlug}`}
                        className="group inline-flex items-center gap-1 text-sm font-semibold text-text-primary hover:text-accent"
                      >
                        <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
                        <span className="truncate">{proj.label}</span>
                        <ChevronRight className="h-3.5 w-3.5 text-text-muted group-hover:text-accent" />
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                        <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-text-secondary">
                          HEAD {proj.headSha}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-semibold ${
                            proj.fresh
                              ? "bg-ok-surface text-ok"
                              : "bg-warn-surface text-warn"
                          }`}
                        >
                          {proj.fresh ? "Fresh" : "Stale"}
                        </span>
                        <span className="text-text-muted tabular-nums">
                          {proj.checklistPassed}/{proj.checklistTotal} ({proj.checklistPct}%)
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => void runFastGate(proj.id)}
                      className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-ok-surface px-2.5 text-xs font-medium text-ok transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {isRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      Run Gate
                    </button>
                  </div>

                  {/* 12-Point Progress Bar */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                    <div
                      className="h-full rounded-full bg-ok transition-all"
                      style={{ width: `${proj.checklistPct}%` }}
                    />
                  </div>

                  {/* Key Gate Pills (flat subtle chips, zero nested double borders) */}
                  {m && (
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-3">
                      {[
                        { label: "TSC", ok: m.gates.typecheck.status === "pass" },
                        { label: "S23 0px", ok: m.uiProbes.s23OverflowX === 0 },
                        { label: "16px Inputs", ok: m.uiProbes.iosZoomInputs === 0 },
                        { label: "Dark Parity", ok: m.uiProbes.darkModeParity },
                        { label: "Sidebar 1024", ok: m.uiProbes.sidebarDockedAt1024 },
                        { label: "BottomNav", ok: m.uiProbes.mobileBottomNav },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="flex items-center gap-1.5 rounded-lg bg-surface-subtle/60 px-2 py-1"
                        >
                          {item.ok ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-ok" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 shrink-0 text-danger" />
                          )}
                          <span className="truncate text-text-secondary">{item.label}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {runMsg[proj.id] && (
                    <p className="truncate font-mono text-[10px] text-text-muted">
                      {runMsg[proj.id]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Table Mode (U06/U29): Unified sortable QA Ledger table */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-subtle/60 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                <tr>
                  {hasCol("project") && (
                    <th className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("project")}
                        className="inline-flex items-center gap-1 hover:text-text-primary cursor-pointer"
                      >
                        <span>Project</span>
                        {renderSortIcon("project")}
                      </button>
                    </th>
                  )}
                  {hasCol("typecheck") && (
                    <th className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("typecheck")}
                        className="inline-flex items-center gap-1 hover:text-text-primary cursor-pointer"
                      >
                        <span>Typecheck</span>
                        {renderSortIcon("typecheck")}
                      </button>
                    </th>
                  )}
                  {hasCol("unit") && (
                    <th className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("unit")}
                        className="inline-flex items-center gap-1 hover:text-text-primary cursor-pointer"
                      >
                        <span>Unit Tests</span>
                        {renderSortIcon("unit")}
                      </button>
                    </th>
                  )}
                  {hasCol("build") && (
                    <th className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("build")}
                        className="inline-flex items-center gap-1 hover:text-text-primary cursor-pointer"
                      >
                        <span>Build</span>
                        {renderSortIcon("build")}
                      </button>
                    </th>
                  )}
                  {hasCol("visual") && (
                    <th className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("visual")}
                        className="inline-flex items-center gap-1 hover:text-text-primary cursor-pointer"
                      >
                        <span>Visual / Overflow</span>
                        {renderSortIcon("visual")}
                      </button>
                    </th>
                  )}
                  {hasCol("checklist") && (
                    <th className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("checklist")}
                        className="inline-flex items-center gap-1 hover:text-text-primary cursor-pointer"
                      >
                        <span>Checklist</span>
                        {renderSortIcon("checklist")}
                      </button>
                    </th>
                  )}
                  {hasCol("updated") && (
                    <th className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("updated")}
                        className="inline-flex items-center gap-1 hover:text-text-primary cursor-pointer"
                      >
                        <span>Updated</span>
                        {renderSortIcon("updated")}
                      </button>
                    </th>
                  )}
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {pagedProjects.map((proj) => {
                  const isRunning = runningId === proj.id;
                  const m = proj.metrics;
                  const cellText = wrapText
                    ? "whitespace-normal break-words"
                    : "whitespace-nowrap truncate";
                  const unitGate = m?.gates.unit;
                  const unitDetail =
                    unitGate && typeof unitGate.passed === "number" && typeof unitGate.total === "number"
                      ? `${unitGate.passed}/${unitGate.total}`
                      : unitGate?.status?.toUpperCase();
                  const tscDetail =
                    m?.gates.typecheck.durationMs != null && m.gates.typecheck.status === "pass"
                      ? `PASS ${(m.gates.typecheck.durationMs / 1000).toFixed(1)}s`
                      : m?.gates.typecheck.status?.toUpperCase();

                  return (
                    <tr
                      key={proj.id}
                      className="transition-colors hover:bg-surface-subtle/40"
                    >
                      {hasCol("project") && (
                        <td className="max-w-[200px] px-3 py-2.5">
                          <div className="min-w-0">
                            <Link
                              href={`/apps/${proj.appRouteSlug}`}
                              className={`inline-flex max-w-full items-center gap-1.5 font-semibold text-text-primary hover:text-accent ${cellText}`}
                            >
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-accent" />
                              <span className={wrapText ? "break-words" : "truncate"}>
                                {proj.label}
                              </span>
                            </Link>
                            <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-text-muted">
                              <span>{proj.headSha}</span>
                              <span
                                className={
                                  proj.fresh ? "font-semibold text-ok" : "font-semibold text-warn"
                                }
                              >
                                {proj.fresh ? "Fresh" : "Stale"}
                              </span>
                            </div>
                          </div>
                        </td>
                      )}

                      {hasCol("typecheck") && (
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <GateBadge status={m?.gates.typecheck?.status} detail={tscDetail} />
                        </td>
                      )}

                      {hasCol("unit") && (
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <GateBadge status={unitGate?.status} detail={unitDetail} />
                        </td>
                      )}

                      {hasCol("build") && (
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <GateBadge status={m?.gates.build?.status} />
                        </td>
                      )}

                      {hasCol("visual") && (
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] tabular-nums">
                          {m ? (
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  m.uiProbes.s23OverflowX === 0
                                    ? "bg-ok-surface text-ok"
                                    : "bg-danger-surface text-danger"
                                }`}
                              >
                                S23 {m.uiProbes.s23OverflowX}px
                              </span>
                              <span className="text-[10px] text-text-muted">
                                {m.uiProbes.capturesCount} shots
                              </span>
                            </div>
                          ) : (
                            <span className="text-text-muted">—</span>
                          )}
                        </td>
                      )}

                      {hasCol("checklist") && (
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-subtle">
                              <div
                                className="h-full rounded-full bg-ok"
                                style={{ width: `${proj.checklistPct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] tabular-nums text-text-secondary">
                              {proj.checklistPassed}/{proj.checklistTotal} ({proj.checklistPct}%)
                            </span>
                          </div>
                        </td>
                      )}

                      {hasCol("updated") && (
                        <td
                          className={`px-3 py-2.5 font-mono text-[11px] text-text-muted ${cellText}`}
                          title={m?.updatedAt ?? ""}
                        >
                          {formatUpdatedAt(m?.updatedAt)}
                        </td>
                      )}

                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() => void runFastGate(proj.id)}
                            className="inline-flex h-7 items-center gap-1 rounded-lg bg-ok-surface px-2 text-[11px] font-semibold text-ok transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
                          >
                            {isRunning ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Play className="h-3 w-3" />
                            )}
                            <span>Run</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          page={safePage}
          pageSize={pageSize}
          totalItems={sortedProjects.length}
          pageSizeOptions={[5, 10, 20, 50]}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
