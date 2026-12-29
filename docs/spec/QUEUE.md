# Unified Spec Tasks & Execution Queue (`QUEUE.md` — `eoc-helper`)

> **Single SSOT for Claude Code, Antigravity & `/goal`** (Local-Only · Zero Docker · Plain `.md` Vault in `~/eoc-vault` + Rebuildable SQLite FTS5 Index).
> - **Execution Priority Order:** **Wave 1 (`READY`) builds the Clickable Full-App UI Wireframe FIRST (`T001`), then the Local Vault/SQLite Engine (`T002`–`T003`), then ports the Whole DevTools Studio (`dev-tools/studio`, zero-Docker) & Safe Data Clear into `/claude/*` (`T004`–`T006`)** before wiring live SNOW/PagerDuty/Visualizer backends in Waves 2–5.
> - **Default Execution Mode:** `fast` (`tsc --noEmit && npm test` → commit as `BUILT`) → batched `ship` (`next build` + 5-viewport Playwright + Zero-Loss Rebuild + Layer 3 security → `VERIFIED`).

## Progress

**Overall:** `░░░░░░░░░░░░░░░░░░░░` **0 / 40 stories VERIFIED** (0% · 0 `BUILT`, 6 `READY` in Wave 1, 34 `DRAFT` in Waves 2–6)

| Priority | Total | Verified | Built | In Progress | Ready | Draft |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| P0 | 13 | 0 | 0 | 0 | 6 | 7 |
| P1 | 18 | 0 | 0 | 0 | 0 | 18 |
| P2 | 9 | 0 | 0 | 0 | 0 | 9 |
| P3 | 0 | 0 | 0 | 0 | 0 | 0 |

---

## Wave 1 — Clickable UI Wireframe First + Vault Engine + Whole DevTools Studio Port (Phase 0 · `READY`)

| Priority | ID | Spec / Source | Scope & Acceptance Criteria | Status | Commit | Verification Proof |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| P0 | `T001` | `RFC 02 · SPEC §4.7` | **STEP 1 — Clickable Full-App UI Wireframe & UDS v5.6 4-Domain Shell:** Scaffold Next.js 15 (`:3400`, zero Docker), React 19, TypeScript, Tailwind v4, Vitest, Playwright, Indigo/Cool-Slate 5×2 CSS tokens, `EocShell.tsx` (`48px`/`52px` calm navbar + `🔔` Bell, 4-domain sidebar `Overview \| Operations \| Systems & Flows \| Claude Studio` + `56px` rail, `260px` mobile drawer, floating pill, `↑` scroll-to-top), `CollectionToolbar`, `PaginationBar`, and **clickable wireframe routes** for `/`, `/ops/{tickets,incidents,handover,calendar}`, `/systems/{apps,visualize,contacts}`, `/kb`, `/claude/{terminal,skills,mcp,devtools}` backed by mock/seed state so the whole UX & 3-device layout (`360/412/682/1024/1280`) is verified first. | `READY` | — | Pending Wave 1 (Step 1) |
| P0 | `T002` | `RFC 01 · SPEC §4.1` | **7-Folder Vault Bootstrapper (`~/eoc-vault`), Path Safety & Redaction Guard:** Build `scripts/init-vault.ts` (mirrors `vault-template/`), `assertSafeVaultPath()`, atomic `.tmp -> rename` `.md` store (`fs-store.ts`), self-write echo suppression (`R10`), and `redaction-guard.ts` + co-located Vitest tests (`fs-store.test.ts`, `redaction-guard.test.ts`). | `READY` | — | Pending Wave 1 |
| P0 | `T003` | `RFC 01 · PLAN §3` | **Rebuildable Local SQLite FTS5 Index + `chokidar` Watcher + Live SSE Bus:** Implement `sqlite-index.ts` (`.cache/eoc-index.db`, WAL mode, SHA-256 incremental diff, `vault_fts` + all `*_idx` tables), debounced `chokidar` watcher, `/api/events/stream` SSE bus, and `npm run vault:reindex` + `sqlite-index.test.ts`. | `READY` | — | Pending Wave 1 |
| P0 | `T004` | `RFC 02 · SPEC §4.8` | **Port Whole DevTools Studio — Terminal, Skills & MCP Manager (`/claude/{terminal,skills,mcp}`):** Port `dev-tools/studio` (`/command`, `/skills`, `/api/skills`, `/api/mcp`, `/api/configs`, zero-Docker) into Claude Studio: local `claude` CLI / shell runner in validated `repo_path` or `EOC_VAULT_DIR` (SSE stream + strict `U49` kill cleanup), local `SKILL.md` browser/editor, and `~/.claude.json` / `.mcp.json` manager with `.bak` backup & live ping + unit tests. | `READY` | — | Pending Wave 1 |
| P0 | `T005` | `RFC 02 · SPEC §4.8` | **Port Whole DevTools Studio — Safe Data Clear, Vault Linter, Ports/RAM & Claude Macros (`/claude/devtools`):** Port `/ports`, `/ram`, `/activity`, `/api/test-metrics` + build `vault-cleaner.ts`, `vault-linter.ts`, `GET /api/devtools/health`, `POST /api/devtools/clear`, and `DryRunClearModal.tsx`: 1-click Rebuild SQLite FTS5, Clear Read Traces, Reset UI Prefs, Kill Orphan Terminals, mandatory Dry-Run Clear for `seed: true` / stale `quick_notes` / old `02_resolved`, YAML/link linter, and 1-click Claude Maintenance Macros + unit tests. | `READY` | — | Pending Wave 1 |
| P0 | `T006` | `RFC 01 · SPEC §4.7/4.8` | **Live Tracing Update Notifications (`🔔` Bell + SSE Diff Drawer) & `⌘K` Super-Search:** Build `trace-notifier.ts` (`chokidar` + `diff` v9 → SSE Toast + Bell unread badge + Highlighted Diff Drawer when Claude edits `.md`) and wire `< 10ms` SQLite FTS5 `/api/search` into `CommandPalette.tsx` (`All \| Tickets \| Incidents \| Apps \| Contacts \| KB \| Reminders`) + unit tests. | `READY` | — | Pending Wave 1 |

