"use client";

import { useEffect, useState } from "react";
import { Moon, Palette, Sun } from "lucide-react";
import {
  SITE_CONFIG,
  THEME_PRESETS,
  type ThemePresetId,
} from "@/config/site.config";

const VALID_PRESET_IDS = new Set<ThemePresetId>(THEME_PRESETS.map((t) => t.id));

function normalizePresetId(value: string | null | undefined): ThemePresetId {
  if (value && VALID_PRESET_IDS.has(value as ThemePresetId)) {
    return value as ThemePresetId;
  }
  return SITE_CONFIG.theme.defaultPreset;
}

export function getThemeMetaColor(preset: ThemePresetId, dark: boolean): string {
  const meta = THEME_PRESETS.find((t) => t.id === preset) ?? THEME_PRESETS[0];
  return dark ? meta.swatchDark : meta.swatchLight;
}

function syncMetaThemeColor(preset: ThemePresetId, dark: boolean): void {
  if (typeof document === "undefined") return;
  const color = getThemeMetaColor(preset, dark);
  let metaEl = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!metaEl) {
    metaEl = document.createElement("meta");
    metaEl.name = "theme-color";
    document.head.appendChild(metaEl);
  }
  metaEl.setAttribute("content", color);
}

export function applyTheme(
  preset: ThemePresetId,
  dark: boolean,
  options?: { persist?: boolean; dispatch?: boolean }
) {
  if (typeof document === "undefined") return;
  const normPreset = normalizePresetId(preset);
  document.documentElement.setAttribute("data-theme", normPreset);
  document.documentElement.classList.toggle("dark", dark);
  syncMetaThemeColor(normPreset, dark);
  if (options?.persist !== false) {
    try {
      localStorage.setItem("nhonvo_blog_theme_preset", normPreset);
      localStorage.setItem("nhonvo_blog_theme", dark ? "dark" : "light");
    } catch {}
  }
  if (options?.dispatch !== false) {
    window.dispatchEvent(
      new CustomEvent("nhonvo-theme-change", {
        detail: { preset: normPreset, dark },
      })
    );
  }
}

export function ThemePicker({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState<ThemePresetId>(SITE_CONFIG.theme.defaultPreset);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const syncFromDom = () => {
      const curPreset = normalizePresetId(
        document.documentElement.getAttribute("data-theme")
      );
      const curDark = document.documentElement.classList.contains("dark");
      setPreset(curPreset);
      setDark(curDark);
      syncMetaThemeColor(curPreset, curDark);
    };

    syncFromDom();

    const onThemeEvent = (e: Event) => {
      const detail = (
        e as CustomEvent<{ preset?: string; dark?: boolean }>
      ).detail;
      if (detail) {
        const nextPreset = normalizePresetId(
          detail.preset ?? document.documentElement.getAttribute("data-theme")
        );
        const nextDark =
          typeof detail.dark === "boolean"
            ? detail.dark
            : document.documentElement.classList.contains("dark");
        setPreset(nextPreset);
        setDark(nextDark);
        syncMetaThemeColor(nextPreset, nextDark);
      } else {
        syncFromDom();
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (
        e.key !== null &&
        e.key !== "nhonvo_blog_theme_preset" &&
        e.key !== "nhonvo_blog_theme" &&
        e.key !== "nhonvo_workspace_v3"
      ) {
        return;
      }
      try {
        let nextPreset = normalizePresetId(
          localStorage.getItem("nhonvo_blog_theme_preset")
        );
        const storedMode = localStorage.getItem("nhonvo_blog_theme");
        let nextDark =
          storedMode === "dark"
            ? true
            : storedMode === "light"
              ? false
              : document.documentElement.classList.contains("dark");

        if (e.key === "nhonvo_workspace_v3" && e.newValue) {
          const parsed = JSON.parse(e.newValue) as {
            themePreset?: string;
            darkMode?: boolean | null;
          };
          if (parsed.themePreset && VALID_PRESET_IDS.has(parsed.themePreset as ThemePresetId)) {
            nextPreset = parsed.themePreset as ThemePresetId;
          }
          if (typeof parsed.darkMode === "boolean") {
            nextDark = parsed.darkMode;
          }
        }

        applyTheme(nextPreset, nextDark, { persist: false, dispatch: true });
        setPreset(nextPreset);
        setDark(nextDark);
      } catch {}
    };

    window.addEventListener("nhonvo-theme-change", onThemeEvent);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("nhonvo-theme-change", onThemeEvent);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function toggleDark() {
    const next = !dark;
    setDark(next);
    applyTheme(preset, next);
  }

  function selectPreset(id: ThemePresetId) {
    setPreset(id);
    applyTheme(id, dark);
    setOpen(false);
  }

  return (
    <div className="relative flex items-center gap-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Choose theme preset"
        title="Theme Presets (Finance, Claude, GitHub, Linux, Paper/OLED)"
        className={`inline-flex items-center justify-center rounded-lg border border-border bg-canvas text-text-secondary transition hover:bg-surface-subtle hover:text-text-primary ${
          compact ? "h-9 w-9" : "h-11 w-11 lg:h-8 lg:w-8"
        }`}
      >
        <Palette className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={toggleDark}
        aria-label="Toggle dark mode"
        title={dark ? "Switch to Light Mode" : "Switch to Dark Mode"}
        className={`inline-flex items-center justify-center rounded-lg border border-border bg-canvas text-text-secondary transition hover:bg-surface-subtle hover:text-text-primary ${
          compact ? "h-9 w-9" : "h-11 w-11 lg:h-8 lg:w-8"
        }`}
      >
        {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute top-full right-0 z-50 mt-2 w-60 rounded-xl border border-border bg-surface p-2 shadow-xl">
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
              Theme Presets (Light &amp; Dark)
            </div>
            <div className="mt-1 space-y-0.5">
              {THEME_PRESETS.map((t) => {
                const active = preset === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectPreset(t.id)}
                    className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs transition ${
                      active
                        ? "bg-accent-surface font-semibold text-accent"
                        : "text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{t.label}</div>
                      <div className="truncate text-[10px] text-text-muted">
                        {t.description}
                      </div>
                    </div>
                    <span className="flex shrink-0 items-center gap-1">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-border"
                        style={{ background: dark ? t.swatchDark : t.swatchLight }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ background: dark ? t.accentDark : t.accentLight }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
