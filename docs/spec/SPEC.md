# Living System & Feature Specification (`SPEC.md` — `eoc-helper`)

> **Project:** `eoc-helper` (`/home/truongnhon/projects/eoc-helper` · `http://127.0.0.1:3400` · **Local-Only · Zero Docker**)  
> **Vault SSOT:** `~/eoc-vault` (`EOC_VAULT_DIR` — Separate local folder outside the app Git repo)  
> **Search/Index Engine:** Pure `.md` files on disk + rebuildable local SQLite FTS5 cache (`.cache/eoc-index.db`)  
> **Reference Base:** `nhonvo-blog` (`/home/truongnhon/projects/nhonvo-blog`)  
> **Lifecycle State:** `SPEC_READY` (MD-Only Architecture & Roadmap Phase — Zero app code scaffolded yet)

---

## 1. Constitution (Non-Negotiable Local-First, EOC & UI Laws)

1. **Local-Only, Zero Docker, Markdown-First SSOT:**
   - Runs strictly on localhost (`http://127.0.0.1:3400`, native Node.js). Never require Docker, `.devcontainer`, cloud Postgres, or cloud hosting.
   - **100% Plain `.md` Files on Disk:** Every SNOW ticket, PagerDuty incident, app architecture/business flow, runbook, team contact, handover, reminder, and quick note is a real `.md` file inside `EOC_VAULT_DIR` (`~/eoc-vault`) so **Claude Code**, **Obsidian**, and **VS Code** can read, grep, and edit them directly.
   - **Rebuildable Local SQLite FTS5 Index (`.cache/eoc-index.db`):** Strictly a derived local cache (gitignored) synced via `chokidar` watcher + SHA-256 diff. Deleting `.cache/eoc-index.db` must never lose data and must rebuild in `< 2s`.
2. **SNOW & PagerDuty Lifecycle Folder Enrichment Law (Primary Focus):**
   - Both SNOW tickets (`01_snow_tickets/`) and PagerDuty incidents (`02_pagerduty_incidents/`) follow `00_inbox/` (raw drop) → `01_active/` (enriched + traced + active triage) → `02_resolved/` (closed archive + 1-click promotion to Runbook/KEDB or Postmortem).
3. **Claude Code Native Studio & Live Tracing Notifications (`CLAUDE.md`):**
   - Every App `.md` stores its local **`repo_path`**.
   - EOC Helper provides a dedicated **Claude Studio (`/claude`)** to manage local **Skills**, **MCP servers**, run local **Terminal / Claude Trace sessions**, and emit **real-time SSE + Bell Notifications** with diff previews whenever Claude updates a ticket/incident `.md` file.
4. **Visual Business Flow, Architecture Component Tracing & Active Learning:**
   - Architecture and business flows are not just static images: components are clickable nodes linked to `repo_path`, contacts, observability links, and live tickets, with **step-by-step request/failure trace playback** and **structured Learning Paths + FSRS-Lite Drills** (`nhonvo-blog` parity).
5. **Operational Calendar, Reminders & Quick Notes:**
   - Track SNOW SLA deadlines, Scheduled Changes (`CHG`), follow-up reminders, on-call shifts, and quick call notes as plain `.md` files (`07_calendar_and_reminders/`) with snoozable local notifications.
6. **Unified Design System (`unified-design-system` `U01–U79`):**
   - Calm Indigo/Cool-Slate 5×2 CSS tokens, flat `1px` borders, `Inter` + `JetBrains Mono` + `.tabular-nums`, `48px` desktop / `52px` mobile calm navbar, **strictly `<= 4` top-level sidebar domains** (`Overview`, `Operations`, `Systems & Flows`, `Claude Studio`) with `56px` collapsed icon rail, 1-line compact `CollectionToolbar`, persistent `localStorage` table columns (`U79`), and **zero hardcoded colors**.
