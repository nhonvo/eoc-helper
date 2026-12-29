# Feature RFC & Master Roadmap: `01-eoc-super-app-architecture-and-roadmap`

> **Linked Queue ID(s):** `T001`–`T030` (`docs/spec/QUEUE.md`) · **Priority:** `P0`  
> **Effort:** `XL (5-Wave Local-First Super-App Roadmap)` · **Test Scope:** `full`  
> **Lifecycle State:** `Planning (MD-Only Phase)`  
> **Implementation Mode:** `Local-Only (Zero Docker) · Plain .md Vault SSOT + Rebuildable SQLite FTS5 + Claude Studio + Port from nhonvo-blog`

---

## 1. Vision, Role Context & Measurable KPIs

**EOC Helper** is a **local-only, Markdown-first** Production Support Super-App (`http://127.0.0.1:3400`, zero Docker, zero cloud DB) designed to be built and operated hand-in-hand with **Claude Code**:
1. **SNOW & PagerDuty Folder Lifecycle (`00_inbox/` → `01_active/` → `02_resolved/`):** Raw drop → auto-enrich with App `repo_path`, Business Flow, Contacts & Runbooks → trace with Claude → 1-click SNOW Work-Notes / Blameless Postmortem / Runbook Promotion.
2. **Claude Studio (`/claude`):** Manage local **Skills**, **MCP servers**, run local **Terminal / Claude Trace sessions** inside linked `repo_path`s, and receive **Live Tracing Update Notifications (`🔔` Bell + SSE + Diff Drawer)** whenever Claude updates a `.md` file.
3. **Notes, Reminders & Operational Calendar (`/ops/calendar`):** Plain-MD follow-up reminders, SNOW SLA deadlines, Scheduled Changes (`CHG`), shift windows, and instant war-room scratchpad notes (`N` shortcut).
4. **Interactive Visual Flow & Architecture Component Tracer + Learning Hub (`/systems/visualize`, `/learn`, `/drills`, `/kb`):** Clickable business-flow & component diagrams with step-by-step trace playback (` ```trace ` blocks), plus full `nhonvo-blog` Pro Reader, Typora Writer, Learning Paths, Knowledge Graph, and FSRS-Lite On-Call Drills.

---

## 2. Complete 7-Folder Local Vault Taxonomy (`~/eoc-vault`)

```text
~/eoc-vault/ (EOC_VAULT_DIR — 100% Plain .md SSOT)
├── 00_meta/
│   └── 01_templates/                 # 6 canonical EOC templates
├── 01_snow_tickets/                  # PRIMARY FOCUS 1: SNOW Lifecycle
│   ├── 00_inbox/
│   ├── 01_active/
│   └── 02_resolved/
├── 02_pagerduty_incidents/           # PRIMARY FOCUS 2: PagerDuty Lifecycle
│   ├── 00_inbox/
│   ├── 01_active/
│   └── 02_resolved/
├── 03_apps_and_flows/                # App Catalog + repo_path + Components + Flows
│   └── <app-slug>/
│       ├── index.md                  # repo_path, tier, components[], deps, links
│       └── business-flow.md          # Mermaid + clickable component flow & trace steps
├── 04_runbooks_and_kedb/             # Reusable Operational Knowledge
│   ├── 01_snow_sops/
│   ├── 02_pagerduty_runbooks/
│   └── 03_known_errors/
├── 05_teams_and_contacts/            # L1/L2/L3 Escalation Ladders & Shift Contacts
├── 06_handover_and_postmortems/      # Shift Handovers, Postmortems & FSRS Drills
│   ├── 01_handovers/
│   ├── 02_postmortems/
│   └── 03_drills/
└── 07_calendar_and_reminders/        # Operational Calendar, Reminders & Quick Notes
    ├── events/                       # YYYY-MM-DD-slug.md (follow_up, chg_window, shift)
    └── quick_notes/                  # Instant call scratchpad notes
```

---

## 3. Canonical Markdown & Trace Block Contracts

### 3.1 Reminder / Calendar Event `.md` (`07_calendar_and_reminders/events/2026-12-29-followup-l2-payments.md`)
```yaml
---
type: reminder
title: "Follow up with L2 Payments on INC0012345"
kind: follow_up          # sla_deadline | chg_window | follow_up | shift | oncall | study
status: pending          # pending | snoozed | done
due_at: 2026-12-29T14:00:00+07:00
remind_before_min: 15
recurrence: none         # none | daily | weekly | shift
linked_ticket: INC0012345
linked_incident: ""
linked_app: core-payments
---
```

### 3.2 Interactive Flow & Component Trace Block (` ```trace ` inside Ticket or Flow `.md`)
Claude Code (or you) can drop a compact ` ```trace ` YAML block into any ticket/incident or business-flow `.md` so `/systems/visualize` plays back the exact request/failure path step by step:

```yaml
# ```trace
app: core-payments
flow: checkout-settlement
steps:
  - id: 1
    component: checkout-web
    action: "POST /api/v1/checkout/capture"
    status: ok
    latency_ms: 42
  - id: 2
    component: core-payments-api
    action: "PaymentService.capture() -> acquire ledger lock"
    file: "src/services/payment.ts:184"
    status: ok
    latency_ms: 118
  - id: 3
    component: bank-gateway
    action: "HTTP POST /settle -> 504 Gateway Timeout (retry exhausted)"
    file: "src/clients/bank-gateway.ts:92"
    status: error
    latency_ms: 30012
