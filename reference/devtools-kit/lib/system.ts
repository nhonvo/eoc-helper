import fs from "node:fs";
import os from "node:os";

export interface ProcMeminfoMetrics {
  ramTotalGb: number;
  ramUsedGb: number;
  ramFreeGb: number;
  ramCachedGb: number;
  ramUsagePct: number;
  swapTotalGb: number;
  swapUsedGb: number;
  swapUsagePct: number;
}

export interface HostSystemMetrics extends ProcMeminfoMetrics {
  diskTotalGb: number;
  diskUsedGb: number;
  diskFreeGb: number;
  diskUsagePct: number;
  cpuCores: number;
  loadAvg1m: number;
  loadAvg5m: number;
  loadAvg15m: number;
  uptimeHours: number;
  hostname: string;
}

const GB_BYTES = 1024 * 1024 * 1024;

function toGb(bytes: number): number {
  return Number((Math.max(0, bytes) / GB_BYTES).toFixed(1));
}

/**
 * Pure parser for Linux `/proc/meminfo`.
 * Uses `MemTotal - MemAvailable` so Linux page cache / buffers do not inflate RAM usage.
 */
export function parseProcMeminfo(raw: string): ProcMeminfoMetrics | null {
  if (!raw || typeof raw !== "string") return null;

  const kbValues = new Map<string, number>();
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z0-9_()]+):\s+(\d+)/);
    if (match) {
      kbValues.set(match[1], Number(match[2]));
    }
  }

  const memTotalKb = kbValues.get("MemTotal");
  if (!memTotalKb || memTotalKb <= 0) return null;

  const memFreeKb = kbValues.get("MemFree") ?? 0;
  const buffersKb = kbValues.get("Buffers") ?? 0;
  const cachedKb = kbValues.get("Cached") ?? 0;
  const memAvailableKb =
    kbValues.get("MemAvailable") ?? Math.min(memTotalKb, memFreeKb + buffersKb + cachedKb);

  const swapTotalKb = kbValues.get("SwapTotal") ?? 0;
  const swapFreeKb = kbValues.get("SwapFree") ?? swapTotalKb;

  const totalBytes = memTotalKb * 1024;
  const availableBytes = Math.min(totalBytes, Math.max(0, memAvailableKb * 1024));
  const usedBytes = Math.max(0, totalBytes - availableBytes);
  const cachedBytes = Math.max(0, (cachedKb + buffersKb) * 1024);

  const swapTotalBytes = Math.max(0, swapTotalKb * 1024);
  const swapFreeBytes = Math.min(swapTotalBytes, Math.max(0, swapFreeKb * 1024));
  const swapUsedBytes = Math.max(0, swapTotalBytes - swapFreeBytes);

  return {
    ramTotalGb: toGb(totalBytes),
    ramUsedGb: toGb(usedBytes),
    ramFreeGb: toGb(availableBytes),
    ramCachedGb: toGb(cachedBytes),
    ramUsagePct: Math.round((usedBytes / Math.max(1, totalBytes)) * 100),
    swapTotalGb: toGb(swapTotalBytes),
    swapUsedGb: toGb(swapUsedBytes),
    swapUsagePct:
      swapTotalBytes > 0
        ? Math.round((swapUsedBytes / swapTotalBytes) * 100)
        : 0,
  };
}

export function getHostSystemMetrics(): HostSystemMetrics {
  let mem: ProcMeminfoMetrics | null = null;
  try {
    const raw = fs.readFileSync("/proc/meminfo", "utf8");
    mem = parseProcMeminfo(raw);
  } catch {
    // Non-Linux or /proc/meminfo unavailable — fall back to os.totalmem/os.freemem
  }

  if (!mem) {
    const totalBytes = os.totalmem();
    const freeBytes = os.freemem();
    const usedBytes = Math.max(0, totalBytes - freeBytes);
    mem = {
      ramTotalGb: toGb(totalBytes),
      ramUsedGb: toGb(usedBytes),
      ramFreeGb: toGb(freeBytes),
      ramCachedGb: 0,
      ramUsagePct: Math.round((usedBytes / Math.max(1, totalBytes)) * 100),
      swapTotalGb: 0,
      swapUsedGb: 0,
      swapUsagePct: 0,
    };
  }

  const [l1 = 0, l5 = 0, l15 = 0] = os.loadavg();

  let diskTotalGb = 0;
  let diskUsedGb = 0;
  let diskFreeGb = 0;
  let diskUsagePct = 0;

  try {
    const stat = fs.statfsSync("/");
    const dTotal = Number(stat.blocks) * Number(stat.bsize);
    const dFree = Number(stat.bavail) * Number(stat.bsize);
    const dUsed = Math.max(0, dTotal - dFree);
    diskTotalGb = toGb(dTotal);
    diskUsedGb = toGb(dUsed);
    diskFreeGb = toGb(dFree);
    diskUsagePct = Math.round((dUsed / Math.max(1, dTotal)) * 100);
  } catch {
    // Fallback zeros if statfs unavailable
  }

  return {
    ...mem,
    diskTotalGb,
    diskUsedGb,
    diskFreeGb,
    diskUsagePct,
    cpuCores: os.cpus().length,
    loadAvg1m: Number(l1.toFixed(2)),
    loadAvg5m: Number(l5.toFixed(2)),
    loadAvg15m: Number(l15.toFixed(2)),
    uptimeHours: Number((os.uptime() / 3600).toFixed(1)),
    hostname: os.hostname(),
  };
}
