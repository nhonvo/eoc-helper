export interface ChecklistItemDescriptor {
  id: string;
  defaultChecked: boolean;
}

export interface ChecklistStats {
  total: number;
  checked: number;
  pct: number;
}

/**
 * 32-bit FNV-1a hash returning an unsigned 32-bit hex string.
 */
function fnv1a32(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function normalizeTaskText(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Deterministic ID for a Markdown GFM task-list item based on its enclosing heading,
 * normalized text, and 0-based occurrence index under that heading.
 */
export function computeTaskItemId(
  headingId: string,
  itemText: string,
  occurrence: number
): string {
  const normHeading = headingId.trim().toLowerCase() || "root";
  const normText = normalizeTaskText(itemText);
  const idx = Number.isFinite(occurrence) && occurrence >= 0 ? Math.floor(occurrence) : 0;
  return `task-${fnv1a32(`${normHeading}:${normText}:${idx}`)}`;
}

/**
 * Computes checklist completion totals and percentage after applying user overrides.
 */
export function computeChecklistStats(
  items: ChecklistItemDescriptor[],
  overrides: Record<string, boolean>
): ChecklistStats {
  const total = items.length;
  if (total === 0) {
    return { total: 0, checked: 0, pct: 0 };
  }

  let checked = 0;
  for (const item of items) {
    const isChecked = Object.prototype.hasOwnProperty.call(overrides, item.id)
      ? Boolean(overrides[item.id])
      : Boolean(item.defaultChecked);
    if (isChecked) checked += 1;
  }

  return {
    total,
    checked,
    pct: Math.round((checked / total) * 100),
  };
}
