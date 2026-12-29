"use client";

import { useEffect, useState } from "react";
import {
  CheckCheck,
  Columns3,
  LayoutGrid,
  RotateCcw,
  Search,
  Table2,
  WrapText,
} from "lucide-react";

export type CollectionViewMode = "grid" | "table";

export interface CollectionColumnDef {
  key: string;
  label: string;
  locked?: boolean;
}

export interface CollectionFilterPill {
  id: string;
  label: string;
  count?: number;
}

export interface CollectionToolbarProps {
  /** Search input value */
  searchValue?: string;
  /** Search change callback */
  onSearchChange?: (value: string) => void;
  /** Search placeholder */
  searchPlaceholder?: string;
  /** Search aria-label */
  searchAriaLabel?: string;
  /** Optional ref for keyboard shortcut focus */
  searchInputRef?: React.RefObject<HTMLInputElement | null>;

  /** Compact inline filter pills (e.g. Pinned | All) */
  filterPills?: CollectionFilterPill[];
  activeFilterPill?: string;
  onFilterPillChange?: (id: string) => void;
  filterPillsAriaLabel?: string;

  /** Optional extra inline filter controls (e.g., project <select> or conflict badge) */
  extraFilters?: React.ReactNode;

  /** Optional item count indicator */
  countLabel?: React.ReactNode;

  /** Grid | Table segmented view mode */
  viewMode?: CollectionViewMode;
  onViewModeChange?: (mode: CollectionViewMode) => void;
  viewModeAriaLabel?: string;

  /** Optional text-wrap toggle (rendered when viewMode === "table") */
  wrapText?: boolean;
  onToggleWrapText?: () => void;

  /** Optional Manage Fields / Columns picker (rendered when viewMode === "table") */
  columns?: CollectionColumnDef[];
  visibleColumns?: string[];
  onToggleColumn?: (key: string) => void;
  onSelectAllColumns?: () => void;
  allColumnsSelected?: boolean;
  onResetColumns?: () => void;
  columnsAriaLabel?: string;

  /** Optional right-side primary action (e.g. "+ New Story") */
  rightActions?: React.ReactNode;

  /** Optional secondary row (rendered inside the single scrollable Line 2 strip) */
  secondaryRow?: React.ReactNode;

  /** "embedded" sits inside a rounded card with hairline border-b; "standalone" has its own rounded-xl border */
  variant?: "embedded" | "standalone";
  className?: string;
}