7. **3-Device Responsive Law:** `0px` horizontal overflow, `0` `< 16px` mobile inputs, and `>= 44×44px` touch targets on Samsung Galaxy S23 (`360×780`), Vivo X200 Ultra (`412×915`), and Vivo Pad 3 Pro (`682×1024` portrait · `1024×682` landscape).
8. **Enterprise EOC Privacy, Redaction & Path Safety:**
   - Operational vault lives outside the app repo (`~/eoc-vault`).
   - Built-in **PII & Secret Redaction Guard** (`redaction-guard.ts`) + **`assertSafeVaultPath()`** + terminal command allowlist/cwd guard.
9. **Same-Commit Spec-Code-Test Integrity:** Every code or schema change updates `SPEC.md` (`§2` & `§4.x`), `FEATURE_TREE.md`, `QUEUE.md`, and co-located Vitest tests in the same commit (`fast` → `BUILT`; batched `ship` → `VERIFIED`).

---

## 2. Live System Specification Status Matrix

| # | Specification Domain | Live Status | Target Implementation & Monitored Files / Routes | Detail | Planned Automated Test Assertion |
| :-: | :--- | :---: | :--- | :---: | :--- |
| **1** | **Local Vault Engine, FS Watcher & SQLite FTS5 Index** | `READY (Wave 1)` | `src/lib/vault/fs-store.ts`, `sqlite-index.ts`, `redaction-guard.ts` | `§4.1` | `fs-store.test.ts` + `sqlite-index.test.ts` + `redaction-guard.test.ts` |
| **2** | **SNOW Ticket Folder Lifecycle & Enrichment (`/ops/tickets`)** | `PLANNED (Wave 2)` | `/ops/tickets`, `/ops/tickets/[id]`, `ticket-enricher.ts`, `sla-calculator.ts`, `snow-template.ts` | `§4.2` | `ticket-enricher.test.ts` + `sla-calculator.test.ts` + `snow-template.test.ts` |
| **3** | **PagerDuty Incident Lifecycle & War-Room (`/ops/incidents`)** | `PLANNED (Wave 2)` | `/ops/incidents`, `/ops/incidents/[id]`, `incident-enricher.ts`, `incident-metrics.ts`, `postmortem-builder.ts` | `§4.3` | `incident-enricher.test.ts` + `incident-metrics.test.ts` + `postmortem-builder.test.ts` |
| **4** | **App Catalog, `repo_path` & Escalation Contacts (`/systems`)** | `PLANNED (Wave 3)` | `/systems/apps`, `/systems/apps/[slug]`, `/systems/contacts`, `dependency-graph.ts`, `escalation-router.ts` | `§4.4` | `dependency-graph.test.ts` + `escalation-router.test.ts` |
| **5** | **Knowledge Base, Pro Reader, Typora & Graph (`nhonvo-blog` Parity)** | `PLANNED (Waves 4–5)` | `/kb`, `/kb/[...slug]`, `/graph`, `/admin/notes`, `markdown.ts`, `mermaid-export.ts`, `checklist.ts` | `§4.5` | `markdown.test.ts` + `checklist.test.ts` + `graph-bfs.test.ts` |
| **6** | **Shift Handover & Ops Analytics (`/ops/handover`)** | `PLANNED (Wave 4)` | `/ops/handover`, `handover-digest.ts`, `ops-analytics.ts` | `§4.6` | `handover-digest.test.ts` + `ops-analytics.test.ts` |
| **7** | **STEP 1: Clickable UI Wireframe, Unified Shell (`U01–U79`) & `⌘K` Search** | `READY (Wave 1 · FIRST)` | `EocShell.tsx`, `CommandPalette.tsx`, `CollectionToolbar.tsx`, clickable mock routes for all 4 domains | `§4.7` | `shell-chrome.test.ts` + 5-Viewport Light/Dark Playwright |
| **8** | **Whole DevTools Studio Port (Zero-Docker): Terminal, Skills, MCP, Safe Data Clear, Ports/RAM & Live Trace Noti** | `READY (Wave 1)` | `/claude/{terminal,skills,mcp,devtools}`, `skills-manager.ts`, `mcp-config-manager.ts`, `terminal-runner.ts`, `trace-notifier.ts`, `vault-cleaner.ts`, `vault-linter.ts` | `§4.8` | `skills-manager.test.ts` + `trace-notifier.test.ts` + `vault-cleaner.test.ts` |
| **9** | **Notes, Reminders & Operational Calendar (`/ops/calendar`)** | `PLANNED (Wave 3)` | `/ops/calendar`, `src/lib/calendar/reminder-engine.ts`, `07_calendar_and_reminders/` | `§4.9` | `reminder-engine.test.ts` + Calendar E2E |
| **10** | **Visual Flow & Architecture Component Tracer + Learning Hub (`/systems/visualize`, `/learn`, `/drills`)** | `PLANNED (Waves 3 & 5)` | `/systems/visualize`, `/learn`, `/drills`, `flow-tracer.ts`, `path-synthesizer.ts`, `study-analytics.ts` | `§4.10` | `flow-tracer.test.ts` + `path-synthesizer.test.ts` + `study-analytics.test.ts` |

