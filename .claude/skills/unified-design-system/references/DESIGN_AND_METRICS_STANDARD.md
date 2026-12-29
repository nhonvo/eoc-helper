# Unified UI, Metrics & Chart Experience Standard (`DESIGN_AND_METRICS_STANDARD.md`)

> **Single Source of Truth** for visual hierarchy, color tokens, typography, and chart/metrics flow across `finance-dashboard` (and reusable across all sibling web apps).

---

## 1. Unified Color & Typography System

### Semantic Tokens (Zero Hardcoded Neutrals)
| Role | Token / Class | Usage |
| :--- | :--- | :--- |
| **Canvas** | `--canvas` (`bg-canvas`) | App background, recessed pills, chart card wells |
| **Surface** | `--surface` (`bg-surface`) | Primary `1px` bordered cards (`rounded-xl border border-border`) |
| **Text** | `--text-primary` / `--text-secondary` / `--text-muted` | Headings, labels, metadata |
| **Primary Accent** | `--accent` (`#4F46E5` / `#818CF8`) | Active tabs, primary CTAs, primary trend lines |
| **Metric Semantic Accents** | `--income` (emerald), `--expense` (rose), `--warning` (amber), `--info` (sky), `--gold` (amber-gold) | Domain-specific metric distinction (e.g., Gold, Surplus, Over-budget, Expense Spikes) |

### Typography
- **UI & Headings:** `Inter` (`text-lg font-semibold tracking-tight` for page `h1`; `text-sm font-semibold` for card `h2`).
- **Numbers & KPIs:** `JetBrains Mono` + `.tabular-nums` (`font-mono tabular-nums`) on **every** currency, percentage, count, and axis label.
- **Mobile Inputs:** `text-base sm:text-xs` (`>= 16px` on mobile to prevent iOS Safari auto-zoom).

---

## 2. Standard 4-Tier Page Bareme (Same Flow Across Every Page)

Every analytics/workspace page follows the exact same vertical rhythm:

```
┌──────────────────────────────────────────────────────────┐
│ TIER 1: Slim Heading & Toolbar Strip (≤ 48px)            │
│   Left: h1 Title + 1-line subtitle                       │
│   Right: Segmented tabs / Period / Primary CTA           │
├──────────────────────────────────────────────────────────┤
│ TIER 2: Big Metrics Bento Row                            │
│   Desktop: 3-col or 4-col equal cards                    │
│   Mobile:  2×2 Bento (4 cards) OR 1 Hero + 2-col (3)     │
│   Each card: Label + Icon → Big Mono Value → Live Delta  │
├──────────────────────────────────────────────────────────┤
│ TIER 3: Primary Focus Chart                              │
│   Height: h-[230px] sm:h-[270px] lg:h-[310px]            │
│   Must include: Benchmark ReferenceLine or Flow Bar,     │
│   interactive granularity toggle, click-to-drilldown     │
├──────────────────────────────────────────────────────────┤
│ TIER 4: Actionable Breakdown & Drilldown Grid            │
│   Desktop: 2-col (lg:grid-cols-12)                       │
│   Mobile:  Horizontal snap-scroll strips or 2-col grids  │
│   Every row/slice clicks through to /ledger drilldown    │
└──────────────────────────────────────────────────────────┘
```

---

## 3. Chart & Insight Rules
1. **No Dead-Zero Cards:** Never render metrics backed by unpopulated/empty fields (`0%` / `0 ₫`). Always compute live benchmarks (e.g., 6-Month Average, MoM Delta, Needs vs Wants `%` split) from the active ledger series.
2. **Benchmark Everything:** Every spending/burn chart MUST include a dashed `ReferenceLine` (average or budget target) and color-code bars above vs below benchmark (`expense` vs `income`).
3. **Responsive Chart Heights:**
   - Primary focus charts: `h-[230px] sm:h-[270px] lg:h-[310px]`
   - Secondary comparison charts: `h-[190px] sm:h-[220px]`
   - Donut charts: `h-44 w-44 sm:h-52 sm:w-52` with 2-col compact legend on mobile (`grid-cols-2 sm:grid-cols-1`).
4. **3-Device Responsive Law:** `0px` horizontal overflow (`scrollWidth <= innerWidth`) and `>= 44×44px` mobile touch targets across Samsung Galaxy S23 (`360×780`), Vivo X200 Ultra (`412×915`), and Vivo Pad 3 Pro (`682×1024` & `1024×682`).

---

## 7. Auth, Ledger & Export UX Patterns (Cross-App Standard)

Reusable interaction patterns standardized across `finance-dashboard`, `dev-hub`, and all sibling apps:

### A. Login & Auth Ergonomics
- **Inputs:** `h-11 sm:h-10 text-base sm:text-xs` (prevents iOS Safari auto-zoom on focus), paired with explicit `<label htmlFor="...">` and `autoComplete`.
- **Password Visibility:** Accessible `44px` (`w-11`) `Eye`/`EyeOff` toggle button inside the password input with localized `aria-label`.
- **Actions & Hierarchy:** `min-h-[44px]` primary/secondary buttons separated by a subtle `or` / `hoặc` divider; `role="alert"` error banners; subtle encrypted session trust footer; optional cold-start server wake-up progress banner with live latency (`ms`) and manual `Ping now`.

### B. Ledger & High-Density Data Views
- **Filtered Summary Strip:** Render a compact `grid-cols-2 sm:grid-cols-4` Bento summary strip (Inflow, Outflow, Net, Matching Rows) with `font-mono tabular-nums` directly above the table/cards.
- **Mobile Toolbar Collapse:** Collapse multi-row desktop filter bars into **Search + `Filters` toggle (with active count badge)** + 1-row horizontal scrollable quick-filter pills (`overflow-x-auto`).
- **Tabbed Workspaces:** When a domain view exceeds 4 distinct sections (e.g., Wealth: Overview / Savings / Stocks / Gold), group into a `min-h-[40px]` segmented tab workspace on both Web and Mobile.

### C. Export Suite (CSV, Excel `.xlsx`, Print-Ready PDF)
- **CSV Export:** Always prepend **UTF-8 BOM (`\uFEFF`)** so Vietnamese/Unicode characters open cleanly in Microsoft Excel, and neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Excel (`.xlsx`) Export:** Wire to authenticated server-side `.xlsx` endpoint with loading state (`disabled` + `Exporting...`) and toast feedback.
- **PDF Statement Export:** Provide a zero-dependency print-ready **A4 PDF** statement (`@page { size: A4; margin: 14mm; }`) with Indigo `#4F46E5` header accent, 4-cell KPI summary bar, date range, and HTML-escaped `tabular-nums` table.
