# Technical Plan, Contracts & Verification Blueprint (`PLAN.md` — `eoc-helper`)

**Stack:** Local-Only Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · **Plain `.md` Files on Disk (`EOC_VAULT_DIR`)** · **Rebuildable Local SQLite FTS5 Cache (`.cache/eoc-index.db`)** · `gray-matter` · `chokidar` · Zod · Unified / Remark / Rehype / KaTeX / Highlight.js / Mermaid v13 · Milkdown Crepe (lazy) · `diff` v9 · Vitest · Playwright.  
**Explicitly Excluded:** Zero Docker, zero `.devcontainer`, zero cloud Postgres/Neon, zero cloud deploy lock-in.

---

## 1. Library vs. Build-From-Scratch Evaluation (Local-First & Zero-Bloat)

| Feature | Decision | Package / Approach | Rationale |
| :--- | :---: | :--- | :--- |
| **Markdown Vault SSOT** | **Native FS + `gray-matter`** | Node `fs/promises` + `gray-matter` | `.md` files in `~/eoc-vault` stay 100% portable for Claude Code, Obsidian & VS Code. |
| **Rebuildable Local Search Index** | **Local SQLite FTS5** | `node:sqlite` (Node 22+) or `better-sqlite3` | Zero-Docker, `< 10ms` BM25 search + cross-links; `.cache/eoc-index.db` is safely rebuildable anytime. |
| **Live External Edit Sync & Trace Noti** | **Watcher + Native SSE** | `chokidar` + `ReadableStream` SSE (`/api/events/stream`) | Zero extra broker; detects Claude Code edits in `< 150ms`, computes `diff` summary, pushes live UI Toast + Bell update. |
| **Local Terminal / Claude Runner** | **Node `child_process` + SSE** | `spawn()` (or `node-pty` optional) + strict cleanup | Runs `claude` CLI / diagnostic commands in validated `repo_path` or `EOC_VAULT_DIR`; kills child process on disconnect (`U49`). |
| **Interactive Flow & Component Tracer** | **Custom SVG Pan/Zoom + Mermaid** | Pure SVG/Canvas DAG (`flow-tracer.ts`) + lazy `mermaid` v13 | Clickable component nodes + step-by-step trace playback synced to ` ```trace ` blocks with `0 KB` heavy diagram bloat on list views. |
| **Typora WYSIWYG Writer** | **Library (Lazy)** | `@milkdown/crepe` (`ssr: false`) | Proven in `nhonvo-blog`; **`0 KB`** shipped on ops/reader routes. |
| **Operational Calendar & Reminders** | **Build Custom** | `reminder-engine.ts` (~120 LOC) + `.md` files | Plain-MD events in `07_calendar_and_reminders/`, Month/Week/Agenda grid, 30s local reminder tick + SSE/Web Notification. |
| **SNOW & PD Enricher + Lifecycle** | **Build Custom** | `ticket-enricher.ts`, `incident-enricher.ts`, `sla-calculator.ts`, `incident-metrics.ts` | Pure TS matchers + atomic `00_inbox` → `01_active` → `02_resolved` file moves. |
| **PII & Secret Redaction Guard** | **Build Custom** | `redaction-guard.ts` (~100 LOC) | Warns/scrubs tokens, passwords, private keys, and raw PII before writing any `.md` file. |
| **API Validation & Diff** | **Tiny Libs** | `zod` · `diff` v9 (~6 KB) | Strict API contract validation (`U46`) and Claude trace diff previews. |

---

## 2. Complete Local API Contracts (`http://127.0.0.1:3400`)

### 2.1 Overview, Vault Re-Index, Search & Live SSE Event Bus
| Method & Path | Query / Body | Response (`200 OK`) | Notes |
| :--- | :--- | :--- | :--- |
| `GET /api/overview` | — | `{ inboxCounts, activeIncidents[], urgentTickets[], dueReminders[], unreadTraces, latestHandover }` | Single SQLite FTS5 query (`< 10ms`) |
| `GET /api/search` | `?q=&scope=all\|tickets\|incidents\|apps\|contacts\|kb\|reminders&limit=20` | `{ results[], facets, durationMs }` | SQLite FTS5 BM25 + RRF ranking |
| `POST /api/vault/reindex` | `{ forceFull?: boolean }` | `{ scanned, updated, removed, durationMs }` | Rebuilds `.cache/eoc-index.db` from `EOC_VAULT_DIR` |
| `GET /api/events/stream` | — | `text/event-stream` (`trace_update`, `reminder_due`, `vault_sync`, `terminal_done`) | Real-time Bell (`🔔`) + Toast notifications |