---

## 3. Master End-to-End Architecture & All-Flows Mega-Chart

```mermaid
flowchart TB
    subgraph Vault ["Separate Local Markdown Vault (~/eoc-vault · 100% SSOT)"]
        V1["01_snow_tickets/\n00_inbox -> 01_active -> 02_resolved"]
        V2["02_pagerduty_incidents/\n00_inbox -> 01_active -> 02_resolved"]
        V3["03_apps_and_flows/\nindex.md (repo_path, components) + Flows"]
        V4["04_runbooks_and_kedb/ · 05_teams_and_contacts/"]
        V5["06_handover_and_postmortems/ · 07_calendar_and_reminders/"]
    end

    subgraph ClaudeEco ["Claude Code & Local Dev Environment"]
        CC["Claude Code CLI\n(CLAUDE.md + Skills + MCP)"]
        SKILLS["Local Skills & MCP Configs\n~/.claude/skills · ~/.claude.json · .mcp.json"]
        REPOS["Local Prod App Repos\n(~/work/payments-api, etc.)"]
    end

    subgraph Engine ["Local Index, Watcher & SSE Bus (Zero Docker)"]
        WATCH["chokidar FS Watcher + SHA-256 Diff\n+ assertSafeVaultPath() + Redaction Guard"]
        SQLITE[("Local SQLite FTS5\n.cache/eoc-index.db (<10ms)")]
        SSE["SSE Live Event Bus (/api/events/stream)\nTrace Update Diffs + Due Reminders"]
    end

    subgraph App ["EOC Helper Super-App (Next.js 15 · http://127.0.0.1:3400)"]
        D1["1. Overview (/)\nLive Ops · Bell Noti · Quick Scratchpad"]
        D2["2. Operations (/ops)\nSNOW · PagerDuty · Handover · Calendar"]
        D3["3. Systems & Flows (/systems · /kb)\nApps · Visual Flow Tracer · Contacts · KB · Learn"]
        D4["4. Claude Studio (/claude)\nTerminal Runner · Skills · MCP · Trace Feed"]
    end

    Vault <--> WATCH
    WATCH <--> SQLITE
    WATCH -->|File Changed / Trace Added| SSE
    SQLITE --> App
    SSE -->|Real-Time Toast + Bell| App
    App -->|Safe Atomic .md Write / Move| WATCH
    D4 <--> SKILLS
    D4 -->|Run Trace Session| CC
    CC <--> Vault
    CC -->|Trace Code| REPOS
```

---

## 4. Deep Per-Domain Specifications

### 4.1 Local Vault Engine, File-First Writer & SQLite FTS5 Index
- **8-Folder Vault Contract (`00_meta`–`07_calendar_and_reminders` in `~/eoc-vault` via `EOC_VAULT_DIR`):**
  1. `00_meta/01_templates/` — Canonical `.md` templates.
  2. `01_snow_tickets/{00_inbox,01_active,02_resolved}/` — SNOW lifecycle folders.
  3. `02_pagerduty_incidents/{00_inbox,01_active,02_resolved}/` — PagerDuty lifecycle folders.
  4. `03_apps_and_flows/<app-slug>/` — `index.md` (`repo_path`, components, deps, observability links) + Business Flow Mermaid/trace `.md` files.
  5. `04_runbooks_and_kedb/{01_snow_sops,02_pagerduty_runbooks,03_known_errors}/` — Runbooks & Known Errors.
  6. `05_teams_and_contacts/` — Team & L1/L2/L3 Escalation Matrices.
  7. `06_handover_and_postmortems/{01_handovers,02_postmortems,03_drills}/` — Handovers, Postmortems & Drills.
  8. `07_calendar_and_reminders/{events,quick_notes}/` — Reminders, SLA/CHG calendar events, and quick call scratchpad notes.
