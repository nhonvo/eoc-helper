# UI Prototype & Whole-App Flow Blueprint (`02-ui-prototype-and-whole-flow`)

> **Linked Queue ID(s):** `T001`–`T032` (`docs/spec/QUEUE.md`) · **Priority:** `P0`  
> **Scope:** Complete End-to-End User Flows, ASCII Screen Wireframes (Desktop `1280×800` · Pad 3 Pro `1024×682` · Galaxy S23 `360×780`), Shared Component Contract & Claude-Managed DevTools Data-Clear Flow.  
> **Design System:** `unified-design-system` (`U01–U79`, Indigo/Cool-Slate 5×2 CSS tokens, `0` hardcoded colors, `<= 4` top-level sidebar domains, `1`-line `CollectionToolbar`, `localStorage` persistent columns `U79`).

---

## 1. Whole-App Information Architecture (4-Domain Sidebar)

```mermaid
flowchart LR
    SHELL["EOC Helper Shell (:3400)\n48px/52px Calm Navbar + ⌘K + 🔔 Bell + Theme"] --> D1["1. Overview (/)"]
    SHELL --> D2["2. Operations (/ops)"]
    SHELL --> D3["3. Systems & Flows (/systems · /kb)"]
    SHELL --> D4["4. Claude Studio (/claude)"]

    D1 --> D1A["Live EOC Dashboard · Urgent SLA · Active PD\nDue Reminders · Unread Claude Traces · Quick Scratchpad (N)"]

    D2 --> D2A["SNOW Tickets (/ops/tickets)\nInbox -> Active -> Resolved"]
    D2 --> D2B["PagerDuty Incidents (/ops/incidents)\nWar-Room · Timeline · Postmortem"]
    D2 --> D2C["Shift Handover (/ops/handover)\nAuto-Snapshot · KPI Strip"]
    D2 --> D2D["Calendar & Reminders (/ops/calendar)\nSLA · CHG · Follow-Ups · Scratchpad"]

    D3 --> D3A["App Catalog (/systems/apps)\nrepo_path · Blast-Radius DAG"]
    D3 --> D3B["Visual Flow Tracer (/systems/visualize)\nClickable Components · Step Playback"]
    D3 --> D3C["Teams & Contacts (/systems/contacts)\nL1/L2/L3 Ladders · 1-Tap Copy"]
    D3 --> D3D["Knowledge & Learn (/kb · /learn · /drills · /graph · /saved)\nnhonvo-blog Pro Reader · Typora · FSRS"]

    D4 --> D4A["Trace Terminal (/claude/terminal)\nLocal claude CLI in repo_path"]
    D4 --> D4B["Skills Manager (/claude/skills)\nEdit/Trigger local SKILL.md"]
    D4 --> D4C["MCP Manager (/claude/mcp)\nInspect/Toggle/Test MCP JSON"]
    D4 --> D4D["DevTools & Data Clear (/claude/devtools)\nClaude-Managed Data · Dry-Run Clear · Vault Lint"]
```

---

## 2. End-to-End Whole-App User Flows

### Flow A — SNOW Ticket Lifecycle + Claude Code Trace + Live Notification
```mermaid
sequenceDiagram
    actor U as EOC Engineer
    participant UI as /ops/tickets
    participant FS as ~/eoc-vault (.md)
    participant CC as Claude Code (/claude/terminal)
    participant SSE as SSE Bell (🔔)

    U->>UI: Click "+ Drop SNOW" -> paste raw INC text
    UI->>FS: Write 01_snow_tickets/00_inbox/INC0012345.md
    U->>UI: Click "Enrich"
    UI->>FS: Match App (repo_path), Runbooks, Contacts -> Move to 01_active/
    U->>UI: Click "Run Claude Trace" (or "Copy Claude Prompt")
    CC->>FS: Read INC0012345.md + App repo_path -> Trace code -> Write Root Cause + ```trace + Work-Notes
    FS-->>SSE: chokidar detects edit -> diff v9 -> Push Toast + Bell Badge
    U->>SSE: Click notification -> Inspect Highlighted Diff Drawer
    U->>UI: Run SOP Checklist -> Click "Copy SNOW Work-Notes" -> Click "Resolve"
    UI->>FS: Move to 02_resolved/ (optional 1-click "Promote to Runbook/KEDB")