### 2.2 SNOW Ticket & PagerDuty Incident Lifecycle APIs (`01_snow_tickets/`, `02_pagerduty_incidents/`)
| Method & Path | Query / Body | Response | File Side Effects (`EOC_VAULT_DIR`) |
| :--- | :--- | :--- | :--- |
| `GET /api/tickets` · `POST /api/tickets` | `?stage=inbox\|active\|resolved&priority=&complexity=&app=` / `{ rawText?, snowNumber?, title?, priority? }` | `TicketList` / `201 TicketDetail` | Redaction check → writes `01_snow_tickets/00_inbox/<id>.md` |
| `POST /api/tickets/[id]/enrich` | `{ appSlug?, moveToActive?: true }` | `200 TicketDetail` | Auto-links App/`repo_path`, Runbooks, Contacts; moves → `01_active/` |
| `GET/PATCH /api/tickets/[id]` | `{ frontmatter?, body?, checklistToggle?, moveToStage? }` | `200 TicketDetail` | Atomic `.md` update / folder move + SQLite re-index |
| `POST /api/tickets/[id]/promote-kb` | `{ targetFolder: "01_snow_sops" \| "03_known_errors", title }` | `201 NoteMeta` | Writes new `.md` in `04_runbooks_and_kedb/` |
| `GET/POST /api/incidents` · `POST /api/incidents/[id]/enrich` | `?stage=&severity=&app=` / `{ pdIncidentId?, title, severity, bridgeUrl? }` | `IncidentList` / `IncidentDetail` | Lifecycle moves `00_inbox/` → `01_active/` → `02_resolved/` |
| `POST /api/incidents/[id]/events` · `postmortem` | `{ kind, message }` / `{ includeTimeline: true }` | `IncidentDetail` / `201 NoteMeta` | Appends timeline line to `.md` / creates Postmortem in `06_handover_and_postmortems/` |

### 2.3 Claude Studio APIs (Skills, MCP Manager, Terminal Runner & Trace Feed)
| Method & Path | Query / Body | Response | Notes |
| :--- | :--- | :--- | :--- |
| `GET /api/claude/skills` · `POST/PATCH /api/claude/skills` | `{ source: "claude"\|"gemini"\|"vault", slug, content, enabled? }` | `{ skills[] }` / `200 SkillDetail` | Reads/writes local `SKILL.md` files (with path guard) |
| `GET /api/claude/mcp` · `PATCH /api/claude/mcp` · `POST /api/claude/mcp/test` | `{ configTarget, serverName, config?, enabled? }` | `{ servers[], tools[] }` / `{ ok, latencyMs, tools[] }` | Inspects/toggles `~/.claude.json` & `.mcp.json` (creates `.bak` before write) |
| `POST /api/claude/terminal/run` | `{ cwd, command, ticketId?, preset?: "trace"\|"runbook"\|"flow" }` | `200 { sessionId }` + SSE stream `GET /api/claude/terminal/[id]/stream` | Validates `cwd` inside `EOC_VAULT_DIR` or registered `repo_path`; kills on close |
| `POST /api/claude/terminal/[id]/kill` | — | `200 { killed: true }` | Clean SIGTERM → SIGKILL cleanup (`U49`) |
| `GET /api/claude/traces` · `POST /api/claude/traces/ack` | `?unreadOnly=1` / `{ ids[] }` | `{ events: TraceUpdateEvent[] }` | Diff summaries when Claude updates `.md` files |
| `GET /api/tickets/[id]/claude-prompt` · `POST /api/mcp` | — / JSON-RPC 2.0 | `{ prompt, files[], repoPath }` / MCP tool result | 1-click Trace Prompt + local read-only MCP server |
| `GET /api/devtools/health` | — | `{ vaultCounts, claudeManagedCount, sqliteStatus, activeTerminals, lintWarnings[] }` | Powers `/claude/devtools` health & Claude-managed audit |
| `POST /api/devtools/clear` | `{ target: "sqlite_cache"\|"read_traces"\|"seed_data"\|"stale_quick_notes"\|"archive_resolved", dryRun: boolean, olderThanDays?: number }` | `{ dryRun, affectedFiles[], deletedCount, rebuiltIndexMs? }` | Mandatory `dryRun: true` preview before any `.md` cleanup (`assertSafeVaultPath()`) |

