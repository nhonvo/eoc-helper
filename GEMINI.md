# Project Rules & Always-On Spec Protocol (`GEMINI.md` — `eoc-helper`)

> **Always-On Rule (Auto-Loaded Every Session):** Paired with `CLAUDE.md`. Every agent or developer working in `/home/truongnhon/projects/eoc-helper` MUST follow the **Lean 4-File Spec Standard** (`docs/README.md`, `docs/spec/SPEC.md`, `docs/spec/PLAN.md`, `docs/spec/QUEUE.md`, `docs/spec/FEATURE_TREE.md`, plus `docs/plans/NN-<slug>.md` for `L`/`XL` epics).

---

## 1. Local-Only, Markdown-First Architecture (Non-Negotiable)
1. **Zero Docker / Zero Cloud DB:** `eoc-helper` runs **100% locally** (`http://127.0.0.1:3400`). Never introduce Docker, `.devcontainer`, Vercel deploy configs, or remote Postgres dependencies.
2. **Markdown Files Are the Single Source of Truth:** Every SNOW ticket, PagerDuty incident, app business flow, runbook, team contact, and shift handover is stored as a real `.md` file inside the separate local vault folder (`EOC_VAULT_DIR`, default `~/eoc-vault`) so operational data stays outside the app Git repo and stays directly readable/editable by **Claude Code**, **Obsidian**, and **VS Code**.
3. **Rebuildable Local SQLite FTS5 Cache:** `.cache/eoc-index.db` (gitignored) is strictly a derived search/filter/graph index rebuilt automatically from `EOC_VAULT_DIR` via SHA-256 diff and file watcher. Deleting `.cache/eoc-index.db` must never lose a single byte of data.

---

## 2. Mandatory Spec-First Workflow & Same-Commit Integrity
1. **Read Spec Before Coding:** Always inspect `docs/spec/SPEC.md`, `docs/spec/PLAN.md`, `docs/spec/QUEUE.md`, and `docs/spec/FEATURE_TREE.md` first.
2. **Same-Commit Spec-Code-Test Integrity:** Whenever code, routes, schemas, or vault contracts change, update `docs/spec/SPEC.md` (`§2` & `§4.x`), `docs/spec/FEATURE_TREE.md`, `docs/spec/QUEUE.md`, and co-located Vitest tests in the **same atomic commit**.
3. **Default Execution Mode = `fast` (`BUILT` → Batched `ship` `VERIFIED`):** Run `npx tsc --noEmit && npm test` (100% green) → commit locally as `BUILT`, holding `npm run build` and 5-viewport Playwright for batched `ship` waves.

---

## 3. Enterprise EOC Safety & Redaction Guard
- **Strict Redaction Guard (`redaction-guard.ts`):** Warn or scrub Bearer tokens, API keys, passwords, private keys, connection strings, and raw customer PII before writing any `.md` file.
- **Path Traversal Guard (`assertSafeVaultPath()`):** Every filesystem read/write/move MUST verify the resolved path stays strictly inside `EOC_VAULT_DIR`.

---

## 4. Personal 3-Device Responsive & Unified Design System (`U01–U79`)
- **3-Device Responsive Law:** `0px` horizontal overflow, `0` `< 16px` mobile inputs, and `>= 44×44px` touch targets on:
  - Samsung Galaxy S23 (`360 × 780`)
  - Vivo X200 Ultra (`412 × 915`)
  - Vivo Pad 3 Pro (`682 × 1024` portrait · `1024 × 682` landscape)
- **UDS v5.6 Baseline:** Indigo/Cool-Slate semantic tokens (5×2 themes), zero hardcoded colors, `48px`/`52px` calm navbar, `<= 4`-domain sidebar with `56px` collapsed icon rail, 1-line compact `CollectionToolbar`, and persistent `localStorage` table column config (`U79`).
- **Dual-Presentation Links:** Always present `.md` deliverables with both clickable `file:///` absolute URIs and copyable workspace-relative paths.
