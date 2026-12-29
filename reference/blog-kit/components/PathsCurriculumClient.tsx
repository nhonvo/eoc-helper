"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  GitBranch,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  computeTrackMastery,
  synthesizeReadingTrail,
  type TrackMasteryNote,
  type TrailEdge,
} from "@/lib/path-synthesizer";
import {
  loadWorkspaceStateV3,
  WORKSPACE_CHANGE_EVENT,
  WORKSPACE_STORAGE_KEY_V3,
  type NoteWorkspaceEntry,
} from "@/lib/workspace-state";
import { formatNoteDisplayTitle } from "@/lib/note-display";
import type { TrackSummary } from "@/types/blog";

type TrackStatusFilter = "all" | "in-progress" | "unstarted" | "completed";

interface PathsCurriculumClientProps {
  tracks: TrackSummary[];
  notes: TrackMasteryNote[];
  edges: TrailEdge[];
  suggestedTargetSlugs: string[];
}

export function PathsCurriculumClient({
  tracks,
  notes,
  edges,
  suggestedTargetSlugs,
}: PathsCurriculumClientProps) {
  const [workspaceNotes, setWorkspaceNotes] = useState<
    Record<string, NoteWorkspaceEntry>
  >({});
  const [statusFilter, setStatusFilter] = useState<TrackStatusFilter>("all");
  const [trailQuery, setTrailQuery] = useState("");
  const [selectedTargetSlug, setSelectedTargetSlug] = useState<string>(
    suggestedTargetSlugs[0] ?? notes[0]?.slug ?? ""
  );

  useEffect(() => {
    const sync = () => {
      const ws = loadWorkspaceStateV3();
      setWorkspaceNotes(ws.notes ?? {});
    };
    sync();

    const onWorkspaceEvent = () => sync();
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === WORKSPACE_STORAGE_KEY_V3) sync();
    };

    window.addEventListener(WORKSPACE_CHANGE_EVENT, onWorkspaceEvent);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(WORKSPACE_CHANGE_EVENT, onWorkspaceEvent);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const notesByTrack = useMemo(() => {
    const grouped: Record<string, TrackMasteryNote[]> = {};
    for (const n of notes) {
      if (!grouped[n.trackId]) grouped[n.trackId] = [];
      grouped[n.trackId].push(n);
    }
    return grouped;
  }, [notes]);

  const masteryByTrack = useMemo(() => {
    const list = computeTrackMastery(tracks, notesByTrack, workspaceNotes);
    return new Map(list.map((m) => [m.trackId, m]));
  }, [tracks, notesByTrack, workspaceNotes]);

  const completedSlugs = useMemo(() => {
    const set = new Set<string>();
    for (const [slug, entry] of Object.entries(workspaceNotes)) {
      if (entry?.completed) set.add(slug);
    }
    return set;
  }, [workspaceNotes]);

  const filteredTracks = useMemo(() => {
    return tracks.filter((track) => {
      const m = masteryByTrack.get(track.id);
      const completed = m?.completedNotes ?? 0;
      const total = m?.totalNotes ?? track.count;
      if (statusFilter === "all") return true;
      if (statusFilter === "completed") return total > 0 && completed >= total;
      if (statusFilter === "in-progress") return completed > 0 && completed < total;
      if (statusFilter === "unstarted") return completed === 0;
      return true;
    });
  }, [tracks, masteryByTrack, statusFilter]);

  const noteBySlug = useMemo(
    () => new Map(notes.map((n) => [n.slug, n])),
    [notes]
  );

  const searchMatches = useMemo(() => {
    const q = trailQuery.trim().toLowerCase();
    if (!q) return [];
    const results: TrackMasteryNote[] = [];
    for (const n of notes) {
      if (
        n.title.toLowerCase().includes(q) ||
        n.slug.toLowerCase().includes(q) ||
        (n.subgroup && n.subgroup.toLowerCase().includes(q))
      ) {
        results.push(n);
        if (results.length >= 8) break;
      }
    }
    return results;
  }, [notes, trailQuery]);

  const synthesizedTrail = useMemo(() => {
    if (!selectedTargetSlug) return [];
    return synthesizeReadingTrail(
      selectedTargetSlug,
      edges,
      notes,
      completedSlugs,
      12
    );
  }, [selectedTargetSlug, edges, notes, completedSlugs]);

  const trailRemainingMin = useMemo(
    () =>
      synthesizedTrail
        .filter((n) => !n.completed)
        .reduce((acc, n) => acc + n.readingTimeMin, 0),
    [synthesizedTrail]
  );

  const trailCompletedCount = useMemo(
    () => synthesizedTrail.filter((n) => n.completed).length,
    [synthesizedTrail]
  );

  const totalCompletedAll = completedSlugs.size;

  const FILTER_PILLS: Array<{ id: TrackStatusFilter; label: string }> = [
    { id: "all", label: "All" },
    { id: "in-progress", label: "In Progress" },
    { id: "unstarted", label: "Unstarted" },
    { id: "completed", label: "Completed" },
  ];

  return (
    <div className="min-w-0 space-y-6">
      {/* Summary & Status Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-text-primary">
            Live Mastery Curriculum
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            Synced with your local reading progress ({totalCompletedAll}{" "}
            {totalCompletedAll === 1 ? "note" : "notes"} completed across{" "}
            {tracks.length} tracks).
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter tracks by status"
        >
          {FILTER_PILLS.map((pill) => {
            const active = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(pill.id)}
                className={`inline-flex min-h-[44px] items-center rounded-xl border px-3 text-xs font-semibold transition lg:min-h-[34px] ${
                  active
                    ? "border-accent bg-accent text-accent-fg"
                    : "border-border bg-canvas text-text-secondary hover:border-accent/60 hover:text-text-primary"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Track Mastery Cards */}
      {filteredTracks.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-6 text-center">
          <p className="text-sm font-semibold text-text-primary">
            No tracks match this filter yet
          </p>
          <p className="mt-1 text-xs text-text-secondary">
            Switch back to All tracks or start reading any note to track progress.
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-accent px-4 text-xs font-semibold text-accent-fg hover:opacity-95 lg:min-h-[36px]"
          >
            Show All Tracks
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          {filteredTracks.map((track) => {
            const m = masteryByTrack.get(track.id);
            const totalNotes = m?.totalNotes ?? track.count;
            const completedNotes = m?.completedNotes ?? 0;
            const pct = m?.pct ?? 0;
            const remainingMinutes = m?.remainingMinutes ?? 0;
            const nextSlug = m?.nextUnreadSlug ?? null;
            const nextTitle = m?.nextUnreadTitle ?? null;

            const ctaHref = nextSlug
              ? `/notes/${nextSlug}`
              : `/groups?track=${encodeURIComponent(track.id)}`;
            const ctaLabel =
              completedNotes === 0
                ? "Start Track"
                : nextSlug
                  ? "Resume Next Unread"
                  : "Review Track";

            return (
              <div
                key={track.id}
                className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-bold text-text-primary">
                      <Compass className="h-4 w-4 shrink-0 text-accent" />
                      <span className="truncate">{track.label}</span>
                    </span>
                    <span className="shrink-0 rounded-md bg-accent-surface px-2 py-0.5 font-mono text-xs font-semibold text-accent">
                      {pct}%
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-text-secondary">
                    {track.description}
                  </p>

                  {/* Live Mastery Progress Bar */}
                  <div className="mt-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-text-muted">
                      <span className="font-mono font-medium text-text-secondary">
                        {completedNotes}/{totalNotes} notes
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="h-3 w-3" />
                        {remainingMinutes} min left
                      </span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-canvas"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${track.label} mastery progress`}
                    >
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                    {nextTitle && completedNotes > 0 && (
                      <p className="truncate text-[11px] text-text-muted">
                        Up next:{" "}
                        <span className="font-medium text-text-secondary">
                          {formatNoteDisplayTitle(
                            nextTitle,
                            (nextSlug ? noteBySlug.get(nextSlug)?.relPath : undefined) ||
                              nextSlug ||
                              undefined
                          )}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Subgroups (capped at 4 for balanced 2x2 card density) */}
                  <div className="mt-3 space-y-1.5">
                    {track.subgroups.slice(0, 4).map((sg, i) => (
                      <Link
                        key={sg.name}
                        href={`/groups?track=${encodeURIComponent(track.id)}`}
                        className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs transition hover:border-accent/60 lg:min-h-[36px]"
                      >
                        <span className="min-w-0 truncate font-medium text-text-primary">
                          {i + 1}. {sg.name}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-text-muted">
                          {sg.count} notes
                        </span>
                      </Link>
                    ))}
                    {track.subgroups.length > 4 && (
                      <Link
                        href={`/groups?track=${encodeURIComponent(track.id)}`}
                        className="inline-flex items-center rounded-md bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-text-muted transition hover:text-accent"
                      >
                        +{track.subgroups.length - 4} more topics
                      </Link>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Link
                    href={ctaHref}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-fg hover:opacity-95 lg:min-h-[38px]"
                  >
                    <span className="truncate">{ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                  <Link
                    href={`/groups?track=${encodeURIComponent(track.id)}`}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-canvas px-3 text-xs font-medium text-text-secondary hover:border-accent/60 hover:text-text-primary lg:min-h-[38px]"
                  >
                    Browse All
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Prerequisite Trail Synthesizer Panel */}
      <section
        aria-label="Synthesize Prerequisite Reading Trail"
        className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-text-primary">
              <Sparkles className="h-4 w-4 shrink-0 text-accent" />
              <span>Synthesize Trail</span>
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              Pick any target note to generate a topologically ordered
              prerequisite reading trail from wikilinks &amp; series flow.
            </p>
          </div>
          {synthesizedTrail.length > 0 && (
            <span className="shrink-0 rounded-md bg-accent-surface px-2.5 py-1 font-mono text-[11px] font-semibold text-accent">
              {trailCompletedCount}/{synthesizedTrail.length} done ·{" "}
              {trailRemainingMin}m left
            </span>
          )}
        </div>

        {/* Searchable Target Note Picker (text-base on mobile prevents iOS zoom) */}
        <div className="relative mt-4">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-text-muted" />
            <input
              type="search"
              value={trailQuery}
              onChange={(e) => setTrailQuery(e.target.value)}
              placeholder="Search target note (e.g. Course Schedule, Indexing, Raft)..."
              aria-label="Search target note for prerequisite trail"
              className="min-h-[44px] w-full rounded-xl border border-border bg-canvas pl-9 pr-9 text-base text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:text-xs"
            />
            {trailQuery && (
              <button
                type="button"
                onClick={() => setTrailQuery("")}
                aria-label="Clear target note search"
                className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:text-text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {searchMatches.length > 0 && (
            <div className="mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-border bg-canvas p-1.5 shadow-sm">
              {searchMatches.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => {
                    setSelectedTargetSlug(item.slug);
                    setTrailQuery("");
                  }}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition hover:bg-surface lg:min-h-[36px]"
                >
                  <span className="min-w-0 truncate font-medium text-text-primary">
                    {formatNoteDisplayTitle(item.title, item.relPath || item.slug)}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-text-muted">
                    {item.trackId} · {item.readingTimeMin}m
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick-Pick Target Suggestions */}
        {suggestedTargetSlugs.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-text-muted">
              Suggested targets:
            </span>
            {suggestedTargetSlugs.slice(0, 5).map((slug) => {
              const target = noteBySlug.get(slug);
              if (!target) return null;
              const active = selectedTargetSlug === slug;
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setSelectedTargetSlug(slug)}
                  className={`inline-flex min-h-[36px] max-w-full items-center rounded-lg border px-2.5 text-[11px] font-medium transition ${
                    active
                      ? "border-accent bg-accent-surface text-accent"
                      : "border-border bg-canvas text-text-secondary hover:border-accent/60 hover:text-text-primary"
                  }`}
                >
                  <span className="truncate">
                    {formatNoteDisplayTitle(
                      target.title,
                      target.relPath || target.slug
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Synthesized Ordered Prerequisite Trail */}
        {synthesizedTrail.length > 0 ? (
          <ol className="mt-4 space-y-2">
            {synthesizedTrail.map((step) => (
              <li key={step.slug} className="min-w-0">
                <Link
                  href={`/notes/${step.slug}`}
                  className={`flex min-h-[48px] items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs transition ${
                    step.isTarget
                      ? "border-accent bg-accent-surface/50"
                      : "border-border bg-canvas hover:border-accent/60"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {step.completed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-text-muted" />
                    )}
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-text-muted">
                      {String(step.step).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`truncate font-semibold ${
                          step.completed
                            ? "text-text-secondary line-through"
                            : "text-text-primary"
                        }`}
                      >
                        {formatNoteDisplayTitle(
                          step.title,
                          noteBySlug.get(step.slug)?.relPath || step.slug
                        )}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-text-muted">
                        <span className="inline-flex items-center gap-0.5 uppercase tracking-wide">
                          <GitBranch className="h-2.5 w-2.5" />
                          {step.relation}
                        </span>
                        <span>·</span>
                        <span className="font-mono">{step.readingTimeMin}m</span>
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 rounded-xl border border-border bg-canvas p-4 text-xs text-text-secondary">
            Search and select any note above to build its prerequisite reading
            trail.
          </p>
        )}
      </section>
    </div>
  );
}
