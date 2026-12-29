import { z } from "zod";
import type { LocalAppDef } from "./apps";

export const LocalAppDefBackupSchema = z.object({
  name: z
    .string()
    .min(2)
    .max(41)
    .regex(/^[a-z0-9][a-z0-9-]{1,40}$/, "Invalid app name"),
  group: z.string().optional(),
  project: z.string().min(1),
  kind: z.enum(["web", "api", "mobile", "wiki", "docs", "worker", "tool"]).optional(),
  defaultStart: z.boolean().optional(),
  port: z.number().int().min(1).max(65535).nullable(),
  healthPath: z.string().nullable().optional(),
  cwd: z.string().min(1),
  command: z.string().min(1),
  runtime: z.string().min(1),
  envFile: z.string().nullable(),
  dockerDep: z.string().nullable(),
  dbName: z.string().nullable().optional(),
  devcontainerTemplate: z.string().nullable().optional(),
  repoUrl: z.string().nullable().optional(),
  pinned: z.boolean().optional(),
  groupPinned: z.boolean().optional(),
  customDomain: z.string().nullable().optional(),
  prodUrl: z.string().nullable().optional(),
});

export const AppsBackupPayloadSchema = z.union([
  z.array(LocalAppDefBackupSchema),
  z.object({
    version: z.number().int().optional(),
    exportedAt: z.string().optional(),
    apps: z.array(LocalAppDefBackupSchema),
  }),
]);

export interface UpdatedAppDiff {
  name: string;
  changedFields: string[];
}

export interface AppsBackupDiff {
  added: string[];
  updated: UpdatedAppDiff[];
  unchanged: string[];
  incomingCount: number;
  existingCount: number;
}

export function extractAppsFromBackupPayload(raw: unknown): LocalAppDef[] {
  const parsed = AppsBackupPayloadSchema.parse(raw);
  return Array.isArray(parsed) ? parsed : parsed.apps;
}

function stableFieldValue(val: unknown): string {
  return JSON.stringify(val ?? null);
}

export function computeAppsBackupDiff(
  existing: LocalAppDef[],
  incoming: LocalAppDef[]
): AppsBackupDiff {
  const existingMap = new Map(existing.map((a) => [a.name, a]));
  const added: string[] = [];
  const updated: UpdatedAppDiff[] = [];
  const unchanged: string[] = [];

  for (const app of incoming) {
    const prev = existingMap.get(app.name);
    if (!prev) {
      added.push(app.name);
      continue;
    }

    const keys = new Set([
      ...Object.keys(prev),
      ...Object.keys(app),
    ]) as Set<keyof LocalAppDef>;

    const changedFields: string[] = [];
    for (const key of keys) {
      if (stableFieldValue(prev[key]) !== stableFieldValue(app[key])) {
        changedFields.push(String(key));
      }
    }

    if (changedFields.length > 0) {
      updated.push({ name: app.name, changedFields: changedFields.sort() });
    } else {
      unchanged.push(app.name);
    }
  }

  return {
    added,
    updated,
    unchanged,
    incomingCount: incoming.length,
    existingCount: existing.length,
  };
}

export function mergeAppsBackup(
  existing: LocalAppDef[],
  incoming: LocalAppDef[]
): LocalAppDef[] {
  const result = [...existing];
  const indexByName = new Map(result.map((a, idx) => [a.name, idx]));

  for (const app of incoming) {
    const idx = indexByName.get(app.name);
    if (idx !== undefined) {
      result[idx] = app;
    } else {
      indexByName.set(app.name, result.length);
      result.push(app);
    }
  }

  return result;
}