- **Zero-Loss Rebuild:** `.cache/eoc-index.db` is strictly a derived SQLite FTS5 index rebuilt via SHA-256 diff and live-updated by `chokidar`.

### 4.2 SNOW Ticket Folder Lifecycle & Enrichment (`/ops/tickets`)
- **Quick Drop (`00_inbox/`):** Paste raw ServiceNow ticket text → auto-parse `INC/RITM/CHG/PRB`, priority, title → write `01_snow_tickets/00_inbox/<id>.md`.
- **1-Click Enrich (`00_inbox/` → `01_active/`):** Matches App + `repo_path`, top 3 Runbooks, L1/L2/L3 Contacts; injects structured sections (`## Root Cause Trace`, `## Resolution Checklist`, `## SNOW Work-Notes`); moves `.md` to `01_active/`.
- **Small vs. Complex Handling:** Persistent `localStorage` columns (`U79`), SLA countdown badges, split-pane Complex Ticket workspace, 1-click **"Copy SNOW Work-Notes"**, 1-click **"Launch Claude Trace"**, and 1-click **"Promote to Runbook / KEDB"**.

### 4.3 PagerDuty Incident Folder Lifecycle & War-Room (`/ops/incidents`)
- **Alert Drop (`00_inbox/`) → War-Room (`01_active/`) → Closed (`02_resolved/`):** Auto-attaches App `repo_path`, blast-radius dependencies, L2/L3 contacts, and alert runbooks; `Enter`-to-log timeline entries written directly into `.md`; live MTTA/MTTR `.tabular-nums`; 1-click **Executive Status Update Copy** & **Blameless Postmortem `.md` Generator**.

### 4.4 App Catalog, `repo_path` & Escalation Contacts (`/systems/apps`, `/systems/contacts`)
- **App Registry:** Backed by `03_apps_and_flows/<app>/index.md` (`repo_path`, Tier 0–3, components, upstream/downstream dependencies, Grafana/Splunk/Kibana/SNOW/PD links, live ticket/incident badges).
- **Contacts & Escalation Matrix:** Backed by `05_teams_and_contacts/*.md` with L1/L2/L3 ladders, active timezone shift indicator, and `>= 44×44px` 1-tap Copy buttons.

### 4.5 Knowledge Base, Pro Reader, Typora & Graph (`nhonvo-blog` Parity)
- Controlled `FolderTree`, Pro `NoteReaderClient` (lazy Mermaid v13 Pan/Zoom/PNG, Synced Code Tabs for SQL/Splunk/KQL/Bash, Foldable H2/H3, Clickable GFM Checklists persisted back to `.md`, Bimodal `Prose | Cheat-Sheet`, Contextual Backlinks, Revision Diff), lazy `@milkdown/crepe` Typora Writer (`0 KB` on ops/reader routes), `Force | Flow` Graph, and Offline `/saved` cache.

### 4.6 Shift Handover & Ops Analytics (`/ops/handover`)
- Auto-snapshots all `01_active/` SNOW Tickets & PD Incidents into `06_handover_and_postmortems/01_handovers/YYYY-MM-DD-<shift>.md` + 1-click Copy Markdown for Slack/Teams + Repeat-Incident & Runbook Coverage KPI strip.

### 4.7 Unified App Shell (`U01–U79`) & 4-Domain Navigation
- **Minimal `<= 4` Top-Level Sidebar Domains (UDS v5.5):**
  1. **Overview (`/`)** — Live Ops Dashboard + Notification Bell (`🔔`) + Quick Scratchpad.
  2. **Operations (`/ops`)** — `SNOW Tickets` · `PagerDuty Incidents` · `Shift Handover` · `Calendar & Reminders`.
  3. **Systems & Flows (`/systems`)** — `App Catalog` · `Visual Flow & Trace` · `Teams & Contacts` · `Knowledge & Learn` (`/kb`, `/learn`, `/graph`, `/drills`).
  4. **Claude Studio (`/claude`)** — `Trace Terminal` · `Skills Manager` · `MCP Manager` · `Trace Feed` · `DevTools & Clear Data` (`/claude/devtools`).