```

### Flow B — PagerDuty War-Room + Visual Component Tracer + Postmortem
```mermaid
flowchart LR
    A["Drop PD Alert\n(00_inbox/)"] --> B["Auto-Enrich -> 01_active/\nApp + Blast-Radius + L2/L3"]
    B --> C["Open War-Room Split-Pane\nLog Timeline (Enter) · Live MTTA/MTTR"]
    C --> D["Jump to /systems/visualize\nClick Failing Component -> Open repo_path in Claude"]
    D --> E["Mitigate & Copy Exec Update\nMove -> 02_resolved/"]
    E --> F["1-Click Generate Postmortem\n06_handover_and_postmortems/02_postmortems/*.md"]
```

### Flow C — Claude-Managed DevTools & Safe Data Clear Flow (`/claude/devtools`)
```mermaid
flowchart LR
    DEV["Open /claude/devtools"] --> INSP["Inspect Claude-Managed Data\nVault File Counts · SQLite FTS5 Health\nOrphan/YAML Lint · Active Claude Processes"]
    INSP --> ACT{"Choose Clear / Maintenance Action"}
    ACT -->|Safe Cache Clear| C1["Clear SQLite FTS5 + Rebuild\nClear Read Trace Noti\nClear localStorage UI Prefs"]
    ACT -->|Data Hygiene Clear| C2["Clear Seed/Demo .md (seed: true)\nPurge Stale 00_inbox / quick_notes\nArchive Resolved > 90d"]
    ACT -->|Claude Macro| C3["Launch Claude Maintenance Prompt\n(Enrich all inbox / Fix YAML / Audit links)"]
    C1 --> EXEC["Execute Immediately + Toast Proof"]
    C2 --> DRY["Mandatory Dry-Run Preview Modal\nLists Exact .md Paths to Delete/Archive"]
    DRY -->|Confirm| EXEC
    EXEC --> REIDX["Auto Re-Index SQLite FTS5 (<1.5s)"]
```

---

## 3. UI Prototype Wireframes (Desktop · Tablet · Mobile)

### 3.1 Desktop `1280×800` — Live EOC Command Overview (`/`)
```text
+---------------------------------------------------------------------------------------------------+
| [◧] EOC Helper   [ Search Tickets, PD, Apps, Contacts, KB...  ⌘K ]    [+ Drop] [N] [🔔 2] [↻] [☀] |  <- 48px Calm Navbar
+------------------+--------------------------------------------------------------------------------+
| 1. Overview   ●  |  EOC Command Overview                                    [+ SNOW] [+ PagerDuty]|
| 2. Operations    |  ┌──────────────────────┐ ┌──────────────────────┐ ┌──────────────────────┐   |
| 3. Systems & KB  |  | ACTIVE PD INCIDENTS  | | SNOW INBOX / AT RISK | | DUE REMINDERS        |   |
| 4. Claude Studio |  | 1 SEV2 · MTTA 2m 10s | | 3 Inbox · 2 SLA <2h  | | 2 Due Today          |   |
|                  |  └──────────────────────┘ └──────────────────────┘ └──────────────────────┘   |
|                  |                                                                                |
|                  |  ┌─ Active PagerDuty & Urgent SNOW (items-start) ─┐ ┌─ Claude Trace Feed ────┐ |
|                  |  | [SEV2] PD-8821 Gateway 5xx  [War-Room →]       | | 🔔 INC0012345 (+18 ln) | |
|                  |  | [P1]   INC0012345 Pay Timeout (SLA 42m)        | |    Root Cause traced   | |
|                  |  |        [Enrich] [Claude Trace] [Work-Notes]    | |    [View Diff →]       | |
|                  |  | [P2]   RITM009120 Batch Retry (Waiting L2)     | | 🔔 PD-8821 (+12 ln)    | |
|                  |  └────────────────────────────────────────────────┘ |    Flow trace added    | |
|                  |                                                     └────────────────────────┘ |
|                  |  ┌─ Latest Shift Handover ────────────────────────┐ ┌─ Quick Scratchpad (N) ─┐ |
|                  |  | Morning Shift · 4 Active SNOW · 1 Active PD    | | > Call w/ Alice L2...  | |
|                  |  | [Open Handover] [Copy Slack MD]                | | [To Ticket] [Remind]   | |
|                  |  └────────────────────────────────────────────────┘ └────────────────────────┘ |
+------------------+--------------------------------------------------------------------------------+
  ^ 220px Sidebar (collapses to 56px icon rail)
