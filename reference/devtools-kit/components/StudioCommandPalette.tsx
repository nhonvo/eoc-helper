"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Container,
  Cpu,
  Download,
  FileCode2,
  FolderGit2,
  KeyRound,
  Keyboard,
  LayoutDashboard,
  ListChecks,
  Network,
  Play,
  Plug,
  Search,
  Sparkles,
  Terminal,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { useFocusTrap } from "@/hooks/useFocusTrap";

interface PaletteApp {
  name: string;
  project: string;
  port: number | null;
  running: boolean;
}

interface PaletteItem {
  id: string;
  category: "Route" | "App" | "Action";
  label: string;
  sublabel?: string;
  keywords: string;
  onSelect: () => void;
}

interface StudioCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenShortcuts?: () => void;
}

export function StudioCommandPalette({
  open,
  onClose,
  onOpenShortcuts,
}: StudioCommandPaletteProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [apps, setApps] = useState<PaletteApp[]>([]);

  useFocusTrap(dialogRef, open, onClose);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 10);
    let active = true;
    fetch("/api/tools/apps")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { apps?: PaletteApp[] } | null) => {
        if (active && Array.isArray(data?.apps)) {
          setApps(data.apps);
        }
      })
      .catch(() => {
        // Ignore offline/auth errors
      });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const routes: PaletteItem[] = [
      {
        id: "route-home",
        category: "Route",
        label: "Overview (Fleet Pulse & Pinned Projects)",
        sublabel: "/",
        keywords: "home overview dashboard cockpit pinned",
        onSelect: () => router.push("/"),
      },
      {
        id: "route-projects",
        category: "Route",
        label: "Projects — Apps & Repos",
        sublabel: "/projects",
        keywords: "projects apps repos runtime start stop tunnel",
        onSelect: () => router.push("/projects"),
      },
      {
        id: "route-queue",
        category: "Route",
        label: "Spec Queue",
        sublabel: "/projects?tab=queue",
        keywords: "spec queue stories tasks roadmap projects",
        onSelect: () => router.push("/projects?tab=queue"),
      },
      {
        id: "route-tests",
        category: "Route",
        label: "Tests & QA",
        sublabel: "/projects?tab=tests",
        keywords: "tests qa vitest playwright coverage metrics projects",
        onSelect: () => router.push("/projects?tab=tests"),
      },
      {
        id: "route-env",
        category: "Route",
        label: "Env & Secrets",
        sublabel: "/projects?tab=env",
        keywords: "env secrets dotenv keys variables projects",
        onSelect: () => router.push("/projects?tab=env"),
      },
      {
        id: "route-terminal",
        category: "Route",
        label: "Command — Terminal & Remote",
        sublabel: "/command?tab=terminal",
        keywords: "command terminal console remote ssh termux vibecode presets shell git bundle",
        onSelect: () => router.push("/command?tab=terminal"),
      },
      {
        id: "route-remote",
        category: "Route",
        label: "Remote SSH & Termux Presets",
        sublabel: "/command?tab=terminal&mode=remote",
        keywords: "remote ssh termux vibecode mobile presets command",
        onSelect: () => router.push("/command?tab=terminal&mode=remote"),
      },
      {
        id: "route-ports",
        category: "Route",
        label: "Ports Manager & Tunnels",
        sublabel: "/command?tab=ports",
        keywords: "ports tcp listening kill conflict tunnels cloudflare command",
        onSelect: () => router.push("/command?tab=ports"),
      },
      {
        id: "route-ram",
        category: "Route",
        label: "RAM & Processes",
        sublabel: "/command?tab=processes",
        keywords: "ram memory processes cpu top orphans command",
        onSelect: () => router.push("/command?tab=processes"),
      },
      {
        id: "route-docker",
        category: "Route",
        label: "Docker Containers & Logs",
        sublabel: "/command?tab=docker",
        keywords: "docker containers logs postgres redis mongo query command",
        onSelect: () => router.push("/command?tab=docker"),
      },
      {
        id: "route-ai",
        category: "Route",
        label: "Workspace (Skills, MCP, Configs & Quota, Activity)",
        sublabel: "/ai",
        keywords: "workspace ai skills mcp configs quota activity",
        onSelect: () => router.push("/ai"),
      },
      {
        id: "route-skills",
        category: "Route",
        label: "Skills Store",
        sublabel: "/ai?tab=skills",
        keywords: "skills yaml agent-kit install workspace ai",
        onSelect: () => router.push("/ai?tab=skills"),
      },
      {
        id: "route-mcp",
        category: "Route",
        label: "MCP Servers",
        sublabel: "/ai?tab=mcp",
        keywords: "mcp servers tools model context protocol workspace",
        onSelect: () => router.push("/ai?tab=mcp"),
      },
      {
        id: "route-configs",
        category: "Route",
        label: "Configs & Gemini Quota",
        sublabel: "/ai?tab=configs",
        keywords: "configs settings json markdown quota gemini flash pro workspace",
        onSelect: () => router.push("/ai?tab=configs"),
      },
      {
        id: "route-activity",
        category: "Route",
        label: "Activity Log & Backup",
        sublabel: "/ai?tab=activity",
        keywords: "activity audit log backup export import apps.json workspace",
        onSelect: () => router.push("/ai?tab=activity"),
      },
    ];

    const actions: PaletteItem[] = [
      {
        id: "action-export",
        category: "Action",
        label: "Export apps.json Backup",
        sublabel: "GET /api/tools/backup",
        keywords: "export download backup json apps",
        onSelect: () => {
          window.location.href = "/api/tools/backup";
        },
      },
      {
        id: "action-shortcuts",
        category: "Action",
        label: "Show Keyboard Shortcuts",
        sublabel: "Press ?",
        keywords: "shortcuts help keys hotkeys",
        onSelect: () => {
          onClose();
          onOpenShortcuts?.();
        },
      },
    ];

    const appItems: PaletteItem[] = apps.map((app) => ({
      id: `app-${app.name}`,
      category: "App",
      label: app.project || app.name,
      sublabel: `${app.name}${app.port ? ` · :${app.port}` : ""}${app.running ? " · Running" : ""}`,
      keywords: `${app.name} ${app.project} ${app.port ?? ""} ${app.running ? "running" : "stopped"}`,
      onSelect: () => router.push(`/apps/${encodeURIComponent(app.name)}`),
    }));

    return [...routes, ...appItems, ...actions];
  }, [apps, router, onClose, onOpenShortcuts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 12);
    return items
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.sublabel ?? "").toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      const target = filtered[activeIndex];
      onClose();
      target.onSelect();
    }
  }

  function renderIcon(item: PaletteItem) {
    if (item.id === "route-home") return <LayoutDashboard className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-projects") return <FolderGit2 className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-queue") return <ListChecks className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-env") return <KeyRound className="h-4 w-4 text-text-muted" />;
    if (item.category === "App") return <Play className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-ports") return <Network className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-ram") return <Cpu className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-tests") return <Zap className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-skills") return <Wand2 className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-mcp") return <Plug className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-configs") return <FileCode2 className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-terminal" || item.id === "route-remote") return <Terminal className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-docker") return <Container className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-ai") return <Sparkles className="h-4 w-4 text-text-muted" />;
    if (item.id === "route-activity") return <Activity className="h-4 w-4 text-text-muted" />;
    if (item.id === "action-export") return <Download className="h-4 w-4 text-text-muted" />;
    return <Keyboard className="h-4 w-4 text-text-muted" />;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-3 pt-[10vh] backdrop-blur-xs sm:p-4 sm:pt-[14vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={handleKeyDown}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-text-muted" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps, ports, routes, or actions..."
            className="min-h-[36px] min-w-0 flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-muted"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-surface-subtle hover:text-text-primary cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-text-muted">
              No matching apps, routes, or actions.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onClose();
                    item.onSelect();
                  }}
                  className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                    selected
                      ? "bg-accent-surface text-accent"
                      : "text-text-primary hover:bg-surface-subtle"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {renderIcon(item)}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium">{item.label}</div>
                      {item.sublabel && (
                        <div className="truncate font-mono text-[11px] text-text-muted">
                          {item.sublabel}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-canvas px-3.5 py-2 text-[11px] text-text-muted">
          <span>↑↓ Navigate · ↵ Open</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
}
