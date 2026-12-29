"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  Search,
  Upload,
  XCircle,
} from "lucide-react";
import { PaginationBar } from "@/components/PaginationBar";
import type { ActivityEvent } from "@/lib/activity-log";
import type { AppsBackupDiff } from "@/lib/backup-diff";

const ACTION_FILTERS = [
  { id: "all", label: "All" },
  { id: "start", label: "Start" },
  { id: "stop", label: "Stop" },
  { id: "kill", label: "Kill" },
  { id: "tunnel", label: "Tunnel" },
  { id: "skill-sync", label: "Skill Sync" },
  { id: "remote-run", label: "Remote" },
  { id: "backup-import", label: "Backup" },
];

interface ActivityLogPanelProps {
  onNotify?: (msg: string, tone?: "success" | "error") => void;
}

export function ActivityLogPanel({ onNotify }: ActivityLogPanelProps) {
  const [items, setItems] = useState<ActivityEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [actionFilter, setActionFilter] = useState("all");
  const [targetQuery, setTargetQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [localToast, setLocalToast] = useState<{
    msg: string;
    tone: "success" | "error";
  } | null>(null);

  // Backup dry-run import state
  const [backupJson, setBackupJson] = useState("");
  const [dryRunDiff, setDryRunDiff] = useState<AppsBackupDiff | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  const showToast = useCallback(
    (msg: string, tone: "success" | "error" = "success") => {
      if (onNotify) {
        onNotify(msg, tone);
      } else {
        setLocalToast({ msg, tone });
        setTimeout(() => setLocalToast(null), 3200);
      }
    },
    [onNotify]
  );

  const fetchActivity = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (actionFilter !== "all") params.set("action", actionFilter);
      if (targetQuery.trim()) params.set("target", targetQuery.trim());

      const res = await fetch(`/api/tools/activity?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load activity log");
      const data = (await res.json()) as {
        items: ActivityEvent[];
        total: number;
      };
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } catch {
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, actionFilter, targetQuery]);

  useEffect(() => {
    void fetchActivity();
  }, [fetchActivity]);

  useEffect(() => {
    const onGlobalRefresh = () => void fetchActivity();
    window.addEventListener("studio:global-refresh", onGlobalRefresh);
    return () =>
      window.removeEventListener("studio:global-refresh", onGlobalRefresh);
  }, [fetchActivity]);

  async function handleDryRun() {
    if (!backupJson.trim()) return;
    setBackupBusy(true);
    setDryRunDiff(null);
    try {
      const parsed = JSON.parse(backupJson);
      const res = await fetch("/api/tools/backup?dryRun=true", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data = (await res.json()) as {
        diff?: AppsBackupDiff;
        error?: string;
      };
      if (!res.ok || !data.diff) {
        showToast(data.error || "Dry-run validation failed", "error");
      } else {
        setDryRunDiff(data.diff);
      }
    } catch {
      showToast("Invalid JSON in backup input", "error");
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleApplyImport() {
    if (!backupJson.trim()) return;
    setBackupBusy(true);
    try {
      const parsed = JSON.parse(backupJson);
      const res = await fetch("/api/tools/backup?dryRun=false", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data = (await res.json()) as { applied?: boolean; error?: string };
      if (!res.ok || !data.applied) {
        showToast(data.error || "Import failed", "error");
      } else {
        showToast("apps.json backup imported successfully", "success");
        setBackupJson("");
        setDryRunDiff(null);
        void fetchActivity();
      }
    } catch {
      showToast("Import failed", "error");
    } finally {
      setBackupBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {localToast && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            localToast.tone === "error"
              ? "border-danger/30 bg-danger-surface text-danger"
              : "border-ok/30 bg-ok-surface text-ok"
          }`}
        >
          {localToast.msg}
        </div>
      )}

      {/* Activity Audit Timeline */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex flex-col gap-3 border-b border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-semibold text-text-primary">
                Activity Audit Log
              </h2>
              <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] tabular-nums text-text-secondary">
                {total}
              </span>
            </div>
          </div>

          {/* Filter Pills (horizontal scroll on 360px mobile) */}
          <div className="flex items-center gap-1.5 overflow-x-auto snap-x scrollbar-none pb-0.5">
            {ACTION_FILTERS.map((f) => {
              const active = actionFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setActionFilter(f.id);
                    setPage(1);
                  }}
                  className={`shrink-0 snap-start rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-accent bg-accent-surface text-accent"
                      : "border-border bg-canvas text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              type="search"
              value={targetQuery}
              onChange={(e) => {
                setTargetQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by target or detail..."
              className="min-h-[40px] w-full rounded-lg border border-border bg-canvas pr-3 pl-8 text-base sm:text-sm text-text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>
        </div>

        <div className="divide-y divide-border">
          {loading ? (
            <div className="p-6 text-center text-xs text-text-muted">
              Loading activity events...
            </div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-xs text-text-muted">
              No activity events recorded yet. Start/stop apps, run commands, or
              import backups to populate the ring log.
            </div>
          ) : (
            items.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {ev.status === "error" ? (
                    <XCircle className="h-4 w-4 shrink-0 text-danger" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />
                  )}
                  <span className="shrink-0 rounded-md bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-text-primary">
                    {ev.action}
                  </span>
                  <span className="truncate text-xs font-medium text-text-primary">
                    {ev.target}
                  </span>
                  {ev.detail && (
                    <span className="truncate text-xs text-text-muted">
                      · {ev.detail}
                    </span>
                  )}
                </div>
                <time className="shrink-0 font-mono text-[11px] tabular-nums text-text-muted">
                  {new Date(ev.timestamp).toLocaleString()}
                </time>
              </div>
            ))
          )}
        </div>

        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(1);
          }}
        />
      </section>

      {/* apps.json Backup & Dry-Run Import */}
      <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-text-primary">
              apps.json Backup & Dry-Run Import
            </h2>
          </div>
          <a
            href="/api/tools/backup"
            download
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 text-xs font-medium text-text-primary transition-colors hover:bg-surface-subtle"
          >
            <Download className="h-3.5 w-3.5" />
            Download Snapshot
          </a>
        </div>

        <textarea
          value={backupJson}
          onChange={(e) => {
            setBackupJson(e.target.value);
            setDryRunDiff(null);
          }}
          rows={4}
          placeholder='Paste exported apps.json or { "apps": [...] } payload to preview diff...'
          className="w-full rounded-lg border border-border bg-canvas p-3 font-mono text-xs text-text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={backupBusy || !backupJson.trim()}
            onClick={() => void handleDryRun()}
            className="min-h-[40px] rounded-lg border border-border bg-canvas px-3.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-subtle disabled:opacity-50 cursor-pointer"
          >
            Preview Diff (Dry-Run)
          </button>
          {dryRunDiff && (
            <button
              type="button"
              disabled={backupBusy}
              onClick={() => void handleApplyImport()}
              className="min-h-[40px] rounded-lg bg-accent px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              Apply Import ({dryRunDiff.added.length} add ·{" "}
              {dryRunDiff.updated.length} update)
            </button>
          )}
        </div>

        {dryRunDiff && (
          <div className="space-y-1.5 rounded-lg border border-border bg-canvas p-3 text-xs">
            <div className="flex flex-wrap gap-3 font-mono">
              <span className="text-ok">+{dryRunDiff.added.length} added</span>
              <span className="text-warn">
                ~{dryRunDiff.updated.length} updated
              </span>
              <span className="text-text-muted">
                ={dryRunDiff.unchanged.length} unchanged
              </span>
            </div>
            {dryRunDiff.added.length > 0 && (
              <p className="text-text-secondary">
                Added:{" "}
                <span className="font-mono">{dryRunDiff.added.join(", ")}</span>
              </p>
            )}
            {dryRunDiff.updated.length > 0 && (
              <p className="text-text-secondary">
                Updated:{" "}
                <span className="font-mono">
                  {dryRunDiff.updated
                    .map((u) => `${u.name} (${u.changedFields.join(",")})`)
                    .join("; ")}
                </span>
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
