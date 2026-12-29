import { describe, expect, it } from "vitest";
import {
  computeActiveTocHeadingId,
  computeFoldedChildMask,
  findHeadingsToUnfoldForTargetIndex,
} from "./reader-fold";

describe("reader-fold (T029 H2/H3 folding & active TOC scroll-spy)", () => {
  it("hides section siblings under folded H2 and H3 headings accurately", () => {
    const children = [
      { tagName: "P" }, // 0: intro
      { tagName: "H2", folded: true }, // 1: folded H2
      { tagName: "P" }, // 2: hidden under H2
      { tagName: "H3", folded: false }, // 3: hidden under H2
      { tagName: "PRE" }, // 4: hidden under H2
      { tagName: "H2", folded: false }, // 5: open H2
      { tagName: "P" }, // 6: visible
      { tagName: "H3", folded: true }, // 7: visible H3 (itself folded)
      { tagName: "DIV" }, // 8: hidden under H3
      { tagName: "H3", folded: false }, // 9: next open H3
      { tagName: "P" }, // 10: visible
    ];

    expect(computeFoldedChildMask(children)).toEqual([
      false, // 0
      false, // 1 (H2 heading stays visible)
      true, // 2
      true, // 3 (child H3 hidden when parent H2 folded)
      true, // 4
      false, // 5 (next H2 visible)
      false, // 6
      false, // 7 (H3 heading visible)
      true, // 8 (body under folded H3 hidden)
      false, // 9 (next H3 visible)
      false, // 10
    ]);
  });

  it("finds enclosing H3 and H2 headings to auto-unfold on #anchor navigation", () => {
    const children = [
      { tagName: "H2" }, // 0
      { tagName: "P" }, // 1
      { tagName: "H3" }, // 2
      { tagName: "P" }, // 3
      { tagName: "H2" }, // 4
    ];

    expect(findHeadingsToUnfoldForTargetIndex(children, 3)).toEqual([2, 0]);
    expect(findHeadingsToUnfoldForTargetIndex(children, 2)).toEqual([2, 0]);
    expect(findHeadingsToUnfoldForTargetIndex(children, 0)).toEqual([0]);
  });

  it("computes active TOC scroll-spy heading ID while skipping hidden folded headings", () => {
    const positions = [
      { id: "overview", top: -240 },
      { id: "complexity", top: 40 },
      { id: "folded-sub", top: 50, hidden: true },
      { id: "implementation", top: 320 },
    ];

    expect(computeActiveTocHeadingId(positions, 115)).toBe("complexity");
    expect(
      computeActiveTocHeadingId(
        [
          { id: "overview", top: 220 },
          { id: "complexity", top: 520 },
        ],
        115
      )
    ).toBe("overview");
  });
});
