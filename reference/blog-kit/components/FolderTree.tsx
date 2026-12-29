"use client";

import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  Plus,
} from "lucide-react";
import type { FolderTreeNode } from "@/db/blog-db";
import { normalizeTreePath } from "@/lib/folder-tree-state";
import {
  formatFolderDisplayName,
  formatNoteDisplayTitle,
} from "@/lib/note-display";

interface FolderTreeProps {
  tree: FolderTreeNode[];
  selectedFolder: string;
  activeSlug?: string;
  expandedPaths?: Set<string>;
  onTogglePath?: (normPath: string) => void;
  onSelectFolder: (folderPath: string) => void;
  onSelectNote?: (slug: string) => void;
  onCreateInFolder?: (folderPath: string, trackId: string) => void;
  showFiles?: boolean;
}

function FolderRow({
  node,
  depth,
  selectedFolder,
  activeSlug,
  expandedPaths,
  onTogglePath,
  onSelectFolder,
  onSelectNote,
  onCreateInFolder,
  showFiles,
}: {
  node: FolderTreeNode;
  depth: number;
  selectedFolder: string;
  activeSlug?: string;
  expandedPaths?: Set<string>;
  onTogglePath?: (normPath: string) => void;
  onSelectFolder: (folderPath: string) => void;
  onSelectNote?: (slug: string) => void;
  onCreateInFolder?: (folderPath: string, trackId: string) => void;
  showFiles?: boolean;
}) {
  const normSelected = normalizeTreePath(selectedFolder);
  const normSlug = activeSlug ? normalizeTreePath(activeSlug) : "";
  const normPath = normalizeTreePath(node.path);
  const isSelected = normSelected !== "all" && normSelected === normPath;
  const isAncestorOfSelected =
    (normSelected !== "all" && normSelected.startsWith(`${normPath}/`)) ||
    (normSlug !== "" && normSlug.startsWith(`${normPath}/`));

  const [localOpen, setLocalOpen] = useState(
    depth === 0 || isSelected || isAncestorOfSelected
  );

  useEffect(() => {
    if (!expandedPaths && (isSelected || isAncestorOfSelected)) {
      setLocalOpen(true);
    }
  }, [expandedPaths, isSelected, isAncestorOfSelected]);

  const isControlled = Boolean(expandedPaths && onTogglePath);
  const open = isControlled ? expandedPaths!.has(normPath) : localOpen;
  const toggleOpen = () => {
    if (isControlled) {
      onTogglePath!(normPath);
    } else {
      setLocalOpen((v) => !v);
    }
  };

  const hasChildren =
    node.children.length > 0 || (showFiles && node.notes.length > 0);

  return (
    <div>
      <div
        data-folder-path={node.path}
        data-folder-depth={depth}
        data-folder-open={open ? "true" : "false"}
        data-active={isSelected ? "true" : undefined}
        className={`group flex min-h-[38px] items-center justify-between gap-1 rounded-lg px-2 text-xs transition lg:min-h-[32px] ${
          isSelected
            ? "bg-accent-surface font-semibold text-accent"
            : isAncestorOfSelected
              ? "bg-surface-subtle/60 font-medium text-text-primary"
              : "text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
        }`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleOpen();
              }}
              aria-label={open ? `Collapse ${node.name}` : `Expand ${node.name}`}
              aria-expanded={open}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-text-muted hover:bg-canvas hover:text-text-primary"
            >
              {open ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <span className="w-6 shrink-0" />
          )}

          <button
            type="button"
            title={node.path}
            onClick={() => {
              onSelectFolder(node.path);
              if (hasChildren && !open) toggleOpen();
            }}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          >
            {open ? (
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-accent" />
            ) : (
              <Folder className="h-3.5 w-3.5 shrink-0 text-text-muted" />
            )}
            <span className="truncate">{formatFolderDisplayName(node.name)}</span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <span className="font-mono text-[10px] text-text-muted">
            {node.noteCount}
          </span>
          {onCreateInFolder && (
            <button
              type="button"
              title={`New note in ${node.path}`}
              onClick={(e) => {
                e.stopPropagation();
                onCreateInFolder(node.path, node.trackId);
              }}
              className="flex h-6 w-6 items-center justify-center rounded text-text-muted opacity-100 transition hover:bg-accent hover:text-accent-fg lg:opacity-0 lg:group-hover:opacity-100"
            >
              <Plus className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {open && (
        <div>
          {node.children.map((child) => (
            <FolderRow
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedFolder={selectedFolder}
              activeSlug={activeSlug}
              expandedPaths={expandedPaths}
              onTogglePath={onTogglePath}
              onSelectFolder={onSelectFolder}
              onSelectNote={onSelectNote}
              onCreateInFolder={onCreateInFolder}
              showFiles={showFiles}
            />
          ))}
          {showFiles &&
            node.notes.map((n) => {
              const isCurrentNote =
                normSlug !== "" && normalizeTreePath(n.slug) === normSlug;
              return (
                <button
                  key={n.slug}
                  type="button"
                  data-note-slug={n.slug}
                  data-active-note={isCurrentNote ? "true" : undefined}
                  onClick={() => onSelectNote?.(n.slug)}
                  className={`flex min-h-[34px] w-full items-center gap-1.5 rounded-lg px-2 text-left text-[11px] transition lg:min-h-[28px] ${
                    isCurrentNote
                      ? "bg-accent-surface font-semibold text-accent"
                      : "text-text-muted hover:bg-surface-subtle hover:text-text-primary"
                  }`}
                  style={{ paddingLeft: `${26 + (depth + 1) * 14}px` }}
                >
                  <FileText
                    className={`h-3 w-3 shrink-0 ${
                      isCurrentNote ? "text-accent" : ""
                    }`}
                  />
                  <span className="truncate">
                    {formatNoteDisplayTitle(n.title, n.slug)}
                  </span>
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
}

export function FolderTree({
  tree,
  selectedFolder,
  activeSlug,
  expandedPaths,
  onTogglePath,
  onSelectFolder,
  onSelectNote,
  onCreateInFolder,
  showFiles = false,
}: FolderTreeProps) {
  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={() => onSelectFolder("all")}
        className={`flex min-h-[38px] w-full items-center justify-between rounded-lg px-2.5 text-xs transition lg:min-h-[32px] ${
          selectedFolder === "all"
            ? "bg-accent-surface font-semibold text-accent"
            : "text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
        }`}
      >
        <span className="flex items-center gap-1.5">
          <FolderOpen className="h-3.5 w-3.5 text-accent" />
          All Vault Folders
        </span>
      </button>

      {tree.map((node) => (
        <FolderRow
          key={node.path}
          node={node}
          depth={0}
          selectedFolder={selectedFolder}
          activeSlug={activeSlug}
          expandedPaths={expandedPaths}
          onTogglePath={onTogglePath}
          onSelectFolder={onSelectFolder}
          onSelectNote={onSelectNote}
          onCreateInFolder={onCreateInFolder}
          showFiles={showFiles}
        />
      ))}
    </div>
  );
}
