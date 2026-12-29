---
name: unified-design-system
description: "Whole-App Default System & UI/UX Standard (70 rules U01–U70 in compact CSV/JSON: Scrollbar, 52px Navbar, 220px Sidebar/BottomNav, Login/SignUp/Profile/Admin, Search/Notify/Audit/Import-Export/Help/Onboarding/Bulk/Realtime/Share/PWA, Content/Blog/Tree/TyporaEditor/Graph/Media/Comments/FocusTrap, Main Route & Folder Tree, Mobile vs Web Cards, Click/Swipe/Loading, Charts/Tables/Modals, API/Perf/Security, and 3-device guardrails). Supports Case 1 (Multi-App Autonomous Audit) and Case 2 (JIT Coding + Self-Evolution)."
---

# Unified Design System & Whole-App Default Skill (`unified-design-system`)

**Zero-Noise Format Policy:** Keep context lean. Read the compact machine files first:
1. **`references/ui-ux-rules.csv`** — **Primary SSOT (70 rules `U01–U70`, ~65% fewer tokens than prose)** covering:
   - UI/UX & Mobile vs. Web Cards (`U01–U08`, `U19–U21`, `U25–U29`, `U31`, `U33–U35`)
   - Interaction: Click, Swipe, Loading, Cache, Error (`U09–U18`, `U30`)
   - Default Chrome: `6px` Scrollbar, `52px` Clean Mobile Topbar (Left: `44px` `☰` + single-line title; Right: ONLY `44px` `⌘K` + single global `↻` Reload), `220px` Desktop Sidebar / `260px` Slide-Out Mobile Drawer (`< lg`), Compact Floating Action Pill (`h-11 max-w-[196px]`, auto-hide on scroll-down, 3× `44px` targets), Scroll-to-Top (`↑`, `44×44px` at `right-4 bottom-4`, fades in `scrollY > 320`, `0px` collision on `360px` S23), Footer (`U04`, `U08`, `U13–U14`, `U36–U38` — **v5.2 Standard**)
   - Default App Pages: Login, Sign Up, Profile/Settings, Admin/RBAC (`U32`, `U39–U42`)
   - Whole-System Main Tree & Engineering Guarantees: Canonical Routes & `src/` Tree, Branded 404/Error, API/Zod Contract, URL State Sync, `⌘K`, Zero Memory Leaks, Security (`U43–U50`)
   - Standard Global Functions: Search, Notifications, Audit Log, Import/Export, Help/Shortcuts, Onboarding, Bulk Actions, Live Sync, Share/QR, PWA (`U51–U60`)
   - Content, Knowledge & Studio Components: FolderTree, TyporaEditor, Long-Form Reader (TOC/Series/Mermaid/CodeTabs/Backlinks), Graph Canvas, Saved/Offline, Comments/Reactions, WebP Media Manager, Multi-Preset ThemePicker, RSS/LLMs/OG Feeds, Focus Trap (`U61–U70`)
2. **`references/ui-ux-rules.json`** — **Category Index, `appMainTree` Blueprint & Automation Config** (`categoryRuleIndex`, `viewports`, `zIndexScale`, `automatedChecks`).
3. **`references/PAGE_UI_UX_RULESET.md`** — Concise human **Top Summary Bullet List**.
4. **`references/DESIGN_SYSTEM_STANDARD.md`** — Exact 16 Indigo/Cool-Slate CSS tokens (`:root`/`.dark`), fonts (`Inter` + `JetBrains Mono`), and `primitives.tsx` specs.

---

## Case 1 — Multi-App Autonomous Scan → Spec/Queue → Implement → Verify (`audit-all`)

1. **Scan (Read-Only):** Load `ui-ux-rules.csv` + `ui-ux-rules.json`; run static checks (`hardcodedColorsGrep`, `< 16px` inputs, missing `not-found.tsx`/`error.tsx`, unpaginated lists `> 8`, missing `PaginationBar`, z-index clashes) + runtime Playwright (`node scripts/capture_and_verify.mjs --force --screenshots`).
2. **Emit Machine Drift Report (`docs/spec/UI_DRIFT_REPORT.json`):** Concise JSON array `[{ "app", "route", "file", "ruleId", "severity", "issue", "fixHint" }]`.
3. **Autonomous Spec & Queue Handoff (`autonomous-dual-loop` + `spec-doc-architect`):** Group findings by page/domain → append deduplicated `READY` rows to `docs/spec/QUEUE.md` (and `docs/plans/NN-ui-alignment.md` for `L`/`XL` epics).
4. **Implement (`fast`) → Verify (`ship`):** `queue-implementer` fixes per `ui-ux-rules.csv` (`tsc && npm test` → `BUILT`) → `visual-flow-verifier` runs 5-viewport Light/Dark Playwright (`360×780`, `412×915`, `682×1024`, `1024×682`, `1280×800`: `0px` overflow, `0` zoom warnings, `0` console/HTTP errors → `VERIFIED`).