### 2.4 Operational Calendar, Reminders & Quick Notes APIs (`07_calendar_and_reminders/`)
| Method & Path | Query / Body | Response | File Side Effects |
| :--- | :--- | :--- | :--- |
| `GET /api/calendar` | `?from=YYYY-MM-DD&to=YYYY-MM-DD&kind=` | `{ events[], slaDeadlines[], reminders[] }` | Combines `07_calendar_and_reminders/events/` + `01_active/` SLA dates |
| `POST /api/calendar/reminders` | `{ title, dueAt, remindBeforeMin?, kind, linkedTicket?, linkedIncident?, recurrence? }` | `201 Reminder` | Writes `.md` in `07_calendar_and_reminders/events/` |
| `PATCH /api/calendar/reminders/[id]` | `{ status?: "pending"\|"snoozed"\|"done", snoozeMinutes?: 15\|60\|1440 }` | `200 Reminder` | Updates frontmatter `due_at`/`status` in `.md` |
| `GET/POST /api/notes/quick` · `POST /api/notes/quick/[id]/convert` | `{ content, convertTo?: "ticket"\|"reminder"\|"kb" }` | `QuickNote[]` / `201 CreatedEntity` | Writes/converts `07_calendar_and_reminders/quick_notes/*.md` |

### 2.5 Visual Flow Tracer, App Catalog, Contacts, KB & Learning APIs
| Method & Path | Query / Body | Response | Notes |
| :--- | :--- | :--- | :--- |
| `GET /api/visualize/[appSlug]` | `?ticketId=&incidentId=` | `{ app, components[], edges[], flows[], activeTraceSteps[] }` | Powers interactive Component Card & step-by-step Trace Playback |
| `GET /api/apps` · `GET /api/apps/[slug]` · `GET /api/contacts` | `?tier=&team=&app=` | `AppDetail` (with `repo_path`) / `Contact[]` | Backed by `03_apps_and_flows/` & `05_teams_and_contacts/` |
| `GET /api/kb/notes` · `GET /api/kb/folders` · `GET /api/kb/graph` | `?folder=&center=&depth=1\|2` | `NoteList` / `FolderTreeNode[]` / `{ nodes[], edges[] }` | Full `nhonvo-blog` parity |
| `GET /api/learn/paths` · `GET/POST /api/drills/*` · `GET/POST /api/handover` | — | Curriculum mastery, FSRS-Lite queue, Shift Handover `.md` | Ported from `nhonvo-blog` + EOC handover |

---

## 3. Local SQLite FTS5 Index Schema (`.cache/eoc-index.db` — Rebuildable Cache)

```mermaid
erDiagram
    vault_files ||--o{ vault_links : "source_path"
    vault_files ||--o| snow_tickets_idx : "rel_path"
    vault_files ||--o| pd_incidents_idx : "rel_path"
    vault_files ||--o| apps_idx : "rel_path"
    vault_files ||--o{ components_idx : "app_slug"
    vault_files ||--o{ contacts_idx : "rel_path"
    vault_files ||--o| reminders_idx : "rel_path"
    vault_files ||--o{ trace_events_idx : "rel_path"

    vault_files {
        text rel_path PK
        text slug UK
        text entity_type
        text stage
        text title
        text app_slug
        text tags_json
        text content_sha
        text rendered_html
        text headings_json
        int mtime_ms
        text updated_at
    }

    vault_fts {
        text rel_path
        text title
        text entity_type
        text app_slug
        text tags
        text body_text
    }

    snow_tickets_idx {
        text rel_path PK,FK
        text snow_number
        text ticket_type
        text priority
        text complexity
        text status
        text app_slug
        text waiting_on
        text sla_target_at
        int checklist_done
        int checklist_total
    }

    pd_incidents_idx {
        text rel_path PK,FK
        text pd_incident_id
        text severity
        text status
        text app_slug
        text bridge_url
        text triggered_at
        text acknowledged_at
        text mitigated_at
        text resolved_at
        int mtta_sec
        int mttr_sec
    }

    apps_idx {
        text rel_path PK,FK
        text app_slug UK
        text app_code
        text tier
        text repo_path
        text depends_on_json
        text env_links_json
    }

    components_idx {
        text id PK
        text app_slug FK
        text name
        text kind
        text repo_path
        text owner_team
        text links_json
        text edges_json
    }

    reminders_idx {
        text rel_path PK,FK
        text title
        text kind
        text status
        text due_at
        int remind_before_min
        text recurrence
        text linked_ticket
        text linked_incident
    }

    trace_events_idx {
        int id PK
        text rel_path FK
        text source
        text summary
        text diff_snippet
        int lines_added
        int lines_removed
        boolean read_flag
        text occurred_at
    }
```

