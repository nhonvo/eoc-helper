# EOC Helper — Suggested Engineering, Portability & Claude Rules (`EOC_ENGINEERING_RULES.md`)

> **Portable Rulebook (Bundled in Repo):** Designed for running `eoc-helper` and **Claude Code** on **any computer** (work laptop, Linux, macOS, or Windows/WSL) in a fresh conversation with zero external skill dependencies.

---

## 1. Cross-Computer & Cross-OS Portability Rules (`R01–R04`)
- **R01 — Zero Hardcoded User Paths:** Never hardcode `/home/truongnhon/...` in application source code (`src/**`). Always resolve `EOC_VAULT_DIR` via `process.env.EOC_VAULT_DIR ?? path.join(os.homedir(), 'eoc-vault')` and expand leading `~/` with `os.homedir()`.
- **R02 — POSIX Forward-Slash Normalization:** Always normalize relative vault paths stored in SQLite (`rel_path`) and YAML frontmatter to forward slashes (`/`), even on Windows, so vault `.md` files stay 100% portable across Linux, macOS, and Windows.
- **R03 — Zero External Runtime Dependencies:** Never require Docker, Postgres, Redis, or cloud API keys to boot. `npm install && npm run dev` MUST start cleanly on `http://127.0.0.1:3400` in `< 5s`.
- **R04 — Native Node SQLite Fallback:** Prefer `better-sqlite3` (or Node 22+ `node:sqlite`) with WAL mode (`PRAGMA journal_mode = WAL`) and `busy_timeout = 3000` so concurrent reads from Next.js API routes and writes from `chokidar` never throw `SQLITE_BUSY`.

---

## 2. Corporate Work-Laptop Safety & Compliance Rules (`R05–R08`)
- **R05 — Strict Localhost Binding:** Default `next dev` / `next start` to `-H 127.0.0.1 -p 3400` so internal SNOW/PagerDuty notes are never exposed to corporate LAN/Wi-Fi unless you explicitly pass `--host 0.0.0.0`.
- **R06 — Zero Real Prod Data in Git:** Keep `~/eoc-vault` completely outside the `eoc-helper` Git repo. Inside the repo, only commit `vault-template/` containing synthetic `seed: true` sample files.
- **R07 — Read-Only Prod Repo Tracing by Default:** When Claude Code traces an app's `repo_path` during a SNOW ticket or PagerDuty incident, it MUST treat `repo_path` as **read-only** unless you explicitly ask it to create a branch and patch code.
- **R08 — Mandatory Redaction Pre-Save & Dry-Run Pre-Delete:**
  - Every `.md` write passes through `redaction-guard.ts` (warns/scrubs Bearer tokens, API keys, passwords, private keys, connection strings, raw PII).
  - Every DevTools cleanup action (`POST /api/devtools/clear`) affecting `.md` files MUST run `dryRun: true` first and display the exact file list in `DryRunClearModal.tsx`.

---

## 3. Atomic Markdown & File-Watcher Safety Rules (`R09–R11`)
- **R09 — Atomic File Writes & Moves:** Write `.md` files to `<target>.tmp.<pid>` then `fs.rename()` atomically so `chokidar` never reads a half-written file and Claude Code + EOC Helper never corrupt a ticket.
- **R10 — Self-Write Echo Suppression:** When EOC Helper itself writes/moves a `.md` file, record its `rel_path` + `content_sha` in a short-lived (`1500ms`) suppression map so `chokidar` does **not** fire a false "Claude updated this file" Bell notification for your own UI clicks.
- **R11 — Stage-Folder Single Source of Truth:** For `01_snow_tickets/` and `02_pagerduty_incidents/`, the physical folder (`00_inbox/`, `01_active/`, `02_resolved/`) is authoritative. If Claude Code edits `stage:` in frontmatter without moving the file (or moves the file without updating `stage:`), `vault-linter.ts` flags it and auto-reconciles on click.

---

## 4. Claude Code Context & Execution Discipline (`R12–R15`)
- **R12 — JIT Skill Reading (Save Context Tokens):** Before building any UI component, read only the matching 8–12 rule IDs in `.claude/skills/unified-design-system/references/ui-ux-rules.csv` (indexed by `.claude/skills/unified-design-system/references/ui-ux-rules.json`) + `DESIGN_SYSTEM_STANDARD.md`.
- **R13 — One Story Per Atomic Commit:** Claim 1 `READY` story from `docs/spec/QUEUE.md` → implement + co-located Vitest tests → run `npx tsc --noEmit && npm test` → update `SPEC.md §2`, `FEATURE_TREE.md`, and `QUEUE.md` (`BUILT`) in the same commit.
- **R14 — Zero Terminal Orphan Processes (`U49`):** Every child process spawned by `/claude/terminal` MUST be tracked in an in-memory registry with `SIGTERM` → `SIGKILL` cleanup on SSE stream close, explicit Kill click, or `process.on('SIGINT'/'SIGTERM')`.
- **R15 — Always-Fresh Seed Tagging:** Every demo/sample file created by `init-vault` or `vault-template/` MUST include `seed: true` in YAML frontmatter so `/claude/devtools` can wipe all demo data cleanly in 1 click without touching real tickets.

