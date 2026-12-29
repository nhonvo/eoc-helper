# Portable DevTools Reference Kit (`reference/devtools-kit/`)

> **Credential-Free, Zero-Docker Reference Bundle** copied from `dev-tools/studio` so `eoc-helper` (or any new Next.js project on a new computer) can port `T001`, `T004`, `T005`, and `T006` without needing the original `dev-tools` repository on disk.

## Security & Portability Guarantee
- **0 credentials, 0 OAuth tokens, 0 `.env` files, 0 personal `/home/<user>` paths.**
- **Explicitly excluded:** `bridge-security.ts`, `tunnel.ts`, `vibecode.ts`, `agy.ts`, `docker/`, `apps.json`, `agent-kit.config.json`, `project-env.ts`, `remote/`.
- **Do not import directly from `reference/` in production `src/`** — copy and adapt each module into `src/lib/`, `src/components/`, and `src/app/api/` during Wave 1 (`T001`, `T004`–`T006`).

## Contents & Porting Notes

| Folder | Files | Used By | Adaptation Needed When Porting |
| :--- | :--- | :---: | :--- |
| `lib/` | `paths.ts`, `skills.ts`, `skill-store.ts`, `configs.ts`, `system.ts`, `activity-log.ts`, `table-column-prefs.ts`, `backup-diff.ts`, `log-ring-buffer.ts`, `port-preflight.ts` (+ 5 Vitest files) | `T002`, `T004`, `T005` | In `paths.ts` / `configs.ts`, add `~/.claude/skills/`, `~/.claude.json`, `.mcp.json`, and `EOC_VAULT_DIR`. In `port-preflight.ts`, replace `STUDIO_PROTECTED_PORT` (`3200`) with `3400` and remove `./agy` type import. |
| `hooks/` | `useFocusTrap.ts` | `T001`, `T005`, `T006` | Drop-in ready (`U50` focus trap for modals/drawers). |
| `components/` | `CollectionToolbar.tsx`, `PaginationBar.tsx`, `StudioCommandPalette.tsx`, `ThemeToggle.tsx`, `InteractiveTerminalPanel.tsx`, `ActivityLogPanel.tsx`, `TestMetricsPanel.tsx`, `ui/primitives.tsx` | `T001`, `T004`–`T006` | Rename `studio_table_prefs_v1:` -> `eoc_table_prefs_v1:` (`U79`) and wire `StudioCommandPalette.tsx` to `/api/search`. |
| `api/` | `skills/`, `mcp/`, `configs/`, `test-metrics/` | `T004`, `T005` | Remove `requireStudioAuth` (`bridge-security`) imports and enforce `127.0.0.1` localhost binding (`R05`) + `assertSafeVaultPath()` instead. |
