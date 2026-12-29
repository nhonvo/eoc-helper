# Subagent Flow Enhancement & Model-Efficiency Plan (`03-subagent-flow-and-model-efficiency-plan`)

> **Status:** `AGENTS_READY · APP_PLAN_ONLY` (6 `.claude/agents/*.md` subagents + `reference/devtools-kit/` ready; zero Next.js `src/**` app code scaffolded yet)  
> **Scope:** Review of `eoc-helper` implementation flow, `.claude/agents/` subagent architecture, strict **`<= Claude Sonnet`** model + thinking-effort tiering across `T001`–`T040`, Web-Only UI Enhancements, Security & Memory-Leak Hardening (`R16`–`R27`), and portable credential-free DevTools reference kit (`reference/devtools-kit/`).

---

## 1. Review of Current `eoc-helper` Implementation Flow

### 1.1 What Works Well
- **Self-Contained Spec & Skills:** `CLAUDE.md`, `GEMINI.md`, `docs/rules/EOC_ENGINEERING_RULES.md`, `vault-template/`, and 3 local skills in `.claude/skills/` make the repo cleanly portable.
- **Wave-1 Wireframe-First Order:** Building `T001` (clickable full-app wireframe) before backend wiring de-risks 3-device responsive UX early.
- **Atomic `fast` -> Batched `ship` Gate:** Running `tsc --noEmit && npm test` per story and batching `next build` + 5-viewport Playwright saves significant build time.

### 1.2 Gaps & Bottlenecks Found
1. **Monolithic Single-Agent Execution (`START_HERE.md`):**
   - The kickoff prompt tells one main Claude Code session to read 6+ large docs + 3 skills and implement all 6 Wave 1 stories (`T001`–`T006`) sequentially.
   - **Impact:** Rapid context bloat (50–80K tokens before writing line 1), degraded code adherence by `T004–T006`, and high cost when running one heavy model for mechanical tasks (scaffolding, doc sync, test reruns).
2. **Zero `.claude/agents/` Subagents Defined:**
   - `.claude/` currently only bundles `.claude/skills/`. There are no custom subagent definitions isolating read-only research, UI building, backend engines, test verification, or spec syncing.
3. **No Model Cap (`<= Sonnet`) or Thinking-Effort Budget Per Task:**
   - Simple tasks (Vitest execution, `SPEC.md`/`QUEUE.md` sync, CRUD routes, static views) do not need Sonnet high-effort reasoning; using Haiku (`low`) or Sonnet (`low`/`medium`) cuts cost/latency by ~55–65% without losing quality.
4. **Missing Portable `dev-tools/studio` Reference Code for New Computers:**
   - `T004` and `T005` instruct Claude to *"Port `dev-tools/studio` (`/command`, `/skills`, `/api/skills`, `/api/mcp`, `/api/configs`, `/ports`, `/ram`, `/activity`, `/api/test-metrics`)"*, but those files live outside `eoc-helper/` in `../dev-tools/studio`. On a brand-new computer, Claude won't have them unless a **credential-free portable copy** is bundled inside `eoc-helper/reference/devtools-kit/`.
   - *(Note: Same portability consideration applies to `nhonvo-blog` references in Waves 4–5 `T019–T026` — can be bundled later in a separate `reference/blog-kit/` before Wave 4 if needed.)*
5. **Minor Spec Drift to Clean Up Before Wave 1:**
   - `START_HERE.md` & `CLAUDE.md` still mention `32-story queue (T001–T032)` and Wave 1 `T001–T005`, whereas `docs/spec/QUEUE.md`, `FEATURE_TREE.md`, and `docs/README.md` have **28 stories (`T001`–`T028`)** with Wave 1 = `T001`–`T006`.
   - `SPEC.md §4.1` says "7-Folder Vault Contract" but lists 8 directories (`00_meta` through `07_calendar_and_reminders`).

---

## 2. Model & Thinking-Effort Tiering Policy (`<= Claude Sonnet` Cap)

Every agent and task is capped at **Claude Sonnet** (`sonnet`) or **Claude Haiku** (`haiku`). Opus is **not** used.