---

## 5. Web-Only UI Ergonomics Rules (`R16–R18`)
- **R16 — Browser-Native Navigation & URL-Synced State:** Because `eoc-helper` runs **100% in the Web browser** (no Electron/desktop wrapper), all table filters, stage tabs (`inbox|active|resolved`), search queries, and active split-pane selections MUST sync to URL query params (`useSearchParams`) so browser Back/Forward, bookmarks, and multi-tab triage work natively.
- **R17 — Keyboard-First Triage & Dynamic Tab Title:** Support `j`/`k` list navigation, `Enter` open, `e` enrich, `⌘K` super-search, `N` scratchpad, `[` sidebar toggle, and dynamic `document.title` badges (e.g., `(2) EOC Helper — Active SEV2`) so engineers spot live Claude traces or due reminders from any browser tab.
- **R18 — Multi-Tab `BroadcastChannel` Coordination:** When multiple `eoc-helper` browser tabs are open, elect a single tab (or share events via `BroadcastChannel('eoc-helper-bus')`) so **only 1 SSE connection** is open per browser instead of multiplying server streams and duplicate toasts.

---

## 6. Web-Only Security Hardening Rules (`R19–R22`)
- **R19 — Localhost `Host` & `Origin` CSRF / DNS-Rebinding Guard:** Every mutating Next.js API route (`POST`, `PATCH`, `PUT`, `DELETE`) MUST validate that `Host` is `127.0.0.1:3400` or `localhost:3400` and `Origin` (when present) matches `http://127.0.0.1:3400` or `http://localhost:3400`. This blocks malicious external web pages in another browser tab from firing cross-site requests against local terminal/vault APIs.
- **R20 — Strict Content Security Policy (CSP) & Clickjacking Defense:** Set response headers in `next.config.ts`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Content-Security-Policy` with `frame-ancestors 'none'` and `object-src 'none'`.
- **R21 — Zero Raw XSS on Pasted Tickets & Markdown:** Pasted ServiceNow/PagerDuty tickets, Slack transcripts, and `.md` files may contain untrusted HTML/scripts. Always sanitize rendered Markdown HTML with `rehype-sanitize` (or `DOMPurify`) before rendering; never inject unsanitized strings via `dangerouslySetInnerHTML`.
- **R22 — Zero Shell Interpolation (`execFile` / `spawn(..., { shell: false })` Only):** Never pass user input, ticket IDs, or `repo_path` to `child_process.exec()` or `bash -lc "..."`. Use `execFile(bin, args, { shell: false })` with strict binary & read-only argument allowlists (e.g., `git log`, `safe-diag`).

---

## 7. Server & Browser Memory-Leak Prevention Rules (`R23–R27`)
- **R23 — `globalThis` Singleton Guards for Next.js HMR:** Store long-lived server handles (`chokidar` watcher, SQLite `Database` instance, SSE subscriber `Set`, active terminal `Map`, 30s reminder interval) on `globalThis` with idempotent teardown/reuse so Next.js dev HMR reloads NEVER leak duplicate file watchers or open file descriptors.
- **R24 — Strictly Bounded Server Buffers & TTL Sweeps:** Cap terminal output ring buffers (`<= 500` lines/session), in-memory trace event caches (`<= 200` items), and self-write echo-suppression maps (sweep entries `> 5s`). Enforce idle terminal TTL (`30m`) and remove SSE clients immediately on `req.signal.addEventListener('abort', ...)`.
- **R25 — Mandatory React `useEffect` Cleanup:** Every `EventSource`, `BroadcastChannel`, `setInterval`/`setTimeout`, `AbortController`, `ResizeObserver`, `window`/`document` event listener, and `requestAnimationFrame` MUST have an explicit cleanup return in `useEffect`.
- **R26 — Virtualized Long Lists & Lazy Heavy Modules:** Render long ticket/log/terminal lists (`> 100` rows) via windowed virtualization; lazy-load `@milkdown/crepe`, `mermaid`, and Force Graph with `ssr: false` and explicitly destroy/dispose instances on unmount.
- **R27 — Blob & Object-URL Disposal:** Every client-side PNG (Mermaid export) or Markdown/HTML Shift-Pack download MUST call `URL.revokeObjectURL(url)` in a `finally` block (or short tick) so exported blobs never pin browser RAM.
