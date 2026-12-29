import { describe, expect, it } from "vitest";
import {
  computeSkillHash,
  groupSkillsIntoStore,
  type SkillStoreInput,
} from "./skill-store";

function makeSkill(
  overrides: Partial<SkillStoreInput> & { slug: string }
): SkillStoreInput {
  return {
    name: overrides.slug,
    description: `Description for ${overrides.slug}`,
    scope: "global",
    projectName: null,
    filePath: `/tmp/${overrides.slug}/SKILL.md`,
    editable: true,
    isSymlink: false,
    symlinkTarget: null,
    fileCount: 1,
    updatedAt: "2026-12-20T00:00:00.000Z",
    ...overrides,
  };
}

describe("skill-store", () => {
  it("deduplicates multiple workspace copies into a single store card", () => {
    const hash = computeSkillHash("# Same content");
    const raw: SkillStoreInput[] = [
      makeSkill({ slug: "autonomous-dual-loop", scope: "global", contentHash: hash }),
      makeSkill({
        slug: "autonomous-dual-loop",
        scope: "workspace",
        projectName: "dev-tools",
        contentHash: hash,
      }),
      makeSkill({
        slug: "autonomous-dual-loop",
        scope: "workspace",
        projectName: "nhonvo-blog",
        contentHash: hash,
      }),
    ];

    const store = groupSkillsIntoStore(raw, ["dev-tools", "nhonvo-blog", "dev-hub"]);
    expect(store).toHaveLength(1);
    expect(store[0].installedProjects.map((p) => p.project)).toEqual([
      "dev-tools",
      "nhonvo-blog",
    ]);
    expect(store[0].availableProjects).toEqual(["dev-hub"]);
    expect(store[0].outdatedCount).toBe(0);
  });

  it("detects SHA-256 drift and reports outdatedCount accurately", () => {
    const v2Hash = computeSkillHash("# Version 2");
    const v1Hash = computeSkillHash("# Version 1");
    const raw: SkillStoreInput[] = [
      makeSkill({
        slug: "unified-design-system",
        isCoreKit: true,
        contentHash: v2Hash,
      }),
      makeSkill({
        slug: "unified-design-system",
        scope: "workspace",
        projectName: "dev-tools",
        contentHash: v2Hash,
      }),
      makeSkill({
        slug: "unified-design-system",
        scope: "workspace",
        projectName: "legacy-app",
        contentHash: v1Hash,
      }),
    ];

    const store = groupSkillsIntoStore(raw, ["dev-tools", "legacy-app"]);
    expect(store[0].outdatedCount).toBe(1);
    const legacy = store[0].installedProjects.find((p) => p.project === "legacy-app");
    const devTools = store[0].installedProjects.find((p) => p.project === "dev-tools");
    expect(legacy?.inSync).toBe(false);
    expect(devTools?.inSync).toBe(true);
  });

  it("enforces canonical source priority: core-kit > global > builtin > project", () => {
    const raw: SkillStoreInput[] = [
      makeSkill({
        slug: "spec-doc-architect",
        scope: "workspace",
        projectName: "app-a",
      }),
      makeSkill({ slug: "spec-doc-architect", scope: "builtin" }),
      makeSkill({ slug: "spec-doc-architect", scope: "global" }),
      makeSkill({ slug: "spec-doc-architect", isCoreKit: true }),
    ];

    const store = groupSkillsIntoStore(raw, ["app-a"]);
    expect(store[0].canonicalSource).toBe("core-kit");
  });

  it("falls back to global, builtin, and project when higher tiers are absent", () => {
    const raw: SkillStoreInput[] = [
      makeSkill({ slug: "global-only", scope: "global" }),
      makeSkill({ slug: "builtin-only", scope: "builtin" }),
      makeSkill({
        slug: "project-only",
        scope: "workspace",
        projectName: "custom-app",
      }),
    ];

    const store = groupSkillsIntoStore(raw, ["custom-app"]);
    const bySlug = new Map(store.map((s) => [s.slug, s.canonicalSource]));
    expect(bySlug.get("global-only")).toBe("global");
    expect(bySlug.get("builtin-only")).toBe("builtin");
    expect(bySlug.get("project-only")).toBe("project");
  });

  it("normalizes CRLF and whitespace when computing SHA-256 hashes", () => {
    const unix = computeSkillHash("---\nname: test\n---\nHello\n");
    const win = computeSkillHash("---\r\nname: test\r\n---\r\nHello\r\n  ");
    expect(unix).toBe(win);
    expect(unix).toHaveLength(16);
  });
});


describe("validateSkillFrontmatter & autoFixSkillFrontmatter", () => {
  it("flags unquoted colons in description values", async () => {
    const { validateSkillFrontmatter } = await import("./skill-store");
    const broken = [
      "---",
      "name: unified-design-system",
      "description: Audit app (synthesized from dev-hub: Indigo tokens).",
      "---",
      "# Body",
    ].join("\n");
    const res = validateSkillFrontmatter(broken);
    expect(res.valid).toBe(false);
    expect(res.issues[0]).toContain('unquoted colon in "description"');
  });

  it("passes valid quoted frontmatter", async () => {
    const { validateSkillFrontmatter } = await import("./skill-store");
    const ok = [
      "---",
      "name: unified-design-system",
      'description: "Audit app (synthesized from dev-hub: Indigo tokens)."',
      "---",
      "# Body",
    ].join("\n");
    expect(validateSkillFrontmatter(ok)).toEqual({ valid: true, issues: [] });
  });

  it("auto-fixes unquoted colons by wrapping in double quotes", async () => {
    const { autoFixSkillFrontmatter, validateSkillFrontmatter } = await import("./skill-store");
    const broken = [
      "---",
      "name: test-skill",
      "description: Foo: bar baz",
      "---",
      "# Body",
    ].join("\n");
    const fixed = autoFixSkillFrontmatter(broken);
    expect(fixed.changed).toBe(true);
    expect(fixed.content).toContain('description: "Foo: bar baz"');
    expect(validateSkillFrontmatter(fixed.content).valid).toBe(true);
  });

  it("returns changed=false when frontmatter is already valid", async () => {
    const { autoFixSkillFrontmatter } = await import("./skill-store");
    const ok = "---\nname: clean\ndescription: Simple description\n---\n# Hi";
    expect(autoFixSkillFrontmatter(ok)).toEqual({ content: ok, changed: false });
  });
});