# ```
```

---

## 4. Complete 5-Wave Execution Roadmap (30 Stories)

| Wave | Focus | Stories (`QUEUE.md`) | Key Outcome |
| :--- | :--- | :--- | :--- |
| **Wave 1 (`READY`)** | **Local Vault Engine, SQLite FTS5, SSE Bus & 4-Domain Shell** | `T001`–`T005` | Local `:3400` app (zero Docker), `~/eoc-vault` bootstrap, `<10ms` SQLite FTS5, live `chokidar` + SSE bus, `⌘K` search. |
| **Wave 2** | **SNOW & PagerDuty Lifecycle + Claude Trace Bridge** | `T006`–`T011` | `00_inbox` → `01_active` → `02_resolved` enrichment, SLA/MTTA/MTTR, SNOW Work-Notes, Postmortem `.md`, 1-click Claude Trace Prompt & `/api/mcp`. |
| **Wave 3** | **Claude Studio + Operational Calendar & Quick Notes** | `T012`–`T017` | Live SSE Trace Notifications (`🔔` + Diff Drawer), Local Trace Terminal, Skills Manager, MCP Manager, Calendar/Reminders (Snooze/Done), Quick Scratchpad. |
| **Wave 4** | **Visual Flow/Component Tracer, Systems Catalog, KB & Handover** | `T018`–`T024` | Interactive Component Visualizer + ` ```trace ` playback, App `repo_path` + Blast-Radius DAG, Escalation Contacts, `nhonvo-blog` Pro Reader & Typora, Shift Handover. |
| **Wave 5** | **Learning Hub, Knowledge Graph, Offline PWA & QA Gate** | `T025`–`T030` | `/learn` Mastery Paths, `/drills` FSRS-Lite, `/graph` Force/Flow, `/saved` offline cache, 5-viewport Playwright & Zero-Loss SQLite Rebuild Gate. |

---

## 5. Next Action
All Markdown specifications, folder contracts, Claude Studio specs, Calendar/Reminders, Visual Flow Tracer, and the 30-story `QUEUE.md` are complete and ready for Claude Code.
- Open `/home/truongnhon/projects/eoc-helper` in **Claude Code** — it will auto-load `CLAUDE.md` and can start executing Wave 1 (`T001`–`T005`) immediately!
