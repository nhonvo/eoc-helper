# Feature Tree & Product Roadmap (`FEATURE_TREE.md` — `eoc-helper`)

> **Mandatory Companion SSOT beside `docs/spec/QUEUE.md`** (Local-Only · Zero Docker · Plain `.md` Vault in `~/eoc-vault` + Rebuildable SQLite FTS5 Index).
> **Build-First Order:** Wave 1 builds the **Clickable UI Wireframe FIRST (`T001`)** + **Local Vault/SQLite Engine (`T002`–`T003`)** + **Whole DevTools Studio Port (`T004`–`T006`)**, then wires SNOW/PagerDuty, Visualizer/Calendar, KB, and Learning in Waves 2–5.
> **Status Legend:** `✅ [VERIFIED]` · `🟡 [BUILT]` · `🚧 [IN_PROGRESS]` · `🔧 [FIX]` · `✨ [PLANNED]`

---

## Visual Roadmap Graph (Wave 1 = Wireframe First + Whole DevTools Port)

```mermaid
flowchart LR
    EOC["EOC Helper\n(Local-Only · MD-First)"] --> P0["Wave 1 (READY — BUILD FIRST)\nT001–T006"]
    P0 --> P0A["✨ T001: Clickable Full-App UI Wireframe & UDS v5.6 4-Domain Shell"]
    P0 --> P0B["✨ T002–T003: ~/eoc-vault + SQLite FTS5 + chokidar + SSE Bus"]
    P0 --> P0C["✨ T004–T006: Whole DevTools Studio Port (Terminal · Skills · MCP · Safe Clear · Ports/RAM · Bell Noti · ⌘K)"]

    EOC --> P1["Wave 2: SNOW & PagerDuty Lifecycle\n(T007–T012)"]
    P1 --> P1A["✨ SNOW & PD 00_inbox -> 01_active -> 02_resolved + Auto-Enrich"]
    P1 --> P1B["✨ War-Room Timeline + MTTA/MTTR + Postmortem + Claude Trace Bridge"]

    EOC --> P2["Wave 3: Calendar, Visual Tracer & Systems\n(T013–T018)"]
    P2 --> P2A["✨ Operational Calendar · Reminders (Snooze/Done) · Scratchpad (N)"]
    P2 --> P2B["✨ Interactive Component & Flow Tracer + App repo_path + Contacts"]

    EOC --> P3["Wave 4: Blog-Parity KB & Handover\n(T019–T022)"]
    P3 --> P3A["✨ Port nhonvo-blog Pro Reader · Mermaid · Typora · Handover · 1-Hop Links"]

    EOC --> P4["Wave 5: Learning Hub, Offline Cache & QA\n(T023–T028)"]
    P4 --> P4A["✨ /learn Mastery · /drills FSRS · /graph · /saved Cache · 5-Viewport QA"]

    EOC --> P5["Wave 6: AI-SRE Boosters, Web-Only UI & Security/Memory Gate\n(T029–T040)"]
    P5 --> P5A["✨ Git Change Correlator · Log Analyzer · Similar-Incident · Scribe · Runbook Patcher"]
    P5 --> P5B["✨ Safe-Diag Runner · Postmortem Actions · Token Telemetry · Redacted Shift-Pack"]
    P5 --> P5C["✨ Web-Only Power UI (j/k, Multi-Tab BroadcastChannel, Virtualized Lists) + Security/Memory-Leak Gate"]
```

---

## Nested Feature Tree (4-Domain Sidebar Architecture)

