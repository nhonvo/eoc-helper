# Feature RFC & Task Breakdown: `NN-<feature-slug>`

> **Only create this file for `L`/`XL` epics or risky changes.** Small (`S`/`M`) stories live directly in `docs/spec/QUEUE.md` and `docs/spec/SPEC.md §4.x`.
>
> **Linked Queue ID(s):** `T0XX` (`docs/spec/QUEUE.md`) · **Priority:** `P0 | P1 | P2 | P3`  
> **Effort:** `L (45m+ / Epic) | XL (Multi-Wave)` · **Test Scope:** `targeted | full | css-only`  
> **Lifecycle State:** `Planning | In Progress | Active | Deprecated`  
> **Implementation Mode:** `Upstream Library | Native Platform API | Port from nhonvo-blog | Clean Custom Module`

---

## 1. Problem, Evidence & Measurable KPIs
- **Affected Route(s) / Table(s):** `<e.g. /ops/tickets, eoc_tickets>`
- **Viewports / Themes:** `360×780` · `412×915` · `682×1024` · `1024×682` · `1280×800` (`light` / `dark`)
- **Observed Need / Opportunity:** `<Exact operational pain point or workflow gap>`
- **North Star KPI:** `<e.g. <15s to find runbook + escalation contact during SEV1>`
- **Guardrail KPIs:** `0px` mobile overflow, `0` console/runtime errors, `0` leaked secrets/PII, `0` regressions

---

## 2. Feature Behavior Matrix (`feat(<scope>)`)

| Trigger / Input | Target Action | Underlying Mechanism / Flag | Expected Behavior |
| :--- | :--- | :--- | :--- |
| `<e.g. Click Copy SNOW Work-Notes>` | `<Copy formatted summary>` | `<snow-template.ts + Clipboard API>` | `<Instant copy toast, 0 errors>` |

- **Configured Routes / Tables / Keys:** `<Routes, env vars, DB tables, localStorage keys>`

---

## 3. Legacy / Risk & Security Audit
- **Reference Reuse (`nhonvo-blog`):** `<Modules reused vs built fresh>`
- **Risks / Conflicts Identified:**
  1. `<PII / secret leakage risk & mitigation via redaction-guard.ts>`
  2. `<Bundle size, Neon egress, or mobile overflow risk>`
- **Clean Architecture Chosen:** `<How this honors SPEC.md §1 Constitution>`

---

## 4. Target Files & Atomic Implementation Plan
- **Files:** `<src/...>`, `docs/spec/SPEC.md` *(§2 & §4.x)*, `docs/spec/FEATURE_TREE.md`, `docs/spec/QUEUE.md`, `<tests/...>`
1. Step 1...
2. Step 2...

---

## 5. Apply & 3-Layer Verification
- [ ] **Layer 1 (Static/Unit):** `npx tsc --noEmit && npm test`
- [ ] **Layer 2 (Visual/E2E):** `npm run build` + 5-viewport Playwright capture (`0px` overflow, `>= 44px` targets, `0` errors)
- [ ] **Layer 3 (Security):** `npm audit --audit-level=high` + `prod-auth-guard.test.ts` + `redaction-guard.test.ts`
- [ ] **Same-Commit Sync:** `docs/spec/SPEC.md`, `docs/spec/FEATURE_TREE.md`, and `docs/spec/QUEUE.md` updated with Commit SHA & Proof.
