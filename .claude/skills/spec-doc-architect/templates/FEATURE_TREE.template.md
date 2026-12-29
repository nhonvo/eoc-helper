# Feature Tree & Product Roadmap (`FEATURE_TREE.md` — `<Project Name>`)

> **Mandatory Companion SSOT beside `docs/spec/QUEUE.md`** (governed by `spec-doc-architect` & `autonomous-dual-loop`).
> Shows every **Base Feature** and its nested **Sub-Features**, **Fixes**, and **Next-Gen Enhancements** built directly on top of it.
>
> **Status Lifecycle (ALWAYS update in the same commit as `QUEUE.md`):**
> - `✅ BASE` / `✅ [VERIFIED]` — Live, implemented, and verified (`ship` gate passed)
> - `🟡 [BUILT]` — Implemented in `fast` mode (`tsc` + unit tests passing; awaiting batched `ship` wave)
> - `🔧 [FIX]` — Queued Phase 1 UI/Standard/QA fix (`READY` in `QUEUE.md`)
> - `✨ [PLANNED]` — Brainstormed / Phase 2 next-gen UI + Logic enhancement (pre-impl or `READY` in `QUEUE.md`)
> - `🚧 [IN_PROGRESS]` — Actively claimed by `queue-implementer`

---

## Visual Roadmap Graph

```mermaid
flowchart LR
    ROOT["<Project Name>"] --> F1["✅ /login Auth"]
    F1 --> F1_N["🔧 [T001] ThemeToggle · 44px Remember-Me · ?next= pill"]

    ROOT --> F2["✅ / Overview & Shell"]
    F2 --> F2_N["✨ [T002] Live SSE Status Pill + Notification Bell"]
```

---

## Feature Tree (`Base ──► Sub-Features ──► [FIX / PLANNED / BUILT / VERIFIED]`)

```text
<project-slug>/
├── ✅ /login (Auth Gate)
│   ├── ✅ Username/Email + Password inputs, hide/unhide password toggle, Remember me
│   └── 🔧 [T001] ThemeToggle · min-h-[44px] checkbox row · ?next= redirect indicator
│
├── ✅ / & Global Shell (Overview · Sidebar · Topbar · BottomNav)
│   ├── ✅ Responsive 52px topbar, 220px sidebar / 4-tab mobile bottom nav, ⌘K search
│   └── ✨ [T002] Live status pill · 44px Notification Bell · `?` Keyboard Shortcuts modal
│
└── ✅ /<core-domain> (<Domain Title>)
    ├── ✅ Existing base capabilities...
    ├── 🔧 [T003] UI/UX standard alignment fix...
    └── ✨ [T004] Next-gen UI + Logic enhancement built on top of base...
```

---

## Sync Checklist (Enforced by `autonomous-dual-loop`)
1. **On Brainstorm / Discovery:** Append new `✨ [PLANNED]` or `🔧 [FIX]` child node under its parent Base Feature here AND add the corresponding `DRAFT`/`READY` row in `docs/spec/QUEUE.md`.
2. **On `fast` Implementation:** Flip node badge to `🟡 [BUILT]` in the same commit as `QUEUE.md` (`BUILT`).
3. **On `ship` Verification:** Flip node badge to `✅ [VERIFIED]` in the same commit as `QUEUE.md` (`VERIFIED`) & `SPEC.md`.
