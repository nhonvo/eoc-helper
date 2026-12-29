"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Columns2, FileDiff, History, Loader2, Rows3, X } from "lucide-react";
import { computeLineDiff } from "@/lib/note-diff";
import { useOverlayFocusTrap } from "@/lib/use-focus-trap";

export interface RevisionItem {
  id: number;
  slug: string;
  contentSha: string;
  commitSha: string | null;
  rawMarkdown: string;
  summary: string;
  byteLength: number;
  committedAt: string;
}

export function RevisionDiffModal({
  slug,
  title,
  open,
  onClose,
}: {
  slug: string;
  title: string;
  open: boolean;
  onClose: () => void;
}) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [viewMode, setViewMode] = useState<"unified" | "split">("unified");
  const [baseIdx, setBaseIdx] = useState<number>(1);
  const [targetIdx, setTargetIdx] = useState<number>(0);

  useOverlayFocusTrap(open, modalRef, onClose);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(null);

    const encoded = slug
      .split("/")
      .map((s) => encodeURIComponent(s))
      .join("/");

    fetch(`/api/revisions/${encoded}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { revisions?: RevisionItem[] }) => {
        if (!active) return;
        const list = Array.isArray(data.revisions) ? data.revisions : [];
        setRevisions(list);
        setTargetIdx(0);
        setBaseIdx(list.length > 1 ? 1 : 0);
      })
      .catch(() => {
        if (!active) return;
        setError("Could not load revision history right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, slug]);

  const baseRev = revisions[baseIdx] ?? null;
  const targetRev = revisions[targetIdx] ?? null;

  const diff = useMemo(() => {
    if (!baseRev || !targetRev) return null;
    return computeLineDiff(baseRev.rawMarkdown, targetRev.rawMarkdown);
  }, [baseRev, targetRev]);

  if (!open) return null;

  return (
    <div
      ref={modalRef}
      data-testid="revision-diff-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Revision History for ${title}`}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <History className="h-4 w-4 shrink-0 text-accent" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-text-primary">
                Revision History
              </h2>
              <p className="truncate text-[11px] text-text-muted">{title}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Unified | Split Toggle */}
            <div
              role="group"
              aria-label="Diff view mode"
              className="inline-flex rounded-xl border border-border bg-canvas p-0.5 text-xs"
            >
              <button
                type="button"
                data-testid="diff-mode-unified"
                onClick={() => setViewMode("unified")}
                aria-pressed={viewMode === "unified"}
                className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 font-semibold transition sm:min-h-[32px] ${
                  viewMode === "unified"
                    ? "bg-accent text-accent-fg"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Rows3 className="h-3.5 w-3.5" />
                <span>Unified</span>
              </button>
              <button
                type="button"
                data-testid="diff-mode-split"
                onClick={() => setViewMode("split")}
                aria-pressed={viewMode === "split"}
                className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 font-semibold transition sm:min-h-[32px] ${
                  viewMode === "split"
                    ? "bg-accent text-accent-fg"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Split</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="revision-modal-close"
              onClick={onClose}
              aria-label="Close revision history"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-canvas text-text-secondary transition hover:border-accent hover:text-text-primary sm:h-9 sm:w-9"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-14 text-xs text-text-muted">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-accent" />
              Loading revision snapshots…
            </div>
          ) : error ? (
            <div className="rounded-xl border border-danger/30 bg-danger-surface p-4 text-xs text-danger">
              {error}
            </div>
          ) : revisions.length === 0 ? (
            <div className="rounded-xl border border-border bg-canvas p-6 text-center">
              <FileDiff className="mx-auto h-6 w-6 text-text-muted" />
              <p className="mt-2 text-xs font-semibold text-text-primary">
                No revision snapshots recorded yet
              </p>
              <p className="mt-1 text-[11px] text-text-secondary">
                Snapshots are captured automatically whenever this note&apos;s content changes during vault sync (up to 15 revisions).
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Scrubber Controls */}
              <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-border bg-canvas p-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-text-muted">
                  <span>Base Revision (Old)</span>
                  <select
                    value={baseIdx}
                    onChange={(e) => setBaseIdx(Number(e.target.value))}
                    className="min-h-[44px] rounded-lg border border-border bg-surface px-2.5 text-base text-text-primary sm:min-h-[36px] sm:text-xs"
                  >
                    {revisions.map((rev, i) => (
                      <option key={rev.id} value={i}>
                        #{revisions.length - i} · {rev.committedAt.slice(0, 16).replace("T", " ")}
                        {rev.commitSha ? ` (${rev.commitSha})` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] font-semibold text-text-muted">
                  <span>Target Revision (New)</span>
                  <select
                    value={targetIdx}
                    onChange={(e) => setTargetIdx(Number(e.target.value))}
                    className="min-h-[44px] rounded-lg border border-border bg-surface px-2.5 text-base text-text-primary sm:min-h-[36px] sm:text-xs"
                  >
                    {revisions.map((rev, i) => (
                      <option key={rev.id} value={i}>
                        #{revisions.length - i} · {rev.committedAt.slice(0, 16).replace("T", " ")}
                        {rev.commitSha ? ` (${rev.commitSha})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Diff Stats */}
              {diff && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="rounded-md bg-ok-surface px-2 py-0.5 font-semibold text-ok">
                      +{diff.addedCount} added
                    </span>
                    <span className="rounded-md bg-danger-surface px-2 py-0.5 font-semibold text-danger">
                      -{diff.removedCount} removed
                    </span>
                    <span className="text-text-muted">
                      {diff.unchangedCount} unchanged
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-text-muted">
                    {revisions.length} snapshot{revisions.length === 1 ? "" : "s"} stored
                  </span>
                </div>
              )}

              {/* Diff Output */}
              {diff && diff.identical ? (
                <div className="rounded-xl border border-border bg-canvas p-5 text-center text-xs text-text-secondary">
                  Selected revisions are identical. Pick two different snapshots above to inspect changes.
                </div>
              ) : diff && viewMode === "unified" ? (
                <div className="overflow-x-auto rounded-xl border border-border bg-canvas font-mono text-[11px] leading-relaxed">
                  {diff.lines.map((line, i) => (
                    <div
                      key={i}
                      className={`flex min-w-max border-b border-border/40 px-2.5 py-0.5 last:border-b-0 ${
                        line.kind === "added"
                          ? "bg-ok-surface/70 text-ok"
                          : line.kind === "removed"
                            ? "bg-danger-surface/70 text-danger"
                            : "text-text-secondary"
                      }`}
                    >
                      <span className="w-8 shrink-0 select-none text-right opacity-60">
                        {line.oldLineNum ?? ""}
                      </span>
                      <span className="w-8 shrink-0 select-none text-right opacity-60">
                        {line.newLineNum ?? ""}
                      </span>
                      <span className="w-5 shrink-0 select-none text-center font-bold">
                        {line.kind === "added" ? "+" : line.kind === "removed" ? "-" : " "}
                      </span>
                      <span className="whitespace-pre">{line.text}</span>
                    </div>
                  ))}
                </div>
              ) : diff ? (
                <div className="overflow-x-auto rounded-xl border border-border bg-canvas font-mono text-[11px] leading-relaxed">
                  <div className="min-w-[600px]">
                    {diff.splitRows.map((row, i) => (
                      <div
                        key={i}
                        className="grid grid-cols-2 border-b border-border/40 last:border-b-0"
                      >
                        <div
                          className={`flex border-r border-border/50 px-2 py-0.5 ${
                            row.left.kind === "removed"
                              ? "bg-danger-surface/70 text-danger"
                              : row.left.kind === "empty"
                                ? "bg-surface-subtle/50 text-text-muted"
                                : "text-text-secondary"
                          }`}
                        >
                          <span className="w-7 shrink-0 select-none text-right opacity-60">
                            {row.left.lineNum ?? ""}
                          </span>
                          <span className="ml-2 whitespace-pre-wrap break-all">
                            {row.left.text}
                          </span>
                        </div>
                        <div
                          className={`flex px-2 py-0.5 ${
                            row.right.kind === "added"
                              ? "bg-ok-surface/70 text-ok"
                              : row.right.kind === "empty"
                                ? "bg-surface-subtle/50 text-text-muted"
                                : "text-text-secondary"
                          }`}
                        >
                          <span className="w-7 shrink-0 select-none text-right opacity-60">
                            {row.right.lineNum ?? ""}
                          </span>
                          <span className="ml-2 whitespace-pre-wrap break-all">
                            {row.right.text}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
