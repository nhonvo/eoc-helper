# Claude Code Operating Guide (`CLAUDE.md` — `eoc-helper`)

> **Auto-Loaded by Claude Code:** This repo is **EOC Helper**, a **local-only, Markdown-first** Production Support Super-App (`http://127.0.0.1:3400`, zero Docker, zero cloud DB). All operational data lives as plain `.md` files in `EOC_VAULT_DIR` (default: `~/eoc-vault`).

---

## 1. Two Primary Ways Claude Code Is Used Here

### Mode A: Tracing & Enriching SNOW Tickets / PagerDuty Incidents
When asked to **trace, investigate, or enrich** a SNOW ticket or PagerDuty incident:
1. **Read the Ticket/Incident `.md`** from `$EOC_VAULT_DIR/01_snow_tickets/{00_inbox,01_active}/` or `$EOC_VAULT_DIR/02_pagerduty_incidents/{00_inbox,01_active}/`.
2. **Resolve Linked Context (1-Hop):**
   - Look up `app:` in `$EOC_VAULT_DIR/03_apps_and_flows/<app>/index.md` for **`repo_path`**, architecture components, business-flow Mermaid diagrams, and dependencies.
   - Check `$EOC_VAULT_DIR/04_runbooks_and_kedb/` for matching error codes/SOPs and `$EOC_VAULT_DIR/05_teams_and_contacts/` for L1/L2/L3 owners.
3. **Trace in Production Repo (`repo_path`):**
   - Search and read code in the app's local `repo_path` (read-only unless explicitly asked to patch).
   - Capture exact `file:line` references, failure step in the business flow, diagnostic SQL/Splunk queries, and remediation steps.
