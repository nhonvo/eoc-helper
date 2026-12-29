# Dev Tools (`dev-hub`) & App Ops Boundary Specification

> **Purpose:** Define a strict, zero-duplication division of responsibilities between **Global Dev Tools (`dev-hub`)** and **Per-App Ops / Admin Views** (e.g., `finance-dashboard /admin`, `nhonvo-blog /admin`), so both apps work together seamlessly without overlapping features or security leaks.

---

## 1. Architectural Principle (Two-Plane Model)

```mermaid
flowchart LR
  subgraph Host["Local Host Control Plane — dev-hub (Private, Localhost Only)"]
    RAM["RAM / CPU / Process Monitor"]
    Ports["Multi-Project Port & Service Manager"]
    Skills["Global Skill Store (~/.gemini/config/skills)"]
    Vault["Encrypted Env Vault (local / prod)"]
    SpecHub["Cross-Repo Spec & Queue Index"]
  end

  subgraph App["App Domain Plane — finance-dashboard /admin (Cloud + Local)"]
    DB["App DB Health & Latency"]
    Users["App User Directory & RBAC"]
    Audit["App API Audit Logs (+ CSV Export)"]
    Drive["Domain Backup & Sync (Drive / XLSX)"]
    Jump["Localhost-Only Deep-Link -> dev-hub"]
  end

  Jump -. "1-click jump (?project=finance-dashboard)" .-> Host
  Skills -. "unified-design-system & DESIGN_AND_METRICS_STANDARD.md" .-> App
  Vault -. ".env.local / prod sync" .-> App
```

---

## 2. Feature Ownership Matrix (Zero Duplication)

| Capability | Owner | Lives In | Never Duplicate In |
| :--- | :---: | :--- | :--- |
| **RAM / CPU / Process Telemetry** | `dev-hub` | Host System Monitor | App `/admin` (keep only single lightweight `%` or omit) |
| **Port & Local Service Manager** | `dev-hub` | Port & Daemon Controller | App `/admin` |
| **Global Skill Store & Standards** | `dev-hub` | `~/.gemini/config/skills/` UI | App codebases (apps only *consume* standards) |
| **Encrypted Service Env Vault** | `dev-hub` | Local/Prod Env Vault | App `/admin` or git repos |
| **Cross-Project Spec & Queue Overview** | `dev-hub` | Workspace Ops Aggregator | Individual apps (apps keep only local `docs/spec/`) |
| **App DB Health & Query Latency** | **App** | `/admin?tab=overview` | `dev-hub` (only pings `/health`) |
| **App Users, Roles & Auth Sessions** | **App** | `/admin?tab=users` | `dev-hub` |
| **App HTTP Audit Logs & CSV Export** | **App** | `/admin?tab=audit` | `dev-hub` |
| **Domain Data Sync (Drive / Bank / Seed)** | **App** | `/settings` & `/ledger` | `dev-hub` |

---

## 3. Integration Contract (How the 2 Apps Connect)

1. **Localhost-Only Deep-Link from App → `dev-hub`:**
   - When an app runs on `localhost` / `127.0.0.1`, its `/admin` header may render a single secondary button (`Open Dev Hub`) pointing to `http://localhost:<dev-hub-port>/?project=<repo-slug>`.
   - In production (Vercel / Render), this button is **never rendered** (strict security boundary).
2. **Global Skill SSOT (`dev-hub` → All Apps):**
   - `DESIGN_AND_METRICS_STANDARD.md` and `unified-design-system` live in `~/.gemini/config/skills/unified-design-system/` and are managed/browsed via `dev-hub`'s Skill Store.
   - Every app adheres to the same Indigo/Cool-Slate tokens, `Inter` + `JetBrains Mono` `tabular-nums`, `44px` mobile touch targets, and §7 Auth/Ledger/Export UX patterns.
3. **Env Governance (`dev-hub` → All Apps):**
   - Secret keys and `.env.local` values are managed exclusively in `dev-hub`'s Encrypted Service Env Vault; apps only commit `.env.example` key names.
4. **Spec & Queue Alignment:**
   - Each repo maintains its own Lean 4-File Spec (`docs/README.md`, `docs/spec/SPEC.md`, `docs/spec/PLAN.md`, `docs/spec/QUEUE.md`).
   - `dev-hub` reads those files read-only to render a unified multi-repo Ops dashboard without duplicating task state.

---

## 4. Checklist for Adding Any New Ops Feature

Before building an Ops/Admin feature, ask:
1. **Does it touch the host OS (RAM, ports, Docker, files, skills, secrets)?** → Build it **only in `dev-hub`**.
2. **Does it query app-specific business tables (users, transactions, audit logs, Drive backup)?** → Build it **only in the App's `/admin` or `/settings`**.
3. **Do both need it?** → Expose a lightweight `/health` or deep-link — **never build the same UI twice**.
