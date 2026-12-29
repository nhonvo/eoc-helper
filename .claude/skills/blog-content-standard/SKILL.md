---
name: blog-content-standard
description: "Unified Markdown Vault & Blog Content Standard (25 compact rules C01–C25 in CSV/JSON: 4-track tree max depth 3, NN_snake_case folders, NN_kebab-case files, Frontmatter v2, compact content-first writing style with zero decorative emojis, max 1 blank line, no horizontal-rule spam, no duplicate H1, and _-prefix private exclusion). Shared SSOT for Obsidian, Quartz 5, nhonvo-blog, and learning-crawler."
---

# Unified Blog Content & Vault Standard (`blog-content-standard`)

**Zero-Noise Format Policy:** Read the compact machine files first before authoring, auditing, or migrating any blog `.md` note:
1. **`references/blog-content-rules.csv`** — **Primary SSOT (25 rules `C01–C25`)**:
   - Tree, Depth & Exclusion (`C01–C05`)
   - Naming & Assets (`C06–C09`)
   - Frontmatter Schema v2 (`C10–C15`)
   - Compact Content-First Writing Style (`C16–C21`: zero decorative emojis, max 1 blank line, no `---` dividers, no duplicate H1, concise bullets/tables)
   - Portable Syntax, Links & Security (`C22–C25`)
2. **`references/blog-content-rules.json`** — **Category Index, `canonicalVaultTree`, `writingStyleConfig` & Automated Lint Config**.

## Quick JIT Authoring Flow
1. Pick the target folder from `canonicalVaultTree` (max 3 folder levels + `.md` note).
2. Name the file `NN_kebab-case.md` (ordered curriculum/series) or `kebab-case.md` (standalone reference); folder hub is always `index.md`.
3. Use one of the 5 unified templates in `00_Meta/04_templates/` (`01_Tech_Article.md` .. `05_Mobile_Quick_Capture.md`).
4. Apply the **Compact Content-First Style (`C16–C21`)**:
   - Zero decorative emojis/icons in frontmatter, headings, or bullet prefixes.
   - Max 1 blank line between blocks; no `---` horizontal dividers between sections.
   - No `# H1` in body (YAML `title` is the single H1); start directly with a 1–2 line summary or `##` heading.
   - Keep paragraphs short (2–4 lines), bullets single-line (`- **Term:** concise explanation`), and use tables for comparisons/complexity.
5. Verify before sync:
   ```bash
   cd /home/truongnhon/projects/learning/learning && node scripts/audit-vault.mjs
   ```
