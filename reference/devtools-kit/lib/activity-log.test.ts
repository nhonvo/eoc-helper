import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { appendActivityEvent, readActivityEvents } from "./activity-log";

describe("activity-log", () => {
  let tmpDir: string;
  let logFile: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-activity-test-"));
    logFile = path.join(tmpDir, "activity.jsonl");
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("appends events and reads them newest-first with pagination", async () => {
    await appendActivityEvent(
      { action: "start", target: "api-server", detail: "port 4000" },
      { filePath: logFile }
    );
    await appendActivityEvent(
      { action: "stop", target: "web-app", detail: "graceful" },
      { filePath: logFile }
    );
    await appendActivityEvent(
      { action: "tunnel", target: "web-app", detail: "trycloudflare" },
      { filePath: logFile }
    );

    const page1 = await readActivityEvents({ filePath: logFile, page: 1, pageSize: 2 });
    expect(page1.total).toBe(3);
    expect(page1.totalPages).toBe(2);
    expect(page1.items.map((i) => i.action)).toEqual(["tunnel", "stop"]);

    const page2 = await readActivityEvents({ filePath: logFile, page: 2, pageSize: 2 });
    expect(page2.items.map((i) => i.action)).toEqual(["start"]);
  });

  it("enforces bounded ring buffer maxEntries", async () => {
    for (let i = 1; i <= 5; i++) {
      await appendActivityEvent(
        { action: "remote-run", target: `job-${i}` },
        { filePath: logFile, maxEntries: 3 }
      );
    }

    const res = await readActivityEvents({ filePath: logFile, page: 1, pageSize: 10 });
    expect(res.total).toBe(3);
    expect(res.items.map((i) => i.target)).toEqual(["job-5", "job-4", "job-3"]);
  });

  it("filters by action and target substring", async () => {
    await appendActivityEvent({ action: "start", target: "nhonvo-blog" }, { filePath: logFile });
    await appendActivityEvent({ action: "kill", target: "pid-1234", detail: "port 3000" }, { filePath: logFile });
    await appendActivityEvent({ action: "start", target: "finance-api" }, { filePath: logFile });

    const byAction = await readActivityEvents({ filePath: logFile, action: "start" });
    expect(byAction.total).toBe(2);

    const byTarget = await readActivityEvents({ filePath: logFile, target: "finance" });
    expect(byTarget.total).toBe(1);
    expect(byTarget.items[0].target).toBe("finance-api");
  });
});