export function CollectionToolbar({
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Search…",
  searchAriaLabel = "Search items",
  searchInputRef,
  filterPills,
  activeFilterPill,
  onFilterPillChange,
  filterPillsAriaLabel = "Filter items",
  extraFilters,
  countLabel,
  viewMode,
  onViewModeChange,
  viewModeAriaLabel = "View mode",
  wrapText,
  onToggleWrapText,
  columns,
  visibleColumns,
  onToggleColumn,
  onSelectAllColumns,
  allColumnsSelected,
  onResetColumns,
  columnsAriaLabel = "Manage table columns",
  rightActions,
  secondaryRow,
  variant = "embedded",
  className = "",
}: CollectionToolbarProps) {
  const [colsOpen, setColsOpen] = useState(false);

  const showTableControls = viewMode === "table" || viewMode === undefined;
  const hasColumns =
    showTableControls &&
    Array.isArray(columns) &&
    columns.length > 0 &&
    Array.isArray(visibleColumns) &&
    typeof onToggleColumn === "function";

  const hasFilterStrip =
    Boolean(filterPills && filterPills.length > 0 && onFilterPillChange) ||
    Boolean(extraFilters) ||
    Boolean(secondaryRow);

  useEffect(() => {
    if (!colsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setColsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [colsOpen]);

  // Close column picker when switching back to grid mode
  useEffect(() => {
    if (viewMode === "grid") setColsOpen(false);
  }, [viewMode]);

  const containerClass =
    variant === "standalone"
      ? "rounded-xl border border-border bg-surface p-2"
      : "border-b border-border bg-surface-subtle/40 p-2";

  return (
    <div className={`space-y-1.5 ${containerClass} ${className}`}>
      {/* Line 1: ALWAYS ONE SINGLE HORIZONTAL LINE on mobile (360px+) AND desktop */}
      <div className="relative flex items-center gap-1.5">
        {onSearchChange ? (
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchAriaLabel}
              className="h-10 w-full rounded-lg border border-border bg-surface pr-2.5 pl-8 text-base text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:h-9 sm:text-xs"
            />
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            {countLabel && (
              <span className="font-mono text-[11px] text-text-muted tabular-nums">
                {countLabel}
              </span>
            )}
          </div>
        )}

        {onSearchChange && countLabel && (
          <span className="hidden shrink-0 font-mono text-[11px] text-text-muted tabular-nums lg:inline">
            {countLabel}
          </span>
        )}

        {/* Compact right-side controls on the SAME single line */}
        <div className="flex shrink-0 items-center gap-1">
          {showTableControls && typeof wrapText === "boolean" && onToggleWrapText && (
            <button
              type="button"
              onClick={onToggleWrapText}
              title={wrapText ? "Wrapped cell text (click for compact)" : "Compact cell text (click to wrap)"}
              aria-label="Toggle cell text wrapping"
              aria-pressed={wrapText}
              className={`inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer touch-manipulation sm:h-9 sm:w-auto sm:px-2.5 ${
                wrapText
                  ? "border-accent/40 bg-accent/10 text-accent"
                  : "border-border bg-surface text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
              }`}
            >
              <WrapText className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {wrapText ? "Wrapped" : "Compact"}
              </span>
            </button>
          )}

          {hasColumns && (
            <button
              type="button"
              onClick={() => setColsOpen((v) => !v)}
              aria-expanded={colsOpen}
              aria-label={columnsAriaLabel}
              title={`Columns (${visibleColumns.length})`}
              className={`inline-flex h-10 min-w-[40px] items-center justify-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors cursor-pointer touch-manipulation sm:h-9 sm:gap-1.5 sm:px-2.5 ${
                colsOpen
                  ? "border-accent/40 bg-accent/10 text-accent"
                  : "border-border bg-surface text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5 shrink-0" />
              <span className="font-mono text-[11px] tabular-nums sm:hidden">
                {visibleColumns.length}
              </span>
              <span className="hidden sm:inline">
                Columns ({visibleColumns.length})
              </span>
            </button>
          )}

          {viewMode && onViewModeChange && (
            <div
              role="group"
              aria-label={viewModeAriaLabel}
              className="inline-flex h-10 shrink-0 items-center rounded-lg border border-border bg-surface p-0.5 sm:h-9"
            >
              <button
                type="button"
                onClick={() => onViewModeChange("grid")}
                aria-pressed={viewMode === "grid"}
                aria-label="Grid view"
                title="Grid view"
                className={`inline-flex h-8 w-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer touch-manipulation sm:h-7 sm:w-auto sm:px-2 ${
                  viewMode === "grid"
                    ? "bg-accent text-white"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Grid</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("table")}
                aria-pressed={viewMode === "table"}
                aria-label="Table view"
                title="Table view"
                className={`inline-flex h-8 w-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer touch-manipulation sm:h-7 sm:w-auto sm:px-2 ${
                  viewMode === "table"
                    ? "bg-accent text-white"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Table2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Table</span>
              </button>
            </div>
          )}

          {rightActions}
        </div>

        {/* Responsive Manage Fields Bottom-Sheet (Mobile) / Popover (Desktop) */}
        {colsOpen && hasColumns && (
          <>
            <div
              className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[1px] md:bg-transparent md:backdrop-blur-none"
              onClick={() => setColsOpen(false)}
            />
            <div
              role="dialog"
              aria-label={columnsAriaLabel}
              className="fixed inset-x-3 bottom-20 z-[60] max-h-[70dvh] overflow-y-auto rounded-2xl border border-border bg-surface p-3 shadow-2xl md:absolute md:inset-x-auto md:top-11 md:right-0 md:bottom-auto md:w-64 md:rounded-xl md:p-2"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-border px-1.5 pb-1.5">
                <span className="text-xs font-semibold text-text-primary">
                  Manage Fields
                </span>
                <div className="flex items-center gap-2">
                  {onSelectAllColumns && (
                    <button
                      type="button"
                      onClick={onSelectAllColumns}
                      disabled={allColumnsSelected}
                      className={`inline-flex min-h-[32px] items-center gap-1 text-[11px] font-medium md:min-h-0 ${
                        allColumnsSelected
                          ? "text-ok cursor-default"
                          : "text-accent hover:underline cursor-pointer"
                      }`}
                    >
                      <CheckCheck className="h-3 w-3" />
                      <span>{allColumnsSelected ? "All ✓" : "Select All"}</span>
                    </button>
                  )}
                  {onResetColumns && (
                    <button
                      type="button"
                      onClick={onResetColumns}
                      className="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-medium text-text-secondary hover:text-text-primary hover:underline cursor-pointer md:min-h-0"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-0.5">
                {columns.map((col) => {
                  const checked = visibleColumns.includes(col.key);
                  const locked = Boolean(col.locked);
                  return (
                    <label
                      key={col.key}
                      className={`flex min-h-[44px] items-center justify-between rounded-lg px-2 py-1.5 text-xs md:min-h-[32px] ${
                        locked
                          ? "opacity-60"
                          : "cursor-pointer hover:bg-surface-subtle"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() => onToggleColumn(col.key)}
                          className="h-4 w-4 accent-accent md:h-3.5 md:w-3.5"
                        />
                        <span className="text-text-primary">{col.label}</span>
                      </span>
                      {locked && (
                        <span className="font-mono text-[9px] uppercase text-text-muted">
                          locked
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Line 2 (ONLY when filters/chips exist): Strictly 1 single horizontal scrollable strip */}
      {hasFilterStrip && (
        <div
          role="group"
          aria-label={filterPillsAriaLabel}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scrollbar-none whitespace-nowrap"
        >
          {filterPills &&
            filterPills.length > 0 &&
            onFilterPillChange &&
            filterPills.map((pill) => {
              const active = activeFilterPill === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => onFilterPillChange(pill.id)}
                  aria-pressed={active}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer touch-manipulation ${
                    active
                      ? "border-accent bg-accent text-white"
                      : "border-border bg-surface text-text-secondary hover:border-accent/40 hover:text-text-primary"
                  }`}
                >
                  <span>{pill.label}</span>
                  {typeof pill.count === "number" && (
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        active ? "text-white/80" : "text-text-muted"
                      }`}
                    >
                      {pill.count}
                    </span>
                  )}
                </button>
              );
            })}

          {extraFilters}
          {secondaryRow}
        </div>
      )}
    </div>
  );
}