| Tier | Model | Thinking Effort | When to Use | Relative Cost |
| :--- | :--- | :---: | :--- | :---: |
| **T1 — Fast Utility** | `haiku` | `low` | Spec/codebase lookup, JIT rule extraction, running `tsc`/`vitest`/`audit`, updating `SPEC.md`/`QUEUE.md`/`FEATURE_TREE.md`, mechanical boilerplate | `1x` |
| **T2 — Light Code** | `sonnet` | `low` | Simple CRUD API routes, static/template generators, straightforward UI pages following an established pattern | `~3x` |
| **T3 — Standard Build** | `sonnet` | `medium` | Orchestrator coordination, UDS v5.6 multi-viewport UI components, enrichers, calendar/reminder logic, Mode A ticket tracing | `~5x` |
| **T4 — Deep Engineering** | `sonnet` | `high` | Concurrency/stateful/security-critical engines ONLY: SQLite FTS5 + `chokidar` + SSE bus (`T003`), local process/terminal lifecycle (`T004`), interactive SVG Flow Tracer (`T016`), graph/BFS algorithms (`T023`, `T025`) | `~8x` |

---

## 3. Planned Subagent Architecture (`.claude/agents/*.md`)

When approved, create 6 focused subagents in `.claude/agents/` so the main session stays lean (< 35% context) and delegates heavy file reads/writes cleanly:

| Subagent Name | Model | Effort | Tool Scope | Primary Responsibility |
| :--- | :---: | :---: | :--- | :--- |
| **`spec-explorer`** | `haiku` | `low` | Read-only (`Read`, `Grep`, `Glob`) | Reads `SPEC.md`, `PLAN.md`, `QUEUE.md`, `reference/devtools-kit/`, and matching `ui-ux-rules.csv` rows; returns a compact `<= 80`-line implementation brief so builders never load whole docs. |
| **`ui-wireframe-builder`** | `sonnet` | `medium` | `Read`, `Write`, `Edit`, `Glob`, `Grep` | Builds UDS v5.6 React 19 / Tailwind v4 components, shells, drawers, and responsive 3-device layouts (`src/app/**`, `src/components/**`). |
| **`backend-engine-builder`** | `sonnet` | `medium` *(override `high` for T4 stories)* | `Read`, `Write`, `Edit`, `Bash` (tests only), `Glob`, `Grep` | Builds `src/lib/**`, `src/app/api/**`, `scripts/**`, and co-located `*.test.ts` Vitest suites. |
| **`test-verifier`** | `haiku` | `low` | `Bash`, `Read`, `Grep` | Runs Layer 1 (`npx tsc --noEmit && npm test`), checks `assertSafeVaultPath()` / redaction / zero hardcoded paths, parses failures into exact `file:line` fix lists. |
| **`spec-syncer`** | `haiku` | `low` | `Read`, `Edit` (restricted to `docs/**`) | Updates `SPEC.md §2`, `FEATURE_TREE.md`, and `QUEUE.md` (`BUILT` / `VERIFIED`) in lockstep before the atomic commit. |
| **`eoc-tracer`** *(Mode A Ops)* | `sonnet` | `medium` | Read-only on `repo_path`; Write on `EOC_VAULT_DIR` | Traces SNOW tickets / PagerDuty incidents in production repos and enriches vault `.md` files with `file:line` + ` ```trace ` blocks + redaction guard. |

### Phase 0 — Mandatory Pre-Flight Re-Clarification & Plan Update (On Any New Computer)

Before writing any code in Wave 1 on a new machine, the Main Orchestrator (`sonnet`, `medium`) + `spec-explorer` (`haiku`, `low`) MUST:
1. **Probe Host OS & Runtime:** Detect OS (`Linux` / `macOS` / `Windows` / `WSL2`), shell, Node.js version (choose native `node:sqlite` on Node 22.5+ vs `better-sqlite3`), `git`, `claude` CLI path, and local `~/.claude/` + `EOC_VAULT_DIR` paths.
2. **Ground Against Bundled Data Sources:** Inspect actual files in `reference/devtools-kit/`, `reference/blog-kit/`, `vault-template/`, and `.claude/skills/` to verify real exports, package versions, and OS-specific adaptations (e.g., Linux `/proc/meminfo` vs cross-OS `os.totalmem()`, POSIX `SIGTERM`/`SIGKILL` vs Windows `taskkill`, port scanning commands `ss`/`lsof`/`netstat`).
3. **Re-Clarify & Update the Plan:** Surface any OS/toolchain/path questions to the user, update `docs/spec/PLAN.md`, `docs/spec/QUEUE.md`, and this plan with exact machine-verified choices, and confirm before starting `W1-A`.

### Enhanced Execution Flow (Per Story & Per Wave)

```mermaid
flowchart LR
    MAIN["Main Orchestrator\n(Sonnet · Medium)"] --> EXP["1. spec-explorer\n(Haiku · Low · Read-Only)\nReturns <=80-line Context Pack"]
    EXP --> BUILD{"2. Parallel Disjoint Builders"}
    BUILD -->|UI Routes/Components| UI["ui-wireframe-builder\n(Sonnet · Low/Med)"]
    BUILD -->|Lib/APIs/Tests| BE["backend-engine-builder\n(Sonnet · Med/High)"]
    UI --> VER["3. test-verifier\n(Haiku · Low)\ntsc + vitest + hygiene"]
    BE --> VER
    VER -->|Fail: exact file:line| BUILD
    VER -->|Pass| SYNC["4. spec-syncer\n(Haiku · Low)\nSPEC + FEATURE_TREE + QUEUE"]
    SYNC --> COMMIT["5. Main Orchestrator\nAtomic Git Commit (1 story)\n+ Context Compact/Reset"]
