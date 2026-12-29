"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  pageSizeOptions?: number[];
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  className?: string;
}

export function PaginationBar({
  page,
  pageSize,
  totalItems,
  pageSizeOptions = [5, 10, 20, 50, 100],
  onPageChange,
  onPageSizeChange,
  className = "",
}: PaginationBarProps) {
  if (totalItems === 0) return null;

  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * safeSize + 1;
  const end = Math.min(safePage * safeSize, totalItems);
  const resolvedOptions = pageSizeOptions.includes(safeSize)
    ? pageSizeOptions
    : [...pageSizeOptions, safeSize].sort((a, b) => a - b);

  return (
    <nav
      aria-label="Pagination"
      className={`flex items-center justify-between gap-2 border-t border-border bg-surface px-3 py-2.5 text-xs sm:px-4 ${className}`}
    >
      <span className="shrink-0 font-mono text-[11px] text-text-muted tabular-nums">
        Showing {start}–{end} of {totalItems}
      </span>

      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
            <span className="hidden sm:inline">Rows/page</span>
            <select
              value={safeSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-9 w-16 rounded-lg border border-border bg-canvas px-1.5 font-mono text-base font-medium text-text-primary focus:border-accent focus:outline-none sm:h-7 sm:text-[11px]"
              aria-label="Rows per page"
            >
              {resolvedOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            aria-label="Previous page"
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-canvas px-2.5 text-xs font-medium text-text-primary transition hover:border-accent hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40 sm:h-7 sm:px-2 sm:text-[11px]"
          >
            <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          <span className="px-1 font-mono text-[11px] text-text-secondary tabular-nums">
            {safePage} / {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
            aria-label="Next page"
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-canvas px-2.5 text-xs font-medium text-text-primary transition hover:border-accent hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40 sm:h-7 sm:px-2 sm:text-[11px]"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </nav>
  );
}