- **UI Prototype & Whole-Flow Blueprint:** Exact wireframes (Desktop `1280×800`, Pad 3 Pro `1024×682`, Galaxy S23 `360×780`) and end-to-end flows live in `docs/plans/02-ui-prototype-and-whole-flow.md`.

### 4.8 Claude Studio: Skills, MCP Manager, Local Terminal & Live Trace Notifications (`/claude`)
- **Skills Manager (`/claude/skills`):** Discovers and manages local skills (`~/.claude/skills/`, `~/.gemini/config/skills/`, and vault/repo skills) — inspect `SKILL.md`, edit/create EOC custom skills (e.g., `snow-triage`, `pd-postmortem`, `sql-trace`), toggle enabled/disabled, and 1-click insert skill invocation into the Trace Terminal.
- **MCP Manager (`/claude/mcp`):** Reads and manages local MCP server configurations (`~/.claude.json`, `.mcp.json`, and EOC Helper's own `/api/mcp`) — displays server status (`Active | Stopped | Error`), transport (`stdio | http`), discovered tool list, health ping test, and safe JSON/form toggle with automatic backup before write.
- **Integrated Local Terminal & Claude Trace Runner (`/claude/terminal`):**
  - Spawn local `claude` CLI (or diagnostic shell) directly in a ticket's linked App `repo_path` or `~/eoc-vault` with streaming output (SSE/WebSocket), preset quick buttons (**"Trace Ticket in `repo_path`"**, **"Draft Runbook"**, **"Explain Business Flow"**), and session log persistence.
  - Strict local-only guard (`127.0.0.1` only, explicit `cwd` validation, graceful kill on tab close `U49` zero memory/process leaks).
- **Live Tracing Update Notifications (`🔔` Bell + SSE `/api/events/stream`):**
  - `chokidar` detects external `.md` updates from Claude Code, computes a compact `diff` summary (e.g., `INC0012345 · +18 lines in ## Root Cause Trace`), logs to `trace_events_idx`, and pushes a real-time SSE toast + unread badge on the navbar Bell (`🔔`).
  - Clicking a notification opens the exact updated ticket/incident with a **highlighted diff drawer** ("See what Claude updated")!
- **Claude-Managed DevTools & Whole `dev-tools/studio` Port (`/claude/devtools`, Zero-Docker):**
  - **Ported from `dev-tools/studio`:** `/command` → `/claude/terminal`, `/skills` & `/api/skills` → `/claude/skills`, `/api/mcp` & `/api/configs` → `/claude/mcp`, `/ports` & `/ram` & `/activity` & `/api/test-metrics` → `/claude/devtools` (`/docker` is explicitly excluded).
  - **Derived Cache Controls (Zero Data Loss):** 1-click Rebuild SQLite FTS5 Index (`.cache/eoc-index.db`), Clear Read Trace Notifications (`trace_events_idx`), Reset `localStorage` UI/Table Prefs, and Kill Orphan Terminal Sessions.
  - **Vault Data Cleanup (Mandatory Dry-Run Preview Modal):** Safe clear of Seed/Demo notes (`seed: true`), stale `quick_notes` (`> 14d`), stale `00_inbox` drafts, or archive old `02_resolved` files (`> 90d`) — always showing exact file paths before execution and never touching real unflagged `.md` notes without explicit confirmation.
  - **Claude-Managed Data Audit & Macros:** Inspects all Claude-enriched `.md` files, runs Frontmatter/Link/Redaction Lint (`vault-linter.ts`), and provides 1-click Claude Maintenance Macros (*Enrich all `00_inbox`*, *Fix YAML/Broken Links*, *Generate Shift Summary*).

### 4.9 Notes, Reminders & Operational Calendar (`/ops/calendar`)
- **Markdown-Backed Reminders & Events (`07_calendar_and_reminders/events/`):**
  - Plain `.md` files with YAML: `due_at`, `remind_before_min` (e.g. `15`, `60`), `recurrence` (`none | daily | weekly | shift`), `kind` (`sla_deadline | chg_window | follow_up | shift | oncall | study`), `status` (`pending | snoozed | done`), `linked_ticket`, `linked_incident`, `linked_app`.
- **Operational Calendar UI (`Month | Week | Agenda` views):**
  - Automatically overlays **SNOW Ticket SLA deadlines** (`01_active/`), **Scheduled Changes (`CHG`)**, **Custom Follow-Up Reminders**, and **Learning Drill goals**.
  - **Local Reminder Notifications:** Server scheduler checks due items every 30s and pushes SSE + Web Notification API alerts with 1-click **`Snooze 15m` | `Snooze 1h` | `Tomorrow 9am` | `Done`** (updates the `.md` frontmatter).
- **Quick Notes / War-Room Scratchpad (`07_calendar_and_reminders/quick_notes/`):**
  - Always-accessible quick-capture drawer (`N` shortcut or floating action) for jotting call notes/error IDs, with 1-click **"Convert to Reminder"**, **"Attach to Active Ticket"**, or **"Save as KB Note"**.

### 4.10 Visual Flow & Architecture Component Tracer + Learning Hub (`/systems/visualize`, `/learn`, `/drills`)
- **Interactive Business Flow & Architecture Component Visualizer (`/systems/visualize`):**
  - Reads component & edge definitions from `03_apps_and_flows/<app>/index.md` + `business-flow.md` (supports both Mermaid flowcharts and structured `components:` / `flows:` YAML blocks).
  - **Clickable Component Inspector:** Click any component node (e.g., `API Gateway`, `Order Service`, `Kafka Topic`, `Oracle DB`, `External Payment API`) to open a right-side Inspector showing: `repo_path` (with 1-click **"Open in Claude Terminal"**), tech stack, owner team + L2 contact, Grafana/Splunk links, known errors, and currently open SNOW/PD items touching that component.
  - **Step-by-Step Trace Playback Mode:** Renders a ` ```trace ` block (authored manually or by Claude Code inside a ticket/flow `.md`) as an interactive stepper (`Step 1` → `Step 2` → `[ERROR at Step 3]` → `Mitigation`) highlighting active nodes, edges, latencies, and `file:line` references directly on the architecture diagram!
- **Structured EOC Learning Hub (`/learn` & `/drills`):**
  - Ports `nhonvo-blog`'s `/paths` (Mastery Curriculum & Prerequisite Trail Synthesizer via reverse-BFS + Kahn topological sort) and `/drills` (FSRS-Lite `Question :: Answer` flashcards + `12w`/`24w` Activity Heatmap) so you can systematically learn and retain your organization's business flows, architecture components, and critical runbooks.

---

## 5. NFR Budgets & 3-Device Guardrails

| Metric | Budget / Target | Verification Method |
| :--- | :--- | :--- |
| Local SQLite FTS5 `⌘K` Super-Search | `< 10ms` p95 | SQLite FTS5 benchmark |
| Claude `.md` Edit → Live SSE Notification | `< 300ms` | `chokidar` + SSE integration test |
| Vault Re-index (1,000 `.md` files) | `< 1.5s` full / `< 50ms` incremental | SHA-256 diff indexer |
| Terminal Process Hygiene (`U49`) | `0` orphan child processes on close | `terminal-runner.test.ts` cleanup test |
| Mobile Overflow (`360/412/682/1024/1280`) | `0px` (`scrollWidth <= innerWidth`) | 5-Viewport Light/Dark Playwright |
| Security & Privacy | `0` high `npm audit`; `0` path traversal; `0` unredacted secrets; `Host`/`Origin` CSRF + CSP + XSS sanitizer | `redaction-guard.test.ts` + `fs-store.test.ts` + `T040` |
| Server & Browser Memory Hygiene | `0` duplicate HMR watchers; bounded ring buffers (`<= 500`); `1` shared SSE per browser (`BroadcastChannel`); `0` leaked listeners | `T040` Playwright heap/listener soak test |