---

## Case 2 — Everyday JIT Coding Flow & Skill Self-Evolution

### 2A. Lightweight JIT Coding Flow (One Consistent Experience Every Time)
When building or modifying any page/feature, **do NOT read full Markdown docs**:
1. Look up the task category in `ui-ux-rules.json` → `categoryRuleIndex` (`chrome_shell`, `overview`, `list_store`, `detail`, `modal_form`, `charts_tables`, `reader_terminal`, `auth_profile_admin`, `system_tree_arch`).
2. Read only those 8–12 matching rule IDs in `ui-ux-rules.csv`.
3. Follow `appMainTree` (`AppShell.tsx`, `ui/primitives.tsx`, `PaginationBar.tsx`, `CommandPalette.tsx`, branded `not-found.tsx`/`error.tsx`) so every app looks, behaves, and structures identically.
4. Run a 10-second self-check: `U02` (`text-base sm:text-xs`), `U03` (`>= 44px`), `U04` (`0px` overflow), `U05` (mobile stacked URL/actions), `U30` (z-index scale), `U33` (Light+Dark), `U49` (cleanup timers/processes).

### 2B. Skill Self-Evolution Flow (Keep Improving the Standard)
Whenever a Playwright audit, screenshot inspection, or user feedback reveals a new recurring UI/UX or system pattern not in `U01–U50`:
1. Append **1 compact row** (`U51+`) to `dev-tools/autonomous-agent-kit/skills/unified-design-system/references/ui-ux-rules.csv`.
2. Register its ID in `references/ui-ux-rules.json` → `categoryRuleIndex` (and `appMainTree` if structural).
3. Sync to `~/.gemini/config/skills/unified-design-system/` and all workspace `.agents/skills/unified-design-system/`, then commit & push `dev-tools`.

---

## v5.3 Mobile Navigation & Context-Aware Float Bar Standard (`U04` / `U08` / `U14` / `U37`)
- **Clean `52px` Mobile Topbar (`<header className="h-[52px]">`):** Left = `44×44px` `☰` Sidebar Drawer trigger + concise single-line `truncate` Page Title; Right = ONLY `44×44px` `⌘K` Search icon + **Single Global Reload (`↻`, `44×44px`)** with spin state. Zero mixed sub-bars or duplicate refresh buttons.
- **No Fixed Full-Width Bottom Bar on Mobile:** Replace full-width bottom tab bars with a **Slide-Out Left Sidebar Drawer (`260px` on `< lg`, focus-trapped, scrim + `Esc` close)** containing all routes + Theme toggle.
- **Zero-Duplicate Context-Aware Floating Pill (`fixed bottom-4 left-1/2 -translate-x-1/2 z-40 lg:hidden`):**
  - **NEVER duplicate Topbar actions (`☰` Menu, `⌘K` Search, or `↻` Reload)** inside the bottom Floating Pill.
  - Render **2–3 route-specific, high-purpose `44×44px` actions** (icon + tooltip on `360px` S23, optional short label on `>= 410px`), `h-11`, `max-w-[220px]`, auto-hiding on scroll-down and reappearing on scroll-up, dispatching custom page events (e.g., `studio:float-action`) or jumping directly to peer views.
- **Scroll-to-Top (`↑`) Floating Button (`fixed bottom-4 right-4 z-40`):** `44×44px` circular glass button fading in when `window.scrollY > 320`, guaranteed `>= 20px` gap from center pill (`0px` collision on `360px` S23).

## v5.4 1-Line Compact Toolbar & Zero-Duplicate Chrome Law (`U04` / `U06` / `U14` / `U29`)
- **Line 1 — Strictly 1 Single Horizontal Line (`flex items-center gap-1.5`, mobile `360px+` AND desktop):**
  - Search input (`flex-1 min-w-0 h-10 sm:h-9 text-base sm:text-xs`) sits on the SAME line as compact right controls: `Wrap` (icon-only on `< sm`), `Columns` (`Columns3` icon + count badge, `min-w-[40px] h-10 sm:h-9`), and **`Grid | Table` icon-only segmented toggle on `< sm`** (labels revealed at `sm:`). Compact `p-2` hairline container — NEVER a bloated multi-row card.