4. **Enrich the `.md` in Place (Triggers Live Tracing Notification in UI):**
   - Update YAML frontmatter (`app`, `priority`/`severity`, `complexity`, `linked_runbooks`, `escalation_contacts`, `enriched_at`, `trace_status: traced`).
   - Populate `## Root Cause Trace` (with `file:line` + optional ` ```trace ` step-by-step flow block for the Visual Flow Tracer), `## Resolution Checklist` (`- [ ]`), and `## SNOW Work-Notes` / `## Stakeholder Update`.
   - Move `00_inbox/` → `01_active/` (on triage) → `02_resolved/` (on close).
   - Saving the `.md` automatically fires `chokidar` → SQLite FTS5 re-index → **SSE Live Tracing Notification** in the EOC Helper UI!
5. **Reminders & Follow-Ups:** When a ticket is waiting on another team or has a scheduled change, you may create a reminder `.md` in `$EOC_VAULT_DIR/07_calendar_and_reminders/` with `due_at` and `linked_ticket`.
6. **Zero-Leak Redaction Rule:** Never write real production passwords, Bearer tokens, private keys, or raw customer PII into `.md` files. Redact to `<REDACTED_TOKEN>` / `<REDACTED_PII>`.

### Mode B: Building & Maintaining the `eoc-helper` App (`T001`–`T040`)
Before editing any code in this repository:
0. **Mandatory Pre-Flight Re-Clarify & Plan Update (New Machine / First Session):**
   - Inspect the host OS (`Linux` / `macOS` / `Windows` / `WSL2`), shell, Node.js version (`node:sqlite` vs `better-sqlite3`), `git`, `claude` CLI path, and `EOC_VAULT_DIR`.
   - Audit the actual bundled data/reference sources (`reference/devtools-kit/`, `reference/blog-kit/`, `vault-template/`, `.claude/skills/`) for real exports and OS-specific fallbacks (e.g., `/proc/meminfo` vs `os.totalmem()`, POSIX `SIGTERM` vs Windows process tree kill, path separators).
   - Re-clarify any environment/scope gaps with the user and **update `docs/spec/PLAN.md`, `docs/spec/QUEUE.md`, and `docs/plans/03-subagent-flow-and-model-efficiency-plan.md`** to match the current machine before implementing Wave 1.
1. **Use the Bundled Subagents (`.claude/agents/`, capped at `<= Claude Sonnet`), Rules & Specs:**
   - **Subagent Flow & Model Efficiency:** `docs/plans/03-subagent-flow-and-model-efficiency-plan.md` + `.claude/agents/` (`spec-explorer` [haiku], `ui-wireframe-builder` [sonnet], `backend-engine-builder` [sonnet], `test-verifier` [haiku], `spec-syncer` [haiku], `eoc-tracer` [sonnet]).
   - **Portable Reference Kits (Credential-Free, Zero-Docker):**
     - `reference/devtools-kit/` (DevTools Studio reference code for `T001`, `T002`, `T004`–`T006`)
     - `reference/blog-kit/` (`nhonvo-blog` Pro Reader, Typora, Learning Paths, FSRS Drills, Graph & Offline Cache for `T001`, `T012`, `T019`–`T026`)
   - **Bundled 3 Main Skills (`.claude/skills/`):**
     - `.claude/skills/unified-design-system/` (`SKILL.md`, `references/ui-ux-rules.csv` `U01–U79`, `references/ui-ux-rules.json`, `references/DESIGN_SYSTEM_STANDARD.md`)
     - `.claude/skills/spec-doc-architect/` (`SKILL.md`, `references/SPEC_FLOW_STANDARD.md`)
     - `.claude/skills/blog-content-standard/` (`SKILL.md`, `references/blog-content-rules.csv` `C01–C25`)
   - **Portable Engineering, Web-UI, Security & Memory-Leak Rules:** `docs/rules/EOC_ENGINEERING_RULES.md` (`R01–R27`: cross-OS paths, corporate safety, atomic `.md` writes, Web-only ergonomics, Host/Origin CSRF, CSP, XSS sanitizer, `execFile`-only, `globalThis` HMR singletons, bounded buffers, `BroadcastChannel` shared SSE, strict `useEffect` cleanup).
   - **Project Specs & UI Prototype:**
     - `docs/spec/SPEC.md` (Constitution, Status Matrix, Architecture, `§4.1–§4.10` domain specs)
     - `docs/spec/PLAN.md` (API contracts, SQLite FTS5 cache schema, SSE Notifications, Security/Memory-Leak Guard, 3-Layer Gate)
     - `docs/plans/02-ui-prototype-and-whole-flow.md` (Exact Desktop/Tablet/S23 wireframes & whole-app user flows)
     - `docs/spec/QUEUE.md` & `docs/spec/FEATURE_TREE.md` (claim 1 `READY` story at a time, starting with Wave 1 `T001`–`T006`)
2. **Non-Negotiable Constraints:**
   - **Local-only, zero Docker, zero cloud DB:** Never add Dockerfiles, `.devcontainer`, or Neon/Postgres dependencies. `.md` files in `EOC_VAULT_DIR` are 100% SSOT; `.cache/eoc-index.db` (SQLite FTS5) is purely a rebuildable local index.
   - **Unified Design System (`U01–U79`):** Indigo/Cool-Slate CSS tokens (5×2 themes), zero hardcoded colors, `<= 4` top-level sidebar domains (`Overview`, `Operations`, `Systems & Flows`, `Claude Studio`), `1`-line compact `CollectionToolbar`, persistent `localStorage` table columns (`U79`), `0px` overflow & `>= 44×44px` touch targets on S23 (`360×780`), X200 Ultra (`412×915`), and Pad 3 Pro (`682×1024` / `1024×682`).
   - **Atomic Same-Commit Sync:** Update `SPEC.md` (`§2` & `§4.x`), `FEATURE_TREE.md`, `QUEUE.md` (`BUILT` in `fast` mode; `VERIFIED` on `ship`), and co-located Vitest tests in the **same commit**.

---

## 2. Quick Commands (Active Starting Wave 1)

```bash
# Run local app (:3400, zero Docker)
npm run dev

# Rebuild SQLite FTS5 index from EOC_VAULT_DIR
npm run vault:reindex

# Layer 1 Verification (fast mode)
npx tsc --noEmit && npm test

# Layer 2 & 3 Verification (ship wave)
npm run build && npm audit --audit-level=high
```
