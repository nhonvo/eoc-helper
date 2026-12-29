import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { STUDIO_CONFIG_DIR } from "./paths";

export const ACTIVITY_LOG_PATH = path.join(STUDIO_CONFIG_DIR, "activity.jsonl");
export const MAX_ACTIVITY_ENTRIES = 500;

export type ActivityAction =
  | "start"
  | "stop"
  | "kill"
  | "tunnel"
  | "skill-sync"
  | "remote-run"
  | "backup-import"
  | "other";

export interface ActivityEvent {
  id: string;
  timestamp: string;
  action: ActivityAction;
  target: string;
  status: "ok" | "error";
  detail?: string;
  actor?: string;
}

export interface AppendActivityInput {
  action: ActivityAction;
  target: string;
  status?: "ok" | "error";
  detail?: string;
  actor?: string;
  timestamp?: string;
}

export interface ReadActivityOptions {
  filePath?: string;
  page?: number;
  pageSize?: number;
  action?: string;
  target?: string;
}

export interface ReadActivityResult {
  items: ActivityEvent[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function appendActivityEvent(
  input: AppendActivityInput,
  opts?: { filePath?: string; maxEntries?: number }
): Promise<ActivityEvent> {
  const filePath = opts?.filePath ?? ACTIVITY_LOG_PATH;
  const maxEntries = Math.max(1, opts?.maxEntries ?? MAX_ACTIVITY_ENTRIES);

  const event: ActivityEvent = {
    id: crypto.randomUUID(),
    timestamp: input.timestamp ?? new Date().toISOString(),
    action: input.action,
    target: input.target.trim() || "unknown",
    status: input.status ?? "ok",
    ...(input.detail ? { detail: input.detail.slice(0, 300) } : {}),
    ...(input.actor ? { actor: input.actor } : {}),
  };

  await fs.mkdir(path.dirname(filePath), { recursive: true });

  let existingLines: string[] = [];
  try {
    const raw = await fs.readFile(filePath, "utf8");
    existingLines = raw
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
  } catch {
    existingLines = [];
  }

  existingLines.push(JSON.stringify(event));
  if (existingLines.length > maxEntries) {
    existingLines = existingLines.slice(existingLines.length - maxEntries);
  }

  await fs.writeFile(filePath, existingLines.join("\n") + "\n", "utf8");
  return event;
}

export async function readActivityEvents(
  opts: ReadActivityOptions = {}
): Promise<ReadActivityResult> {
  const filePath = opts.filePath ?? ACTIVITY_LOG_PATH;
  const pageSize = Math.min(100, Math.max(1, Math.floor(opts.pageSize ?? 20)));
  const requestedPage = Math.max(1, Math.floor(opts.page ?? 1));
  const actionFilter = (opts.action ?? "").trim().toLowerCase();
  const targetFilter = (opts.target ?? "").trim().toLowerCase();

  let events: ActivityEvent[] = [];
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const lines = raw.split("\n").filter((l) => l.trim().length > 0);
    for (const line of lines) {
      try {
        const parsed = JSON.parse(line) as ActivityEvent;
        if (parsed && typeof parsed.action === "string" && typeof parsed.target === "string") {
          events.push(parsed);
        }
      } catch {
        // Skip malformed JSONL line
      }
    }
  } catch {
    events = [];
  }

  // Newest first
  events.reverse();

  if (actionFilter && actionFilter !== "all") {
    events = events.filter((e) => e.action.toLowerCase() === actionFilter);
  }
  if (targetFilter) {
    events = events.filter(
      (e) =>
        e.target.toLowerCase().includes(targetFilter) ||
        (e.detail ?? "").toLowerCase().includes(targetFilter)
    );
  }

  const total = events.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * pageSize;
  const items = events.slice(start, start + pageSize);

  return { items, total, page, pageSize, totalPages };
}
