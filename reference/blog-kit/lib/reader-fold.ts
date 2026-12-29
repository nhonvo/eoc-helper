export interface ProseChildDescriptor {
  tagName: string;
  folded?: boolean;
}

/**
 * Given the top-level children of `.md-prose`, computes which children
 * should be hidden (`true` => `.md-section-collapsed`) based on H2/H3 `data-folded`.
 */
export function computeFoldedChildMask(
  children: readonly ProseChildDescriptor[]
): boolean[] {
  let h2Folded = false;
  let h3Folded = false;
  const mask: boolean[] = [];

  for (const child of children) {
    const tag = child.tagName.toUpperCase();
    if (tag === "H1") {
      h2Folded = false;
      h3Folded = false;
      mask.push(false);
    } else if (tag === "H2") {
      h3Folded = false;
      mask.push(false);
      h2Folded = Boolean(child.folded);
    } else if (tag === "H3") {
      mask.push(h2Folded);
      h3Folded = Boolean(child.folded);
    } else {
      mask.push(h2Folded || h3Folded);
    }
  }

  return mask;
}

/**
 * Given the index of a top-level child inside `.md-prose` containing a `#hash` target,
 * returns the indices of any enclosing H2/H3 headings that must be unfolded to reveal it.
 */
export function findHeadingsToUnfoldForTargetIndex(
  children: ReadonlyArray<{ tagName: string }>,
  targetIndex: number
): number[] {
  if (targetIndex < 0 || targetIndex >= children.length) return [];

  const toUnfold: number[] = [];
  let seenH3 = false;

  for (let i = targetIndex; i >= 0; i--) {
    const tag = children[i].tagName.toUpperCase();
    if (tag === "H1") break;
    if (tag === "H3") {
      if (!seenH3) {
        toUnfold.push(i);
        seenH3 = true;
      }
    } else if (tag === "H2") {
      toUnfold.push(i);
      break;
    }
  }

  return toUnfold;
}

export interface HeadingScrollPosition {
  id: string;
  top: number;
  hidden?: boolean;
}

/**
 * Determines the active TOC heading ID from viewport-relative `top` offsets.
 */
export function computeActiveTocHeadingId(
  headings: readonly HeadingScrollPosition[],
  activationOffsetPx = 115
): string {
  const visible = headings.filter((h) => !h.hidden && h.id);
  if (visible.length === 0) return "";

  let active = visible[0].id;
  for (const h of visible) {
    if (h.top <= activationOffsetPx) {
      active = h.id;
    } else {
      break;
    }
  }
  return active;
}
