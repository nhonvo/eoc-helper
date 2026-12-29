import { diffLines } from "diff";

export type DiffLineKind = "context" | "added" | "removed";

export interface UnifiedDiffLine {
  kind: DiffLineKind;
  text: string;
  oldLineNum: number | null;
  newLineNum: number | null;
}

export interface SplitDiffCell {
  lineNum: number | null;
  text: string;
  kind: "context" | "added" | "removed" | "empty";
}

export interface SplitDiffRow {
  left: SplitDiffCell;
  right: SplitDiffCell;
}

export interface LineDiffResult {
  lines: UnifiedDiffLine[];
  splitRows: SplitDiffRow[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
  identical: boolean;
}

function normalizeNewlines(input: string): string {
  return input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function splitChangeLines(value: string): string[] {
  if (!value) return [];
  const raw = value.split("\n");
  if (raw.length > 0 && raw[raw.length - 1] === "") {
    raw.pop();
  }
  return raw;
}

/**
 * Pure deterministic line diff powered by `diff` v9.
 * Produces both Unified lines and paired Split-view rows.
 */
export function computeLineDiff(
  oldText: string,
  newText: string
): LineDiffResult {
  const oldNorm = normalizeNewlines(oldText ?? "");
  const newNorm = normalizeNewlines(newText ?? "");

  if (oldNorm === newNorm) {
    const rawLines = oldNorm ? oldNorm.split("\n") : [];
    const lines: UnifiedDiffLine[] = rawLines.map((text, idx) => ({
      kind: "context",
      text,
      oldLineNum: idx + 1,
      newLineNum: idx + 1,
    }));
    const splitRows: SplitDiffRow[] = lines.map((l) => ({
      left: { lineNum: l.oldLineNum, text: l.text, kind: "context" },
      right: { lineNum: l.newLineNum, text: l.text, kind: "context" },
    }));
    return {
      lines,
      splitRows,
      addedCount: 0,
      removedCount: 0,
      unchangedCount: lines.length,
      identical: true,
    };
  }

  const oldForDiff = oldNorm && !oldNorm.endsWith("\n") ? `${oldNorm}\n` : oldNorm;
  const newForDiff = newNorm && !newNorm.endsWith("\n") ? `${newNorm}\n` : newNorm;
  const changes = diffLines(oldForDiff, newForDiff);
  const lines: UnifiedDiffLine[] = [];
  let oldNum = 1;
  let newNum = 1;
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  for (const part of changes) {
    const partLines = splitChangeLines(part.value);
    if (part.added) {
      for (const text of partLines) {
        lines.push({
          kind: "added",
          text,
          oldLineNum: null,
          newLineNum: newNum++,
        });
        addedCount += 1;
      }
    } else if (part.removed) {
      for (const text of partLines) {
        lines.push({
          kind: "removed",
          text,
          oldLineNum: oldNum++,
          newLineNum: null,
        });
        removedCount += 1;
      }
    } else {
      for (const text of partLines) {
        lines.push({
          kind: "context",
          text,
          oldLineNum: oldNum++,
          newLineNum: newNum++,
        });
        unchangedCount += 1;
      }
    }
  }

  // Pair consecutive removed + added blocks into aligned split rows
  const splitRows: SplitDiffRow[] = [];
  let i = 0;
  while (i < lines.length) {
    const cur = lines[i];
    if (cur.kind === "context") {
      splitRows.push({
        left: { lineNum: cur.oldLineNum, text: cur.text, kind: "context" },
        right: { lineNum: cur.newLineNum, text: cur.text, kind: "context" },
      });
      i += 1;
      continue;
    }

    const removedBatch: UnifiedDiffLine[] = [];
    const addedBatch: UnifiedDiffLine[] = [];
    while (i < lines.length && lines[i].kind === "removed") {
      removedBatch.push(lines[i]);
      i += 1;
    }
    while (i < lines.length && lines[i].kind === "added") {
      addedBatch.push(lines[i]);
      i += 1;
    }

    const rows = Math.max(removedBatch.length, addedBatch.length);
    for (let r = 0; r < rows; r++) {
      const rem = removedBatch[r];
      const add = addedBatch[r];
      splitRows.push({
        left: rem
          ? { lineNum: rem.oldLineNum, text: rem.text, kind: "removed" }
          : { lineNum: null, text: "", kind: "empty" },
        right: add
          ? { lineNum: add.newLineNum, text: add.text, kind: "added" }
          : { lineNum: null, text: "", kind: "empty" },
      });
    }
  }

  return {
    lines,
    splitRows,
    addedCount,
    removedCount,
    unchangedCount,
    identical: addedCount === 0 && removedCount === 0,
  };
}