---

## Wave 2 — SNOW & PagerDuty Folder Lifecycle + Claude Trace Bridge (Phase 1 · `DRAFT`)

| Priority | ID | Spec / Source | Scope & Acceptance Criteria | Status | Commit | Verification Proof |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| P0 | `T007` | `RFC 01 · SPEC §4.2` | **SNOW Quick-Drop (`00_inbox/`) & Auto-Enrich Engine (`00_inbox/` → `01_active/`):** Build `ticket-enricher.ts` & `sla-calculator.ts` (+ unit tests); paste raw SNOW text → create `01_snow_tickets/00_inbox/<id>.md` → 1-click Enrich matches App/`repo_path`, top 3 Runbooks, L1/L2/L3 Contacts, injects structured sections, and moves `.md` to `01_active/`. | `DRAFT` | — | Pending Wave 2 |
| P0 | `T008` | `RFC 01 · SPEC §4.2` | **SNOW Ticket Workbench (`/ops/tickets`):** Build `snow-template.ts` (+ unit tests), wire live SQLite/FS data into `Inbox \| Active \| Resolved` stage tabs, Small/Complex filter, SLA countdown badges, persistent `localStorage` columns (`U79`), 1-letter compact status pills, and 1-click **"Copy SNOW Work-Notes"**. | `DRAFT` | — | Pending Wave 2 |
| P0 | `T009` | `RFC 01 · SPEC §4.2` | **Complex Ticket Split-Pane (`/ops/tickets/[id]`):** Split-pane Desktop/Pad 3 Pro view (Investigation Timeline + Interactive Checklist synced back to `.md` + Waiting-On Contact on left; Linked Business Flow or Runbook on right) + 1-click **"Move to Resolved"** & **"Promote to Runbook / KEDB"**. | `DRAFT` | — | Pending Wave 2 |
| P0 | `T010` | `RFC 01 · SPEC §4.3` | **PagerDuty Incident Lifecycle & War-Room (`/ops/incidents` & `[id]`):** Build `incident-enricher.ts` & `incident-metrics.ts` (MTTA/MTTR `.tabular-nums` + unit tests); `00_inbox/` → `01_active/` → `02_resolved/` moves, rapid `Enter`-to-log timeline written to `.md`, and auto-surfaced blast-radius deps + contacts. | `DRAFT` | — | Pending Wave 2 |
| P0 | `T011` | `RFC 01 · SPEC §4.3` | **1-Click Blameless Postmortem Generator & Exec Update Copy:** Build `postmortem-builder.ts` (+ unit tests) generating `06_handover_and_postmortems/02_postmortems/YYYY-MM-DD-<slug>.md` + 1-click Executive Status Update copy. | `DRAFT` | — | Pending Wave 2 |
| P0 | `T012` | `RFC 01 · SPEC §4.8` | **Claude Code Tracing Bridge & Local `/api/mcp`:** Build `trace-prompt.ts` (1-click **"Copy Claude Trace Prompt"** & **"Run in Claude Terminal"** on every Ticket/Incident) + read-only `/api/mcp` JSON-RPC 2.0 server (`search_vault`, `get_ticket_context`, `lookup_app_repo_and_flow`, `find_escalation_contacts`) + unit tests. | `DRAFT` | — | Pending Wave 2 |

