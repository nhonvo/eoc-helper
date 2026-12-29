import type { FolderTreeNode } from "@/db/blog-db";

export function normalizeTreePath(p: string): string {
  return p.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
}

/** Collect every folder path in the tree recursively (for Unfold All). */
export function collectAllFolderPaths(tree: FolderTreeNode[]): Set<string> {
  const out = new Set<string>();
  const walk = (nodes: FolderTreeNode[]) => {
    for (const n of nodes) {
      out.add(normalizeTreePath(n.path));
      if (n.children.length > 0) walk(n.children);
    }
  };
  walk(tree);
  return out;
}

/** Collect only depth-0 ("big") root folder paths. */
export function collectBigFolderPaths(tree: FolderTreeNode[]): Set<string> {
  return new Set(tree.map((n) => normalizeTreePath(n.path)));
}

/** Collapse all top-level ("big") root folders while preserving nested prefs. */
export function foldBigFolders(
  current: Set<string>,
  tree: FolderTreeNode[]
): Set<string> {
  const big = collectBigFolderPaths(tree);
  const next = new Set<string>();
  for (const p of current) {
    if (!big.has(p)) next.add(p);
  }
  return next;
}

/** Return all ancestor folder prefixes for a folder path or note slug. */
export function computeAncestorPaths(targetPathOrSlug: string): string[] {
  const norm = normalizeTreePath(targetPathOrSlug);
  if (!norm || norm === "all") return [];
  const parts = norm.split("/").filter(Boolean);
  const ancestors: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    ancestors.push(parts.slice(0, i + 1).join("/"));
  }
  return ancestors;
}

/**
 * Reveal / Unfold ONLY the ancestor folder chain leading to the currently open
 * note slug or selected folder path.
 */
export function revealActiveFilePaths(
  tree: FolderTreeNode[],
  activeFolderOrSlug: string
): Set<string> {
  const normTarget = normalizeTreePath(activeFolderOrSlug);
  if (!normTarget || normTarget === "all") return new Set<string>();

  const result = new Set<string>();

  const search = (nodes: FolderTreeNode[], chain: string[]): boolean => {
    for (const n of nodes) {
      const np = normalizeTreePath(n.path);
      const nextChain = [...chain, np];
      const matchesFolder = np === normTarget;
      const matchesNote = n.notes.some(
        (note) => normalizeTreePath(note.slug) === normTarget
      );
      if (matchesFolder || matchesNote) {
        for (const p of nextChain) result.add(p);
        return true;
      }
      if (n.children.length > 0 && search(n.children, nextChain)) {
        return true;
      }
    }
    return false;
  };

  if (!search(tree, [])) {
    // Fallback to prefix ancestors if tree doesn't include leaf note yet
    for (const a of computeAncestorPaths(normTarget)) {
      result.add(a);
    }
  }
  return result;
}
