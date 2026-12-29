import { describe, expect, it } from "vitest";
import {
  appendLogLine,
  detectLogLevel,
  detectLogRemediation,
  filterLogEntries,
  stripAnsi,
  type LogEntry,
} from "./log-ring-buffer";

describe("log-ring-buffer", () => {
  it("strips ANSI escape sequences cleanly", () => {
    expect(stripAnsi("\u001b[31mERROR\u001b[0m: build failed")).toBe("ERROR: build failed");
  });

  it("classifies error, warn, and info log lines", () => {
    expect(detectLogLevel("Unhandled Exception in worker")).toBe("error");
    expect(detectLogLevel("HTTP 429 rate limited")).toBe("warn");
    expect(detectLogLevel("Server listening on :3200")).toBe("info");
  });

  it("enforces bounded ring buffer maxLines", () => {
    let buf: LogEntry[] = [];
    for (let i = 1; i <= 5; i++) {
      buf = appendLogLine(buf, `line ${i}`, i, 3);
    }
    expect(buf.map((e) => e.text)).toEqual(["line 3", "line 4", "line 5"]);
  });

  it("filters entries by level and case-insensitive search query", () => {
    let buf: LogEntry[] = [];
    buf = appendLogLine(buf, "INFO started", 1);
    buf = appendLogLine(buf, "WARN slow query on users", 2);
    buf = appendLogLine(buf, "ERROR failed to connect to neon", 3);

    expect(filterLogEntries(buf, "error", "")).toHaveLength(1);
    expect(filterLogEntries(buf, "all", "NEON")).toHaveLength(1);
    expect(filterLogEntries(buf, "warn", "users")).toHaveLength(1);
  });

  it("detects EADDRINUSE crash remediation with port extraction", () => {
    const rem = detectLogRemediation({
      text: "Error: listen EADDRINUSE: address already in use :::3000",
      source: "web",
    });
    expect(rem).not.toBeNull();
    expect(rem?.actionType).toBe("kill-and-restart");
    expect(rem?.severity).toBe("error");
    expect(rem?.payload.port).toBe(3000);
    expect(rem?.payload.source).toBe("web");
    expect(rem?.label).toContain(":3000");
  });

  it("detects Postgres ECONNREFUSED :5432 and NpgsqlException remediation", () => {
    const rem1 = detectLogRemediation("Error: connect ECONNREFUSED 127.0.0.1:5432");
    expect(rem1?.actionType).toBe("docker-up");
    expect(rem1?.payload.service).toBe("postgres");

    const rem2 = detectLogRemediation("Npgsql.NpgsqlException: Failed to connect to 127.0.0.1:5432");
    expect(rem2?.actionType).toBe("docker-up");
    expect(rem2?.label).toBe("Start Postgres Container");
  });

  it("detects MODULE_NOT_FOUND / Cannot find module remediation", () => {
    const rem = detectLogRemediation({
      text: "Error [ERR_MODULE_NOT_FOUND]: Cannot find module 'lucide-react'",
      source: "studio",
    });
    expect(rem?.actionType).toBe("run-script");
    expect(rem?.label).toBe("Run npm install");
    expect(rem?.payload.module).toBe("lucide-react");
    expect(rem?.payload.source).toBe("studio");
  });

  it("returns null for benign log lines", () => {
    expect(detectLogRemediation("Ready in 420ms on http://localhost:3200")).toBeNull();
  });
});
