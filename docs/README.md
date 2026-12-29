# EOC Helper — Documentation Hub (`/docs`)

**Repo:** `/home/truongnhon/projects/eoc-helper` (`http://127.0.0.1:3400` · Local-Only · Zero Docker)  
**EOC Vault SSOT:** `~/eoc-vault` (`EOC_VAULT_DIR` — Separate local Markdown vault outside the app repo)  
**Reference Base:** `/home/truongnhon/projects/nhonvo-blog` (Pro Reader, Typora, FolderTree, Mermaid, Graph, Paths, FSRS Drills)  
**Profile:** `Local-Only Web Super-App (Next.js 15 App Router · React 19 · TypeScript · Tailwind v4 · Markdown Files + Rebuildable SQLite FTS5 Index)`  
**Status:** `SPEC_READY (Wave 1 READY: Clickable Wireframe First + Whole DevTools Studio Port)` · **Queue:** `40 Stories (T001–T040)`

---

## What Is EOC Helper?

**EOC Helper** is a **local-only, Markdown-first** Production Support & EOC Super-App built for **Claude Code** tracing & development alongside daily **ServiceNow (SNOW)** and **PagerDuty** operations:
1. **SNOW & PagerDuty Folder Lifecycle + Enrichment (`/ops`):** Drop raw tickets/alerts into `00_inbox/` → enrich with App `repo_path`, Business Flow, Contacts, Runbooks & Claude traces → track in `01_active/` → close to `02_resolved/` with 1-click SNOW Work-Notes, Blameless Postmortems & Runbook Promotion.
2. **Claude Studio (`/claude`):** Local Skills Manager, MCP Server Manager, Integrated Local Terminal / Claude Trace Runner, and **Live Tracing Update Notifications** (SSE + Bell + Diff preview whenever Claude enriches a `.md` file).
3. **Notes, Reminders & Operational Calendar (`/ops/calendar`):** Plain-MD follow-up reminders, SNOW SLA deadlines, Scheduled Changes (`CHG`), shift windows, quick call scratchpad, and snoozable local notifications.
4. **Interactive Visual Flow, Architecture Component Tracer & Learning (`/systems` & `/kb`):** Clickable Business Flow & Architecture Component diagrams with step-by-step request/failure trace playback, plus full `nhonvo-blog` Knowledge Base, Typora Writer, Learning Paths, and FSRS-Lite On-Call Drills.

---

## Core Documentation (Lean 4-File SSOT + Claude Guide)

| # | File | Purpose | Path |
| :-: | :--- | :--- | :--- |
| **Start** | **New-Computer Handoff** | 3-step bootstrap & ready-to-paste Claude Code kickoff prompt | `START_HERE.md` |
| **0** | **Claude Code Guide** | Tracing prod repos via `repo_path`, enriching `.md` files & coding rules | `CLAUDE.md` |
| **Rules** | **Engineering Rules (`R01–R27`)** | Cross-OS portability, Web-only UI, Security CSRF/CSP/XSS & Memory-Leak prevention | `docs/rules/EOC_ENGINEERING_RULES.md` |
| **Agents** | **6 Subagents (`<= Sonnet`)** | `spec-explorer`, `ui-wireframe-builder`, `backend-engine-builder`, `test-verifier`, `spec-syncer`, `eoc-tracer` | `.claude/agents/` |
| **Ref Kit** | **DevTools Reference Kit** | Credential-free, zero-Docker reference code copied from `dev-tools/studio` | `reference/devtools-kit/` |
| **Blog Kit** | **Blog / KB Reference Kit** | Credential-free, zero-DB Pro Reader, Typora, Learn, Drills & Graph code from `nhonvo-blog` | `reference/blog-kit/` |
| **Skills** | **3 Bundled Main Skills** | `unified-design-system` (`U01–U79`), `spec-doc-architect`, `blog-content-standard` (`C01–C25`) | `.claude/skills/` |
| **Vault** | **Starter Vault Template** | Ready-to-copy 7-folder EOC Vault with `seed: true` sample `.md` files | `vault-template/` |
| **1** | **Hub (this file)** | Quick overview, CLI cheat sheet & links | `docs/README.md` |
| **2** | **Living Spec** | Constitution, Status Matrix, Architecture Mega-Charts, `§4.1–§4.11` deep specs | `docs/spec/SPEC.md` |
| **3** | **Technical Plan** | Stack, File-First MD Engine, SQLite FTS5 Schema, APIs, SSE/Terminal/MCP & 3-Layer Gate | `docs/spec/PLAN.md` |
| **4** | **Unified Queue** | Executable 40-Story Backlog (`T001`–`T040` · Wave 1 = Wireframe + Whole DevTools Port) | `docs/spec/QUEUE.md` |
| **5** | **Feature Tree** | Visual Mermaid + nested ASCII Feature Tree & 6-Wave Product Roadmap | `docs/spec/FEATURE_TREE.md` |
| *RFC 01* | **Master Roadmap RFC** | Deep-dive L/XL Epic RFC, 8-Folder Vault Taxonomy & Frontmatter Contracts | `docs/plans/01-eoc-super-app-architecture-and-roadmap.md` |
| *RFC 02* | **UI Prototype & Whole-Flow** | End-to-End Mermaid User Flows, Desktop/Tablet/S23 Wireframes & DevTools Clear-Data Flow | `docs/plans/02-ui-prototype-and-whole-flow.md` |
| *RFC 03* | **Subagent & Efficiency Plan** | 6 Subagents (`<= Claude Sonnet`), 40-Story Model/Effort Matrix, Web-UI & Security/Memory-Leak Gate | `docs/plans/03-subagent-flow-and-model-efficiency-plan.md` |
