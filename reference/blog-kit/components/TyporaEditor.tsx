"use client";

import "@milkdown/crepe/theme/common/style.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bold,
  CheckSquare,
  Code,
  Code2,
  Columns2,
  Eye,
  Focus,
  GitBranch,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  Maximize2,
  Minimize2,
  Quote,
  Sparkles,
  Table,
} from "lucide-react";

export type TyporaEditorMode = "wysiwyg" | "split" | "source";

export interface EditorStats {
  words: number;
  chars: number;
  headings: number;
  codeBlocks: number;
  readingTimeMin: number;
}

export function computeEditorStats(markdown: string): EditorStats {
  const chars = markdown.length;
  const trimmed = markdown.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const headings = (markdown.match(/^#{1,6}\s+.+$/gm) || []).length;
  const fenceMatches = markdown.match(/^\s*```/gm) || [];
  const codeBlocks = Math.floor(fenceMatches.length / 2);
  const readingTimeMin = Math.max(1, Math.ceil(words / 220));
  return { words, chars, headings, codeBlocks, readingTimeMin };
}

interface TyporaEditorProps {
  value: string;
  onChange: (next: string) => void;
}

interface HelperSnippet {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  prefix: string;
  suffix?: string;
  block?: boolean;
}

const TOOL_HELPERS: HelperSnippet[] = [
  { id: "h1", label: "H1", icon: Heading1, prefix: "# ", block: true },
  { id: "h2", label: "H2", icon: Heading2, prefix: "## ", block: true },
  { id: "h3", label: "H3", icon: Heading3, prefix: "### ", block: true },
  { id: "bold", label: "Bold", icon: Bold, prefix: "**", suffix: "**" },
  { id: "italic", label: "Italic", icon: Italic, prefix: "*", suffix: "*" },
  { id: "code", label: "Code", icon: Code, prefix: "`", suffix: "`" },
  { id: "quote", label: "Quote", icon: Quote, prefix: "> ", block: true },
  { id: "list", label: "List", icon: List, prefix: "- ", block: true },
  { id: "task", label: "Task", icon: CheckSquare, prefix: "- [ ] ", block: true },
  {
    id: "table",
    label: "Table",
    icon: Table,
    prefix: "| Column 1 | Column 2 |\n| :--- | :--- |\n| Value 1 | Value 2 |\n",
    block: true,
  },
  {
    id: "mermaid",
    label: "Mermaid",
    icon: GitBranch,
    prefix: "```mermaid\nflowchart LR\n    A[Start] --> B[End]\n```\n",
    block: true,
  },
];

export function TyporaEditor({ value, onChange }: TyporaEditorProps) {
  const [mode, setMode] = useState<TyporaEditorMode>("wysiwyg");
  const [fullscreen, setFullscreen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [crepeReady, setCrepeReady] = useState(false);
  const [crepeError, setCrepeError] = useState(false);
  const [remountTick, setRemountTick] = useState(0);
  const [previewHtml, setPreviewHtml] = useState("");
  const hostRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const crepeRef = useRef<{
    destroy: () => Promise<unknown>;
    getMarkdown: () => string;
  } | null>(null);
  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  const effectiveMode: TyporaEditorMode =
    crepeError && mode === "wysiwyg" ? "source" : mode;

  const stats = useMemo(() => computeEditorStats(value), [value]);

  // Keyboard shortcuts: ⌘/ toggles WYSIWYG <-> Source, ⌘\ toggles Split, ⌘⇧F toggles Fullscreen, Esc exits Fullscreen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        setMode((prev) => (prev === "wysiwyg" ? "source" : "wysiwyg"));
      } else if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setMode((prev) => (prev === "split" ? "wysiwyg" : "split"));
      } else if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "f"
      ) {
        e.preventDefault();
        setFullscreen((f) => !f);
      } else if (e.key === "Escape" && fullscreen) {
        setFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  // Mount Milkdown Crepe when in WYSIWYG mode
  useEffect(() => {
    if (effectiveMode !== "wysiwyg" || !hostRef.current) return;
    let cancelled = false;

    async function mountCrepe() {
      try {
        const { Crepe } = await import("@milkdown/crepe");
        if (cancelled || !hostRef.current) return;
        hostRef.current.innerHTML = "";
        const crepe = new Crepe({
          root: hostRef.current,
          defaultValue: latestValueRef.current || "",
        });
        crepe.on((listener) => {
          listener.markdownUpdated((_ctx, md) => {
            onChange(md);
          });
        });
        await crepe.create();
        if (cancelled) {
          await crepe.destroy();
          return;
        }
        crepeRef.current = crepe;
        setCrepeReady(true);
        setCrepeError(false);
      } catch {
        if (!cancelled) {
          setCrepeError(true);
          setMode("source");
        }
      }
    }

    void mountCrepe();
    return () => {
      cancelled = true;
      setCrepeReady(false);
      if (crepeRef.current) {
        void crepeRef.current.destroy();
        crepeRef.current = null;
      }
    };
    // Re-mount when switching to/from WYSIWYG or applying a tool helper in WYSIWYG
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveMode, remountTick]);

  // Debounced live preview HTML rendering when in Split mode (lazy-load @/lib/markdown)
  useEffect(() => {
    if (effectiveMode !== "split") return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void import("@/lib/markdown")
        .then(({ renderMarkdownToHtml }) => renderMarkdownToHtml(value))
        .then((html) => {
          if (!cancelled) setPreviewHtml(html);
        })
        .catch(() => {});
    }, 90);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [effectiveMode, value]);

  // Quick Format Tool Helper (works seamlessly in Source, Split & WYSIWYG)
  const applyToolHelper = useCallback(
    (helper: HelperSnippet) => {
      if (effectiveMode !== "wysiwyg" && textareaRef.current) {
        const ta = textareaRef.current;
        const start = ta.selectionStart ?? value.length;
        const end = ta.selectionEnd ?? value.length;
        const selected = value.slice(start, end) || (helper.block ? "Heading" : "text");
        const lead =
          helper.block && start > 0 && value[start - 1] !== "\n" ? "\n" : "";
        const inserted = helper.suffix
          ? `${helper.prefix}${selected}${helper.suffix}`
          : `${lead}${helper.prefix}${helper.prefix.endsWith("\n") ? "" : selected}`;
        const next = value.slice(0, start) + inserted + value.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
          ta.focus();
          const pos = start + inserted.length;
          ta.setSelectionRange(pos, pos);
        });
        return;
      }

      // In WYSIWYG mode: append formatted block/inline snippet and re-render cleanly in Crepe
      const base = latestValueRef.current || "";
      const sep = base.length > 0 && !base.endsWith("\n") ? "\n\n" : "";
      const addition = helper.suffix
        ? `${helper.prefix}text${helper.suffix}`
        : helper.prefix.endsWith("\n")
          ? helper.prefix
          : `${helper.prefix}New ${helper.label}`;
      const next = `${base}${sep}${addition}`;
      latestValueRef.current = next;
      onChange(next);
      setRemountTick((t) => t + 1);
    },
    [effectiveMode, onChange, value]
  );

  // Click-anywhere mouse typing: clicking empty canvas focuses ProseMirror at end
  const handleHostMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.target !== hostRef.current) return;
      const pm = hostRef.current?.querySelector<HTMLElement>(".ProseMirror");
      if (!pm) return;
      e.preventDefault();
      pm.focus();
      try {
        const sel = window.getSelection();
        if (sel) {
          const range = document.createRange();
          range.selectNodeContents(pm);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } catch {}
    },
    []
  );

  const modeLabel =
    effectiveMode === "source"
      ? "Markdown Source"
      : effectiveMode === "split"
        ? "Split Source + Live Preview"
        : crepeReady
          ? "Typora WYSIWYG"
          : "Loading Typora Editor…";

  return (
    <div
      data-testid="typora-editor-shell"
      data-fullscreen={fullscreen ? "true" : "false"}
      className={
        fullscreen
          ? "fixed inset-0 z-50 flex flex-col bg-canvas text-text-primary"
          : "min-w-0 overflow-hidden rounded-xl border border-border bg-canvas"
      }
    >
      {/* Top Mode & Fullscreen Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3 py-1.5 text-[11px]">
        <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-text-secondary">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" />
          <span className="truncate">{modeLabel}</span>
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Editor mode"
            className="inline-flex items-center rounded-lg border border-border bg-canvas p-0.5"
          >
            {(
              [
                {
                  id: "wysiwyg",
                  label: "WYSIWYG",
                  icon: Eye,
                  hint: "Seamless WYSIWYG (⌘/)",
                },
                {
                  id: "split",
                  label: "Split",
                  icon: Columns2,
                  hint: "Side-by-Side Split Preview (⌘\\)",
                },
                {
                  id: "source",
                  label: "Source",
                  icon: Code2,
                  hint: "Raw Markdown Source (⌘/)",
                },
              ] as const
            ).map(({ id, label, icon: Icon, hint }) => {
              const active = effectiveMode === id;
              const disabled = id === "wysiwyg" && crepeError;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setMode(id)}
                  data-editor-mode={id}
                  aria-pressed={active}
                  title={hint}
                  className={`inline-flex min-h-[38px] items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold transition sm:min-h-[28px] ${
                    active
                      ? "bg-accent text-white shadow-xs"
                      : "text-text-secondary hover:text-text-primary disabled:opacity-40"
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="typora-focus-toggle"
            onClick={() => setFocusMode((v) => !v)}
            aria-pressed={focusMode}
            title="Focus Mode (dim inactive paragraphs)"
            className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition sm:min-h-[28px] ${
              focusMode
                ? "border-accent bg-accent-surface text-accent"
                : "border-border bg-canvas text-text-secondary hover:text-text-primary"
            }`}
          >
            <Focus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Focus</span>
          </button>

          <button
            type="button"
            data-testid="typora-fullscreen-toggle"
            onClick={() => setFullscreen((v) => !v)}
            aria-pressed={fullscreen}
            title="Toggle Fullscreen (⌘⇧F · Esc to exit)"
            className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition sm:min-h-[28px] ${
              fullscreen
                ? "border-accent bg-accent text-white"
                : "border-border bg-canvas text-text-secondary hover:text-text-primary"
            }`}
          >
            {fullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {fullscreen ? "Exit" : "Fullscreen"}
            </span>
          </button>
        </div>
      </div>

      {/* Quick Format Tool Helper Bar */}
      <div
        data-testid="typora-tool-helpers"
        className="flex items-center gap-1 overflow-x-auto border-b border-border bg-surface/60 px-2.5 py-1 text-[11px]"
      >
        {TOOL_HELPERS.map((helper) => {
          const Icon = helper.icon;
          return (
            <button
              key={helper.id}
              type="button"
              data-tool-helper={helper.id}
              onClick={() => applyToolHelper(helper)}
              title={`Insert ${helper.label}`}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md border border-transparent px-2 py-1 font-medium text-text-secondary transition hover:border-border hover:bg-canvas hover:text-accent sm:min-h-[26px]"
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{helper.label}</span>
            </button>
          );
        })}
      </div>

      {/* Editor Body */}
      {effectiveMode === "split" ? (
        <div
          data-testid="typora-split-pane"
          className={`grid min-w-0 grid-cols-1 divide-y divide-border min-[682px]:grid-cols-2 min-[682px]:divide-x min-[682px]:divide-y-0 ${
            fullscreen ? "min-h-0 flex-1" : ""
          }`}
        >
          <div className="min-w-0">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              rows={fullscreen ? 28 : 18}
              aria-label="Markdown source editor"
              placeholder="Write Markdown here… supports GFM tables, Mermaid, LaTeX, callouts, and ```chart blocks."
              className="h-full min-h-[320px] w-full resize-y bg-canvas p-3 font-mono text-xs leading-relaxed text-text-primary outline-none"
            />
          </div>
          <div
            data-testid="typora-split-preview"
            className={`md-prose min-h-[320px] min-w-0 overflow-x-auto overflow-y-auto bg-surface/60 p-4 text-sm text-text-primary ${
              fullscreen ? "h-full" : "max-h-[60vh]"
            }`}
            dangerouslySetInnerHTML={{
              __html:
                previewHtml ||
                '<p class="text-xs text-text-muted">Live preview…</p>',
            }}
          />
        </div>
      ) : effectiveMode === "source" ? (
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={fullscreen ? 28 : 18}
          aria-label="Markdown source editor"
          placeholder="Write Markdown here… supports GFM tables, Mermaid, LaTeX, callouts, and ```chart blocks."
          className={`w-full resize-y bg-canvas p-4 font-mono text-xs leading-relaxed text-text-primary outline-none ${
            fullscreen ? "mx-auto min-h-0 max-w-4xl flex-1" : ""
          }`}
        />
      ) : (
        <div
          ref={hostRef}
          onMouseDown={handleHostMouseDown}
          data-testid="typora-wysiwyg-host"
          className={`typora-wysiwyg-host cursor-text overflow-y-auto overscroll-contain bg-canvas text-sm text-text-primary ${
            focusMode ? "typora-focus-mode" : ""
          } ${
            fullscreen
              ? "mx-auto min-h-0 w-full max-w-4xl flex-1 px-4 py-6"
              : "max-h-[62vh] min-h-[380px]"
          }`}
        />
      )}

      {/* Live Word · Character · Heading · Reading-Time Status Bar */}
      <div
        data-testid="typora-status-bar"
        className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-3 py-1.5 font-mono text-[11px] text-text-muted"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span>{stats.words} words</span>
          <span>·</span>
          <span>{stats.chars} chars</span>
          <span>·</span>
          <span>{stats.headings} headings</span>
          {stats.codeBlocks > 0 && (
            <>
              <span>·</span>
              <span>{stats.codeBlocks} code blocks</span>
            </>
          )}
        </div>
        <span className="font-semibold text-text-secondary">
          ~{stats.readingTimeMin} min read
        </span>
      </div>
    </div>
  );
}