---

## 4. Local Security, Memory-Leak Guard & Minimal `.env.local`

- **Localhost Only + CSRF / DNS-Rebinding Guard (`R19–R20`):** Binds `127.0.0.1:3400` by default; all mutating APIs verify `Host`/`Origin` matches `127.0.0.1`/`localhost`; strict CSP (`frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`).
- **Strict Path, Sanitization & No-Shell Validation (`R21–R22`):**
  - `assertSafeVaultPath()` restricts all vault writes/moves to `EOC_VAULT_DIR` (symlink-safe).
  - Terminal Runner & `git-correlator.ts` use `execFile`/`spawn(..., { shell: false })` only (zero `sh -c` interpolation) and validate `cwd` strictly inside `EOC_VAULT_DIR` or a registered App `repo_path`.
  - All Markdown/ticket HTML passes through `rehype-sanitize` / `DOMPurify` (zero raw XSS).
  - MCP Config Manager creates a `.bak` backup before any edit to `~/.claude.json` or `.mcp.json`.
- **Server & Browser Memory-Leak Prevention (`R23–R27`):**
  - Server singletons (`chokidar`, SQLite, SSE client `Set`, terminal `Map`, reminder ticker) guarded on `globalThis` to survive HMR with zero duplicate handles; bounded ring buffers (`<= 500` lines); `req.signal` abort cleanup.
  - Browser uses `BroadcastChannel` shared single-SSE across tabs, mandatory `useEffect` cleanup (`AbortController`, `EventSource.close()`, `cancelAnimationFrame`), virtualized long lists, and `URL.revokeObjectURL()` on exports.
- **PII & Secret Redaction Guard (`redaction-guard.ts`):** Warns/scrubs tokens, passwords, private keys, and customer PII before writing any `.md` file.

| `.env.local` Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `3400` | Local Next.js server port |
| `EOC_VAULT_DIR` | `~/eoc-vault` | Separate local Markdown EOC Vault |
| `EOC_INDEX_DB_PATH` | `.cache/eoc-index.db` | Rebuildable local SQLite FTS5 cache |
| `EOC_CLAUDE_BIN` | `claude` | Local Claude Code CLI binary for Trace Terminal |
| `EOC_REDACTION_MODE` | `warn` (`warn` \| `redact` \| `block`) | PII/secret detection behavior on save |

---

## 5. 3-Layer Local Verification Gate

1. **Layer 1 (Static & Unit — `fast`):** `npx tsc --noEmit && npm test` (100% pass, co-located tests for every helper, enricher, reminder engine, flow tracer, redaction guard, and terminal cleanup).
2. **Layer 2 (Build & 5-Viewport E2E — `ship`):** `npm run build` + Playwright Light/Dark across `360×780`, `412×915`, `682×1024`, `1024×682`, `1280×800` (`0px` overflow, `>= 44×44px` targets, `0` errors).
3. **Layer 3 (Security & Zero-Loss Integrity):** `npm audit --audit-level=high`, path-traversal + redaction + terminal-cleanup tests, and **Zero-Loss SQLite Rebuild Test** (delete `.cache/eoc-index.db` → `npm run vault:reindex` → 100% parity).
