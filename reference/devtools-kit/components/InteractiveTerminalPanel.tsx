"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  CornerDownLeft,
  Keyboard,
  Loader2,
  Maximize2,
  Minimize2,
  Palette,
  Play,
  Plus,
  Star,
  Terminal,
  Trash2,
  WifiOff,
  WrapText,
  X,
  Zap,
} from "lucide-react";
import {
  BUILTIN_QUICK_COMMANDS,
  DEFAULT_TERMINAL_PREFS,
  TERMINAL_THEMES,
  WORKSPACE_PROJECTS,
  loadCommandHistory,
  loadCustomMacros,
  loadTerminalPrefs,
  normalizeRemoteOutput,
  pushCommandHistory,
  resolveWorkspaceCwd,
  saveCommandHistory,
  saveCustomMacros,
  saveTerminalPrefs,
  stepFontSize,
  type CustomTerminalMacro,
  type QuickCommandCategory,
  type TerminalPrefs,
  type TerminalThemeId,
} from "@/lib/terminal-prefs";

interface TerminalLineEntry {
  id: string;
  promptPath: string;
  command: string;
  output: string;
  ok: boolean;
  durationMs: number;
}

interface InteractiveTerminalPanelProps {
  hostOffline?: boolean;
  projectDir: string;
  onChangeProjectDir: (dir: string) => void;
  availableProjects?: string[];
}

const PREFIX_CHIPS = ["git ", "npm ", "ls ", "cd ", "./"] as const;

function compactPromptPath(projectDir: string, subPath: string): string {
  const proj = projectDir || "dev-hub";
  if (!subPath) return proj;
  const parts = subPath.split("/").filter(Boolean);
  if (parts.length <= 1) return `${proj}/${parts[0]}`;
  return `${proj}/…/${parts[parts.length - 1]}`;
}

function applyLocalCd(currentSubPath: string, targetArg: string): string {
  const arg = targetArg.trim().replace(/^["']|["']$/g, "");
  if (!arg || arg === "~" || arg === "/") return "";
  const parts = currentSubPath ? currentSubPath.split("/").filter(Boolean) : [];
  for (const seg of arg.split(/[\\/]+/)) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      parts.pop();
    } else {
      parts.push(seg);
    }
  }
  return parts.join("/");
}