- **Line 2 — Strictly 1 Single Horizontal Scrollable Strip (ONLY if filter pills/chips exist):**
  - `flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap` with compact `h-8 px-2.5 text-xs shrink-0` pills. NEVER wrap filter pills into 2–3 vertical rows on mobile.
- **Zero-Duplicate Chrome Law:**
  - **Zero double toolbars:** Every table/grid view renders at most **1** `CollectionToolbar` directly above the data surface (never an outer search/filter bar stacked above an inner table `Wrap`/`Columns` bar).
  - **Zero duplicate Reload/Refresh buttons:** The `52px` Topbar `↻` (dispatching `studio:global-refresh` / page reload) is the Single Source of Truth; NEVER add duplicate page-header or toolbar Refresh/Sync buttons.
  - **Zero promo/cross-link banners or duplicate Quick-Launch cards** pushing real data rows below the fold on `360×780` S23.

## v5.5 Compact Calm Navbar, Minimal Sidebar & Rich Overview Law (`U77` / `U78`)
- **Compact `48px` Desktop Navbar (`h-12` on `lg+`, `h-[52px]` on mobile):**
  - Utility controls (`Refresh`, `Notifications`, `Shortcuts`, `Session`, `Theme`) MUST be **borderless ghost icon buttons** (`h-8 w-8 rounded-md text-text-secondary hover:bg-surface-subtle hover:text-text-primary`) separated from page actions by a `1px` vertical divider (`h-4 w-px bg-border`), with 1 slim `Search ⌘K` pill (`h-8`). NEVER render a wall of individually boxed utility icons.
  - Detail pages show `← Back` inline with the title and at most **1 smart primary CTA** (`Start` OR `Stop`).
- **Minimal `<= 4`-Route Sidebar (Zero Duplicate Redirect Links):**
  - Keep top-level sidebar items to `3–4` distinct domains (no separate sidebar entries that merely redirect to tabs of another page). Unify overlapping detail pages into one canonical `/projects/[slug]` workspace with clean `307` redirects for legacy URLs.
  - **Zero embedded project lists inside the sidebar; collapsed desktop sidebar MUST be a clean `56px` icon rail with the toggle in the top `48px` header (never an empty column with a bottom-left floating button).**
- **Balanced `items-start` Grids & Rich Overview Cards:**
  - Always apply `items-start` on multi-column card grids so short cards never stretch with empty void; render multi-item tool bands full-width (`col-span-full`).
  - Overview Pinned Cards show high-signal status (`Port`, `Git branch/dirty`, stacked `verified + built` progress, inline `Start/Stop` + `Open` + `Detail`), paired with an actionable **Needs Attention** strip instead of duplicate sidebar Quick Jump pills.

## v5.6 Persistent Table Column Config (`localStorage`), Select All & 1-Letter Compact Status (`U79`)
- **Persistent `localStorage` Table Prefs (`studio_table_prefs_v1:<tableKey>`):**
  - Every `Columns3` Manage Fields table MUST persist `{ visibleCols, wrapText, version: 1 }` in `localStorage` (SSR-safe hydration, validated against `allColIds` so removed/renamed columns never corrupt state, enforcing locked columns & `>= 1` visible column) — never ephemeral component state or `sessionStorage`-only.
- **1-Click `Select All` / `All ✓` & `Reset` in Manage Fields Popover:**
  - The `Manage Fields` header row MUST include both **`Select All`** (switching to **`All ✓`** when 100% of columns are active) and **`Reset`** compact buttons right above the column checkbox list.
- **1-Letter Compact Status Pill in Dense Queue Tables:**
  - Closed trigger pill renders a single monospace code (`w-9 h-7 font-mono text-[11px] font-bold`: `V` `VERIFIED`, `B` `BUILT`, `P` `IN_PROGRESS`, `R` `READY`, `D` `DRAFT`, `F` `NEEDS_FIX`) with full status in `title` tooltip & `aria-label`, while the overlaid `<select>` dropdown displays the full legend (`V · VERIFIED`, `B · BUILT`, etc.).
