"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  Copy,
  Download,
  Expand,
  Hand,
  Highlighter,
  History,
  Image as ImageIcon,
  Link2,
  List,
  Maximize2,
  MessageSquareQuote,
  Minimize2,
  Minus,
  Network,
  PenSquare,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Scan,
  Share2,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  WrapText,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { getAdminSessionCached } from "@/lib/auth-client";
import type { NoteBacklink, NoteDetail } from "@/types/blog";
import { formatNoteDisplayTitle } from "@/lib/note-display";
import type { NoteReactionType } from "@/lib/comments";
import {
  getCachedDoc,
  saveDocToCache,
  togglePinCachedDoc,
} from "@/lib/doc-cache";
import {
  computeActiveTocHeadingId,
  computeFoldedChildMask,
  findHeadingsToUnfoldForTargetIndex,
} from "@/lib/reader-fold";
import {
  findConsecutiveCodeTabRuns,
  normalizeCodeTabLanguage,
} from "@/lib/code-tabs";
import {
  addNoteHighlight,
  loadWorkspaceStateV3,
  patchWorkspaceStateV3,
  removeNoteHighlight,
  subscribeWorkspaceState,
  touchNoteWorkspaceState,
  type NoteHighlight,
} from "@/lib/workspace-state";
import { extractCheatsheetHtml } from "@/lib/cheatsheet";
import { parseQuizBlockPayload } from "@/lib/quiz-parser";
import {
  cleanFootnoteText,
  clampPopoverLeft,
  footnoteTargetId,
  formatTimeLeft,
} from "@/lib/footnote-preview";
import {
  type DiagramTransform,
  computeFitTransform,
  computeWheelZoomTransform,
  computeZoomStep,
  copyMermaidSvgAsPng,
  downloadMermaidSvgAsPng,
  extractSvgDimensions,
  sanitizeMermaidDiagramSource,
} from "@/lib/mermaid-export";
import {
  type ChecklistItemDescriptor,
  computeChecklistStats,
  computeTaskItemId,
  normalizeTaskText,
} from "@/lib/checklist";
import { useOverlayFocusTrap } from "@/lib/use-focus-trap";
import { BlogShell } from "./BlogShell";

const NoteCommentsSection = dynamic(
  () => import("./NoteCommentsSection").then((m) => m.NoteCommentsSection),
  { ssr: false }
);

const RevisionDiffModal = dynamic(
  () => import("./RevisionDiffModal").then((m) => m.RevisionDiffModal),
  { ssr: false }
);