export function InteractiveTerminalPanel({
  hostOffline = false,
  projectDir,
  onChangeProjectDir,
  availableProjects,
}: InteractiveTerminalPanelProps) {
  const [prefs, setPrefs] = useState<TerminalPrefs>(DEFAULT_TERMINAL_PREFS);
  const [macros, setMacros] = useState<CustomTerminalMacro[]>([]);
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);

  const [category, setCategory] = useState<QuickCommandCategory>("git");
  const [subPath, setSubPath] = useState("");
  const [command, setCommand] = useState("");
  const [running, setRunning] = useState(false);
  const [entries, setEntries] = useState<TerminalLineEntry[]>([]);

  const [showThemePanel, setShowThemePanel] = useState(false);
  const [showQuickBar, setShowQuickBar] = useState(true);
  const [showKbQuickStrip, setShowKbQuickStrip] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [copiedLatest, setCopiedLatest] = useState(false);

  // Mobile soft-keyboard viewport tracking (Termux-style docked view)
  const [inputFocused, setInputFocused] = useState(false);
  const [kbViewport, setKbViewport] = useState<{
    open: boolean;
    height: number;
    offsetTop: number;
  }>({ open: false, height: 0, offsetTop: 0 });

  const [showAddMacro, setShowAddMacro] = useState(false);
  const [macroLabel, setMacroLabel] = useState("");
  const [macroCommand, setMacroCommand] = useState("");

  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPrefs(loadTerminalPrefs());
    setMacros(loadCustomMacros());
    setCmdHistory(loadCommandHistory());
  }, []);

  useEffect(() => {
    setSubPath("");
  }, [projectDir]);

  // Track visualViewport for Android/iOS soft keyboard height
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;

    const updateViewport = () => {
      const isNarrow = window.innerWidth < 1024;
      const heightRatio = vv.height / window.innerHeight;
      const keyboardOpen = isNarrow && heightRatio < 0.8;
      setKbViewport({
        open: keyboardOpen,
        height: Math.round(vv.height),
        offsetTop: Math.round(vv.offsetTop),
      });
    };

    updateViewport();
    vv.addEventListener("resize", updateViewport);
    vv.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);
    return () => {
      vv.removeEventListener("resize", updateViewport);
      vv.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
    };
  }, []);

  const keyboardDocked = kbViewport.open && inputFocused;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [entries, running, keyboardDocked]);

  const updatePrefs = useCallback(
    (updater: (prev: TerminalPrefs) => TerminalPrefs) => {
      setPrefs((prev) => {
        const next = updater(prev);
        saveTerminalPrefs(next);
        return next;
      });
    },
    []
  );

  const projectsList = useMemo(() => {
    const merged = new Set<string>([...WORKSPACE_PROJECTS]);
    if (availableProjects) {
      for (const p of availableProjects) {
        if (p) merged.add(p);
      }
    }
    if (projectDir) merged.add(projectDir);
    return Array.from(merged);
  }, [availableProjects, projectDir]);

  const theme = TERMINAL_THEMES[prefs.theme];
  const displayPrompt = compactPromptPath(projectDir, subPath);

  const runCommand = useCallback(
    async (cmdOverride?: string) => {
      const cmd = (cmdOverride ?? command).trim();
      if (!cmd) return;

      if (cmd === "clear" || cmd === "cls") {
        setEntries([]);
        if (!cmdOverride) setCommand("");
        setHistoryCursor(-1);
        return;
      }

      if (cmd === "cd" || cmd.startsWith("cd ")) {
        const arg = cmd.slice(2).trim();
        const nextSub = applyLocalCd(subPath, arg);
        setSubPath(nextSub);
        const nextPrompt = compactPromptPath(projectDir, nextSub);
        setEntries((prev) => [
          ...prev.slice(-39),
          {
            id: `${Date.now()}-cd`,
            promptPath: displayPrompt,
            command: cmd,
            output: nextPrompt,
            ok: true,
            durationMs: 1,
          },
        ]);
        if (!cmdOverride) setCommand("");
        setCmdHistory((prev) => {
          const next = pushCommandHistory(prev, cmd);
          saveCommandHistory(next);
          return next;
        });
        setHistoryCursor(-1);
        return;
      }

      if (hostOffline) return;

      setRunning(true);
      if (!cmdOverride) setCommand("");
      const startedAt = Date.now();
      const targetCwd = resolveWorkspaceCwd(projectDir, subPath);
      const promptPath = compactPromptPath(projectDir, subPath);

      setCmdHistory((prev) => {
        const next = pushCommandHistory(prev, cmd);
        saveCommandHistory(next);
        return next;
      });
      setHistoryCursor(-1);

      try {
        const res = await fetch("/api/tools/terminal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "exec",
            cwd: targetCwd,
            command: cmd,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          offline?: boolean;
          output?: string;
          steps?: Array<{ cmd: string; stdout?: string; stderr?: string; code?: number }>;
          results?: Array<{ cmd: string; stdout?: string; stderr?: string }>;
          error?: string;
        };

        const durationMs = Date.now() - startedAt;
        const ok = res.ok && !json.offline && json.ok !== false && !json.error;
        const normalized = normalizeRemoteOutput(json);

        setEntries((prev) => [
          ...prev.slice(-39),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            promptPath,
            command: cmd,
            output: normalized,
            ok,
            durationMs,
          },
        ]);
      } catch (err) {
        setEntries((prev) => [
          ...prev.slice(-39),
          {
            id: `${Date.now()}-err`,
            promptPath,
            command: cmd,
            output:
              err instanceof Error
                ? err.message
                : "Network error reaching Host Agent terminal",
            ok: false,
            durationMs: Date.now() - startedAt,
          },
        ]);
      } finally {
        setRunning(false);
        // Only keep keyboard focus when user typed manually; never pop open
        // the mobile keyboard after tapping a 1-tap Quick Command chip.
        if (!cmdOverride) {
          setTimeout(() => inputRef.current?.focus(), 20);
        }
      }
    },
    [command, displayPrompt, hostOffline, projectDir, subPath]
  );

  function handleHistoryStep(dir: "up" | "down") {
    if (cmdHistory.length === 0) return;
    if (dir === "up") {
      const next = Math.min(cmdHistory.length - 1, historyCursor + 1);
      setHistoryCursor(next);
      setCommand(cmdHistory[next] ?? "");
    } else {
      const next = historyCursor - 1;
      if (next < 0) {
        setHistoryCursor(-1);
        setCommand("");
      } else {
        setHistoryCursor(next);
        setCommand(cmdHistory[next] ?? "");
      }
    }
    inputRef.current?.focus();
  }

  function handleTerminalKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      void runCommand();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      handleHistoryStep("up");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      handleHistoryStep("down");
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      setEntries([]);
    }
  }

  function handleAddMacro(e: React.FormEvent) {
    e.preventDefault();
    const label = macroLabel.trim();
    const cmd = macroCommand.trim();
    if (!label || !cmd) return;
    const next: CustomTerminalMacro[] = [
      { id: `macro-${Date.now()}`, label, command: cmd },
      ...macros,
    ];
    setMacros(next);
    saveCustomMacros(next);
    setMacroLabel("");
    setMacroCommand("");
    setShowAddMacro(false);
  }

  function handleDeleteMacro(id: string) {
    const next = macros.filter((m) => m.id !== id);
    setMacros(next);
    saveCustomMacros(next);
  }

  async function copyLastOutput() {
    const last = entries[entries.length - 1];
    if (!last) return;
    try {
      await navigator.clipboard.writeText(last.output);
      setCopiedLatest(true);
      setTimeout(() => setCopiedLatest(false), 1600);
    } catch {
      // ignore
    }
  }

  const visibleBuiltins = useMemo(
    () =>
      category === "custom"
        ? []
        : BUILTIN_QUICK_COMMANDS.filter((c) => c.category === category),
    [category]
  );

  const isOverlayMode = fullscreen || keyboardDocked;

  const terminalWindow = (
    <div
      onClick={() => inputRef.current?.focus()}
      className={`flex min-h-0 flex-col overflow-hidden ${
        keyboardDocked
          ? "fixed inset-x-0 z-50 border-t"
          : fullscreen
            ? "flex-1 rounded-xl border"
            : "rounded-xl border"
      }`}
      style={{
        backgroundColor: theme.bg,
        borderColor: theme.border,
        color: theme.text,
        ...(keyboardDocked
          ? {
              top: `${kbViewport.offsetTop}px`,
              height: `${kbViewport.height}px`,
            }
          : {}),
      }}
    >
      {/* Terminal Window Bar (compact, includes always-accessible font/wrap controls + Done button when keyboard is open) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex shrink-0 items-center justify-between gap-1.5 border-b px-2.5 py-1.5"
        style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <Terminal className="h-3.5 w-3.5 shrink-0" style={{ color: theme.prompt }} />
          <span className="truncate font-mono text-[11px] font-medium" style={{ color: theme.text }}>
            {displayPrompt}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!keyboardDocked && (
            <>
              <div
                className="inline-flex items-center rounded-md border"
                style={{ borderColor: theme.border }}
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  disabled={prefs.fontSize <= 11}
                  onClick={() =>
                    updatePrefs((p) => ({ ...p, fontSize: stepFontSize(p.fontSize, -1) }))
                  }
                  className="inline-flex h-8 w-8 items-center justify-center font-mono text-[11px] font-bold disabled:opacity-35 cursor-pointer"
                  style={{ color: theme.text }}
                  aria-label="Decrease terminal font size"
                  title="Decrease font size (11-16px)"
                >
                  A-
                </button>
                <span
                  className="px-1 font-mono text-[10px] tabular-nums"
                  style={{ color: theme.muted }}
                >
                  {prefs.fontSize}px
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  disabled={prefs.fontSize >= 16}
                  onClick={() =>
                    updatePrefs((p) => ({ ...p, fontSize: stepFontSize(p.fontSize, 1) }))
                  }
                  className="inline-flex h-8 w-8 items-center justify-center font-mono text-[11px] font-bold disabled:opacity-35 cursor-pointer"
                  style={{ color: theme.text }}
                  aria-label="Increase terminal font size"
                  title="Increase font size (11-16px)"
                >
                  A+
                </button>
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  updatePrefs((p) => ({ ...p, wrapLines: !p.wrapLines }))
                }
                className="inline-flex h-8 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: prefs.wrapLines ? theme.prompt : theme.border,
                  color: prefs.wrapLines ? theme.prompt : theme.muted,
                }}
                aria-label="Toggle line wrap"
                aria-pressed={prefs.wrapLines}
                title={prefs.wrapLines ? "Line wrap: ON" : "Line wrap: OFF"}
              >
                <WrapText className="h-3 w-3 shrink-0" />
                <span className="hidden xs:inline sm:inline">Wrap</span>
              </button>
            </>
          )}
          {keyboardDocked && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShowKbQuickStrip((v) => !v)}
              className="inline-flex h-8 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold cursor-pointer"
              style={{
                borderColor: showKbQuickStrip ? theme.prompt : theme.border,
                color: showKbQuickStrip ? theme.prompt : theme.muted,
              }}
              aria-label="Toggle quick commands"
            >
              <Zap className="h-3 w-3" />
              <span>Quick</span>
            </button>
          )}
          {entries.length > 0 && (
            <>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void copyLastOutput()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md cursor-pointer"
                style={{ color: theme.muted }}
                aria-label="Copy last output"
              >
                {copiedLatest ? (
                  <Check className="h-3.5 w-3.5" style={{ color: theme.ok }} />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setEntries([])}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md cursor-pointer"
                style={{ color: theme.muted }}
                aria-label="Clear terminal"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          {keyboardDocked && (
            <button
              type="button"
              onClick={() => {
                setShowKbQuickStrip(false);
                setInputFocused(false);
                inputRef.current?.blur();
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold cursor-pointer"
              style={{ backgroundColor: theme.border, color: theme.text }}
              aria-label="Hide keyboard"
            >
              <Keyboard className="h-3.5 w-3.5" />
              <span>Done</span>
            </button>
          )}
        </div>
      </div>

      {/* Optional 1-Row Quick Command Strip inside Keyboard-Docked View */}
      {keyboardDocked && showKbQuickStrip && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-2.5 py-1.5"
          style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
        >
          {BUILTIN_QUICK_COMMANDS.slice(0, 8).map((item) => (
            <button
              key={item.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              disabled={running || hostOffline}
              onClick={() => void runCommand(item.command)}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border px-2 font-mono text-[11px] font-medium cursor-pointer disabled:opacity-40"
              style={{ borderColor: theme.border, color: theme.text }}
            >
              <Play className="h-2.5 w-2.5" style={{ color: theme.prompt }} />
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Chronological Scrollback + Live Inline Prompt */}
      <div
        className={`overflow-auto font-mono ${
          isOverlayMode ? "flex-1" : "h-[46vh] min-h-[240px]"
        } ${prefs.density === "compact" ? "p-2.5 leading-snug" : "p-3.5 leading-relaxed"}`}
        style={{ fontSize: `${prefs.fontSize}px` }}
      >
        {entries.length === 0 && !running && (
          <div className="mb-2 text-[11px]" style={{ color: theme.muted }}>
            Connected · type a command (`cd`, `clear`, `↑`/`↓`) or tap Quick above.
          </div>
        )}

        <div className="space-y-2">
          {entries.map((entry) => (
            <div key={entry.id}>
              <div className="flex items-baseline gap-1.5">
                <span className="shrink-0 font-semibold" style={{ color: theme.prompt }}>
                  {entry.promptPath} $
                </span>
                <span className="min-w-0 break-all font-medium" style={{ color: theme.text }}>
                  {entry.command}
                </span>
                {!entry.ok && (
                  <span
                    className="ml-auto shrink-0 text-[10px] font-bold"
                    style={{ color: theme.err }}
                  >
                    ERR
                  </span>
                )}
              </div>
              {entry.output && (
                <pre
                  className={`mt-1 font-mono ${
                    prefs.wrapLines
                      ? "whitespace-pre-wrap break-words"
                      : "whitespace-pre overflow-x-auto"
                  }`}
                  style={{ color: entry.ok ? theme.text : theme.err }}
                >
                  {entry.output}
                </pre>
              )}
            </div>
          ))}

          {running && (
            <div className="flex items-center gap-2 py-1" style={{ color: theme.muted }}>
              <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: theme.prompt }} />
              <span>running…</span>
            </div>
          )}
        </div>

        {/* Live Inline Shell Prompt */}
        <div className="mt-2 flex items-center gap-1.5">
          <span className="shrink-0 font-semibold" style={{ color: theme.prompt }}>
            {displayPrompt} $
          </span>
          <input
            ref={inputRef}
            type="search"
            name="terminal_cli_cmd"
            inputMode="text"
            enterKeyHint="send"
            value={command}
            onFocus={() => setInputFocused(true)}
            onBlur={() => {
              // Small delay so touch-bar buttons can keep focus cleanly
              setTimeout(() => {
                if (document.activeElement !== inputRef.current) {
                  setInputFocused(false);
                }
              }, 120);
            }}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={handleTerminalKeyDown}
            disabled={running || hostOffline}
            placeholder={hostOffline ? "host offline" : ""}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            data-lpignore="true"
            data-1p-ignore="true"
            aria-label="Terminal command prompt"
            className="min-h-[36px] min-w-0 flex-1 bg-transparent font-mono text-base outline-none sm:text-inherit [&::-webkit-search-cancel-button]:hidden"
            style={{
              color: theme.text,
              caretColor: theme.prompt,
            }}
          />
        </div>
        <div ref={scrollEndRef} />
      </div>

      {/* Flush Touch Key Strip: Scrollable Keys Left + Pinned Enter Button Right */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex shrink-0 items-center gap-1.5 border-t px-2 py-1.5 ${
          keyboardDocked ? "pb-[calc(6px+env(safe-area-inset-bottom))]" : ""
        }`}
        style={{ backgroundColor: theme.headerBg, borderColor: theme.border }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto snap-x scrollbar-none">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleHistoryStep("up")}
            disabled={cmdHistory.length === 0}
            className="inline-flex h-10 w-10 shrink-0 snap-start items-center justify-center rounded-md border disabled:opacity-35 cursor-pointer sm:h-9 sm:w-9"
            style={{ borderColor: theme.border, color: theme.text }}
            aria-label="Previous command"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleHistoryStep("down")}
            disabled={cmdHistory.length === 0}
            className="inline-flex h-10 w-10 shrink-0 snap-start items-center justify-center rounded-md border disabled:opacity-35 cursor-pointer sm:h-9 sm:w-9"
            style={{ borderColor: theme.border, color: theme.text }}
            aria-label="Next command"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          {PREFIX_CHIPS.map((prefix) => (
            <button
              key={prefix}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setCommand((prev) => (prev ? `${prev}${prefix}` : prefix));
                inputRef.current?.focus();
              }}
              className="inline-flex h-10 shrink-0 snap-start items-center rounded-md border px-2.5 font-mono text-xs cursor-pointer sm:h-9 sm:px-2"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              {prefix.trim()}
            </button>
          ))}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setEntries([]);
              inputRef.current?.focus();
            }}
            className="inline-flex h-10 shrink-0 snap-start items-center rounded-md border px-2.5 font-mono text-xs cursor-pointer sm:h-9 sm:px-2"
            style={{ borderColor: theme.border, color: theme.muted }}
          >
            cls
          </button>
        </div>

        {/* Always-Visible Pinned Enter Button */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          disabled={running || hostOffline || !command.trim()}
          onClick={() => void runCommand()}
          className="inline-flex h-10 shrink-0 items-center gap-1 rounded-md px-3 font-mono text-xs font-bold disabled:opacity-40 cursor-pointer sm:h-9"
          style={{ backgroundColor: theme.prompt, color: theme.bg }}
          aria-label="Run command"
        >
          <CornerDownLeft className="h-3.5 w-3.5" />
          <span>Run</span>
        </button>
      </div>
    </div>
  );

  const shellContent = (
    <div
      className={
        fullscreen
          ? "flex h-full flex-col gap-2.5"
          : "space-y-3 pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-0"
      }
    >
      {/* 1. Compact Toolbar + Collapsible Quick Commands & Theme Adjuster */}
      <div className="rounded-xl border border-border bg-surface p-2.5 sm:p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="jobs-terminal-project" className="sr-only">
              Workspace project
            </label>
            <select
              id="jobs-terminal-project"
              value={projectDir}
              onChange={(e) => onChangeProjectDir(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-border bg-canvas px-3 text-base font-medium text-text-primary sm:min-h-[38px] sm:text-xs"
            >
              {projectsList.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowQuickBar((v) => !v)}
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition cursor-pointer sm:min-h-[38px] ${
              showQuickBar
                ? "border-accent bg-accent-surface text-accent"
                : "border-border bg-canvas text-text-secondary"
            }`}
          >
            <Play className="h-3.5 w-3.5 shrink-0" />
            <span>Quick</span>
          </button>

          <button
            type="button"
            onClick={() => setShowThemePanel((v) => !v)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition cursor-pointer sm:min-h-[38px] ${
              showThemePanel
                ? "border-accent bg-accent-surface text-accent"
                : "border-border bg-canvas text-text-secondary hover:text-text-primary"
            }`}
            aria-label="Adjust terminal theme and font"
          >
            <Palette className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{theme.shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-canvas text-text-secondary hover:text-text-primary cursor-pointer sm:min-h-[38px] sm:min-w-[38px]"
            aria-label={fullscreen ? "Exit fullscreen terminal" : "Expand fullscreen terminal"}
          >
            {fullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Collapsible Mobile Theme & Readability Adjuster */}
        {showThemePanel && (
          <div className="space-y-2.5 rounded-xl border border-border bg-canvas p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                Terminal Theme &amp; Readability
              </span>
              <button
                type="button"
                onClick={() => setShowThemePanel(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:text-text-primary cursor-pointer"
                aria-label="Close theme panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {(Object.keys(TERMINAL_THEMES) as TerminalThemeId[]).map((id) => {
                const t = TERMINAL_THEMES[id];
                const active = prefs.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updatePrefs((p) => ({ ...p, theme: id }))}
                    className={`flex min-h-[44px] items-center gap-2 rounded-lg border px-2.5 text-left text-xs font-medium transition cursor-pointer ${
                      active
                        ? "border-accent ring-1 ring-accent"
                        : "border-border hover:border-border-strong"
                    }`}
                    style={{ backgroundColor: t.bg, color: t.text }}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border"
                      style={{ backgroundColor: t.prompt, borderColor: t.border }}
                    />
                    <span className="truncate">{t.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-border bg-surface">
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs((p) => ({ ...p, fontSize: stepFontSize(p.fontSize, -1) }))
                  }
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-xs font-bold text-text-primary cursor-pointer"
                  aria-label="Decrease font size"
                >
                  A-
                </button>
                <span className="px-2 font-mono text-xs tabular-nums text-text-secondary">
                  {prefs.fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs((p) => ({ ...p, fontSize: stepFontSize(p.fontSize, 1) }))
                  }
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-xs font-bold text-text-primary cursor-pointer"
                  aria-label="Increase font size"
                >
                  A+
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  updatePrefs((p) => ({ ...p, wrapLines: !p.wrapLines }))
                }
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
                  prefs.wrapLines
                    ? "border-accent bg-accent-surface text-accent"
                    : "border-border bg-surface text-text-secondary"
                }`}
              >
                <WrapText className="h-3.5 w-3.5" />
                Wrap {prefs.wrapLines ? "ON" : "OFF"}
              </button>

              <button
                type="button"
                onClick={() =>
                  updatePrefs((p) => ({
                    ...p,
                    density: p.density === "compact" ? "comfortable" : "compact",
                  }))
                }
                className="inline-flex min-h-[44px] items-center rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
              >
                {prefs.density === "compact" ? "Compact" : "Comfortable"}
              </button>
            </div>
          </div>
        )}

        {/* Categorized 1-Tap Quick Commands */}
        {showQuickBar && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 overflow-x-auto snap-x scrollbar-none pb-0.5">
              {(
                [
                  { id: "git", label: "Git" },
                  { id: "build", label: "Build & Test" },
                  { id: "system", label: "System" },
                  { id: "custom", label: `Custom (${macros.length})` },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold transition cursor-pointer ${
                    category === cat.id
                      ? "bg-accent text-white"
                      : "border border-border bg-canvas text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {cat.id === "custom" && <Star className="h-3 w-3" />}
                  {cat.label}
                </button>
              ))}
            </div>

            {category !== "custom" ? (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
                {visibleBuiltins.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={running || hostOffline}
                    onClick={() => void runCommand(item.command)}
                    className="flex min-h-[44px] items-center justify-between gap-1.5 rounded-lg border border-border bg-canvas px-2.5 text-left font-mono text-xs font-medium text-text-primary transition hover:border-accent active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                    title={item.command}
                  >
                    <span className="truncate">{item.label}</span>
                    <Play className="h-3 w-3 shrink-0 text-text-muted" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {macros.map((m) => (
                    <div
                      key={m.id}
                      className="flex min-h-[44px] items-center overflow-hidden rounded-lg border border-border bg-canvas"
                    >
                      <button
                        type="button"
                        disabled={running || hostOffline}
                        onClick={() => void runCommand(m.command)}
                        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 px-2.5 text-left font-mono text-xs font-medium text-text-primary hover:text-accent disabled:opacity-50 cursor-pointer"
                        title={m.command}
                      >
                        <Play className="h-3 w-3 shrink-0 text-accent" />
                        <span className="truncate">{m.label}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMacro(m.id)}
                        className="inline-flex min-h-[44px] min-w-[36px] items-center justify-center border-l border-border text-text-muted hover:text-danger cursor-pointer"
                        aria-label={`Delete macro ${m.label}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowAddMacro((v) => !v)}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-strong bg-canvas px-2.5 text-xs font-semibold text-text-secondary hover:border-accent hover:text-accent cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Macro
                  </button>
                </div>

                {showAddMacro && (
                  <form
                    onSubmit={handleAddMacro}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-canvas p-2.5 sm:grid-cols-3"
                  >
                    <input
                      value={macroLabel}
                      onChange={(e) => setMacroLabel(e.target.value)}
                      placeholder="Label (e.g. Deploy Check)"
                      className="min-h-[44px] rounded-lg border border-border bg-surface px-3 text-base text-text-primary sm:min-h-[36px] sm:text-xs"
                    />
                    <input
                      value={macroCommand}
                      onChange={(e) => setMacroCommand(e.target.value)}
                      placeholder="Command (e.g. git log -n 5)"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="min-h-[44px] rounded-lg border border-border bg-surface px-3 font-mono text-base text-text-primary sm:min-h-[36px] sm:text-xs"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:opacity-90 cursor-pointer sm:min-h-[36px]"
                    >
                      Save Macro
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Host Offline Banner */}
      {hostOffline && (
        <div className="flex items-center gap-2 rounded-xl border border-warn/40 bg-warn-surface/40 px-3 py-2.5 text-xs text-warn">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            Host Agent (:3200) is offline — start DevTools Studio to execute remote commands.
          </span>
        </div>
      )}

      {/* 2. Normal Interactive Terminal Surface */}
      {terminalWindow}
    </div>
  );

  if (fullscreen && !keyboardDocked) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-canvas p-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
        {shellContent}
      </div>
    );
  }

  return shellContent;
}
