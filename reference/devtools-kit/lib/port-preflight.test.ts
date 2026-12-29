import { describe, expect, it } from "vitest";
import {
  evaluatePortOwnership,
  findNextEphemeralPort,
  rewriteCommandPortFlag,
} from "./port-preflight";
import type { ListeningPortInfo } from "./agy";

function makeListener(overrides: Partial<ListeningPortInfo> = {}): ListeningPortInfo {
  return {
    port: 3000,
    address: "127.0.0.1:3000",
    pid: 4242,
    ppid: 1,
    processName: "node",
    args: "node /home/user/projects/other-app/server.js",
    ramMb: 120,
    rssMb: 120,
    pcpu: 0.5,
    pmem: 1.2,
    ownerType: "rogue",
    protected: false,
    ...overrides,
  };
}

describe("port-preflight", () => {
  it("returns free when no listener is bound", () => {
    expect(
      evaluatePortOwnership(
        { name: "my-app", cwd: "/home/user/projects/my-app", port: 3000 },
        null,
        null
      )
    ).toBe("free");
  });

  it("identifies self when trackedPid matches pid or ppid", () => {
    const app = { name: "my-app", cwd: "/home/user/projects/my-app", port: 3000 };
    expect(evaluatePortOwnership(app, makeListener({ pid: 4242 }), 4242)).toBe("self");
    expect(evaluatePortOwnership(app, makeListener({ pid: 4243, ppid: 4242 }), 4242)).toBe("self");
  });

  it("identifies self when listener args contain app cwd", () => {
    const app = { name: "my-app", cwd: "/home/user/projects/my-app", port: 3000 };
    expect(
      evaluatePortOwnership(
        app,
        makeListener({ args: "node /home/user/projects/my-app/node_modules/.bin/next dev" }),
        null
      )
    ).toBe("self");
  });

  it("flags conflict for a foreign/rogue process on the target port", () => {
    const app = { name: "my-app", cwd: "/home/user/projects/my-app", port: 3000 };
    expect(evaluatePortOwnership(app, makeListener(), 9999)).toBe("conflict");
  });

  it("finds next free ephemeral port skipping bound, registered, and :3200", () => {
    const next = findNextEphemeralPort(3198, [3199, 3201], [3202]);
    expect(next).toBe(3203);
  });

  it("rewrites -p and --port flags safely without touching unrelated flags", () => {
    expect(rewriteCommandPortFlag("npx next dev -p 3000", 3005)).toBe("npx next dev -p 3005");
    expect(rewriteCommandPortFlag("npm run dev -- --port 5173 --host", 5174)).toBe(
      "npm run dev -- --port 5174 --host"
    );
    expect(rewriteCommandPortFlag("vite --port=3000", 3009)).toBe("vite --port=3009");
    expect(rewriteCommandPortFlag("dotnet watch run", 5005)).toBe("dotnet watch run");
  });
});