```text
eoc-helper/ (http://127.0.0.1:3400 · Zero Docker · ~/eoc-vault SSOT)
├── ✨ [READY — WAVE 1] 1. Clickable Wireframe, Core Engine & Whole DevTools Studio (/claude)
│   ├── ✨ [T001] STEP 1: Clickable Full-App UI Wireframe (all 4 domains, UDS v5.6 5×2 tokens, 48px/52px navbar + 🔔 Bell, 56px rail, CollectionToolbar, 0px overflow)
│   ├── ✨ [T002] 7-Folder Vault Bootstrap (`~/eoc-vault`) + `assertSafeVaultPath()` + Atomic Write + `redaction-guard.ts`
│   ├── ✨ [T003] Rebuildable SQLite FTS5 Index (`.cache/eoc-index.db`, WAL) + `chokidar` Watcher + SSE Bus (`/api/events/stream`)
│   ├── ✨ [T004] Port DevTools Studio (`/command`, `/skills`, `/api/mcp`, `/api/configs`) -> `/claude/{terminal,skills,mcp}` (zero Docker, clean kill `U49`, `.bak` backup)
│   ├── ✨ [T005] Port DevTools Studio (`/ports`, `/ram`, `/activity`, `/api/test-metrics`) + Safe Data Clear (`DryRunClearModal`) + Vault Linter + Claude Macros -> `/claude/devtools`
│   └── ✨ [T006] Live Tracing Update Notifications (`🔔` Bell + SSE Highlighted Diff Drawer) & `<10ms` SQLite FTS5 `⌘K` Super-Search
│
├── ✨ [PLANNED — WAVE 2] 2. Operations (/ops) — SNOW & PagerDuty Lifecycle
│   ├── ✨ [T007] SNOW Quick-Drop (`00_inbox/`) + Auto-Enrich (`00_inbox/` -> `01_active/`): App `repo_path`, Runbooks, Contacts, SLA
│   ├── ✨ [T008] SNOW Ticket Workbench (`/ops/tickets`): Inbox|Active|Resolved, Small/Complex, Persistent Columns (`U79`), Copy Work-Notes
│   ├── ✨ [T009] Complex Ticket Split-Pane (`/ops/tickets/[id]`): Timeline, Interactive Checklist -> `.md`, Waiting-On, "Promote to Runbook/KEDB"
│   ├── ✨ [T010] PagerDuty Alert Drop & War-Room (`/ops/incidents/[id]`): `00_inbox->01_active->02_resolved`, `Enter`-to-log Timeline, MTTA/MTTR
│   ├── ✨ [T011] 1-Click Blameless Postmortem Generator (`06_handover_and_postmortems/02_postmortems/*.md`) + Exec Status Copy
│   └── ✨ [T012] Claude Code Tracing Bridge (`trace-prompt.ts`): 1-Click "Copy Prompt" / "Run in Terminal" + Read-Only `/api/mcp`
│
├── ✨ [PLANNED — WAVE 3] 3. Calendar, Visual Flow Tracer, App Catalog & Contacts
│   ├── ✨ [T013] Operational Calendar & Reminders (`/ops/calendar`): Month|Week|Agenda, SLA + CHG + Follow-Ups, 30s Local Noti, Snooze/Done
│   ├── ✨ [T014] Quick Notes / War-Room Scratchpad (`N` shortcut): Instant capture + 1-click Convert to Ticket / Reminder / KB
│   ├── ✨ [T015] Application Catalog (`/systems/apps` & `[slug]`): `repo_path`, Tier 0–3, Observability links, Blast-Radius DAG
│   ├── ✨ [T016] Interactive Visual Flow & Architecture Component Tracer (`/systems/visualize`): Clickable Component Inspector + Step-by-Step ` ```trace ` Playback
│   ├── ✨ [T017] Team Contacts & Escalation Matrix (`/systems/contacts`): L1/L2/L3 ladders, timezone shift badge, `>= 44px` 1-tap Copy
│   └── ✨ [T018] Live EOC Command Overview (`/`) Wiring (live inbox counts, Active PD, Urgent SLA, Due Reminders, Unread Traces)
│
└── ✨ [PLANNED — WAVES 4–5] 4. Blog-Parity KB, Handover, Learning Hub & QA Gate
    ├── ✨ [T019] Port `nhonvo-blog` Pro Reader & FolderTree (`/kb/[...slug]`): Lazy Mermaid Pan/Zoom/PNG, Code Tabs, Clickable SOP Checklists, Bimodal Mode
    ├── ✨ [T020] Port Lazy Typora WYSIWYG Writer (`/admin/notes`, `@milkdown/crepe`, `0 KB` on ops/reader) + 6 Templates + Revision Diff
    ├── ✨ [T021] Shift Handover Auto-Snapshot (`/ops/handover`) + Repeat-Incident & Runbook Coverage KPI Strip
    ├── ✨ [T022] 1-Hop Cross-Linking Engine (`Ticket <-> Incident <-> Component <-> App (repo_path) <-> Runbook <-> Contact`)
    ├── ✨ [T023] Structured Learning Hub (`/learn`) · ✨ [T024] FSRS-Lite On-Call Drills (`/drills`)
    ├── ✨ [T025] Obsidian `Force | Flow` Knowledge Graph (`/graph`) · ✨ [T026] Offline `/saved` On-Call Cache
    └── ✨ [T027] 5-Viewport Light/Dark Playwright Suite · ✨ [T028] Zero-Loss SQLite Rebuild & Local Production Ship Gate

└── ✨ [PLANNED — WAVE 6] 5. AI-SRE Boosters, Web-Only Power UI & Security/Memory Hardening (T029–T040)
    ├── ✨ [T029] Recent-Deploy & Git-Change Correlator (read-only `git log` in `repo_path` + `CHG` overlay on `/ops/incidents/[id]` & `/systems/apps/[slug]`)
    ├── ✨ [T030] Log & Stack-Trace Paste Analyzer Drawer (`traceId`, error codes, stack frames -> FTS5 KEDB match + Claude Trace prompt)
    ├── ✨ [T031] Similar-Incident Matcher & Alert-Fatigue Detector (Top 3 `02_resolved/` BM25 matches + `>= 3x/14d` repeat-noise `PRB` badge)
    ├── ✨ [T032] War-Room Scribe (Paste Slack/Teams/Bridge Transcript -> Redacted `## Timeline` & `- [ ]` Action Items)
    ├── ✨ [T033] Self-Updating Runbook Patcher (`diff` v9 side-by-side SOP patch modal when resolving tickets/incidents)
    ├── ✨ [T034] Guardrailed Executable Diagnostic Blocks (` ```bash safe-diag ` read-only allowlist + confirm modal + attach output to ticket)
    ├── ✨ [T035] Postmortem Action-Item Tracker (indexes `- [ ]` tasks from `02_postmortems/` + overdue reminders in `/ops/calendar`)
    ├── ✨ [T036] Claude Token & Subagent Efficiency Telemetry (`/claude/devtools` read-only `~/.claude/` JSONL `Haiku` vs `Sonnet` & cache-hit ledger)
    ├── ✨ [T037] 1-Click Redacted Shift-Pack Exporter (standalone Markdown/HTML active shift brief via `redaction-guard.ts` + `URL.revokeObjectURL`)
    ├── ✨ [T038] Web-Only Power UI: Multi-Tab `BroadcastChannel` Shared SSE, URL-Synced Split-Pane/Filters, `j`/`k` Keyboard Triage & Resizable Panes
    ├── ✨ [T039] Web-Only High-Density Polish: Virtualized Long Tables/Logs, Sticky Context Headers, Diff Minimap & Browser-Native Tab Badges (`(2) EOC`)
    └── ✨ [T040] Web Security & Memory-Leak Hardening Gate (Host/Origin CSRF, CSP, XSS sanitizer, `execFile`-only, `globalThis` singletons, Heap/Listener soak test)
```
