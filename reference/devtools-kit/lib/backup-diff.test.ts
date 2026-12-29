import { describe, it, expect } from "vitest";
import type { LocalAppDef } from "./apps";
import {
  computeAppsBackupDiff,
  extractAppsFromBackupPayload,
  mergeAppsBackup,
} from "./backup-diff";

const baseApp: LocalAppDef = {
  name: "dev-studio",
  project: "DevTools",
  port: 3200,
  cwd: "${PROJECTS_DIR}/dev-tools/studio",
  command: "npm run dev",
  runtime: "node",
  envFile: null,
  dockerDep: null,
};

describe("backup-diff", () => {
  it("validates both raw array and versioned envelope payloads", () => {
    expect(extractAppsFromBackupPayload([baseApp])).toHaveLength(1);
    expect(
      extractAppsFromBackupPayload({
        version: 1,
        exportedAt: "2026-12-26T00:00:00.000Z",
        apps: [baseApp],
      })
    ).toHaveLength(1);
  });

  it("rejects invalid app names via Zod", () => {
    expect(() =>
      extractAppsFromBackupPayload([{ ...baseApp, name: "INVALID NAME!" }])
    ).toThrow();
  });

  it("computes added, updated, and unchanged apps accurately", () => {
    const existing: LocalAppDef[] = [
      baseApp,
      { ...baseApp, name: "blog-web", project: "Blog", port: 8080 },
    ];
    const incoming: LocalAppDef[] = [
      baseApp, // unchanged
      { ...baseApp, name: "blog-web", project: "Blog", port: 8081 }, // updated port
      { ...baseApp, name: "finance-api", project: "Finance", port: 5050 }, // added
    ];

    const diff = computeAppsBackupDiff(existing, incoming);
    expect(diff.unchanged).toEqual(["dev-studio"]);
    expect(diff.added).toEqual(["finance-api"]);
    expect(diff.updated).toEqual([{ name: "blog-web", changedFields: ["port"] }]);

    const merged = mergeAppsBackup(existing, incoming);
    expect(merged).toHaveLength(3);
    expect(merged.find((a) => a.name === "blog-web")?.port).toBe(8081);
  });
});
