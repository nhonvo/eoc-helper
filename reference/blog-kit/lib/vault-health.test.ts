import { afterEach, describe, expect, it } from "vitest";
import {
  findConsecutiveCodeTabRuns,
  normalizeCodeTabLanguage,
} from "./code-tabs";
import { analyzeVaultHealth } from "./vault-health";
import { createSessionToken, SESSION_COOKIE_NAME } from "./auth";
import { GET as healthGet } from "@/app/api/manage/health/route";
import type { NoteMeta } from "@/types/blog";

function makeMeta(partial: Partial<NoteMeta> & { slug: string; title: string }): NoteMeta {
  return {
    slug: partial.slug,
    relPath: partial.relPath ?? `${partial.slug}.md`,
    title: partial.title,
    description: partial.description ?? "Summary",
    trackId: partial.trackId ?? "dsa",
    trackLabel: partial.trackLabel ?? "DSA",
    subgroup: partial.subgroup ?? "Graphs",
    tags: partial.tags ?? ["dsa"],
    status: "evergreen",
    draft: false,
    publish: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-03-01T00:00:00.000Z",
    wordCount: 400,
    readingTimeMin: 2,
    excerpt: partial.excerpt ?? "Summary",
    headings: [],
    wikilinks: partial.wikilinks ?? [],
  };
}

describe("T031 & T032: Multi-language code tabs & Vault Health Inspector", () => {
  const origPass = process.env.ADMIN_PASSCODE;
  const origBlogPass = process.env.BLOG_ADMIN_PASSCODE;
  const origSecret = process.env.SESSION_SECRET;

  afterEach(() => {
    process.env.ADMIN_PASSCODE = origPass;
    process.env.BLOG_ADMIN_PASSCODE = origBlogPass;
    process.env.SESSION_SECRET = origSecret;
  });

  it("normalizes code languages and groups >=2 consecutive distinct-language code shells", () => {
    expect(normalizeCodeTabLanguage("py")).toEqual({
      key: "python",
      label: "PYTHON",
      tabbable: true,
    });
    expect(normalizeCodeTabLanguage("csharp")).toEqual({
      key: "csharp",
      label: "C#",
      tabbable: true,
    });
    expect(normalizeCodeTabLanguage("typescript")).toEqual({
      key: "typescript",
      label: "TS",
      tabbable: true,
    });
    expect(normalizeCodeTabLanguage("code").tabbable).toBe(false);

    const siblings = [
      { isCodeShell: false, langKey: "code", tabbable: false }, // 0: <p>
      { isCodeShell: true, langKey: "python", tabbable: true }, // 1
      { isCodeShell: true, langKey: "csharp", tabbable: true }, // 2
      { isCodeShell: true, langKey: "typescript", tabbable: true }, // 3
      { isCodeShell: false, langKey: "code", tabbable: false }, // 4: <p>
      { isCodeShell: true, langKey: "python", tabbable: true }, // 5: single block -> not grouped
    ];
    expect(findConsecutiveCodeTabRuns(siblings)).toEqual([[1, 4]]);
  });

  it("detects broken wikilinks, orphan notes, and missing tags accurately", () => {
    const notes: NoteMeta[] = [
      makeMeta({
        slug: "01_dsa/bfs",
        relPath: "01_DSA/BFS.md",
        title: "Breadth-First Search",
        wikilinks: ["Queue", "NonExistentTopic"],
      }),
      makeMeta({
        slug: "01_dsa/queue",
        relPath: "01_DSA/Queue.md",
        title: "Queue Data Structure",
        wikilinks: [],
      }),
      makeMeta({
        slug: "01_dsa/orphan-note",
        relPath: "01_DSA/Orphan.md",
        title: "Isolated Note",
        tags: [],
        wikilinks: [],
      }),
    ];

    const report = analyzeVaultHealth(notes);
    expect(report.summary.totalNotes).toBe(3);
    expect(report.summary.brokenLinkCount).toBe(1);
    expect(report.brokenWikilinks[0].targetRaw).toBe("NonExistentTopic");
    expect(report.summary.orphanCount).toBe(1);
    expect(report.orphanNotes[0].slug).toBe("01_dsa/orphan-note");
    expect(report.summary.missingTagsCount).toBe(1);
    expect(report.missingTagsNotes[0].slug).toBe("01_dsa/orphan-note");
    expect(report.summary.healthScorePct).toBeLessThan(100);
  });

  it("enforces 401 admin auth on GET /api/manage/health when BLOG_ADMIN_PASSCODE is configured", async () => {
    process.env.BLOG_ADMIN_PASSCODE = "VaultHealth#2026";
    process.env.SESSION_SECRET = "vault-health-test-secret-0123456789";

    const unauthRes = await healthGet(
      new Request("http://localhost:3300/api/manage/health")
    );
    expect(unauthRes.status).toBe(401);

    const token = createSessionToken(3600);
    const authRes = await healthGet(
      new Request("http://localhost:3300/api/manage/health", {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
      })
    );
    expect(authRes.status).toBe(200);
    const payload = (await authRes.json()) as {
      summary: { totalNotes: number; healthScorePct: number };
    };
    expect(payload.summary.totalNotes).toBeGreaterThanOrEqual(0);
    expect(payload.summary.healthScorePct).toBeGreaterThanOrEqual(0);
  });
});