function decodeBase64Utf8(b64: string): string {
  const binary = window.atob(b64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8").decode(bytes);
}

function getActiveThemeBgHex(): string {
  if (typeof window === "undefined") return "#FAFAFA";
  const cs = getComputedStyle(document.documentElement);
  const isDark = document.documentElement.classList.contains("dark");
  const raw = cs.getPropertyValue("--canvas").trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(raw) ? raw : isDark ? "#0B0D11" : "#FAFAFA";
}

const MemoizedProseBody = memo(function MemoizedProseBody({
  html,
  proseRef,
}: {
  html: string;
  proseRef: React.RefObject<HTMLDivElement | null>;
}) {
  const markup = useMemo(() => ({ __html: html }), [html]);
  return (
    <div
      ref={proseRef}
      className="md-prose rounded-xl border border-border bg-surface p-4 sm:p-6"
      dangerouslySetInnerHTML={markup}
    />
  );
});

function syncProseFoldDom(root: HTMLElement): void {
  const children = Array.from(root.children) as HTMLElement[];
  const descriptors = children.map((el) => ({
    tagName: el.tagName,
    folded: el.getAttribute("data-folded") === "true",
  }));
  const mask = computeFoldedChildMask(descriptors);

  children.forEach((el, idx) => {
    el.classList.toggle("md-section-collapsed", Boolean(mask[idx]));
    if (el.tagName === "H2" || el.tagName === "H3") {
      const isFolded = el.getAttribute("data-folded") === "true";
      const btn = el.querySelector<HTMLButtonElement>(".md-heading-fold-btn");
      if (btn) {
        btn.setAttribute("aria-expanded", isFolded ? "false" : "true");
      }
    }
  });
}

export function NoteReaderClient({
  slug,
  initialNote,
}: {
  slug: string;
  initialNote: NoteDetail | null;
}) {
  const [note, setNote] = useState<NoteDetail | null>(initialNote);
  const [isAdmin, setIsAdmin] = useState(false);
  const [savedOffline, setSavedOffline] = useState(false);
  const [wrapCode, setWrapCode] = useState(false);
  const [fontScale, setFontScale] = useState<number>(1);
  const [zenMode, setZenMode] = useState(false);
  const [showProps, setShowProps] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [zoomSvg, setZoomSvg] = useState<string | null>(null);
  const [diagramTransform, setDiagramTransform] = useState<DiagramTransform>({
    zoom: 1,
    tx: 0,
    ty: 0,
  });
  const [panMode, setPanMode] = useState(true);
  const [isPanning, setIsPanning] = useState(false);
  const [diagramCopyStatus, setDiagramCopyStatus] = useState<
    "copied" | "downloaded" | null
  >(null);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [themeTick, setThemeTick] = useState(0);
  const [allFolded, setAllFolded] = useState(false);
  const [checklistItems, setChecklistItems] = useState<ChecklistItemDescriptor[]>([]);
  const [checklistOverrides, setChecklistOverrides] = useState<Record<string, boolean>>({});
  const [activeHeadingId, setActiveHeadingId] = useState<string>(
    initialNote?.headings[0]?.id ?? ""
  );
  // T048: Text-selection quote popover, reactions, series outline & comments quote bridge
  const [selectionPopover, setSelectionPopover] = useState<{
    text: string;
    left: number;
    top: number;
  } | null>(null);
  const [copiedSelectionQuote, setCopiedSelectionQuote] = useState(false);
  const [quotedText, setQuotedText] = useState<string | null>(null);
  const [reactions, setReactions] = useState<{
    like: number;
    insightful: number;
    fire: number;
    viewerReactions: NoteReactionType[];
    dbEnabled: boolean;
  }>({ like: 0, insightful: 0, fire: 0, viewerReactions: [], dbEnabled: true });
  const [reactionBusy, setReactionBusy] = useState<NoteReactionType | null>(null);
  const [seriesOutlineOpen, setSeriesOutlineOpen] = useState(false);
  const [completedSlugs, setCompletedSlugs] = useState<Set<string>>(() => new Set());
  // T057: Contextual backlink hover popover (desktop) & tap preview sheet (mobile)
  const [hoveredBacklink, setHoveredBacklink] = useState<{
    backlink: NoteBacklink;
    left: number;
    top: number;
  } | null>(null);
  const [previewBacklink, setPreviewBacklink] = useState<NoteBacklink | null>(null);
  // T072: Revision Diff Scrubber modal (lazy-loaded 0 KB until opened)
  const [historyOpen, setHistoryOpen] = useState(false);
  // T074: Bimodal Prose | Cheat-Sheet mode & private inline highlights
  const [readerMode, setReaderMode] = useState<"prose" | "cheatsheet">("prose");
  const [highlights, setHighlights] = useState<NoteHighlight[]>([]);
  const [savedHighlightToast, setSavedHighlightToast] = useState(false);
  const proseRef = useRef<HTMLDivElement | null>(null);
  const tocListRef = useRef<HTMLUListElement | null>(null);
  const shareModalRef = useRef<HTMLDivElement | null>(null);
  const mermaidModalRef = useRef<HTMLDivElement | null>(null);
  const lightboxModalRef = useRef<HTMLDivElement | null>(null);
  const backlinkModalRef = useRef<HTMLDivElement | null>(null);
  const diagramViewportRef = useRef<HTMLDivElement | null>(null);

  const closeShareModal = useCallback(() => setShareOpen(false), []);
  const closeMermaidModal = useCallback(() => setZoomSvg(null), []);
  const closeLightboxModal = useCallback(() => setLightboxImg(null), []);
  const closeBacklinkModal = useCallback(() => setPreviewBacklink(null), []);

  useOverlayFocusTrap(shareOpen, shareModalRef, closeShareModal);
  useOverlayFocusTrap(Boolean(zoomSvg), mermaidModalRef, closeMermaidModal);
  useOverlayFocusTrap(Boolean(lightboxImg), lightboxModalRef, closeLightboxModal);
  useOverlayFocusTrap(Boolean(previewBacklink), backlinkModalRef, closeBacklinkModal);

  const checklistStats = useMemo(
    () => computeChecklistStats(checklistItems, checklistOverrides),
    [checklistItems, checklistOverrides]
  );

  const cheatsheetHtml = useMemo(() => {
    if (readerMode !== "cheatsheet" || !note?.html) return "";
    return extractCheatsheetHtml(note.html);
  }, [readerMode, note?.html]);

  const effectiveBodyHtml =
    readerMode === "cheatsheet" && cheatsheetHtml ? cheatsheetHtml : note?.html ?? "";

  useEffect(() => {
    const syncHighlights = () => {
      const ws = loadWorkspaceStateV3();
      setHighlights(ws.highlights?.[slug] ?? []);
    };
    syncHighlights();
    return subscribeWorkspaceState((next) => {
      setHighlights(next.highlights?.[slug] ?? []);
    });
  }, [slug]);

  const handleSaveHighlight = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const updated = patchWorkspaceStateV3((prev) =>
        addNoteHighlight(prev, slug, clean)
      );
      setHighlights(updated.highlights?.[slug] ?? []);
      setSavedHighlightToast(true);
      setTimeout(() => {
        setSavedHighlightToast(false);
        setSelectionPopover(null);
      }, 900);
    },
    [slug]
  );

  const handleRemoveHighlight = useCallback(
    (highlightId: string) => {
      const updated = patchWorkspaceStateV3((prev) =>
        removeNoteHighlight(prev, slug, highlightId)
      );
      setHighlights(updated.highlights?.[slug] ?? []);
    },
    [slug]
  );
  const diagramDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origTx: number;
    origTy: number;
  } | null>(null);

  const persistFoldedHeadings = useCallback(
    (root: HTMLElement) => {
      const foldedIds = Array.from(
        root.querySelectorAll<HTMLElement>(
          ':scope > h2[data-folded="true"], :scope > h3[data-folded="true"]'
        )
      )
        .map((el) => el.id.trim())
        .filter(Boolean);
      patchWorkspaceStateV3((prev) =>
        touchNoteWorkspaceState(prev, slug, { foldedHeadings: foldedIds })
      );
    },
    [slug]
  );

  const setAllSectionsAndCalloutsFolded = useCallback(
    (folded: boolean) => {
      setAllFolded(folded);
      const root = proseRef.current;
      if (!root) return;

      for (const h of Array.from(
        root.querySelectorAll<HTMLElement>(":scope > h2, :scope > h3")
      )) {
        h.setAttribute("data-folded", folded ? "true" : "false");
      }
      syncProseFoldDom(root);
      persistFoldedHeadings(root);

      for (const det of Array.from(
        root.querySelectorAll<HTMLDetailsElement>("details.callout")
      )) {
        det.open = !folded;
      }
      for (const body of Array.from(
        root.querySelectorAll<HTMLElement>("div.callout > .callout-body")
      )) {
        body.classList.toggle("md-section-collapsed", folded);
      }
    },
    [persistFoldedHeadings]
  );

  const expandSectionForAnchor = useCallback((rawId: string) => {
    const cleanId = rawId.replace(/^#/, "").trim();
    if (!cleanId) return;
    const root = proseRef.current;
    if (!root) return;

    const targetEl = document.getElementById(cleanId);
    if (!targetEl || !root.contains(targetEl)) return;

    const enclosingDetails = targetEl.closest("details.callout");
    if (enclosingDetails instanceof HTMLDetailsElement) {
      enclosingDetails.open = true;
    }

    const children = Array.from(root.children) as HTMLElement[];
    let topLevelChild: HTMLElement | null = targetEl;
    while (topLevelChild && topLevelChild.parentElement !== root) {
      topLevelChild = topLevelChild.parentElement;
    }
    const targetIdx = topLevelChild ? children.indexOf(topLevelChild) : -1;
    if (targetIdx >= 0) {
      const toUnfold = findHeadingsToUnfoldForTargetIndex(children, targetIdx);
      for (const idx of toUnfold) {
        children[idx]?.setAttribute("data-folded", "false");
      }
      syncProseFoldDom(root);
    }
  }, []);

  useEffect(() => {
    void getAdminSessionCached().then((admin) => {
      setIsAdmin(admin);
    });

    // Record privacy-first page view (best-effort)
    void fetch("/api/analytics/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
    }).catch(() => {});

    // T048: Fetch note reactions
    fetch(`/api/reactions?slug=${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          d: {
            like?: number;
            insightful?: number;
            fire?: number;
            viewerReactions?: NoteReactionType[];
            dbEnabled?: boolean;
          } | null
        ) => {
          if (!d) return;
          setReactions({
            like: Number(d.like ?? 0),
            insightful: Number(d.insightful ?? 0),
            fire: Number(d.fire ?? 0),
            viewerReactions: Array.isArray(d.viewerReactions) ? d.viewerReactions : [],
            dbEnabled: d.dbEnabled !== false,
          });
        }
      )
      .catch(() => {});

    // T048: Snapshot completed series notes from nhonvo_workspace_v3
    const wsNotes = loadWorkspaceStateV3().notes;
    const done = new Set<string>();
    for (const [noteKey, entry] of Object.entries(wsNotes)) {
      if (entry.completed || entry.scrollPct >= 85) {
        done.add(noteKey);
      }
    }
    setCompletedSlugs(done);
  }, [slug]);

  const handleToggleReaction = useCallback(
    async (reaction: NoteReactionType) => {
      if (reactionBusy) return;
      const already = reactions.viewerReactions.includes(reaction);
      // Optimistic update
      setReactions((prev) => ({
        ...prev,
        [reaction]: Math.max(0, prev[reaction] + (already ? -1 : 1)),
        viewerReactions: already
          ? prev.viewerReactions.filter((r) => r !== reaction)
          : [...prev.viewerReactions, reaction],
      }));

      if (!reactions.dbEnabled) return;
      setReactionBusy(reaction);
      try {
        const res = await fetch("/api/reactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, reaction }),
        });
        if (res.ok) {
          const d = (await res.json()) as {
            like?: number;
            insightful?: number;
            fire?: number;
            viewerReactions?: NoteReactionType[];
            dbEnabled?: boolean;
          };
          setReactions({
            like: Number(d.like ?? 0),
            insightful: Number(d.insightful ?? 0),
            fire: Number(d.fire ?? 0),
            viewerReactions: Array.isArray(d.viewerReactions) ? d.viewerReactions : [],
            dbEnabled: d.dbEnabled !== false,
          });
        }
      } catch {
        // Keep optimistic state on transient error
      } finally {
        setReactionBusy(null);
      }
    },
    [reactionBusy, reactions.dbEnabled, reactions.viewerReactions, slug]
  );

  // T048: Text-selection quote popover inside .md-prose
  useEffect(() => {
    const root = proseRef.current;
    if (!root || !note?.html) return;

    const updateSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelectionPopover(null);
        return;
      }
      const range = sel.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) {
        setSelectionPopover(null);
        return;
      }
      const text = sel.toString().replace(/\s+/g, " ").trim();
      if (text.length < 6 || text.length > 600) {
        setSelectionPopover(null);
        return;
      }
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSelectionPopover(null);
        return;
      }
      const left = clampPopoverLeft(rect.left + rect.width / 2, 232, window.innerWidth);
      const top = rect.top > 56 ? rect.top - 48 : Math.min(window.innerHeight - 56, rect.bottom + 8);
      setCopiedSelectionQuote(false);
      setSelectionPopover({ text, left, top });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectionPopover(null);
    };
    const onScroll = () => setSelectionPopover(null);

    document.addEventListener("mouseup", updateSelection);
    document.addEventListener("touchend", updateSelection);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mouseup", updateSelection);
      document.removeEventListener("touchend", updateSelection);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll);
    };
  }, [note?.html]);

  useEffect(() => {
    const ws = loadWorkspaceStateV3();
    setFontScale(ws.fontScale);
    setWrapCode(ws.wrapCode);

    if (initialNote) {
      setNote(initialNote);
      setAllFolded(false);
      setActiveHeadingId(initialNote.headings[0]?.id ?? "");
      const existingCached = getCachedDoc(slug);
      setSavedOffline(Boolean(existingCached?.pinned));
      const persistCache = () => {
        const saved = saveDocToCache(initialNote, true);
        if (saved) setSavedOffline(Boolean(saved.pinned));
      };
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void })
          .requestIdleCallback(persistCache, { timeout: 1500 });
      } else {
        setTimeout(persistCache, 150);
      }
    } else {
      const offline = getCachedDoc(slug);
      if (offline) {
        setAllFolded(false);
        setActiveHeadingId(offline.headings[0]?.id ?? "");
        setNote({
          ...offline,
          relPath: "",
          status: "evergreen",
          draft: false,
          publish: true,
          createdAt: offline.updatedAt,
          wordCount: 0,
          excerpt: offline.description,
          wikilinks: [],
          rawMarkdown: "",
        });
        setSavedOffline(offline.pinned);
      }
    }
  }, [slug, initialNote]);

  const handleToggleSave = useCallback(() => {
    if (!note) return;
    if (!getCachedDoc(note.slug)) saveDocToCache(note, false);
    setSavedOffline(togglePinCachedDoc(note.slug));
  }, [note]);

  // Listen to Save event, Zen shortcut (Z), and theme changes
  useEffect(() => {
    const onSave = () => handleToggleSave();
    const onTheme = () => setThemeTick((t) => t + 1);
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "z") {
        setZenMode((v) => !v);
      }
    };
    window.addEventListener("nhonvo-toggle-save", onSave);
    window.addEventListener("nhonvo-theme-change", onTheme);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("nhonvo-toggle-save", onSave);
      window.removeEventListener("nhonvo-theme-change", onTheme);
      window.removeEventListener("keydown", onKey);
    };
  }, [handleToggleSave]);

  function adjustFont(delta: number) {
    setFontScale((prev) => {
      const next = Math.round(Math.min(1.5, Math.max(0.8, prev + delta)) * 100) / 100;
      const root = proseRef.current;
      if (root) {
        const sizeVal = `${(0.95 * next).toFixed(3)}rem`;
        root.style.setProperty("--reader-font-size", sizeVal);
        root.style.fontSize = sizeVal;
      }
      patchWorkspaceStateV3((ws) => ({ ...ws, fontScale: next }));
      return next;
    });
  }

  // Scroll progress + Scroll Resume Memory (debounced 400ms + pagehide flush)
  useEffect(() => {
    const savedPct = loadWorkspaceStateV3().notes[slug]?.scrollPct ?? 0;
    if (savedPct > 10 && savedPct < 95) {
      setTimeout(() => {
        const h = document.documentElement;
        const target = Math.round(((h.scrollHeight - h.clientHeight) * savedPct) / 100);
        if (target > 100) window.scrollTo({ top: target, behavior: "instant" as ScrollBehavior });
      }, 120);
    }

    let latestPct = savedPct;
    let dirty = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const flushScroll = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (!dirty) return;
      dirty = false;
      patchWorkspaceStateV3((prev) =>
        touchNoteWorkspaceState(prev, slug, { scrollPct: latestPct })
      );
    };

    function onScroll() {
      const h = document.documentElement;
      const total = h.scrollHeight - h.clientHeight;
      const pct = total > 0 ? Math.min(100, Math.round((h.scrollTop / total) * 100)) : 0;
      setProgress(pct);
      setShowTopBtn(h.scrollTop > 480);
      latestPct = pct;
      dirty = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(flushScroll, 400);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", flushScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", flushScroll);
      flushScroll();
    };
  }, [slug]);

  // Native Share + QR Code Handoff
  async function handleShare() {
    const url = window.location.href;
    if (typeof navigator !== "undefined" && navigator.share && note) {
      try {
        await navigator.share({ title: note.title, text: note.description, url });
        return;
      } catch {
        // Fallback to Share Popover
      }
    }
    setShareOpen(true);
    if (!qrSvg) {
      try {
        const QRCode = (await import("qrcode")).default;
        const svg = await QRCode.toString(url, { type: "svg", margin: 1, width: 140 });
        setQrSvg(svg);
      } catch {}
    }
  }

  // TTS Audio Read-Aloud
  function handleToggleTts() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = proseRef.current?.innerText?.slice(0, 6000) ?? "";
    if (!text) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = loadWorkspaceStateV3().ttsRate;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
  }

  // T033: Inline [^1] footnote hover/tap preview popover (viewport-clamped, XSS-safe via textContent)
  useEffect(() => {
    const root = proseRef.current;
    if (!root || !note?.html) return;

    let pop: HTMLDivElement | null = null;
    let openedByHover = false;
    const hide = () => {
      pop?.remove();
      pop = null;
      openedByHover = false;
    };

    const show = (ref: HTMLAnchorElement, viaHover = false) => {
      const id = footnoteTargetId(ref.getAttribute("href"));
      if (!id) return;
      const li = document.getElementById(id);
      if (!li) return;
      hide();
      openedByHover = viaHover;

      const el = document.createElement("div");
      el.setAttribute("role", "tooltip");
      el.setAttribute("data-testid", "footnote-popover");
      el.dataset.forId = id;
      el.className =
        "fixed z-[70] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 text-xs leading-relaxed text-[var(--text-primary)] shadow-xl";
      el.style.width = "min(320px, calc(100vw - 24px))";

      const body = document.createElement("div");
      body.textContent = cleanFootnoteText(li.textContent ?? "");
      el.appendChild(body);

      const jump = document.createElement("a");
      jump.href = `#${id}`;
      jump.textContent = "Jump to source ↓";
      jump.className = "mt-2 inline-block font-semibold text-[var(--accent)]";
      jump.addEventListener("click", () => hide());
      el.appendChild(jump);

      document.body.appendChild(el);
      const r = ref.getBoundingClientRect();
      const w = el.offsetWidth;
      el.style.left = `${clampPopoverLeft(r.left + r.width / 2, w, window.innerWidth)}px`;
      const below = r.bottom + 8;
      const fitsBelow = below + el.offsetHeight < window.innerHeight - 8;
      el.style.top = `${fitsBelow ? below : Math.max(8, r.top - el.offsetHeight - 8)}px`;
      pop = el;
    };

    const refOf = (t: EventTarget | null) =>
      (t as HTMLElement | null)?.closest?.<HTMLAnchorElement>("a[data-footnote-ref]") ?? null;

    const onClick = (e: MouseEvent) => {
      const ref = refOf(e.target);
      if (ref && root.contains(ref)) {
        e.preventDefault();
        if (pop && pop.dataset.forId === footnoteTargetId(ref.getAttribute("href"))) {
          if (openedByHover) {
            openedByHover = false; // pin hover-opened popover on click
          } else {
            hide();
          }
        } else {
          show(ref, false);
        }
      } else if (pop && !pop.contains(e.target as Node)) {
        hide();
      }
    };
    const onOver = (e: MouseEvent) => {
      const ref = refOf(e.target);
      if (ref && window.matchMedia("(hover: hover)").matches) show(ref, true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };

    root.addEventListener("mouseover", onOver);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      root.removeEventListener("mouseover", onOver);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", hide);
      hide();
    };
  }, [note?.html]);

  // Pro Code Blocks, Image Lightbox, Theme-Synced Mermaid, and Inline SVG Charts
  useEffect(() => {
    const root = proseRef.current;
    if (!root || !note?.html) return;

    // 1. Progressive Obsidian-style Foldable H2/H3 Sections
    const persistedFolded = new Set(
      loadWorkspaceStateV3().notes[slug]?.foldedHeadings ?? []
    );
    const foldableHeadings = Array.from(
      root.querySelectorAll<HTMLElement>(":scope > h2, :scope > h3")
    );
    for (const heading of foldableHeadings) {
      if (heading.querySelector(".md-heading-fold-btn")) continue;
      const headingLabel = (heading.textContent || "section").trim();
      heading.classList.add("md-foldable-heading");
      const shouldStartFolded = Boolean(
        heading.id && persistedFolded.has(heading.id)
      );
      if (!heading.hasAttribute("data-folded")) {
        heading.setAttribute("data-folded", shouldStartFolded ? "true" : "false");
      }

      const contentSpan = document.createElement("span");
      contentSpan.className = "md-heading-content min-w-0 flex-1";
      while (heading.firstChild) {
        contentSpan.appendChild(heading.firstChild);
      }

      const foldBtn = document.createElement("button");
      foldBtn.type = "button";
      foldBtn.className = "md-heading-fold-btn";
      foldBtn.setAttribute("data-fold-heading", "true");
      foldBtn.setAttribute("aria-expanded", shouldStartFolded ? "false" : "true");
      foldBtn.setAttribute("aria-label", `Toggle section ${headingLabel}`);
      foldBtn.title = "Fold / unfold section";
      foldBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>';
      foldBtn.onclick = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const nextFolded = heading.getAttribute("data-folded") !== "true";
        heading.setAttribute("data-folded", nextFolded ? "true" : "false");
        syncProseFoldDom(root);
        persistFoldedHeadings(root);
      };

      heading.appendChild(foldBtn);
      heading.appendChild(contentSpan);

      // T048: Heading # copy-link button on H2/H3
      if (heading.id && !heading.querySelector(".md-heading-copy-btn")) {
        const anchorBtn = document.createElement("button");
        anchorBtn.type = "button";
        anchorBtn.className =
          "md-heading-copy-btn ml-1.5 inline-flex h-6 shrink-0 items-center justify-center rounded px-1.5 font-mono text-xs text-text-muted opacity-55 transition hover:bg-surface-subtle hover:text-accent hover:opacity-100";
        anchorBtn.setAttribute("data-testid", "heading-copy-link-btn");
        anchorBtn.setAttribute("aria-label", `Copy link to ${headingLabel}`);
        anchorBtn.title = "Copy section link";
        anchorBtn.textContent = "#";
        anchorBtn.onclick = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const url = `${window.location.origin}/notes/${slug}#${encodeURIComponent(heading.id)}`;
          void navigator.clipboard?.writeText(url);
          anchorBtn.textContent = "Copied";
          anchorBtn.classList.add("text-accent", "opacity-100");
          setTimeout(() => {
            anchorBtn.textContent = "#";
            anchorBtn.classList.remove("text-accent", "opacity-100");
          }, 1400);
        };
        heading.appendChild(anchorBtn);
      }
    }
    syncProseFoldDom(root);

    if (typeof window !== "undefined" && window.location.hash.length > 1) {
      const hashId = decodeURIComponent(window.location.hash.slice(1));
      expandSectionForAnchor(hashId);
      setActiveHeadingId(hashId);
    }

    // 2. Pro Code Blocks + Consecutive Multi-Language Code Tabs
    const pres = Array.from(root.querySelectorAll("pre"));
    for (const pre of pres) {
      if (pre.parentElement?.classList.contains("code-block-shell")) continue;
      const codeEl = pre.querySelector("code");
      const langClass = Array.from(codeEl?.classList ?? []).find((c) =>
        c.startsWith("language-")
      );
      const rawLang =
        (langClass
          ? langClass.replace("language-", "")
          : pre.getAttribute("data-language")) || "code";
      const normLang = normalizeCodeTabLanguage(rawLang);

      const shell = document.createElement("div");
      shell.className = "code-block-shell";
      shell.setAttribute("data-lang", normLang.key);
      shell.setAttribute("data-lang-label", normLang.label);
      shell.setAttribute("data-lang-tabbable", normLang.tabbable ? "1" : "0");

      const header = document.createElement("div");
      header.className = "code-block-header";
      const badge = document.createElement("span");
      badge.textContent = normLang.label;

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className =
        "rounded-md border border-border-strong bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-text-primary hover:bg-surface";
      copyBtn.textContent = "Copy";
      copyBtn.onclick = () => {
        const text = codeEl?.textContent ?? pre.textContent ?? "";
        void navigator.clipboard.writeText(text);
        copyBtn.textContent = "Copied!";
        setTimeout(() => {
          copyBtn.textContent = "Copy";
        }, 1400);
      };

      header.appendChild(badge);
      header.appendChild(copyBtn);
      pre.parentNode?.insertBefore(shell, pre);
      shell.appendChild(header);
      shell.appendChild(pre);
    }

    // Group >= 2 consecutive distinct-language .code-block-shell siblings into .code-tabs-group
    const rootChildren = Array.from(root.children) as HTMLElement[];
    const siblingMeta = rootChildren.map((el) => ({
      isCodeShell:
        el.classList.contains("code-block-shell") &&
        !el.parentElement?.classList.contains("code-tabs-group"),
      langKey: el.getAttribute("data-lang") || "code",
      tabbable: el.getAttribute("data-lang-tabbable") === "1",
    }));
    const tabRuns = findConsecutiveCodeTabRuns(siblingMeta);

    const preferredLang = loadWorkspaceStateV3().preferredCodeLang;

    const syncAllCodeTabGroups = (targetLangKey: string) => {
      for (const grp of Array.from(
        root.querySelectorAll<HTMLElement>(".code-tabs-group")
      )) {
        const matchingBtn = grp.querySelector<HTMLButtonElement>(
          `.code-tab-btn[data-code-tab="${CSS.escape(targetLangKey)}"]`
        );
        if (!matchingBtn) continue;
        for (const btn of Array.from(
          grp.querySelectorAll<HTMLButtonElement>(".code-tab-btn")
        )) {
          const active = btn === matchingBtn;
          btn.setAttribute("aria-selected", active ? "true" : "false");
        }
        for (const panel of Array.from(
          grp.querySelectorAll<HTMLElement>(":scope > .code-block-shell")
        )) {
          const active = panel.getAttribute("data-lang") === targetLangKey;
          panel.style.display = active ? "" : "none";
        }
        grp.setAttribute("data-active-lang", targetLangKey);
      }
    };

    for (const [startIdx, endIdx] of tabRuns) {
      const shells = rootChildren.slice(startIdx, endIdx);
      if (shells.length < 2) continue;

      const group = document.createElement("div");
      group.className = "code-tabs-group";
      group.setAttribute("data-testid", "code-tabs-group");

      const headerBar = document.createElement("div");
      headerBar.className = "code-tabs-header";

      const tabList = document.createElement("div");
      tabList.className = "code-tabs-list";
      tabList.setAttribute("role", "tablist");
      tabList.setAttribute("aria-label", "Code language tabs");

      const initialShell =
        shells.find((s) => s.getAttribute("data-lang") === preferredLang) ||
        shells[0];
      const initialLang = initialShell.getAttribute("data-lang") || "";
      group.setAttribute("data-active-lang", initialLang);

      shells.forEach((shell) => {
        const langKey = shell.getAttribute("data-lang") || "code";
        const langLabel =
          shell.getAttribute("data-lang-label") || langKey.toUpperCase();
        const isInitial = langKey === initialLang;

        const tabBtn = document.createElement("button");
        tabBtn.type = "button";
        tabBtn.className = "code-tab-btn";
        tabBtn.setAttribute("role", "tab");
        tabBtn.setAttribute("data-code-tab", langKey);
        tabBtn.setAttribute("aria-selected", isInitial ? "true" : "false");
        tabBtn.textContent = langLabel;
        tabBtn.onclick = () => {
          patchWorkspaceStateV3((ws) => ({ ...ws, preferredCodeLang: langKey }));
          syncAllCodeTabGroups(langKey);
        };
        tabList.appendChild(tabBtn);

        shell.style.display = isInitial ? "" : "none";
      });

      const tabCopyBtn = document.createElement("button");
      tabCopyBtn.type = "button";
      tabCopyBtn.className =
        "shrink-0 rounded-md border border-border-strong bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-text-primary hover:bg-surface";
      tabCopyBtn.textContent = "Copy";
      tabCopyBtn.onclick = () => {
        const activeLang = group.getAttribute("data-active-lang") || "";
        const activeShell =
          Array.from(
            group.querySelectorAll<HTMLElement>(":scope > .code-block-shell")
          ).find((s) => s.getAttribute("data-lang") === activeLang) ||
          shells[0];
        const codeNode = activeShell?.querySelector("code, pre");
        void navigator.clipboard.writeText(codeNode?.textContent ?? "");
        tabCopyBtn.textContent = "Copied!";
        setTimeout(() => {
          tabCopyBtn.textContent = "Copy";
        }, 1400);
      };

      headerBar.appendChild(tabList);
      headerBar.appendChild(tabCopyBtn);
      shells[0].parentNode?.insertBefore(group, shells[0]);
      group.appendChild(headerBar);
      for (const shell of shells) {
        group.appendChild(shell);
      }
    }
    syncProseFoldDom(root);

    // 3. Interactive Self-Check Quiz Cards (```quiz JSON or Obsidian checklist)
    const quizEls = Array.from(
      root.querySelectorAll<HTMLElement>(".inline-quiz-block[data-quiz]")
    );
    for (const quizEl of quizEls) {
      if (quizEl.getAttribute("data-quiz-hydrated") === "true") continue;
      const b64 = quizEl.getAttribute("data-quiz");
      if (!b64) continue;

      let rawText = "";
      try {
        rawText = decodeURIComponent(escape(window.atob(b64)));
      } catch {
        try {
          rawText = window.atob(b64);
        } catch {}
      }

      const payload = parseQuizBlockPayload(rawText);
      quizEl.setAttribute("data-quiz-hydrated", "true");
      quizEl.innerHTML = "";

      if (!payload) {
        const fallback = document.createElement("div");
        fallback.className = "text-xs text-text-muted";
        fallback.textContent = "Quiz block requires a question and at least 2 options.";
        quizEl.appendChild(fallback);
        continue;
      }

      const card = document.createElement("div");
      card.className = "quiz-card";
      card.setAttribute("data-testid", "inline-quiz-card");

      const headerRow = document.createElement("div");
      headerRow.className = "quiz-card-header";

      const badge = document.createElement("span");
      badge.className = "quiz-badge";
      badge.textContent = "SELF-CHECK QUIZ";

      const statusSpan = document.createElement("span");
      statusSpan.className = "font-mono text-[11px] font-semibold text-text-muted";
      statusSpan.setAttribute("data-quiz-status", "idle");
      statusSpan.textContent = "Select an answer";

      headerRow.appendChild(badge);
      headerRow.appendChild(statusSpan);

      const questionEl = document.createElement("div");
      questionEl.className = "quiz-question";
      questionEl.textContent = payload.question;

      const optionsWrap = document.createElement("div");
      optionsWrap.className = "quiz-options";
      optionsWrap.setAttribute("role", "group");
      optionsWrap.setAttribute("aria-label", payload.question);

      const explanationEl = document.createElement("div");
      explanationEl.className = "quiz-explanation";
      explanationEl.setAttribute("data-quiz-explanation", "true");
      explanationEl.style.display = "none";
      if (payload.explanation) {
        explanationEl.textContent = payload.explanation;
      }

      const footerRow = document.createElement("div");
      footerRow.className = "mt-2.5 flex justify-end";
      footerRow.style.display = "none";

      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.setAttribute("data-quiz-reset", "true");
      resetBtn.className =
        "inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-text-secondary hover:border-accent hover:text-accent lg:min-h-[32px]";
      resetBtn.textContent = "Try Again";

      const optionButtons: HTMLButtonElement[] = [];

      payload.options.forEach((optText, optIdx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quiz-option-btn";
        btn.setAttribute("data-quiz-option", String(optIdx));

        const keyBadge = document.createElement("span");
        keyBadge.className = "quiz-option-key";
        keyBadge.textContent = String.fromCharCode(65 + (optIdx % 26));

        const labelSpan = document.createElement("span");
        labelSpan.className = "min-w-0 flex-1 break-words";
        labelSpan.textContent = optText;

        btn.appendChild(keyBadge);
        btn.appendChild(labelSpan);

        btn.onclick = () => {
          optionButtons.forEach((b, idx) => {
            b.classList.remove("is-correct", "is-wrong");
            if (idx === payload.answerIndex) {
              b.classList.add("is-correct");
            } else if (idx === optIdx) {
              b.classList.add("is-wrong");
            }
          });

          const correct = optIdx === payload.answerIndex;
          statusSpan.setAttribute(
            "data-quiz-status",
            correct ? "correct" : "wrong"
          );
          statusSpan.className = correct
            ? "font-mono text-[11px] font-bold text-ok"
            : "font-mono text-[11px] font-bold text-warn";
          statusSpan.textContent = correct
            ? "✓ Correct!"
            : "Not quite — check the answer below";

          if (payload.explanation) {
            explanationEl.style.display = "";
          }
          footerRow.style.display = "";
        };

        optionButtons.push(btn);
        optionsWrap.appendChild(btn);
      });

      resetBtn.onclick = () => {
        for (const b of optionButtons) {
          b.classList.remove("is-correct", "is-wrong");
        }
        statusSpan.setAttribute("data-quiz-status", "idle");
        statusSpan.className =
          "font-mono text-[11px] font-semibold text-text-muted";
        statusSpan.textContent = "Select an answer";
        explanationEl.style.display = "none";
        footerRow.style.display = "none";
      };

      footerRow.appendChild(resetBtn);
      card.appendChild(headerRow);
      card.appendChild(questionEl);
      card.appendChild(optionsWrap);
      if (payload.explanation) {
        card.appendChild(explanationEl);
      }
      card.appendChild(footerRow);
      quizEl.appendChild(card);
    }

    // 2. Image Lightbox
    for (const img of Array.from(root.querySelectorAll("img"))) {
      img.style.cursor = "zoom-in";
      img.onclick = () => setLightboxImg(img.src);
    }

    // 3. Inline SVG Bar Charts (```chart JSON)
    const chartEls = Array.from(root.querySelectorAll<HTMLElement>(".inline-chart-block[data-chart]"));
    for (const el of chartEls) {
      const b64 = el.getAttribute("data-chart");
      if (!b64) continue;
      try {
        const cfg = JSON.parse(decodeURIComponent(escape(window.atob(b64)))) as {
          title?: string;
          labels?: string[];
          values?: number[];
        };
        const labels = cfg.labels ?? [];
        const values = cfg.values ?? [];
        const max = Math.max(1, ...values);
        const bars = labels
          .map((lbl, idx) => {
            const v = values[idx] ?? 0;
            const pct = Math.round((v / max) * 100);
            return `<div class="space-y-1"><div class="flex justify-between text-xs"><span class="font-medium">${lbl}</span><span class="font-mono">${v}</span></div><div class="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div class="h-full rounded-full bg-[var(--accent)]" style="width:${pct}%"></div></div></div>`;
          })
          .join("");
        el.innerHTML = `<div class="rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-4 text-left space-y-2.5">${cfg.title ? `<div class="text-xs font-bold">${cfg.title}</div>` : ""}${bars}</div>`;
      } catch {
        el.innerHTML = `<div class="text-xs text-text-muted">Invalid chart JSON</div>`;
      }
    }
  }, [expandSectionForAnchor, note?.html, persistFoldedHeadings, slug]);

  // Keep fontScale & wrapCode synced on .md-prose without re-rendering dangerouslySetInnerHTML
  useEffect(() => {
    const root = proseRef.current;
    if (!root) return;
    const sizeVal = `${(0.95 * fontScale).toFixed(3)}rem`;
    root.style.setProperty("--reader-font-size", sizeVal);
    root.style.fontSize = sizeVal;
    root.classList.toggle("wrap-code", wrapCode);
  }, [fontScale, wrapCode, note?.html]);

  // T046: Hydrate interactive GFM checklists inside .md-prose (preserves MemoizedProseBody Mermaid isolation)
  useEffect(() => {
    const root = proseRef.current;
    if (!root || !note?.html) {
      setChecklistItems([]);
      setChecklistOverrides({});
      return;
    }

    const storedOverrides = {
      ...(loadWorkspaceStateV3().notes[slug]?.checklist ?? {}),
    };
    const taskLis = Array.from(
      root.querySelectorAll<HTMLLIElement>("li.task-list-item")
    ).filter((li) => !li.closest(".inline-quiz-block"));

    if (taskLis.length === 0) {
      setChecklistItems([]);
      setChecklistOverrides(storedOverrides);
      return;
    }

    const descriptors: ChecklistItemDescriptor[] = [];
    const fallbackOcc = new Map<string, number>();
    const cleanups: Array<() => void> = [];

    for (const li of taskLis) {
      const checkbox = li.querySelector<HTMLInputElement>(
        ':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]'
      );
      if (!checkbox) continue;

      let taskId = li.getAttribute("data-task-id")?.trim() || "";
      if (!taskId) {
        const plainText = (li.textContent || "").trim();
        const occKey = `root::${normalizeTaskText(plainText)}`;
        const occ = fallbackOcc.get(occKey) ?? 0;
        fallbackOcc.set(occKey, occ + 1);
        taskId = computeTaskItemId("root", plainText, occ);
        li.setAttribute("data-task-id", taskId);
      }

      const defaultAttr = li.getAttribute("data-task-default");
      const defaultChecked =
        defaultAttr !== null ? defaultAttr === "1" : Boolean(checkbox.defaultChecked);
      if (defaultAttr === null) {
        li.setAttribute("data-task-default", defaultChecked ? "1" : "0");
      }

      descriptors.push({ id: taskId, defaultChecked });

      const initialChecked = Object.prototype.hasOwnProperty.call(
        storedOverrides,
        taskId
      )
        ? Boolean(storedOverrides[taskId])
        : defaultChecked;

      checkbox.disabled = false;
      checkbox.removeAttribute("disabled");
      checkbox.checked = initialChecked;
      li.classList.toggle("is-task-checked", initialChecked);

      const onChange = () => {
        const nextChecked = checkbox.checked;
        li.classList.toggle("is-task-checked", nextChecked);
        setChecklistOverrides((prev) => {
          const next = { ...prev };
          if (nextChecked === defaultChecked) {
            delete next[taskId];
          } else {
            next[taskId] = nextChecked;
          }
          patchWorkspaceStateV3((ws) =>
            touchNoteWorkspaceState(ws, slug, { checklist: next })
          );
          return next;
        });
      };

      checkbox.addEventListener("change", onChange);
      cleanups.push(() => checkbox.removeEventListener("change", onChange));
    }

    setChecklistItems(descriptors);
    setChecklistOverrides(storedOverrides);

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, [note?.html, slug]);

  const handleResetChecklist = useCallback(() => {
    const root = proseRef.current;
    if (root) {
      const taskLis = Array.from(
        root.querySelectorAll<HTMLLIElement>("li.task-list-item")
      ).filter((li) => !li.closest(".inline-quiz-block"));
      for (const li of taskLis) {
        const checkbox = li.querySelector<HTMLInputElement>(
          ':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]'
        );
        if (!checkbox) continue;
        const defaultChecked = li.getAttribute("data-task-default") === "1";
        checkbox.checked = defaultChecked;
        li.classList.toggle("is-task-checked", defaultChecked);
      }
    }
    setChecklistOverrides({});
    patchWorkspaceStateV3((ws) =>
      touchNoteWorkspaceState(ws, slug, { checklist: {} })
    );
  }, [slug]);

  // 4. Dedicated Theme-Synced Mermaid SVG Renderer (T067: IntersectionObserver lazy-load ~472KB off critical path)
  useEffect(() => {
    const root = proseRef.current;
    if (!root || !note?.html) return;
    const mermaidEls = Array.from(
      root.querySelectorAll<HTMLElement>(".mermaid-diagram[data-mermaid]")
    );
    if (mermaidEls.length === 0) return;

    let cancelled = false;
    let started = false;

    const runMermaidRender = () => {
      if (started || cancelled) return;
      started = true;
      void (async () => {
        try {
          const mermaidMod = await import("mermaid");
        const mermaid = mermaidMod.default ?? mermaidMod;
        if (cancelled) return;
        const cs = getComputedStyle(document.documentElement);
        const isDark = document.documentElement.classList.contains("dark");
        const safeHex = (v: string, fallback: string) =>
          v && v.startsWith("#") ? v : fallback;
        mermaid.initialize({
          startOnLoad: false,
          theme: isDark ? "dark" : "default",
          securityLevel: "loose",
          themeVariables: {
            darkMode: isDark,
            background: safeHex(cs.getPropertyValue("--canvas").trim(), isDark ? "#0B0D11" : "#FAFAFA"),
            primaryColor: safeHex(cs.getPropertyValue("--accent-surface").trim(), isDark ? "#1E293B" : "#EEF2FF"),
            primaryBorderColor: safeHex(cs.getPropertyValue("--accent").trim(), "#4F46E5"),
            primaryTextColor: safeHex(cs.getPropertyValue("--text-primary").trim(), isDark ? "#F3F4F6" : "#111827"),
            lineColor: safeHex(cs.getPropertyValue("--text-muted").trim(), "#6B7280"),
            fontFamily: "Inter, system-ui, sans-serif",
          },
        });

        for (let i = 0; i < mermaidEls.length; i++) {
          if (cancelled) return;
          const el = mermaidEls[i];
          if (!el.isConnected) continue;
          const b64 = el.getAttribute("data-mermaid");
          if (!b64) continue;
          try {
            const code = decodeBase64Utf8(b64);
            const renderId = `mmd-${Date.now()}-${i}`;
            let svg: string;
            try {
              ({ svg } = await mermaid.render(renderId, code));
            } catch (firstErr) {
              const sanitized = sanitizeMermaidDiagramSource(code);
              if (sanitized !== code) {
                ({ svg } = await mermaid.render(
                  `${renderId}-sanitized`,
                  sanitized
                ));
              } else {
                throw firstErr;
              }
            }
            if (cancelled || !el.isConnected) return;
            el.innerHTML = svg;

            const toolbar = document.createElement("div");
            toolbar.className =
              "mermaid-inline-toolbar mt-2.5 flex flex-wrap items-center justify-center gap-2";

            const expandBtn = document.createElement("button");
            expandBtn.type = "button";
            expandBtn.setAttribute("data-testid", "mermaid-expand-btn");
            expandBtn.className =
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[11px] font-semibold text-text-secondary transition hover:border-accent hover:text-accent sm:min-h-[36px]";
            expandBtn.textContent = "Expand Diagram";
            expandBtn.onclick = () => {
              setPanMode(true);
              setDiagramCopyStatus(null);
              setDiagramTransform({ zoom: 1, tx: 0, ty: 0 });
              setZoomSvg(svg);
            };

            const copyImgBtn = document.createElement("button");
            copyImgBtn.type = "button";
            copyImgBtn.setAttribute("data-testid", "mermaid-inline-copy-btn");
            copyImgBtn.className =
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[11px] font-semibold text-text-secondary transition hover:border-accent hover:text-accent sm:min-h-[36px]";
            copyImgBtn.textContent = "Copy Image";
            copyImgBtn.onclick = () => {
              copyImgBtn.disabled = true;
              void copyMermaidSvgAsPng(svg, getActiveThemeBgHex())
                .then((res) => {
                  copyImgBtn.textContent =
                    res === "copied" ? "Copied PNG!" : "Saved PNG";
                  setTimeout(() => {
                    copyImgBtn.textContent = "Copy Image";
                    copyImgBtn.disabled = false;
                  }, 1800);
                })
                .catch(() => {
                  copyImgBtn.textContent = "Copy Image";
                  copyImgBtn.disabled = false;
                });
            };

            toolbar.appendChild(expandBtn);
            toolbar.appendChild(copyImgBtn);
            el.appendChild(toolbar);
          } catch (err) {
            if (cancelled || !el.isConnected) return;
            const reason = err instanceof Error ? err.message : "Syntax error";
            el.innerHTML = `<pre class="text-left text-xs text-text-muted">Diagram syntax preview unavailable: ${reason.replace(/</g, "&lt;")}</pre>`;
          }
        }
      } catch (err) {
        if (cancelled) return;
        const reason = err instanceof Error ? err.message : "Mermaid load failed";
        for (const el of mermaidEls) {
          if (!el.isConnected) continue;
          el.innerHTML = `<pre class="text-left text-xs text-text-muted">Mermaid renderer unavailable: ${reason.replace(/</g, "&lt;")}</pre>`;
        }
      }
      })();
    };

    if (typeof IntersectionObserver === "undefined") {
      runMermaidRender();
      return () => {
        cancelled = true;
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          runMermaidRender();
        }
      },
      { rootMargin: "300px 0px" }
    );
    for (const el of mermaidEls) observer.observe(el);

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [note?.html, themeTick]);

  const zoomSvgDims = useMemo(
    () => (zoomSvg ? extractSvgDimensions(zoomSvg) : null),
    [zoomSvg]
  );

  const zoomSvgMarkup = useMemo(
    () => (zoomSvg ? { __html: zoomSvg } : undefined),
    [zoomSvg]
  );

  const fitDiagramToViewport = useCallback(() => {
    const vp = diagramViewportRef.current;
    if (!vp || !zoomSvgDims) {
      setDiagramTransform({ zoom: 1, tx: 0, ty: 0 });
      return;
    }
    setDiagramTransform(
      computeFitTransform(
        zoomSvgDims.width,
        zoomSvgDims.height,
        vp.clientWidth,
        vp.clientHeight,
        32
      )
    );
  }, [zoomSvgDims]);

  const resetDiagramTo100 = useCallback(() => {
    const vp = diagramViewportRef.current;
    if (!vp || !zoomSvgDims) {
      setDiagramTransform({ zoom: 1, tx: 0, ty: 0 });
      return;
    }
    setDiagramTransform({
      zoom: 1,
      tx: Math.round((vp.clientWidth - zoomSvgDims.width) / 2),
      ty: Math.round((vp.clientHeight - zoomSvgDims.height) / 2),
    });
  }, [zoomSvgDims]);

  const stepDiagramZoom = useCallback((direction: "in" | "out") => {
    const vp = diagramViewportRef.current;
    setDiagramTransform((prev) => {
      const nextZoom = computeZoomStep(prev.zoom, direction);
      if (!vp) return { ...prev, zoom: nextZoom };
      return computeWheelZoomTransform(
        prev,
        nextZoom,
        vp.clientWidth / 2,
        vp.clientHeight / 2
      );
    });
  }, []);

  const handleModalCopyDiagram = useCallback(async () => {
    if (!zoomSvg) return;
    const res = await copyMermaidSvgAsPng(zoomSvg, getActiveThemeBgHex());
    setDiagramCopyStatus(res);
    setTimeout(() => setDiagramCopyStatus(null), 1800);
  }, [zoomSvg]);

  const handleModalDownloadDiagram = useCallback(async () => {
    if (!zoomSvg) return;
    await downloadMermaidSvgAsPng(zoomSvg, getActiveThemeBgHex());
    setDiagramCopyStatus("downloaded");
    setTimeout(() => setDiagramCopyStatus(null), 1800);
  }, [zoomSvg]);

  // Modal auto-fit, non-passive cursor-centered wheel zoom, and keyboard shortcuts
  useEffect(() => {
    if (!zoomSvg) return;
    const rafId = window.requestAnimationFrame(() => {
      fitDiagramToViewport();
    });

    const vp = diagramViewportRef.current;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      setDiagramTransform((prev) =>
        computeWheelZoomTransform(prev, prev.zoom * factor, cursorX, cursorY)
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setZoomSvg(null);
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        stepDiagramZoom("in");
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        stepDiagramZoom("out");
      } else if (e.key === "0") {
        e.preventDefault();
        resetDiagramTo100();
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        fitDiagramToViewport();
      } else if (e.key.toLowerCase() === "h") {
        e.preventDefault();
        setPanMode((v) => !v);
      }
    };

    vp?.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      vp?.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [zoomSvg, fitDiagramToViewport, resetDiagramTo100, stepDiagramZoom]);

  // Active TOC Scroll-Spy (IntersectionObserver + scroll sync) + #hash & beforeprint auto-expand
  useEffect(() => {
    if (!note || note.headings.length === 0) return;

    const updateActiveHeading = () => {
      const positions = note.headings
        .map((h) => {
          const el = document.getElementById(h.id);
          if (!el) return null;
          const hidden =
            el.classList.contains("md-section-collapsed") ||
            el.offsetParent === null;
          return {
            id: h.id,
            top: el.getBoundingClientRect().top,
            hidden,
          };
        })
        .filter((x): x is { id: string; top: number; hidden: boolean } =>
          Boolean(x)
        );

      const nextId = computeActiveTocHeadingId(positions, 115);
      if (nextId) setActiveHeadingId(nextId);
    };

    updateActiveHeading();

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            () => {
              updateActiveHeading();
            },
            {
              rootMargin: "-70px 0px -65% 0px",
              threshold: [0, 1],
            }
          )
        : null;

    for (const h of note.headings) {
      const el = document.getElementById(h.id);
      if (el && observer) observer.observe(el);
    }

    let rafId = 0;
    const onScrollSpy = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateActiveHeading();
      });
    };

    const onHashChange = () => {
      if (window.location.hash.length > 1) {
        const hashId = decodeURIComponent(window.location.hash.slice(1));
        expandSectionForAnchor(hashId);
        setActiveHeadingId(hashId);
      }
    };

    const onBeforePrint = () => {
      setAllSectionsAndCalloutsFolded(false);
    };

    window.addEventListener("scroll", onScrollSpy, { passive: true });
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("beforeprint", onBeforePrint);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("scroll", onScrollSpy);
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("beforeprint", onBeforePrint);
    };
  }, [
    expandSectionForAnchor,
    note,
    setAllSectionsAndCalloutsFolded,
  ]);

  // Keep active TOC item visible without hijacking main window scroll
  useEffect(() => {
    if (!activeHeadingId) return;
    const list = tocListRef.current;
    const activeLink = list?.querySelector<HTMLElement>('[data-toc-active="true"]');
    const scrollParent = list?.closest<HTMLElement>(".overflow-y-auto");
    if (scrollParent && activeLink) {
      const top = activeLink.offsetTop - scrollParent.clientHeight / 2;
      scrollParent.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    }
  }, [activeHeadingId]);

  return (
    <BlogShell
      title={note?.title || "Note"}
      zenMode={zenMode}
      breadcrumb={
        note
          ? [
              { label: note.trackLabel, href: "/groups" },
              { label: note.title },
            ]
          : undefined
      }
      inspector={
        note
          ? {
              toc: (
                <div>
                  <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    <span>On This Page</span>
                    <List className="h-3.5 w-3.5" />
                  </div>
                  {note.headings.length === 0 ? (
                    <p className="text-xs text-text-muted">
                      No headings in this note.
                    </p>
                  ) : (
                    <ul ref={tocListRef} className="space-y-1 text-xs">
                      {note.headings.map((h) => {
                        const isActive = activeHeadingId === h.id;
                        return (
                          <li key={h.id}>
                            <a
                              href={`#${h.id}`}
                              aria-current={isActive ? "location" : undefined}
                              data-toc-active={isActive ? "true" : undefined}
                              onClick={(e) => {
                                e.preventDefault();
                                expandSectionForAnchor(h.id);
                                setActiveHeadingId(h.id);
                                const norm = (s: string) =>
                                  s.toLowerCase().replace(/[^a-z0-9\u00c0-\u024f]+/g, "");
                                let target = document.getElementById(h.id);
                                if (!target && proseRef.current) {
                                  const wanted = norm(h.text);
                                  const allHeads = Array.from(
                                    proseRef.current.querySelectorAll<HTMLElement>("h1, h2, h3, h4")
                                  );
                                  target =
                                    allHeads.find((el) => norm(el.id) === norm(h.id)) ??
                                    allHeads.find((el) => norm(el.textContent ?? "") === wanted) ??
                                    null;
                                }
                                if (target) {
                                  target.scrollIntoView({ behavior: "auto", block: "start" });
                                  window.history.replaceState(null, "", `#${target.id || h.id}`);
                                }
                              }}
                              className={`flex min-h-[36px] items-center truncate border-l-2 py-0.5 transition xl:min-h-[26px] ${
                                h.depth === 3 ? "pl-4" : "pl-2.5"
                              } ${
                                isActive
                                  ? "border-accent font-semibold text-accent"
                                  : "border-transparent text-text-secondary hover:border-border-strong hover:text-accent"
                              }`}
                            >
                              <span className="truncate">{h.text}</span>
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ),
              tools: (
                <div className="space-y-3 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Reader Controls
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleShare()}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-canvas px-2.5 font-medium text-text-primary transition hover:border-accent hover:text-accent xl:min-h-[34px]"
                    >
                      <Share2 className="h-3.5 w-3.5 text-accent" />
                      <span>Share / QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setZenMode((v) => !v)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-canvas px-2.5 font-medium text-text-primary transition hover:border-accent hover:text-accent xl:min-h-[34px]"
                    >
                      <Expand className="h-3.5 w-3.5 text-accent" />
                      <span>Zen (Z)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleSave}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 font-medium transition xl:min-h-[34px] ${
                        savedOffline
                          ? "border-accent bg-accent-surface text-accent"
                          : "border-border bg-canvas text-text-primary hover:border-accent hover:text-accent"
                      }`}
                    >
                      {savedOffline ? (
                        <BookmarkCheck className="h-3.5 w-3.5" />
                      ) : (
                        <Bookmark className="h-3.5 w-3.5" />
                      )}
                      <span>{savedOffline ? "Saved" : "Bookmark"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllSectionsAndCalloutsFolded(!allFolded)}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 font-medium transition xl:min-h-[34px] ${
                        allFolded
                          ? "border-accent bg-accent-surface text-accent"
                          : "border-border bg-canvas text-text-primary hover:border-accent hover:text-accent"
                      }`}
                    >
                      {allFolded ? (
                        <ChevronsUpDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronsDownUp className="h-3.5 w-3.5" />
                      )}
                      <span>{allFolded ? "Unfold H2" : "Fold H2"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustFont(-0.08)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-canvas px-2.5 font-medium text-text-primary transition hover:border-accent hover:text-accent xl:min-h-[34px]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                      <span>Font A-</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustFont(0.08)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-canvas px-2.5 font-medium text-text-primary transition hover:border-accent hover:text-accent xl:min-h-[34px]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Font A+</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleTts}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 font-medium transition xl:min-h-[34px] ${
                        speaking
                          ? "border-accent bg-accent-surface text-accent"
                          : "border-border bg-canvas text-text-primary hover:border-accent hover:text-accent"
                      }`}
                    >
                      {speaking ? (
                        <VolumeX className="h-3.5 w-3.5" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span>{speaking ? "Stop TTS" : "Read TTS"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWrapCode((v) => !v)}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 font-medium transition xl:min-h-[34px] ${
                        wrapCode
                          ? "border-accent bg-accent-surface text-accent"
                          : "border-border bg-canvas text-text-primary hover:border-accent hover:text-accent"
                      }`}
                    >
                      <WrapText className="h-3.5 w-3.5" />
                      <span>Wrap Code</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(true)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-canvas px-3 font-medium text-text-primary transition hover:border-accent hover:text-accent xl:min-h-[34px]"
                  >
                    <History className="h-3.5 w-3.5 text-accent" />
                    <span>Revision History</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAllSectionsAndCalloutsFolded(false);
                      setTimeout(() => window.print(), 20);
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-canvas px-3 font-medium text-text-primary transition hover:border-accent hover:text-accent xl:min-h-[34px]"
                  >
                    <Printer className="h-3.5 w-3.5 text-text-muted" />
                    <span>Print / Export PDF</span>
                  </button>

                  {/* T074: Private Inline Highlights List */}
                  <div
                    data-testid="note-highlights-drawer"
                    className="space-y-2 border-t border-border pt-3"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      <span className="flex items-center gap-1.5">
                        <Highlighter className="h-3.5 w-3.5 text-accent" />
                        Highlights ({highlights.length})
                      </span>
                      <span className="font-mono font-normal">Local</span>
                    </div>
                    {highlights.length === 0 ? (
                      <p className="text-[11px] leading-relaxed text-text-muted">
                        Select any text in this note to save a private highlight.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {highlights.map((hl) => (
                          <li
                            key={hl.id}
                            className="group rounded-lg border border-border bg-canvas p-2 text-[11px]"
                          >
                            <p className="line-clamp-3 break-words leading-relaxed text-text-primary">
                              &ldquo;{hl.text}&rdquo;
                            </p>
                            <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px] text-text-muted">
                              <button
                                type="button"
                                onClick={() => void navigator.clipboard?.writeText(hl.text)}
                                className="inline-flex items-center gap-1 font-medium hover:text-accent"
                              >
                                <Copy className="h-3 w-3" />
                                Copy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveHighlight(hl.id)}
                                aria-label="Remove highlight"
                                className="inline-flex items-center gap-0.5 text-text-muted hover:text-danger"
                              >
                                <Trash2 className="h-3 w-3" />
                                Remove
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {isAdmin && (
                    <Link
                      href={`/admin/notes?edit=${encodeURIComponent(note.slug)}`}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-accent/40 bg-accent-surface px-3 font-semibold text-accent transition hover:border-accent xl:min-h-[34px]"
                    >
                      <PenSquare className="h-3.5 w-3.5" />
                      <span>Edit in Admin Studio</span>
                    </Link>
                  )}
                </div>
              ),
              graph: (
                <div className="space-y-3 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Local Knowledge Graph
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/graph?center=${encodeURIComponent(note.slug)}&depth=1`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-canvas px-2.5 font-semibold text-text-primary transition hover:border-accent hover:text-accent xl:min-h-[34px]"
                    >
                      <Network className="h-3.5 w-3.5 text-accent" />
                      <span>1-Hop</span>
                    </Link>
                    <Link
                      href={`/graph?center=${encodeURIComponent(note.slug)}&depth=2`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-accent/40 bg-accent-surface px-2.5 font-semibold text-accent transition hover:border-accent xl:min-h-[34px]"
                    >
                      <Network className="h-3.5 w-3.5" />
                      <span>2-Hop</span>
                    </Link>
                  </div>

                  <div className="border-t border-border pt-3">
                    <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      <Link2 className="h-3.5 w-3.5 text-accent" />
                      <span>Backlinks ({note.backlinks.length})</span>
                    </div>
                    {note.backlinks.length === 0 ? (
                      <p className="text-[11px] text-text-muted">
                        No notes link here yet.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {note.backlinks.map((bl) => (
                          <Link
                            key={bl.slug}
                            href={`/notes/${bl.slug}`}
                            className="block rounded-lg border border-border bg-canvas p-2 transition hover:border-accent/60"
                          >
                            <div className="truncate font-semibold text-text-primary">
                              {formatNoteDisplayTitle(bl.title, bl.slug)}
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-text-muted">
                              {bl.trackLabel}
                            </div>
                            {bl.snippet && (
                              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-text-secondary">
                                {bl.snippet}
                              </p>
                            )}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  {note.tags.length > 0 && (
                    <div className="border-t border-border pt-3">
                      <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                        Tags ({note.tags.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {note.tags.map((t) => (
                          <Link
                            key={t}
                            href={`/search?tag=${encodeURIComponent(t)}`}
                            className="rounded-md border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-text-secondary hover:border-accent hover:text-accent"
                          >
                            #{t}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ),
            }
          : undefined
      }
    >
      {/* Top 3px Reading Progress Bar */}
      <div className="pointer-events-none fixed top-0 right-0 left-0 z-50 h-[3px] bg-transparent">
        <div
          className="h-full bg-accent transition-[width] duration-75"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* T033 + T046 + T052: "Xm left" floating reading pill (bottom-left, clear of navbar/inspector/FAB) */}
      {note && formatTimeLeft(note.readingTimeMin, progress) && (
        <div
          data-testid="time-left-pill"
          className="pointer-events-none fixed bottom-4 left-4 z-30 rounded-full border border-border bg-surface/95 px-2.5 py-1 font-mono text-[11px] font-semibold text-text-secondary shadow-sm backdrop-blur"
        >
          {formatTimeLeft(note.readingTimeMin, progress)}
        </div>
      )}

      {/* Exit Zen Mode Floating Pill */}
      {zenMode && (
        <button
          type="button"
          onClick={() => setZenMode(false)}
          className="fixed top-4 left-4 z-40 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-border bg-surface/95 px-3.5 text-xs font-semibold text-text-primary shadow-lg backdrop-blur-md hover:border-accent"
        >
          <Minimize2 className="h-3.5 w-3.5" /> Exit Full View (Z)
        </button>
      )}

      {!note ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-text-primary">Note not found.</p>
          <Link
            href="/"
            className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back Home
          </Link>
        </div>
      ) : (
        <div className={`mx-auto w-full ${zenMode ? "max-w-3xl" : "max-w-[1120px]"}`}>
          <article className="min-w-0 space-y-5">
            {/* Clean Editorial Header Card (Zero technical cache jargon) */}
            <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Link href="/groups" className="font-medium text-accent hover:underline">
                    {note.trackLabel}
                  </Link>
                  <span>/</span>
                  <span className="truncate font-medium text-text-secondary">
                    {note.subgroup}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProps((v) => !v)}
                  className="rounded-md bg-surface-subtle px-2 py-0.5 font-mono text-[10px] text-text-secondary hover:text-accent"
                >
                  {showProps ? "Hide Properties" : "Properties"}
                </button>
              </div>

              <h1 className="mt-2 text-xl font-bold tracking-tight text-text-primary sm:text-2xl">
                {note.title}
              </h1>

              {/* Collapsible Obsidian Properties Bar */}
              {showProps && (
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-border bg-canvas p-3 text-[11px] sm:grid-cols-4">
                  <div>
                    <div className="text-text-muted">Status</div>
                    <div className="font-semibold capitalize text-text-primary">{note.status}</div>
                  </div>
                  <div>
                    <div className="text-text-muted">Created</div>
                    <div className="font-mono text-text-primary">{note.createdAt.slice(0, 10)}</div>
                  </div>
                  <div>
                    <div className="text-text-muted">Updated</div>
                    <div className="font-mono text-text-primary">{note.updatedAt.slice(0, 10)}</div>
                  </div>
                  <div>
                    <div className="text-text-muted">Words</div>
                    <div className="font-mono text-text-primary">{note.wordCount}</div>
                  </div>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1 font-mono">
                  <Clock className="h-3.5 w-3.5" /> {note.readingTimeMin}m read
                </span>
                <span>·</span>
                <span className="font-mono">{note.updatedAt.slice(0, 10)}</span>

                <div className="ml-auto flex flex-wrap items-center gap-1">
                  {/* T074: Bimodal Prose | Cheat-Sheet Toggle */}
                  <div
                    role="group"
                    aria-label="Reading mode"
                    data-testid="reader-mode-toggle"
                    className="inline-flex rounded-lg border border-border bg-canvas p-0.5 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => setReaderMode("prose")}
                      aria-pressed={readerMode === "prose"}
                      className={`inline-flex min-h-[38px] items-center rounded-md px-2 font-semibold transition lg:min-h-[30px] ${
                        readerMode === "prose"
                          ? "bg-accent text-accent-fg"
                          : "text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      Prose
                    </button>
                    <button
                      type="button"
                      onClick={() => setReaderMode("cheatsheet")}
                      aria-pressed={readerMode === "cheatsheet"}
                      className={`inline-flex min-h-[38px] items-center gap-1 rounded-md px-2 font-semibold transition lg:min-h-[30px] ${
                        readerMode === "cheatsheet"
                          ? "bg-accent text-accent-fg"
                          : "text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      <Sparkles className="h-3 w-3 shrink-0" />
                      <span>Cheat-Sheet</span>
                    </button>
                  </div>
                  {/* T072: Subtle Revision History Trigger */}
                  <button
                    type="button"
                    data-testid="note-history-btn"
                    onClick={() => setHistoryOpen(true)}
                    aria-label="View note revision history"
                    title="Revision History"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 text-[11px] font-semibold text-text-secondary transition hover:border-accent hover:text-accent lg:min-h-[36px]"
                  >
                    <History className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">History</span>
                  </button>
                  <button
                    type="button"
                    data-testid="fold-all-btn"
                    onClick={() => setAllSectionsAndCalloutsFolded(!allFolded)}
                    aria-pressed={allFolded}
                    aria-label={
                      allFolded
                        ? "Unfold all sections and callouts"
                        : "Fold all sections and callouts"
                    }
                    title={
                      allFolded
                        ? "Unfold All Sections & Callouts"
                        : "Fold All Sections & Callouts"
                    }
                    className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition lg:min-h-[36px] ${
                      allFolded
                        ? "border-accent bg-accent-surface text-accent"
                        : "border-border bg-canvas text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    {allFolded ? (
                      <ChevronsUpDown className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ChevronsDownUp className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{allFolded ? "Unfold All" : "Fold All"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleTts}
                    aria-label={speaking ? "Stop audio read-aloud" : "Listen to note"}
                    title="Audio Read-Aloud (TTS)"
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border lg:h-9 lg:w-9 ${
                      speaking
                        ? "border-accent bg-accent-surface text-accent"
                        : "border-border bg-canvas text-text-secondary"
                    }`}
                  >
                    {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustFont(-0.08)}
                    aria-label="Decrease font size"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-canvas text-text-secondary lg:h-9 lg:w-9"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustFont(0.08)}
                    aria-label="Increase font size"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-canvas text-text-secondary lg:h-9 lg:w-9"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setWrapCode((v) => !v)}
                    aria-label="Toggle code line wrapping"
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border text-[11px] font-medium lg:h-9 lg:w-auto lg:px-2.5 ${
                      wrapCode
                        ? "border-accent bg-accent-surface text-accent"
                        : "border-border bg-canvas text-text-secondary"
                    }`}
                  >
                    <WrapText className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAllSectionsAndCalloutsFolded(false);
                      setTimeout(() => window.print(), 20);
                    }}
                    aria-label="Print or Export PDF"
                    title="Print / Export PDF"
                    className="hidden h-9 w-9 items-center justify-center rounded-lg border border-border bg-canvas text-text-secondary sm:inline-flex"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {note.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {note.tags.map((t) => (
                    <Link
                      key={t}
                      href={`/search?tag=${encodeURIComponent(t)}`}
                      className="rounded-md bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary hover:text-accent"
                    >
                      #{t}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* T046: Interactive Checklist Progress Bar */}
            {checklistStats.total > 0 && (
              <div
                data-testid="checklist-progress-bar"
                className="rounded-xl border border-border bg-surface px-4 py-3 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 font-semibold text-text-primary">
                    <CheckSquare className="h-4 w-4 text-accent" />
                    <span>
                      {checklistStats.checked} / {checklistStats.total} completed ·{" "}
                      <span className="font-mono text-accent">
                        {checklistStats.pct}%
                      </span>
                    </span>
                  </span>
                  <button
                    type="button"
                    data-testid="checklist-reset-btn"
                    onClick={handleResetChecklist}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 text-[11px] font-semibold text-text-secondary transition hover:border-accent hover:text-accent lg:min-h-[30px]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-200"
                    style={{ width: `${checklistStats.pct}%` }}
                  />
                </div>
              </div>
            )}

            {/* T074: Cheat-Sheet Mode Notice */}
            {readerMode === "cheatsheet" && (
              <div
                data-testid="cheatsheet-mode-banner"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/35 bg-accent-surface/60 px-3.5 py-2.5 text-xs text-text-primary"
              >
                <span className="flex items-center gap-1.5 font-medium">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" />
                  {cheatsheetHtml
                    ? "Cheat-Sheet Mode: showing headings, callouts, tables, and code blocks."
                    : "No structured callouts, tables, or code blocks detected — showing full prose."}
                </span>
                <button
                  type="button"
                  onClick={() => setReaderMode("prose")}
                  className="font-semibold text-accent hover:underline"
                >
                  Back to Prose
                </button>
              </div>
            )}

            {/* SSR Pre-Rendered Markdown Body (memoized so state updates never wipe hydrated DOM) */}
            <MemoizedProseBody html={effectiveBodyHtml} proseRef={proseRef} />

            {/* T048: Compact Reactions Bar */}
            <div
              data-testid="note-reactions-bar"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3"
            >
              <span className="text-xs font-semibold text-text-secondary">
                Was this note helpful?
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "like", emoji: "👍", label: "Helpful" },
                    { key: "insightful", emoji: "💡", label: "Insightful" },
                    { key: "fire", emoji: "🔥", label: "Fire" },
                  ] as const
                ).map((item) => {
                  const active = reactions.viewerReactions.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      data-testid={`reaction-btn-${item.key}`}
                      disabled={reactionBusy === item.key}
                      onClick={() => void handleToggleReaction(item.key)}
                      aria-pressed={active}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition lg:min-h-[34px] ${
                        active
                          ? "border-accent bg-accent-surface text-accent"
                          : "border-border bg-canvas text-text-secondary hover:border-accent/60 hover:text-text-primary"
                      }`}
                    >
                      <span aria-hidden="true">{item.emoji}</span>
                      <span>{item.label}</span>
                      <span className="font-mono text-[11px] opacity-80">
                        {reactions[item.key]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Local Graph 1-Hop / 2-Hop Bridge & Backlinks */}
            <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                  <Network className="h-3.5 w-3.5 text-accent" />
                  Explore Local Graph
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href={`/graph?center=${encodeURIComponent(note.slug)}&depth=1`}
                    data-testid="note-local-graph-1hop"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 text-xs font-semibold text-text-primary transition hover:border-accent hover:text-accent lg:min-h-[32px]"
                  >
                    <Network className="h-3.5 w-3.5 text-accent" />
                    <span>1-Hop Graph</span>
                  </Link>
                  <Link
                    href={`/graph?center=${encodeURIComponent(note.slug)}&depth=2`}
                    data-testid="note-local-graph-2hop"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-accent/40 bg-accent-surface px-3 text-xs font-semibold text-accent transition hover:border-accent lg:min-h-[32px]"
                  >
                    <Network className="h-3.5 w-3.5" />
                    <span>2-Hop Graph</span>
                  </Link>
                </div>
              </div>

              {note.backlinks.length > 0 && (
                <div className="border-t border-border pt-3" data-testid="note-backlinks-section">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <Link2 className="h-3.5 w-3.5 text-accent" />
                    Referenced By ({note.backlinks.length})
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {note.backlinks.map((bl) => {
                      const displayTitle = formatNoteDisplayTitle(bl.title, bl.slug);
                      return (
                        <div
                          key={bl.slug}
                          data-testid="backlink-card"
                          onMouseEnter={(e) => {
                            if (typeof window === "undefined" || window.innerWidth < 768) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            const left = clampPopoverLeft(
                              rect.left + rect.width / 2,
                              320,
                              window.innerWidth
                            );
                            const top =
                              rect.top > 180
                                ? rect.top - 12
                                : Math.min(window.innerHeight - 160, rect.bottom + 8);
                            setHoveredBacklink({ backlink: bl, left, top });
                          }}
                          onMouseLeave={() => setHoveredBacklink(null)}
                          className="flex min-w-0 flex-col justify-between gap-2 rounded-xl border border-border bg-canvas p-3 text-xs transition hover:border-accent/60"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                href={`/notes/${bl.slug}`}
                                className="min-w-0 flex-1 truncate font-semibold text-text-primary transition hover:text-accent"
                              >
                                {displayTitle}
                              </Link>
                              <span className="shrink-0 rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                                {bl.trackLabel}
                              </span>
                            </div>
                            {bl.snippet && (
                              <p
                                data-testid="backlink-snippet"
                                className="line-clamp-3 break-words text-[11px] leading-relaxed text-text-secondary"
                              >
                                {bl.snippet}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <button
                              type="button"
                              data-testid="backlink-preview-btn"
                              onClick={() => setPreviewBacklink(bl)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-medium text-text-secondary transition hover:border-accent hover:text-accent lg:min-h-[26px]"
                            >
                              Preview
                            </button>
                            <Link
                              href={`/notes/${bl.slug}`}
                              className="inline-flex min-h-[36px] items-center gap-1 text-[11px] font-semibold text-accent hover:underline lg:min-h-[26px]"
                            >
                              <span>Open Note</span>
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Prev / Next Navigation (natural folder order) + T048 Series Outline Drawer */}
            {note.series && (
              <div className="space-y-2">
                <div
                  data-testid="series-header"
                  className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-text-secondary">
                      Part {note.series.position} of {note.series.total}
                      {note.series.folder ? ` in ${note.series.folder.split("/").pop()}` : ""}
                    </span>
                    {note.series.siblings && note.series.siblings.length > 1 && (
                      <button
                        type="button"
                        data-testid="series-outline-toggle"
                        onClick={() => setSeriesOutlineOpen((v) => !v)}
                        aria-expanded={seriesOutlineOpen}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold text-text-secondary transition hover:border-accent hover:text-accent lg:min-h-[26px]"
                      >
                        <span>{seriesOutlineOpen ? "Hide Outline" : "Series Outline"}</span>
                        {seriesOutlineOpen ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>
                  {note.series.folder && (
                    <Link
                      href={`/groups?folder=${encodeURIComponent(note.series.folder)}`}
                      className="inline-flex min-h-[44px] items-center font-semibold text-accent hover:underline lg:min-h-0"
                    >
                      View all →
                    </Link>
                  )}
                </div>

                {seriesOutlineOpen && note.series.siblings && note.series.siblings.length > 1 && (
                  <ol
                    data-testid="series-outline-list"
                    className="space-y-1 rounded-xl border border-border bg-surface p-2.5 text-xs"
                  >
                    {note.series.siblings.map((sib, idx) => {
                      const isCurrent = sib.slug === note.slug;
                      const isDone = completedSlugs.has(sib.slug);
                      return (
                        <li key={sib.slug}>
                          <Link
                            href={`/notes/${sib.slug}`}
                            className={`flex min-h-[38px] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 transition ${
                              isCurrent
                                ? "bg-accent-surface font-semibold text-accent"
                                : "text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="w-5 shrink-0 font-mono text-[10px] text-text-muted">
                                {idx + 1}.
                              </span>
                              <span className="truncate">{sib.title}</span>
                            </span>
                            {isDone && (
                              <span
                                title="Completed"
                                className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-ok/15 px-1.5 py-0.5 text-[10px] font-semibold text-ok"
                              >
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            )}
            {(note.prevNote || note.nextNote) && (
              <nav className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {note.prevNote ? (
                  <Link
                    href={`/notes/${note.prevNote.slug}`}
                    className="flex min-h-[52px] items-center gap-2 rounded-xl border border-border bg-surface p-3.5 text-xs transition hover:border-accent/60"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0 text-text-muted" />
                    <div className="min-w-0">
                      <div className="text-[10px] text-text-muted">Previous</div>
                      <div className="truncate font-semibold text-text-primary">
                        {note.prevNote.title}
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div />
                )}
                {note.nextNote && (
                  <Link
                    href={`/notes/${note.nextNote.slug}`}
                    className="flex min-h-[52px] items-center justify-end gap-2 rounded-xl border border-border bg-surface p-3.5 text-right text-xs transition hover:border-accent/60"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] text-text-muted">Next</div>
                      <div className="truncate font-semibold text-text-primary">
                        {note.nextNote.title}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-text-muted" />
                  </Link>
                )}
              </nav>
            )}

            {/* T048: Lazy-Loaded Threaded Blog Comments (0 KB on initial SSR LCP) */}
            <NoteCommentsSection
              slug={note.slug}
              quotedText={quotedText}
              onClearQuote={() => setQuotedText(null)}
              isAdmin={isAdmin}
            />
          </article>
        </div>
      )}

      {/* T048: Text-Selection Quote Popover */}
      {selectionPopover && (
        <div
          data-testid="selection-quote-popover"
          role="toolbar"
          aria-label="Selection actions"
          style={{ left: `${selectionPopover.left}px`, top: `${selectionPopover.top}px` }}
          className="fixed z-50 flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-1 rounded-xl border border-border bg-surface/95 p-1 text-xs shadow-xl backdrop-blur-md"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              void navigator.clipboard?.writeText(`> ${selectionPopover.text}`);
              setCopiedSelectionQuote(true);
              setTimeout(() => {
                setCopiedSelectionQuote(false);
                setSelectionPopover(null);
              }, 900);
            }}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 font-semibold text-text-secondary transition hover:bg-surface-subtle hover:text-text-primary"
          >
            {copiedSelectionQuote ? (
              <Check className="h-3.5 w-3.5 text-ok" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedSelectionQuote ? "Copied" : "Copy Quote"}</span>
          </button>
          <button
            type="button"
            data-testid="save-highlight-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSaveHighlight(selectionPopover.text)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 font-semibold text-text-secondary transition hover:bg-surface-subtle hover:text-accent"
          >
            {savedHighlightToast ? (
              <Check className="h-3.5 w-3.5 text-ok" />
            ) : (
              <Highlighter className="h-3.5 w-3.5 text-accent" />
            )}
            <span>{savedHighlightToast ? "Saved" : "Save Highlight"}</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuotedText(selectionPopover.text);
              setSelectionPopover(null);
              window.getSelection()?.removeAllRanges();
              document
                .getElementById("comments")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-accent px-2.5 font-semibold text-white transition hover:opacity-90"
          >
            <MessageSquareQuote className="h-3.5 w-3.5" />
            <span>Quote in Comment</span>
          </button>
        </div>
      )}

      {/* Floating Scroll-to-Top Pill (stacked cleanly above mobile-inspector-fab) */}
      {showTopBtn && (
        <button
          type="button"
          data-testid="scroll-to-top-btn"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll to top"
          className="fixed right-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface/95 text-text-primary shadow-lg backdrop-blur-md hover:border-accent xl:bottom-6"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {/* Share & QR Code Handoff Modal */}
      {shareOpen && note && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShareOpen(false)}
        >
          <div
            ref={shareModalRef}
            role="dialog"
            aria-modal="true"
            aria-label="Share and Cross-Device Handoff"
            className="w-full max-w-sm rounded-2xl border border-border bg-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
              <span className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
                <QrCode className="h-4 w-4 text-accent" /> Share &amp; Cross-Device Handoff
              </span>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {qrSvg && (
              <div
                className="mx-auto mb-3 flex w-fit justify-center rounded-xl bg-white p-2"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            )}
            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(window.location.href);
                  setCopiedShare("url");
                  setTimeout(() => setCopiedShare(null), 1500);
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-white"
              >
                {copiedShare === "url" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedShare === "url" ? "Copied Link!" : "Copy Clean URL"}
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(`[${note.title}](${window.location.href})`);
                  setCopiedShare("md");
                  setTimeout(() => setCopiedShare(null), 1500);
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-canvas font-semibold text-text-primary"
              >
                {copiedShare === "md" ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
                {copiedShare === "md" ? "Copied Markdown!" : "Copy Markdown Citation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Interactive Mermaid Diagram Viewer Modal (Hand Pan · 50%–800% Zoom · Copy/Download PNG) */}
      {zoomSvg && zoomSvgMarkup && (
        <div
          ref={mermaidModalRef}
          data-testid="mermaid-viewer-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Diagram Viewer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-xs sm:p-4"
          onClick={() => setZoomSvg(null)}
        >
          <div
            className="flex h-[92vh] w-full max-w-[96vw] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Responsive Toolbar (flex-wrap, 0px overflow on 360px S23) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2 sm:px-4">
              <div className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-text-primary">
                <Maximize2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span className="truncate">Diagram Viewer</span>
                <span
                  data-testid="mermaid-zoom-pct"
                  className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-text-secondary"
                >
                  {Math.round(diagramTransform.zoom * 100)}%
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  data-testid="mermaid-hand-toggle"
                  onClick={() => setPanMode((v) => !v)}
                  aria-pressed={panMode}
                  aria-label="Toggle Hand drag-to-pan (H)"
                  title="Hand Pan Tool (H)"
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg border px-2 text-xs font-semibold transition sm:min-h-[36px] sm:min-w-[36px] ${
                    panMode
                      ? "border-accent bg-accent-surface text-accent"
                      : "border-border bg-canvas text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <Hand className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">Hand</span>
                </button>

                <button
                  type="button"
                  data-testid="mermaid-zoom-out"
                  onClick={() => stepDiagramZoom("out")}
                  aria-label="Zoom out (-)"
                  title="Zoom Out (-)"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-canvas text-text-secondary transition hover:border-accent hover:text-text-primary sm:min-h-[36px] sm:min-w-[36px]"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  data-testid="mermaid-zoom-in"
                  onClick={() => stepDiagramZoom("in")}
                  aria-label="Zoom in (+)"
                  title="Zoom In (+)"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-canvas text-text-secondary transition hover:border-accent hover:text-text-primary sm:min-h-[36px] sm:min-w-[36px]"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  data-testid="mermaid-zoom-fit"
                  onClick={fitDiagramToViewport}
                  aria-label="Fit diagram to viewport (F)"
                  title="Fit to Viewport (F)"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg border border-border bg-canvas px-2 text-xs font-semibold text-text-secondary transition hover:border-accent hover:text-text-primary sm:min-h-[36px] sm:min-w-[36px]"
                >
                  <Scan className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">Fit</span>
                </button>

                <button
                  type="button"
                  data-testid="mermaid-zoom-reset"
                  onClick={resetDiagramTo100}
                  aria-label="Reset zoom to 100% (0)"
                  title="Reset 100% (0)"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg border border-border bg-canvas px-2 font-mono text-[11px] font-semibold text-text-secondary transition hover:border-accent hover:text-text-primary sm:min-h-[36px] sm:min-w-[36px]"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0 sm:hidden" />
                  <span className="hidden sm:inline">100%</span>
                </button>

                <button
                  type="button"
                  data-testid="mermaid-modal-copy-btn"
                  onClick={() => void handleModalCopyDiagram()}
                  aria-label="Copy diagram as PNG image"
                  title="Copy as PNG Image"
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition sm:min-h-[36px] sm:min-w-0 ${
                    diagramCopyStatus === "copied"
                      ? "border-ok bg-ok/10 text-ok"
                      : "border-border bg-canvas text-text-secondary hover:border-accent hover:text-accent"
                  }`}
                >
                  {diagramCopyStatus === "copied" ? (
                    <Check className="h-4 w-4 shrink-0" />
                  ) : (
                    <ImageIcon className="h-4 w-4 shrink-0" />
                  )}
                  <span className="hidden sm:inline">
                    {diagramCopyStatus === "copied"
                      ? "Copied PNG!"
                      : diagramCopyStatus === "downloaded"
                        ? "Saved PNG"
                        : "Copy Image"}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="mermaid-modal-download-btn"
                  onClick={() => void handleModalDownloadDiagram()}
                  aria-label="Download diagram as PNG"
                  title="Download PNG"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg border border-border bg-canvas px-2 text-xs font-semibold text-text-secondary transition hover:border-accent hover:text-accent sm:min-h-[36px] sm:min-w-[36px]"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span className="hidden md:inline">PNG</span>
                </button>

                <button
                  type="button"
                  data-testid="mermaid-modal-close"
                  onClick={() => setZoomSvg(null)}
                  aria-label="Close diagram (Esc)"
                  title="Close (Esc)"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-canvas text-text-primary transition hover:border-accent sm:min-h-[36px] sm:min-w-[36px]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Interactive Pan/Zoom Canvas Viewport */}
            <div
              ref={diagramViewportRef}
              data-testid="mermaid-modal-viewport"
              onDoubleClick={fitDiagramToViewport}
              onPointerDown={(e) => {
                if (!panMode) return;
                if (e.pointerType === "mouse" && e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                diagramDragRef.current = {
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  origTx: diagramTransform.tx,
                  origTy: diagramTransform.ty,
                };
                setIsPanning(true);
              }}
              onPointerMove={(e) => {
                const drag = diagramDragRef.current;
                if (!drag || drag.pointerId !== e.pointerId) return;
                const dx = e.clientX - drag.startX;
                const dy = e.clientY - drag.startY;
                setDiagramTransform((prev) => ({
                  ...prev,
                  tx: Math.round(drag.origTx + dx),
                  ty: Math.round(drag.origTy + dy),
                }));
              }}
              onPointerUp={(e) => {
                const drag = diagramDragRef.current;
                if (!drag || drag.pointerId !== e.pointerId) return;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                diagramDragRef.current = null;
                setIsPanning(false);
              }}
              onPointerCancel={(e) => {
                const drag = diagramDragRef.current;
                if (!drag || drag.pointerId !== e.pointerId) return;
                diagramDragRef.current = null;
                setIsPanning(false);
              }}
              className={`relative flex-1 overflow-hidden bg-canvas ${
                panMode
                  ? isPanning
                    ? "cursor-grabbing select-none touch-none"
                    : "cursor-grab select-none touch-none"
                  : "cursor-text select-text"
              }`}
            >
              <div
                data-testid="mermaid-modal-stage"
                className="mermaid-modal-stage inline-block will-change-transform"
                style={{
                  transform: `translate(${diagramTransform.tx}px, ${diagramTransform.ty}px) scale(${diagramTransform.zoom})`,
                  transformOrigin: "0 0",
                  width: zoomSvgDims ? `${zoomSvgDims.width}px` : undefined,
                  height: zoomSvgDims ? `${zoomSvgDims.height}px` : undefined,
                }}
                dangerouslySetInnerHTML={zoomSvgMarkup}
              />
            </div>

            {/* Subtle Bottom Hint */}
            <div className="flex items-center justify-between border-t border-border bg-surface px-3 py-1.5 text-[11px] text-text-muted sm:px-4">
              <span className="truncate">
                Drag to pan · Scroll to zoom (50%–800%) · Double-click to fit
              </span>
              <span className="hidden shrink-0 font-mono sm:inline">
                H hand · +/- zoom · F fit · 0 reset · Esc close
              </span>
            </div>
          </div>
        </div>
      )}

      {/* T057: Desktop Hover Backlink Context Popover */}
      {hoveredBacklink && !previewBacklink && (
        <div
          role="tooltip"
          data-testid="backlink-hover-popover"
          className="pointer-events-none fixed z-40 hidden w-80 max-w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-full rounded-xl border border-border bg-surface/98 p-3.5 shadow-lg backdrop-blur-md md:block"
          style={{
            left: `${hoveredBacklink.left}px`,
            top: `${hoveredBacklink.top}px`,
          }}
        >
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-accent">
            <span className="truncate">{hoveredBacklink.backlink.trackLabel}</span>
            {hoveredBacklink.backlink.matchedLink && (
              <span className="shrink-0 rounded bg-accent-surface px-1.5 py-0.5 font-mono text-[10px]">
                [[{hoveredBacklink.backlink.matchedLink}]]
              </span>
            )}
          </div>
          <div className="mt-1 truncate text-xs font-bold text-text-primary">
            {formatNoteDisplayTitle(
              hoveredBacklink.backlink.title,
              hoveredBacklink.backlink.slug
            )}
          </div>
          {hoveredBacklink.backlink.snippet && (
            <p className="mt-1.5 break-words text-[11px] leading-relaxed text-text-secondary">
              {hoveredBacklink.backlink.snippet}
            </p>
          )}
        </div>
      )}

      {/* T057: Tap / Mobile Focus-Trapped Backlink Preview Sheet */}
      {previewBacklink && (
        <div
          ref={backlinkModalRef}
          role="dialog"
          aria-modal="true"
          aria-label="Backlink context preview"
          data-testid="backlink-preview-modal"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
          onClick={() => setPreviewBacklink(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-xl sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded bg-accent-surface px-2 py-0.5 font-semibold text-accent">
                    {previewBacklink.trackLabel}
                  </span>
                  {previewBacklink.matchedLink && (
                    <span className="rounded bg-surface-subtle px-2 py-0.5 font-mono text-[10px] text-text-muted">
                      [[{previewBacklink.matchedLink}]]
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 break-words text-sm font-bold text-text-primary sm:text-base">
                  {formatNoteDisplayTitle(
                    previewBacklink.title,
                    previewBacklink.slug
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewBacklink(null)}
                aria-label="Close backlink preview"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-canvas text-text-secondary hover:text-text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border bg-canvas p-3 text-xs leading-relaxed text-text-secondary">
              {previewBacklink.snippet ||
                "This note references the current note via a wikilink."}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewBacklink(null)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-canvas px-3.5 text-xs font-medium text-text-secondary hover:text-text-primary sm:min-h-[36px]"
              >
                Close
              </button>
              <Link
                href={`/notes/${previewBacklink.slug}`}
                onClick={() => setPreviewBacklink(null)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-fg hover:opacity-95 sm:min-h-[36px]"
              >
                <span>Open Note</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* T072: Lazy-Loaded Revision History & Visual Diff Scrubber Modal (0 KB until opened) */}
      {historyOpen && note && (
        <RevisionDiffModal
          slug={note.slug}
          title={note.title}
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxImg && (
        <div
          ref={lightboxModalRef}
          role="dialog"
          aria-modal="true"
          aria-label="Image Lightbox"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxImg(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxImg}
            alt="Zoomed preview"
            className="max-h-[90vh] max-w-[95vw] rounded-xl object-contain"
          />
        </div>
      )}
    </BlogShell>
  );
}
