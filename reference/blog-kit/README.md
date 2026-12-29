# Portable Blog / KB / Learning Reference Kit (`reference/blog-kit/`)

> **Credential-Free, Zero-Postgres, Zero-Auth Reference Bundle** copied from `nhonvo-blog/src/` so `eoc-helper` (or any new Next.js project on a new computer) can port `T001`, `T006`, `T012`, `T019`–`T020`, and `T022`–`T026` without needing `nhonvo-blog` on disk.

## Security & Portability Guarantee
- **0 credentials, 0 auth/session files, 0 Neon/Postgres DB code, 0 personal domains or `/home/<user>` paths.**
- **Explicitly excluded:** `src/db/blog-db.*`, `src/lib/auth*`, `src/lib/session-edge.ts`, `src/lib/prod-auth-guard*`, `src/lib/data-source.ts`, `src/lib/sync.ts`, `src/lib/comments*`, `src/middleware.ts`, `src/config/site.config*`, `src/app/admin/*`.
- **Do not import directly from `reference/` in production `src/`** — copy and adapt each module into `src/lib/`, `src/components/`, and `src/app/` during Waves 1, 2, 4, and 5.

## Contents & Porting Map

| Folder | Modules Included | Used By | Adaptation Notes |
| :--- | :--- | :---: | :--- |
| `styles/` | `globals.css` | `T001` | Reference 5×2 Indigo/Cool-Slate CSS tokens & `.md-prose` styles. |
| `types/` | `blog.ts` | `T019`–`T026` | Adapt `NoteMeta` / `FolderTreeNode` to EOC Vault entities. |
| `lib/` (Reader & MD) | `markdown.ts`, `mermaid-export.ts`, `code-tabs.ts`, `checklist.ts`, `cheatsheet.ts`, `reader-fold.ts`, `footnote-preview.ts`, `backlink-snippets.ts`, `search-highlight.ts`, `note-display.ts`, `folder-tree-state.ts`, `shell-chrome.ts` (+ Vitest) | `T001`, `T019` | Ensure `rehype-sanitize` / DOMPurify XSS guard (`R21`) and `URL.revokeObjectURL()` on Mermaid PNG export (`R27`). |
| `lib/` (Typora & Diff) | `note-diff.ts`, `md-enricher.ts` (+ Vitest) | `T020`, `T033` | Wire `redaction-guard.ts` pre-save (`R08`) and lazy `ssr: false` Milkdown Crepe (`R26`). |
| `lib/` (MCP & Search) | `mcp-handler.ts`, `hybrid-rrf.ts` (+ Vitest) | `T006`, `T012` | Point MCP tools to local SQLite FTS5 (`search_vault`, `get_ticket_context`, `lookup_app_repo_and_flow`, `find_escalation_contacts`). |
| `lib/` (Learn & Drills) | `path-synthesizer.ts`, `flashcard-parser.ts`, `study-analytics.ts`, `quiz-parser.ts` (+ Vitest) | `T023`, `T024` | Drop-in reverse-BFS + Kahn topo sort & FSRS-Lite analytics. |
| `lib/` (Graph & Offline) | `graph-bfs.ts`, `graph-forces.ts`, `graph-flow-layout.ts`, `doc-cache.ts`, `workspace-state.ts`, `workspace-import-diff.ts`, `vault-health.ts` (+ Vitest) | `T025`, `T026` | Cancel `requestAnimationFrame` on graph unmount (`R25`). |
| `components/` | `FolderTree.tsx`, `NoteReaderClient.tsx`, `TyporaEditor.tsx`, `RevisionDiffModal.tsx`, `PathsCurriculumClient.tsx`, `ThemePicker.tsx` | `T001`, `T019`, `T020`, `T023` | Replace any `/notes/` links with `/kb/`, and wire checklist toggles back to `.md` via atomic API. |