```

### 3.2 Desktop / Pad 3 Pro (`1024×682`) — SNOW Ticket Workbench & Complex Split-Pane (`/ops/tickets/[id]`)
```text
+---------------------------------------------------------------------------------------------------+
| ← Back   [P1] INC0012345 · Payment capture timeout on EU checkout      [Active ▾] [Copy Work-Notes] |
+---------------------------------------------------------------------------------------------------+
| App: core-payments (repo: ~/work/core-payments-api) · Waiting: L2 Payments · SLA: 00:42:15        |
| Actions: [✨ Run Claude Trace] [📋 Copy Claude Prompt] [🔀 Visual Flow] [📚 Promote to Runbook]    |
+------------------------------------------------+--------------------------------------------------+
| LEFT PANE: Triage, Claude Trace & Checklist    | RIGHT PANE: Linked Business Flow / Runbook       |
|                                                | [ Runbook SOP | Business Flow | Contacts | Diff ]|
| ## Root Cause Trace (Updated by Claude 2m ago) |                                                  |
| - `src/clients/bank-gateway.ts:92`             |  ┌────────────────────────────────────────────┐  |
| - 504 timeout when ledger lock > 30s           |  | [Checkout] -> [Pay API] -> [Bank GW 504!]  |  |
|                                                |  |             (Mermaid Pan/Zoom/PNG)         |  |
| ## Resolution Checklist (2 / 4 done) [50%]     |  └────────────────────────────────────────────┘  |
| [x] Verify Splunk error code ERR-5042          |                                                  |
| [x] Check bank-gateway health dashboard        |  ## Diagnostic Queries [ SQL | Splunk | Bash ]   |
| [ ] Re-drive stuck settlement batch            |  ```sql                                          |
| [ ] Confirm 0 dead-letter messages             |  SELECT id, status FROM settlements WHERE ...    |
|                                                |  ```                                             |
| ## Investigation Log                           |                                                  |
| [ 09:15 ] Dropped from SNOW -> Enriched        |  ## Escalation Contacts                          |
| [ 09:18 ] Claude traced lock contention        |  L2 Alice (Payments)  [Copy Slack] [Copy Email]  |
| [+ Add timeline note... (Enter)              ] |                                                  |
+------------------------------------------------+--------------------------------------------------+
```

### 3.3 Desktop — Interactive Business Flow & Architecture Component Tracer (`/systems/visualize`)
```text
+---------------------------------------------------------------------------------------------------+
| App: [ core-payments ▾ ]   Flow: [ Checkout Settlement ▾ ]   Trace: [ INC0012345 (3 steps) ▾ ]    |
| Playback: [ ⏮ ] [ ▶ Play ] [ ⏭ ]   Step 3 / 3: bank-gateway (ERROR · 30012ms)   [Fit] [PNG]      |
+---------------------------------------------------------------+-----------------------------------+
| INTERACTIVE COMPONENT & FLOW CANVAS (Pan / Zoom)              | COMPONENT INSPECTOR               |
|                                                               |                                   |
|   ┌───────────────┐   42ms    ┌───────────────────┐           | Component: bank-gateway           |
|   | checkout-web  | --------> | core-payments-api |           | Kind: External Gateway Client     |
|   |  (Step 1 OK)  |           |   (Step 2 OK)     |           | Repo: ~/work/core-payments-api    |
|   └───────────────┘           └─────────┬─────────┘           | File: src/clients/bank-gateway:92 |
|                                         | 30,012ms            |                                   |
|                                         ▼ [FAIL: 504]         | [✨ Trace in Claude Terminal]     |
|                               ┌───────────────────┐           | [📊 Grafana] [🔎 Splunk]          |
|                               |   bank-gateway    | <--ACTIVE |                                   |
|                               |  (Step 3 ERROR)   |           | Owner: L2 Payments (Alice)        |
|                               └───────────────────┘           | Open Tickets: INC0012345 (P1)     |
|                                                               | Known Errors: ERR-5042 Timeout    |
+---------------------------------------------------------------+-----------------------------------+
```

### 3.4 Desktop — Claude Studio: DevTools & Safe Data Clear (`/claude/devtools`)
```text
+---------------------------------------------------------------------------------------------------+
| Claude Studio Tabs:  [ Trace Terminal ]  [ Skills (12) ]  [ MCP (4) ]  [ Trace Feed ]  [● DevTools]|
+---------------------------------------------------------------------------------------------------+
| VAULT & CLAUDE DATA HEALTH (SSOT: ~/eoc-vault · Cache: .cache/eoc-index.db)                       |
| ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐                  |
| | Total .md Files | | Claude-Enriched | | SQLite FTS5     | | Active Terminals|                  |
| | 148 files       | | 34 tickets/inc  | | Synced (4ms)    | | 1 running [Kill]|                  |
| └─────────────────┘ └─────────────────┘ └─────────────────┘ └─────────────────┘                  |
|                                                                                                   |
| SAFE DATA CLEAR CONTROLS (All Destructive Actions Require Dry-Run Preview)                        |
| ┌─ Derived Caches (Zero Data Loss) ────────────┐ ┌─ Vault Data Cleanup (Dry-Run Required) ──────┐ |
| | [Rebuild SQLite FTS5 Index]  (.cache/*.db)   | | [Clear Seed / Demo Notes] (seed: true · 6)   | |
| | [Clear Read Trace Noti]      (18 read rows)  | | [Clear Stale Quick Notes] (> 14d · 4 files)  | |
| | [Reset UI Table/Theme Prefs] (localStorage)  | | [Archive Old Resolved]    (> 90d · 12 files) | |
| └──────────────────────────────────────────────┘ └──────────────────────────────────────────────┘ |
|                                                                                                   |
| CLAUDE-MANAGED DATA AUDIT & MAINTENANCE MACROS                                                    |
| Frontmatter / Link Lint: 2 warnings (1 missing `repo_path`, 1 broken wikilink) [View Details]     |
| Macros: [✨ Ask Claude: Enrich All 00_inbox] [✨ Ask Claude: Fix YAML Warnings] [✨ Shift Summary]|
+---------------------------------------------------------------------------------------------------+
```

### 3.5 Mobile Galaxy S23 (`360×780`) — On-Call Pocket Layout (`0px` Overflow)
```text
+---------------------------------------+
| [☰]  SNOW Tickets        [⌘K] [🔔] [↻]|  <- 52px Topbar (all targets >= 44×44px)
+---------------------------------------+
| [Search tickets...    ] [Wrap][Cols][≡]|  <- Line 1: 1-line CollectionToolbar (text-base 16px)
| [Inbox (3)] [Active (5)] [Resolved]   |  <- Line 2: 1 horizontal scrollable pill strip
+---------------------------------------+
| ┌───────────────────────────────────┐ |
| | [P1] INC0012345      SLA: 42m  [A]| |  <- Compact card (stacked, 0px overflow)
| | Payment capture timeout EU        | |
| | core-payments · Waiting: L2 Alice | |
| | [Enrich] [Claude Prompt] [Notes]  | |  <- >= 44px touch targets
| └───────────────────────────────────┘ |
| ┌───────────────────────────────────┐ |
| | [P2] RITM009120      SLA: 3h   [A]| |
| | Batch settlement retry request    | |
| └───────────────────────────────────┘ |
|                                       |
|        [ +SNOW | +PD | Flows ]    [↑] |  <- Context-Aware Floating Pill (<=220px) + 44px ↑
+---------------------------------------+
```

---

## 4. Shared UI Component & Keyboard Shortcut Contract

| Component / Shortcut | Behavior & UDS Rule |
| :--- | :--- |
| `EocShell.tsx` | `48px` desktop / `52px` mobile topbar, `4`-domain sidebar (`56px` collapsed rail), `260px` mobile drawer, `🔔` Bell, `↑` Scroll-to-Top (`U04/U77/U78`). |
| `CollectionToolbar.tsx` | Strictly 1 horizontal line (`Search + Wrap + Columns + Grid/Table`) + optional 1 scrollable chip strip; `localStorage` persistent columns `eoc_table_prefs_v1:<key>` (`U79`). |
| `NotificationBellDrawer.tsx` | Subscribes to `/api/events/stream` SSE; displays unread Claude trace diffs & due reminders with 1-click **"View Diff"** / **"Snooze"** / **"Done"**. |
| `DryRunClearModal.tsx` | Required before any vault `.md` deletion/archival in `/claude/devtools`; displays exact file list, count, and backup option before executing. |
| `QuickScratchpadDrawer.tsx` | Global `N` hotkey; writes to `07_calendar_and_reminders/quick_notes/` with 1-click conversion to Ticket / Reminder / KB Note. |
| **Global Shortcuts** | `⌘K` Super-Search · `N` Quick Scratchpad · `[` Toggle Sidebar · `C` Bimodal Cheat-Sheet · `Esc` Close Drawer/Modal. |