---

## Wave 3 — Calendar/Reminders, Visual Flow Tracer, App Catalog & Contacts (Phase 2 · `DRAFT`)

| Priority | ID | Spec / Source | Scope & Acceptance Criteria | Status | Commit | Verification Proof |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| P1 | `T013` | `RFC 01 · SPEC §4.9` | **Operational Calendar & Reminders (`/ops/calendar`):** Build `reminder-engine.ts` (+ unit tests) over `07_calendar_and_reminders/events/`: `Month \| Week \| Agenda` views overlaying SNOW SLA deadlines, Scheduled Changes (`CHG`), follow-ups & shifts; 30s local ticker pushing SSE/Web Notifications with `Snooze 15m \| 1h \| Tomorrow \| Done`. | `DRAFT` | — | Pending Wave 3 |
| P1 | `T014` | `RFC 01 · SPEC §4.9` | **Quick Notes / War-Room Scratchpad (`N` shortcut):** Wire `QuickScratchpadDrawer.tsx` to `07_calendar_and_reminders/quick_notes/*.md` with 1-click **"Convert to Ticket"**, **"Convert to Reminder"**, or **"Save as KB Note"**. | `DRAFT` | — | Pending Wave 3 |
| P1 | `T015` | `RFC 01 · SPEC §4.4` | **Application Catalog, `repo_path` & Blast-Radius DAG (`/systems/apps` & `[slug]`):** Parse `03_apps_and_flows/<app>/index.md`, display `repo_path` (1-click copy / open in Claude Terminal), Tier 0–3, observability links, and `dependency-graph.ts` (+ unit tests) upstream/downstream blast-radius DAG. | `DRAFT` | — | Pending Wave 3 |
| P1 | `T016` | `RFC 01 · SPEC §4.10` | **Interactive Visual Flow & Architecture Component Tracer (`/systems/visualize`):** Build `flow-tracer.ts` (+ unit tests): interactive SVG Pan/Zoom diagram of app components & business flows; click any node for Component Card (`repo_path`, owner, links, open tickets); **Step-by-Step Trace Playback** highlighting ` ```trace ` steps (`OK` / `ERROR` + `file:line`). | `DRAFT` | — | Pending Wave 3 |
| P1 | `T017` | `RFC 01 · SPEC §4.4` | **Team Contacts & Escalation Matrix (`/systems/contacts`):** Parse `05_teams_and_contacts/*.md`, build `escalation-router.ts` (+ unit tests), L1/L2/L3 ladders per app, active timezone shift badge, and `>= 44×44px` 1-tap Copy Slack/Teams/Email/Phone buttons. | `DRAFT` | — | Pending Wave 3 |
| P1 | `T018` | `RFC 01 · SPEC §4.7` | **Live EOC Command Overview (`/`) Wiring:** Wire `/api/overview` live data into the Overview wireframe (`00_inbox` counts, Active PD Incidents, Urgent SNOW Tickets by SLA, Due Reminders, Unread Claude Traces, Latest Handover). | `DRAFT` | — | Pending Wave 3 |

---

## Wave 4 — `nhonvo-blog` KB Parity, Typora, Shift Handover & Cross-Linking (Phase 3 · `DRAFT`)

| Priority | ID | Spec / Source | Scope & Acceptance Criteria | Status | Commit | Verification Proof |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| P1 | `T019` | `RFC 01 · SPEC §4.5` | **Port `nhonvo-blog` Pro Reader & FolderTree (`/kb` & `/kb/[...slug]`):** Port `markdown.ts`, lazy `mermaid-export.ts` (Pan/Zoom/PNG), `code-tabs.ts` (SQL/Splunk/KQL/Bash), `checklist.ts` (writes toggles back to `.md`), `cheatsheet.ts` (Bimodal `Prose \| Cheat-Sheet`), and `FolderTree.tsx` + unit tests. | `DRAFT` | — | Pending Wave 4 |
| P1 | `T020` | `RFC 01 · SPEC §4.5` | **Port Lazy Typora WYSIWYG Writer (`/admin/notes`) & Revision Diff:** Port `TyporaEditor.tsx` (`@milkdown/crepe`, `ssr: false`, `0 KB` on ops/reader routes) with 6 EOC templates, pre-save redaction guard, and `diff` v9 local snapshot diff modal. | `DRAFT` | — | Pending Wave 4 |
| P1 | `T021` | `RFC 01 · SPEC §4.6` | **Shift Handover Auto-Snapshot (`/ops/handover`) & Ops KPI Strip:** Build `handover-digest.ts` (+ unit tests) snapshotting `01_active/` SNOW & PD items into `06_handover_and_postmortems/01_handovers/YYYY-MM-DD-<shift>.md` + 1-click Copy Markdown + Repeat-Incident & Runbook Coverage KPI strip. | `DRAFT` | — | Pending Wave 4 |
| P1 | `T022` | `RFC 01 · SPEC §4.4/4.10` | **1-Hop Cross-Linking Engine:** Wire unified contextual cross-link sidebars/chips connecting `Ticket ↔ Incident ↔ Component ↔ App (repo_path) ↔ Runbook ↔ Contact` via SQLite `vault_links`. | `DRAFT` | — | Pending Wave 4 |

---

## Wave 5 — Learning Hub, Knowledge Graph, Offline Cache & Local QA Gate (Phase 4 · `DRAFT`)

| Priority | ID | Spec / Source | Scope & Acceptance Criteria | Status | Commit | Verification Proof |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| P2 | `T023` | `RFC 01 · SPEC §4.10` | **Structured EOC Learning Hub (`/learn`):** Port `nhonvo-blog`'s `path-synthesizer.ts` (reverse-BFS + Kahn topological sort) to track mastery across your company's Apps, Business Flows, Architecture Components & Top Runbooks + unit tests. | `DRAFT` | — | Pending Wave 5 |
| P2 | `T024` | `RFC 01 · SPEC §4.10` | **FSRS-Lite On-Call Readiness Drills (`/drills`):** Port `flashcard-parser.ts` & `study-analytics.ts` for `Question :: Answer` architecture/error-code drills + `12w`/`24w` Activity Heatmap + `"Jump to parent runbook →"`. | `DRAFT` | — | Pending Wave 5 |
| P2 | `T025` | `RFC 01 · SPEC §4.5` | **Port Obsidian `Force \| Flow` Knowledge Graph (`/graph`):** Port `graph-forces.ts` & `graph-flow-layout.ts` with 1/2-hop BFS and label LOD connecting Apps, Components, Flows, Runbooks, Tickets & Postmortems. | `DRAFT` | — | Pending Wave 5 |
| P2 | `T026` | `RFC 01 · SPEC §4.5` | **Offline `/saved` On-Call Cache:** Port `nhonvo-blog` `/saved` LRU (`60` pinned docs) for pinned P1 Runbooks & Escalation Contacts (`0ms` offline) + dry-run Workspace JSON Export/Import. | `DRAFT` | — | Pending Wave 5 |
| P1 | `T027` | `RFC 01 · PLAN §5` | **5-Viewport Light/Dark Playwright Capture Suite:** Configure `scripts/capture_and_verify.mjs` covering all routes across `360×780`, `412×915`, `682×1024`, `1024×682`, `1280×800` (`0px` overflow, `>= 44×44px` targets, `0` errors). | `DRAFT` | — | Pending Wave 5 |
| P2 | `T028` | `RFC 01 · PLAN §5` | **Zero-Loss SQLite Rebuild, Security & Local Ship Gate:** Automated Zero-Loss Rebuild test (delete `.cache/eoc-index.db` → `vault:reindex` → 100% parity), path-traversal + redaction + terminal-cleanup tests, `npm audit --audit-level=high`, and verified `npm run build && npm start` on `:3400`. | `DRAFT` | — | Pending Wave 5 |

---

## Wave 6 — AI-SRE Boosters, Web-Only Power UI & Security/Memory Hardening (Phase 5 · `DRAFT`)

| Priority | ID | Spec / Source | Scope & Acceptance Criteria | Status | Commit | Verification Proof |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| P1 | `T029` | `RFC 03 · SPEC §4.4` | **Recent-Deploy & Git-Change Correlator:** Build `git-correlator.ts` using strict `execFile("git", ["log", ...], { shell: false })` on validated `repo_path` (24h/72h commits + stat) overlaid with `CHG` events from `07_calendar_and_reminders/` inside `/ops/incidents/[id]` & `/systems/apps/[slug]` + unit tests. | `DRAFT` | — | Pending Wave 6 |
| P1 | `T030` | `RFC 03 · SPEC §4.2` | **Log & Stack-Trace Paste Analyzer Drawer:** Build `log-analyzer.ts` (+ unit tests) extracting `traceId`/`correlationId`, exception class, HTTP status, error codes, and file/method frames; queries SQLite FTS5 for matching KEDB/`02_resolved/` docs and generates a targeted `repo_path` Claude trace prompt. | `DRAFT` | — | Pending Wave 6 |
| P1 | `T031` | `RFC 03 · SPEC §4.2/4.3` | **Similar-Incident Matcher & Alert-Fatigue Detector:** Run FTS5 BM25 similarity on `00_inbox/` & `01_active/` items to show Top 3 past `02_resolved/` matches (+ 1-click Copy Past Fix) and flag recurring app+error signatures (`>= 3x` in 14d) as `PRB` noise candidates + unit tests. | `DRAFT` | — | Pending Wave 6 |
| P1 | `T032` | `RFC 03 · SPEC §4.3` | **War-Room Scribe (Transcript → Timeline):** Paste Slack/Teams/bridge transcript into `/ops/incidents/[id]`, run `redaction-guard.ts`, parse timestamps/speakers/decisions into `## Timeline` & `- [ ]` action items in `.md` + unit tests. | `DRAFT` | — | Pending Wave 6 |
| P1 | `T033` | `RFC 03 · SPEC §4.5` | **Self-Updating Runbook Patcher:** On resolve (`01_active/` → `02_resolved/`), 1-click **"Suggest Runbook Patch"** diffs ticket `## Root Cause Trace` + `## Resolution Checklist` against linked runbook using `diff` v9 side-by-side modal and patches `.md` atomically. | `DRAFT` | — | Pending Wave 6 |
| P2 | `T034` | `RFC 03 · SPEC §4.8` | **Guardrailed Executable Diagnostic Blocks (`safe-diag`):** Allowlist-only read-only commands (`curl -I`, `dig`, `nslookup`, `git status`, `kubectl get`) rendered with **"Run Diagnostic"** confirm modal in Pro Reader + 1-click append output to active ticket + unit tests. | `DRAFT` | — | Pending Wave 6 |
| P2 | `T035` | `RFC 03 · SPEC §4.6/4.9` | **Postmortem Action-Item Tracker:** Index `- [ ]` items in `06_handover_and_postmortems/02_postmortems/*.md` into SQLite + render **"Open Postmortem Actions"** strip & overdue alerts in `/ops/calendar` + unit tests. | `DRAFT` | — | Pending Wave 6 |
| P2 | `T036` | `RFC 03 · SPEC §4.8` | **Claude Token & Subagent Efficiency Telemetry (`/claude/devtools`):** Read-only parser over `~/.claude/` JSONL logs displaying `Haiku` vs `Sonnet` token split, prompt-cache hit rate, and per-session efficiency in `/claude/devtools` + unit tests. | `DRAFT` | — | Pending Wave 6 |
| P2 | `T037` | `RFC 03 · SPEC §4.6` | **1-Click Redacted Shift-Pack Exporter:** Bundle `01_active/` tickets/incidents, linked runbooks, and contacts through `redaction-guard.ts` into a standalone Markdown/HTML shift brief with mandatory `URL.revokeObjectURL()` cleanup + unit tests. | `DRAFT` | — | Pending Wave 6 |
| P1 | `T038` | `RFC 03 · Rules R16–R18` | **Web-Only Power UI & Multi-Tab Sync:** Shared single-SSE leader election via `BroadcastChannel` (1 SSE stream across all tabs), URL-synced filter/split-pane state (`useSearchParams`), `j`/`k`/`e`/`r` keyboard triage, resizable split-panes (`localStorage`), and dynamic browser tab title badge `(2) EOC Helper`. | `DRAFT` | — | Pending Wave 6 |
| P1 | `T039` | `RFC 03 · Rules R16/R26` | **Web-Only High-Density Virtualization & Sticky UX:** Windowed/virtualized rendering for large ticket/log/terminal tables (`> 100` rows), sticky contextual headers, inline diff minimap, and Web Clipboard + Toast undo bar. | `DRAFT` | — | Pending Wave 6 |
| P0 | `T040` | `RFC 03 · Rules R19–R27` | **Web Security & Memory-Leak Hardening Gate:** Enforce `Host`/`Origin` localhost CSRF middleware (`R19`), strict CSP & `frame-ancestors 'none'` (`R20`), `rehype-sanitize`/DOMPurify XSS audit (`R21`), zero-shell `execFile` audit (`R22`), `globalThis` HMR singletons + bounded buffers (`R23–R24`), and automated Playwright heap/EventSource/listener leak soak test (`R25–R27`). | `DRAFT` | — | Pending Wave 6 |
