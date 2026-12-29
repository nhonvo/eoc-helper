import type { ListeningPortInfo, PortOwnerType } from "./agy";
import { STUDIO_PROTECTED_PORT } from "./agy";

export type PortOwnershipResult = "free" | "self" | "conflict";

export interface PortConflictPayload {
  appName: string;
  port: number;
  pid: number | null;
  processName: string;
  args: string;
  rssMb: number | null;
  ownerType: PortOwnerType;
  protected: boolean;
  suggestedPort: number;
}

export interface PreflightAppRef {
  name: string;
  cwd: string;
  port: number | null;
}

/**
 * Determines whether a listening process on `app.port` belongs to the same app (`self`)
 * or a foreign/rogue process (`conflict`). Returns `free` when no listener is bound.
 */
export function evaluatePortOwnership(
  app: PreflightAppRef,
  listeningPort: ListeningPortInfo | null | undefined,
  trackedPid: number | null
): PortOwnershipResult {
  if (!listeningPort) return "free";

  if (
    trackedPid !== null &&
    listeningPort.pid !== null &&
    (listeningPort.pid === trackedPid || listeningPort.ppid === trackedPid)
  ) {
    return "self";
  }

  const lowerArgs = (listeningPort.args || "").toLowerCase();
  const lowerCwd = (app.cwd || "").toLowerCase().replace(/\/+$/, "");
  if (lowerCwd && lowerCwd.length > 3 && lowerArgs.includes(lowerCwd)) {
    return "self";
  }

  return "conflict";
}

/**
 * Finds the next available ephemeral port starting from `preferredPort + 1`
 * (or 3001 if invalid), skipping currently listening ports, registered app ports,
 * and Studio's protected `:3200` port.
 */
export function findNextEphemeralPort(
  preferredPort: number,
  listeningPorts: Iterable<number>,
  registryPorts: Iterable<number>
): number {
  const occupied = new Set<number>([STUDIO_PROTECTED_PORT]);
  for (const p of listeningPorts) occupied.add(p);
  for (const p of registryPorts) occupied.add(p);

  const start =
    Number.isInteger(preferredPort) && preferredPort >= 1024 && preferredPort < 65535
      ? preferredPort + 1
      : 3001;

  for (let candidate = start; candidate <= 65535; candidate++) {
    if (!occupied.has(candidate)) return candidate;
  }
  for (let candidate = 3001; candidate < start; candidate++) {
    if (!occupied.has(candidate)) return candidate;
  }
  throw new Error("No available ephemeral port found");
}

/**
 * Safely rewrites `-p <port>`, `--port <port>`, `-p=<port>`, or `--port=<port>`
 * flags inside an app start command when launching on an ephemeral override port.
 */
export function rewriteCommandPortFlag(command: string, newPort: number): string {
  if (!Number.isInteger(newPort) || newPort < 1024 || newPort > 65535) {
    return command;
  }
  const portStr = String(newPort);
  return command
    .replace(/(--port=)\d+/g, `$1${portStr}`)
    .replace(/(--port\s+)\d+/g, `$1${portStr}`)
    .replace(/(^|\s)(-p=)\d+(?=\s|$)/g, `$1$2${portStr}`)
    .replace(/(^|\s)(-p\s+)\d+(?=\s|$)/g, `$1$2${portStr}`);
}
