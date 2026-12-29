import { describe, expect, it } from "vitest";
import { computeLineDiff } from "./note-diff";

describe("computeLineDiff (T072)", () => {
  it("marks identical strings as identical with zero added/removed counts", () => {
    const res = computeLineDiff("# Title\nLine 2\n", "# Title\nLine 2\n");
    expect(res.identical).toBe(true);
    expect(res.addedCount).toBe(0);
    expect(res.removedCount).toBe(0);
    expect(res.unchangedCount).toBe(3);
    expect(res.splitRows).toHaveLength(3);
  });

  it("computes added, removed, and paired split rows accurately", () => {
    const oldText = "# Intro\nOld line A\nOld line B\nShared footer";
    const newText = "# Intro\nNew line A\nShared footer\nExtra tail";
    const res = computeLineDiff(oldText, newText);

    expect(res.identical).toBe(false);
    expect(res.removedCount).toBe(2);
    expect(res.addedCount).toBe(2);
    expect(res.unchangedCount).toBe(2);

    // First removed + added block should be paired in split view
    const modifiedRow = res.splitRows.find(
      (r) => r.left.kind === "removed" && r.right.kind === "added"
    );
    expect(modifiedRow).toBeDefined();
    expect(modifiedRow?.left.text).toBe("Old line A");
    expect(modifiedRow?.right.text).toBe("New line A");

    // Second removed line paired with empty right cell
    const padRow = res.splitRows.find(
      (r) => r.left.text === "Old line B" && r.right.kind === "empty"
    );
    expect(padRow).toBeDefined();
  });

  it("normalizes CRLF line endings cleanly", () => {
    const res = computeLineDiff("a\r\nb\r\n", "a\nb\n");
    expect(res.identical).toBe(true);
    expect(res.addedCount).toBe(0);
    expect(res.removedCount).toBe(0);
  });

  it("handles empty oldText or newText", () => {
    const added = computeLineDiff("", "hello\nworld");
    expect(added.identical).toBe(false);
    expect(added.addedCount).toBe(2);
    expect(added.removedCount).toBe(0);

    const removed = computeLineDiff("hello\nworld", "");
    expect(removed.identical).toBe(false);
    expect(removed.removedCount).toBe(2);
    expect(removed.addedCount).toBe(0);
  });
});