```

### Context & Token Hygiene Rules
1. **Never load full skills in the main session:** `spec-explorer` (`haiku`) extracts only the 8–12 relevant `Uxx` / `Rxx` / `Cxx` rule IDs for the current story.
2. **Disjoint-File Parallelism Only:** Only run 2 builders in parallel when they touch strictly non-overlapping directories (e.g., `T001` UI shell vs `T002` Vault FS engine).
3. **Fresh Context Between Waves:** Run `/compact` (or start a fresh session) after every 2–3 stories or at every Wave boundary; rely on `QUEUE.md` + `SPEC.md §2` as persistent state.
4. **Fail-Fast Verification:** `test-verifier` (`haiku`) runs `npx tsc --noEmit && npm test` and returns only failing test output + `file:line`, keeping main context clean.

---

## 4. Per-Task Efficiency Matrix (`T001`–`T028`)

### Wave 1 — Wireframe First + Vault Engine + DevTools Port (`READY`)

| ID | Story Summary | Primary Agent | Model | Effort | Parallel Group | Reference Input |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| `T001` | Clickable Full-App UI Wireframe & UDS v5.6 4-Domain Shell | `ui-wireframe-builder` | `sonnet` | `medium` | **W1-A** *(parallel w/ T002)* | `reference/devtools-kit/components/*`, `RFC 02` |
| `T002` | 7-Folder Vault Bootstrapper, Path Guard & Redaction Guard | `backend-engine-builder` | `sonnet` | `medium` | **W1-A** *(parallel w/ T001)* | `reference/devtools-kit/lib/paths.ts`, `vault-template/` |
| `T003` | Rebuildable SQLite FTS5 + `chokidar` Watcher + Live SSE Bus | `backend-engine-builder` | `sonnet` | **`high`** | **W1-B** *(after T002)* | `PLAN.md §3` (WAL + echo suppression + SSE) |
| `T004` | Port DevTools Studio: Terminal, Skills & MCP (`/claude/{terminal,skills,mcp}`) | `backend-engine-builder` + `ui-wireframe-builder` | `sonnet` | **`high`** *(terminal)* / `low` *(UI)* | **W1-C** *(parallel w/ T005)* | `reference/devtools-kit/lib/{skills,skill-store,configs,log-ring-buffer}.ts` |
| `T005` | Port DevTools Studio: Safe Data Clear, Vault Linter, Ports/RAM (`/claude/devtools`) | `backend-engine-builder` + `ui-wireframe-builder` | `sonnet` | `medium` | **W1-C** *(parallel w/ T004)* | `reference/devtools-kit/lib/{system,activity-log,port-preflight,backup-diff}.ts` |
| `T006` | Live Trace Bell Notifications (`🔔` + Diff Drawer) & `⌘K` Super-Search | `ui-wireframe-builder` + `backend-engine-builder` | `sonnet` | `medium` | **W1-D** *(after T001+T003)* | `reference/devtools-kit/components/StudioCommandPalette.tsx` |

### Wave 2 — SNOW & PagerDuty Lifecycle + Claude Trace Bridge (`DRAFT`)

| ID | Story Summary | Primary Agent | Model | Effort | Parallel Group |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `T007` | SNOW Quick-Drop (`00_inbox/`) & Auto-Enrich (`-> 01_active/`) | `backend-engine-builder` | `sonnet` | `medium` | **W2-A** *(parallel w/ T010)* |
| `T008` | SNOW Ticket Workbench (`/ops/tickets`, `U79` columns, Work-Notes) | `ui-wireframe-builder` | `sonnet` | `low` | **W2-B** *(after T007)* |
| `T009` | Complex Ticket Split-Pane (`/ops/tickets/[id]`, Checklist -> `.md`) | `ui-wireframe-builder` | `sonnet` | `medium` | **W2-B** *(parallel w/ T008)* |
| `T010` | PagerDuty Incident Lifecycle & War-Room (`/ops/incidents` & `[id]`) | `backend-engine-builder` + `ui-wireframe-builder` | `sonnet` | `medium` | **W2-A** *(parallel w/ T007)* |
| `T011` | 1-Click Blameless Postmortem Generator & Exec Update Copy | `backend-engine-builder` | `sonnet` | `low` | **W2-C** *(after T010)* |
| `T012` | Claude Code Tracing Bridge (`trace-prompt.ts`) & Read-Only `/api/mcp` | `backend-engine-builder` | `sonnet` | `medium` | **W2-C** *(parallel w/ T011)* |

### Wave 3 — Calendar, Visual Flow Tracer, App Catalog & Contacts (`DRAFT`)

| ID | Story Summary | Primary Agent | Model | Effort | Parallel Group |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `T013` | Operational Calendar & Reminders (`/ops/calendar`, 30s ticker) | `backend-engine-builder` + `ui-wireframe-builder` | `sonnet` | `medium` | **W3-A** *(parallel w/ T015, T017)* |
| `T014` | Quick Notes / War-Room Scratchpad (`N` shortcut + Convert) | `ui-wireframe-builder` | `sonnet` | `low` | **W3-B** *(after T013)* |
| `T015` | Application Catalog, `repo_path` & Blast-Radius DAG (`/systems/apps`) | `backend-engine-builder` + `ui-wireframe-builder` | `sonnet` | `medium` | **W3-A** *(parallel w/ T013, T017)* |
| `T016` | Interactive Visual Flow & Architecture Component Tracer (`/systems/visualize`) | `ui-wireframe-builder` + `backend-engine-builder` | `sonnet` | **`high`** | **W3-B** *(after T015)* |
| `T017` | Team Contacts & Escalation Matrix (`/systems/contacts`) | `ui-wireframe-builder` | `sonnet` | `low` | **W3-A** *(parallel w/ T013, T015)* |
| `T018` | Live EOC Command Overview (`/`) Wiring | `ui-wireframe-builder` | `sonnet` | `low` | **W3-C** *(after T013–T017)* |

### Wave 4 — `nhonvo-blog` KB Parity, Typora, Handover & Cross-Linking (`DRAFT`)

| ID | Story Summary | Primary Agent | Model | Effort | Parallel Group |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `T019` | Port `nhonvo-blog` Pro Reader & FolderTree (`/kb`) | `ui-wireframe-builder` | `sonnet` | `medium` | **W4-A** *(parallel w/ T021)* |
| `T020` | Port Lazy Typora WYSIWYG Writer (`/admin/notes`) & Revision Diff | `ui-wireframe-builder` | `sonnet` | `medium` | **W4-B** *(after T019)* |
| `T021` | Shift Handover Auto-Snapshot (`/ops/handover`) & Ops KPI Strip | `backend-engine-builder` | `sonnet` | `low` | **W4-A** *(parallel w/ T019)* |
| `T022` | 1-Hop Cross-Linking Engine (`vault_links`) | `backend-engine-builder` | `sonnet` | `medium` | **W4-B** *(parallel w/ T020)* |

### Wave 5 — Learning Hub, Graph, Offline Cache & Local QA Gate (`DRAFT`)

| ID | Story Summary | Primary Agent | Model | Effort | Parallel Group |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `T023` | Structured EOC Learning Hub (`/learn`, reverse-BFS + Kahn topo sort) | `backend-engine-builder` | `sonnet` | **`high`** | **W5-A** *(parallel w/ T024)* |
| `T024` | FSRS-Lite On-Call Readiness Drills (`/drills`) | `backend-engine-builder` + `ui-wireframe-builder` | `sonnet` | `medium` | **W5-A** *(parallel w/ T023)* |
| `T025` | Obsidian `Force \| Flow` Knowledge Graph (`/graph`) | `ui-wireframe-builder` | `sonnet` | **`high`** | **W5-B** |
| `T026` | Offline `/saved` On-Call Cache (LRU 60 + Dry-Run JSON Export) | `ui-wireframe-builder` | `sonnet` | `low` | **W5-B** *(parallel w/ T025)* |
| `T027` | 5-Viewport Light/Dark Playwright Capture Suite | `test-verifier` + `ui-wireframe-builder` | `sonnet` (`low`) / `haiku` (`low`) | `low` | **W5-C** |
| `T028` | Zero-Loss SQLite Rebuild, Security & Local Ship Gate | `test-verifier` | `haiku` | `low` | **W5-C** |

### Wave 6 — AI-SRE Boosters, Web-Only Power UI & Security/Memory Hardening (`DRAFT`)

| ID | Story Summary | Primary Agent | Model | Effort | Parallel Group |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `T029` | Recent-Deploy & Git-Change Correlator (`execFile` `git log` + `CHG`) | `backend-engine-builder` | `sonnet` | `low` | **W6-A** *(parallel w/ T030, T031)* |
| `T030` | Log & Stack-Trace Paste Analyzer Drawer (`traceId`, error codes, FTS5) | `backend-engine-builder` + `ui-wireframe-builder` | `sonnet` | `medium` | **W6-A** *(parallel w/ T029, T031)* |
| `T031` | Similar-Incident Matcher & Alert-Fatigue `PRB` Detector | `backend-engine-builder` | `sonnet` | `low` | **W6-A** *(parallel w/ T029, T030)* |
| `T032` | War-Room Scribe (Paste Bridge Transcript → Redacted Timeline) | `backend-engine-builder` | `haiku` | `low` | **W6-B** *(parallel w/ T033)* |
| `T033` | Self-Updating Runbook Patcher (`diff` v9 side-by-side SOP patch) | `ui-wireframe-builder` | `sonnet` | `medium` | **W6-B** *(parallel w/ T032)* |
| `T034` | Guardrailed Executable Diagnostic Blocks (`safe-diag` allowlist) | `backend-engine-builder` | `sonnet` | `medium` | **W6-C** *(parallel w/ T035, T036)* |
| `T035` | Postmortem Action-Item Tracker (SQLite index + Calendar reminders) | `backend-engine-builder` | `sonnet` | `low` | **W6-C** *(parallel w/ T034, T036)* |
| `T036` | Claude Token & Subagent Efficiency Telemetry (`~/.claude/` JSONL) | `backend-engine-builder` | `sonnet` | `low` | **W6-C** *(parallel w/ T034, T035)* |
| `T037` | 1-Click Redacted Shift-Pack Exporter (MD/HTML + `URL.revokeObjectURL`) | `backend-engine-builder` | `sonnet` | `low` | **W6-D** *(parallel w/ T038, T039)* |
| `T038` | Web-Only Power UI (`BroadcastChannel` shared SSE, URL sync, `j`/`k`, tab badge) | `ui-wireframe-builder` | `sonnet` | `medium` | **W6-D** *(parallel w/ T037, T039)* |
| `T039` | Web-Only High-Density Polish (virtualized tables/logs, sticky headers, diff minimap) | `ui-wireframe-builder` | `sonnet` | `medium` | **W6-D** *(parallel w/ T037, T038)* |
| `T040` | Web Security & Memory-Leak Hardening Gate (`R19–R27` + Playwright soak test) | `backend-engine-builder` + `test-verifier` | `sonnet` (`high`) / `haiku` (`low`) | **`high`** | **W6-E** *(final gate)* |

> **Summary Distribution (40 Stories):** `sonnet/high` = **6** stories (`T003`, `T004`, `T016`, `T023`, `T025`, `T040`), `sonnet/medium` = **19** stories, `sonnet/low` = **13** stories, `haiku/low` = **2** full stories (`T028`, `T032`) + **every** `spec-explorer`, `test-verifier`, and `spec-syncer` step across all 40 stories.

---

## 5. Portable DevTools Reference Kit (`reference/devtools-kit/`)

To make `eoc-helper` **100% self-contained on a new computer** without copying any credentials, OAuth tokens, Docker configs, or personal paths from `dev-tools/studio`, the clean reference code is bundled into `reference/devtools-kit/`:

- **Included (`reference/devtools-kit/`):**
  - `lib/`: `paths.ts`, `skills.ts`, `skill-store.ts` (+ test), `configs.ts`, `system.ts`, `activity-log.ts` (+ test), `table-column-prefs.ts` (+ test), `backup-diff.ts` (+ test), `log-ring-buffer.ts` (+ test), `port-preflight.ts` (+ test)
  - `hooks/`: `useFocusTrap.ts`
  - `components/`: `CollectionToolbar.tsx`, `PaginationBar.tsx`, `StudioCommandPalette.tsx`, `ThemeToggle.tsx`, `InteractiveTerminalPanel.tsx`, `ActivityLogPanel.tsx`, `TestMetricsPanel.tsx`, `ui/primitives.tsx`
  - `api/`: reference routes for `skills/`, `mcp/`, `configs/`, `test-metrics/` *(note: `requireStudioAuth` from `bridge-security` must be replaced with local-only `127.0.0.1` + `assertSafeVaultPath()` when porting in `T004`/`T005`)*
- **Explicitly Excluded (Zero-Credential & Zero-Docker Guarantee):**
  - `bridge-security.ts` (personal domain `hub.truongnhon.cv` & bridge token)
  - `tunnel.ts`, `tunnel-utils.ts`, `AppTunnelBar.tsx`, `useTunnelRegistry.ts` (Cloudflare Quick Tunnel)
  - `vibecode.ts`, `agy.ts`, `terminal-prefs.ts` (personal `/home/truongnhon` paths & OAuth paths)
  - `docker/`, `CommandDockerPanel.tsx` (violates `R03` zero-Docker)
  - `apps.json`, `agent-kit.config.json`, `project-env.ts`, `remote/` (personal machine registry & `.env` files)

---

## 6. Recommended Next Steps (Once You Approve This Plan)

1. **Fix Spec Drift (1 tiny doc pass):** Align `START_HERE.md` & `CLAUDE.md` to `28 stories (T001–T028)` / Wave 1 `T001–T006` and update `SPEC.md §4.1` folder count wording.
2. **Create `.claude/agents/*.md`:** Scaffold the 6 subagent files (`spec-explorer`, `ui-wireframe-builder`, `backend-engine-builder`, `test-verifier`, `spec-syncer`, `eoc-tracer`) with `model: haiku|sonnet` frontmatter.
3. **Update `START_HERE.md` Kickoff Prompt:** Point Claude Code on the new computer to the subagent workflow + `reference/devtools-kit/` so Wave 1 runs with `W1-A` (`T001` || `T002`) -> `W1-B` (`T003`) -> `W1-C` (`T004` || `T005`) -> `W1-D` (`T006`).
