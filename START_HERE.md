# START HERE — Portable New-Computer & Claude Code Handoff (`eoc-helper`)

This folder (`eoc-helper/`) is **100% self-contained**. All specs, UI wireframes, 40-story queue (`T001`–`T040`), portable engineering/security/memory-leak rules (`R01`–`R27`), 6 model-tiered Claude subagents (`<= Sonnet`), credential-free `reference/devtools-kit/`, starter vault templates, and all **3 main skills** are bundled right inside this directory so you can copy/clone it to **any computer** and run **Claude Code** in a fresh conversation with zero external setup.

---

## 1. What Is Bundled Inside `eoc-helper/`

```text
eoc-helper/
├── START_HERE.md                              # This handoff guide
├── CLAUDE.md                                  # Auto-loaded by Claude Code (points to local skills & specs)
├── GEMINI.md                                  # Paired spec protocol
├── .claude/
│   ├── agents/                                # 6 Model-Tiered Subagents (<= Claude Sonnet: Haiku + Sonnet)
│   │   ├── spec-explorer.md                   # Haiku (low) — Read-only JIT spec/skill brief
│   │   ├── ui-wireframe-builder.md            # Sonnet (low/med) — Web-only UDS v5.6 UI + zero leaks
│   │   ├── backend-engine-builder.md          # Sonnet (med/high) — Vault, SQLite, SSE, APIs + security
│   │   ├── test-verifier.md                   # Haiku (low) — tsc, vitest, security & memory-leak checks
│   │   ├── spec-syncer.md                     # Haiku (low) — SPEC/FEATURE_TREE/QUEUE lockstep sync
│   │   └── eoc-tracer.md                      # Sonnet (med) — Mode A prod repo tracer
│   └── skills/                                # 3 Main Skills bundled locally (auto-discovered by Claude)
│       ├── unified-design-system/             # UI/UX Standard U01–U79 + 16 Indigo/Slate CSS tokens
│       ├── spec-doc-architect/                # Lean 4-File Spec & Same-Commit Integrity Standard
│       └── blog-content-standard/             # 25 Markdown Vault rules C01–C25
├── reference/
│   ├── devtools-kit/                          # Credential-free, zero-Docker DevTools Studio reference code (T001, T004–T006)
│   └── blog-kit/                              # Credential-free, zero-DB nhonvo-blog Pro Reader/Typora/Learn/Graph kit (T019–T026)
├── docs/
│   ├── README.md                              # Documentation hub
│   ├── rules/EOC_ENGINEERING_RULES.md         # 27 Portable, Web-UI, Security & Memory-Leak Rules (R01–R27)
│   ├── spec/
│   │   ├── SPEC.md                            # Full Living Specification (§1–§5)
│   │   ├── PLAN.md                            # Technical Blueprint, APIs, Security & SQLite FTS5 Schema
│   │   ├── FEATURE_TREE.md                    # 4-Domain Visual Feature Tree & 6-Wave Roadmap
│   │   └── QUEUE.md                           # 40 Executable Stories (T001–T040 · Wave 1 READY)
│   └── plans/
│       ├── 01-eoc-super-app-architecture-and-roadmap.md
│       ├── 02-ui-prototype-and-whole-flow.md  # Full Desktop/Tablet/S23 Wireframes & User Flows
│       ├── 03-subagent-flow-and-model-efficiency-plan.md # Subagent DAG & <= Sonnet Effort Matrix
│       └── TEMPLATE.md
└── vault-template/                            # Ready-to-copy 8-folder EOC Vault starter (seed: true)
```

---

## 2. 3-Step Bootstrap on Your New Computer

1. **Copy/Clone `eoc-helper/`** to your new machine (e.g., `~/projects/eoc-helper`).
2. **Initialize your separate local EOC Vault** (outside the Git repo so internal data never gets committed):
   ```bash
   cp -r vault-template ~/eoc-vault
   ```
3. **Open `eoc-helper/` in Claude Code** and paste the kickoff prompt below!

---

## 3. Ready-to-Paste Kickoff Prompt for Claude Code (New Session)

```text
Read CLAUDE.md and docs/plans/03-subagent-flow-and-model-efficiency-plan.md.
Use the 6 bundled subagents in .claude/agents/ (capped at Claude Sonnet & Haiku) so the main session stays lean.

STEP 0 — MANDATORY PRE-FLIGHT RE-CLARIFY & PLAN UPDATE (BEFORE WRITING ANY CODE):
1. Detect this machine's OS (Linux / macOS / Windows / WSL2), default shell, Node.js version (`node:sqlite` vs `better-sqlite3`), `git`, and `claude` CLI binary path, plus verify `EOC_VAULT_DIR` (`~/eoc-vault`) and `~/.claude/` locations.
2. Dispatch `spec-explorer` (haiku) to inspect the actual bundled reference & data source files (`reference/devtools-kit/`, `reference/blog-kit/`, `vault-template/`, `.claude/skills/`) for real exports, dependencies, and any OS-specific adaptations (e.g., `/proc/meminfo` fallback on macOS/Windows, Windows vs POSIX process kill cleanup, path separators).
3. Re-clarify any machine/environment assumptions with me if ambiguous, then UPDATE `docs/spec/PLAN.md`, `docs/spec/QUEUE.md`, and `docs/plans/03-subagent-flow-and-model-efficiency-plan.md` to reflect this exact OS, runtime, and verified reference sources. Wait for my confirmation before starting Wave 1.

AFTER PHASE 0 IS APPROVED — Execute Wave 1 (T001–T006) in `fast` mode, one story per atomic commit:
- Always dispatch `spec-explorer` (haiku) first for each story to build a <=80-line context pack (using .claude/skills/, reference/devtools-kit/, and reference/blog-kit/).
- Enforce docs/rules/EOC_ENGINEERING_RULES.md (R01–R27: Web-only ergonomics, Host/Origin CSRF, CSP, XSS sanitizer, execFile-only, globalThis HMR singletons, bounded buffers, BroadcastChannel shared SSE, and strict React useEffect cleanup).
1. Parallel W1-A: `T001` (`ui-wireframe-builder`, sonnet/medium) || `T002` (`backend-engine-builder`, sonnet/medium).
2. W1-B: `T003` (`backend-engine-builder`, sonnet/high — SQLite FTS5 + chokidar + SSE bus).
3. Parallel W1-C: `T004` (`backend-engine-builder` sonnet/high + UI sonnet/low) || `T005` (`backend-engine-builder` + UI sonnet/medium), porting clean patterns from `reference/devtools-kit/`.
4. W1-D: `T006` (Live Bell Trace Notifications + ⌘K Super-Search).
- After each story: run `test-verifier` (haiku) -> `spec-syncer` (haiku) -> atomic commit (mark BUILT).
- Local-only Web app (:3400, 127.0.0.1), zero Docker, zero cloud DB.
```
