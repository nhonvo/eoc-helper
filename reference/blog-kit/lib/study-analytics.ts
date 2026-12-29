export type FsrsRating = "again" | "hard" | "good" | "easy";

export interface FsrsCardState {
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  dueDate: string; // YYYY-MM-DD
  lastReviewedAt: string; // YYYY-MM-DD
  lastRating: FsrsRating;
}

export type StudyLogMap = Record<string, number>;

export interface ActivityCell {
  date: string; // YYYY-MM-DD
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface StabilityBuckets {
  dueToday: number;
  learning: number;
  stable: number;
  total: number;
}

export const MAX_STUDY_LOG_DAYS = 180;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function toIsoDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const parsed = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return toIsoDateKey(parsed);
}

/**
 * Deterministic FSRS-Lite spaced repetition scheduler (`Again` / `Hard` / `Good` / `Easy`).
 */
export function scheduleFsrsLite(
  prev: FsrsCardState | undefined,
  rating: FsrsRating,
  todayIso: string = toIsoDateKey()
): FsrsCardState {
  const baseStability = prev ? Math.max(0.5, prev.stability) : 0;
  const baseDifficulty = prev ? clamp(prev.difficulty, 1, 10) : 5;
  const prevReps = prev ? prev.reps : 0;
  const prevLapses = prev ? prev.lapses : 0;

  let nextStability: number;
  let nextDifficulty: number;
  let intervalDays: number;
  let nextLapses = prevLapses;

  if (rating === "again") {
    nextLapses = prevLapses + 1;
    nextStability = prev ? Math.max(0.5, Number((baseStability * 0.4).toFixed(2))) : 0.5;
    nextDifficulty = Number(clamp(baseDifficulty + 0.8, 1, 10).toFixed(2));
    intervalDays = 0; // Immediate re-queue today
  } else if (rating === "hard") {
    nextStability = prev
      ? Number(Math.max(1, baseStability * 1.2).toFixed(2))
      : 1;
    nextDifficulty = Number(clamp(baseDifficulty + 0.3, 1, 10).toFixed(2));
    intervalDays = Math.max(1, Math.round(nextStability));
  } else if (rating === "good") {
    const mult = Math.max(1.3, 2.5 - baseDifficulty * 0.1);
    nextStability = prev
      ? Number(Math.max(2, baseStability * mult).toFixed(2))
      : 2;
    nextDifficulty = Number(clamp(baseDifficulty - 0.1, 1, 10).toFixed(2));
    intervalDays = Math.max(2, Math.round(nextStability));
  } else {
    // easy
    const mult = Math.max(1.8, 3.2 - baseDifficulty * 0.1);
    nextStability = prev
      ? Number(Math.max(4, baseStability * mult).toFixed(2))
      : 4;
    nextDifficulty = Number(clamp(baseDifficulty - 0.4, 1, 10).toFixed(2));
    intervalDays = Math.max(4, Math.round(nextStability));
  }

  return {
    stability: nextStability,
    difficulty: nextDifficulty,
    reps: prevReps + 1,
    lapses: nextLapses,
    dueDate: addDaysIso(todayIso, intervalDays),
    lastReviewedAt: todayIso,
    lastRating: rating,
  };
}

/**
 * Preview next interval label (e.g. `Now`, `1d`, `4d`) for rating buttons.
 */
export function formatNextIntervalLabel(
  prev: FsrsCardState | undefined,
  rating: FsrsRating,
  todayIso: string = toIsoDateKey()
): string {
  const next = scheduleFsrsLite(prev, rating, todayIso);
  if (next.dueDate <= todayIso) return "Now";
  const diffMs =
    new Date(`${next.dueDate}T00:00:00.000Z`).getTime() -
    new Date(`${todayIso}T00:00:00.000Z`).getTime();
  const days = Math.max(1, Math.round(diffMs / 86_400_000));
  if (days >= 30) return `${Math.round(days / 30)}mo`;
  return `${days}d`;
}

function countToLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 10) return 3;
  return 4;
}

/**
 * Builds a `weeks` x 7-day activity grid ending on `todayIso` (last column ends on today).
 */
export function computeDailyActivityGrid(
  studyLog: StudyLogMap,
  weeks: number,
  todayIso: string = toIsoDateKey()
): ActivityCell[][] {
  const safeWeeks = Math.max(1, Math.min(52, Math.floor(weeks)));
  const totalDays = safeWeeks * 7;
  const startIso = addDaysIso(todayIso, -(totalDays - 1));

  const columns: ActivityCell[][] = [];
  for (let w = 0; w < safeWeeks; w++) {
    const col: ActivityCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDaysIso(startIso, w * 7 + d);
      const raw = studyLog[date] ?? 0;
      const count = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
      col.push({
        date,
        count,
        level: countToLevel(count),
      });
    }
    columns.push(col);
  }
  return columns;
}

/**
 * Computes consecutive active study days ending today (or yesterday if today not yet studied).
 */
export function computeStreakDays(
  studyLog: StudyLogMap,
  todayIso: string = toIsoDateKey()
): number {
  const todayCount = studyLog[todayIso] ?? 0;
  let cursor = todayCount > 0 ? todayIso : addDaysIso(todayIso, -1);
  let streak = 0;

  for (let i = 0; i < 365; i++) {
    const c = studyLog[cursor] ?? 0;
    if (c > 0) {
      streak += 1;
      cursor = addDaysIso(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Buckets cards into Due Today, Learning (stability < 7d), and Stable (stability >= 7d).
 */
export function computeStabilityBuckets(
  cardIds: readonly string[],
  fsrsProgress: Record<string, FsrsCardState>,
  todayIso: string = toIsoDateKey()
): StabilityBuckets {
  let dueToday = 0;
  let learning = 0;
  let stable = 0;

  for (const id of cardIds) {
    const state = fsrsProgress[id];
    if (!state) {
      dueToday += 1;
      continue;
    }
    if (state.dueDate <= todayIso) {
      dueToday += 1;
    }
    if (state.stability >= 7) {
      stable += 1;
    } else {
      learning += 1;
    }
  }

  return {
    dueToday,
    learning,
    stable,
    total: cardIds.length,
  };
}

/**
 * Prunes `studyLog` to at most `maxDays` (default 180) most recent valid ISO dates.
 */
export function pruneStudyLog(
  studyLog: StudyLogMap,
  maxDays = MAX_STUDY_LOG_DAYS,
  todayIso: string = toIsoDateKey()
): StudyLogMap {
  const cutoff = addDaysIso(todayIso, -(Math.max(1, maxDays) - 1));
  const out: StudyLogMap = {};
  const entries = Object.entries(studyLog)
    .filter(
      ([date, count]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        date >= cutoff &&
        typeof count === "number" &&
        Number.isFinite(count) &&
        count > 0
    )
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-maxDays);

  for (const [date, count] of entries) {
    out[date] = Math.min(9999, Math.floor(count));
  }
  return out;
}
