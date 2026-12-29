export type LogLevel = "error" | "warn" | "info";

export type LogRemediationActionType =
  | "kill-and-restart"
  | "docker-up"
  | "run-script";

export interface LogRemediation {
  id: string;
  label: string;
  severity: "error" | "warn";
  actionType: LogRemediationActionType;
  payload: Record<string, string | number | undefined>;
}

export interface LogEntry {
  id: number;
  timestamp: string;
  level: LogLevel;
  text: string;
  source?: string;
  remediation?: LogRemediation | null;
}

const ANSI_REGEX = /\u001b\[[0-9;]*[a-zA-Z]/g;

export function stripAnsi(raw: string): string {
  return raw.replace(ANSI_REGEX, "");
}

export function detectLogLevel(text: string): LogLevel {
  const lower = text.toLowerCase();
  if (
    lower.includes("error") ||
    lower.includes("exception") ||
    lower.includes("fatal") ||
    lower.includes("failed") ||
    lower.includes("eaddrinuse") ||
    lower.includes("econnrefused") ||
    lower.includes("module_not_found") ||
    /\b5\d\d\b/.test(lower)
  ) {
    return "error";
  }
  if (lower.includes("warn") || lower.includes("deprecated") || /\b429\b/.test(lower)) {
    return "warn";
  }
  return "info";
}

export function detectLogRemediation(
  entry: Pick<LogEntry, "text" | "source"> | string
): LogRemediation | null {
  const text = typeof entry === "string" ? entry : entry.text;
  const source = typeof entry === "string" ? undefined : entry.source;
  const clean = stripAnsi(text);

  if (/EADDRINUSE|address already in use/i.test(clean)) {
    const portMatch =
      clean.match(/(?:[:]|port\s+)(\d{2,5})\b/i) ||
      clean.match(/\b(\d{4,5})\b/);
    const port = portMatch ? Number(portMatch[1]) : undefined;
    return {
      id: port ? `eaddrinuse-${port}` : "eaddrinuse",
      label: port ? `Free Port :${port} & Restart` : "Free Port & Restart",
      severity: "error",
      actionType: "kill-and-restart",
      payload: {
        ...(port ? { port } : {}),
        ...(source ? { source } : {}),
      },
    };
  }

  if (
    /NpgsqlException/i.test(clean) ||
    (/ECONNREFUSED/i.test(clean) && /\b5432\b/.test(clean)) ||
    /postgres.*refused|refused.*5432/i.test(clean)
  ) {
    return {
      id: "postgres-econnrefused",
      label: "Start Postgres Container",
      severity: "error",
      actionType: "docker-up",
      payload: {
        service: "postgres",
        port: 5432,
        ...(source ? { source } : {}),
      },
    };
  }

  if (/MODULE_NOT_FOUND|Cannot find module/i.test(clean)) {
    const modMatch = clean.match(/Cannot find module ['"]([^'"]+)['"]/i);
    const mod = modMatch ? modMatch[1] : undefined;
    return {
      id: "module-not-found",
      label: "Run npm install",
      severity: "error",
      actionType: "run-script",
      payload: {
        script: "install",
        ...(mod ? { module: mod } : {}),
        ...(source ? { source } : {}),
      },
    };
  }

  return null;
}

export function appendLogLine(
  buffer: LogEntry[],
  rawLine: string,
  nextId: number,
  maxLines = 2000,
  meta?: { source?: string; remediation?: LogRemediation | null }
): LogEntry[] {
  const clean = stripAnsi(rawLine).trimEnd();
  if (!clean) return buffer;

  const entry: LogEntry = {
    id: nextId,
    timestamp: new Date().toISOString(),
    level: detectLogLevel(clean),
    text: clean,
    ...(meta?.source ? { source: meta.source } : {}),
    ...(meta?.remediation !== undefined
      ? { remediation: meta.remediation }
      : {}),
  };

  const limit = Math.max(1, maxLines);
  if (buffer.length >= limit) {
    return [...buffer.slice(buffer.length - limit + 1), entry];
  }
  return [...buffer, entry];
}

export function filterLogEntries(
  entries: LogEntry[],
  levelFilter: "all" | LogLevel,
  query: string
): LogEntry[] {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (levelFilter !== "all" && entry.level !== levelFilter) return false;
    if (q && !entry.text.toLowerCase().includes(q)) return false;
    return true;
  });
}
