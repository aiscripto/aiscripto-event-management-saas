# PROMPT 017 — Design System and Component Architecture

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-017-DESIGN-SYSTEM` |
| **Prompt Number** | `PROMPT 017` |
| **Prompt Title** | Design System and Component Architecture |
| **Phase** | Phase 04 — UI/UX (Batch 02: Prompts 011–020) |
| **Authoring Role** | Principal UI Designer, Design Systems Architect, Frontend Architect & Accessibility Specialist |
| **Document Version** | `1.0.0` (Proposed Direction & Component Architecture Specification) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 011` (`docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md` + `ADR-001`–`013`), `PROMPT 013` (`docs/architecture/13_TECHNOLOGY_STACK.md`), `PROMPT 014` (`docs/architecture/14_API_ERROR_STANDARDS.md`), `PROMPT 015` (`docs/security/15_SECURITY_ARCHITECTURE.md`), `PROMPT 016` (`docs/design/16_INFORMATION_ARCHITECTURE.md`, `16_SCREEN_INVENTORY.md`, `16_NAVIGATION_MAP.md`) |
| **Companion Deliverables** | [`docs/design/17_DESIGN_TOKENS.md`](./17_DESIGN_TOKENS.md), [`docs/design/17_COMPONENT_CATALOG.md`](./17_COMPONENT_CATALOG.md), [`docs/design/17_COMPONENT_GOVERNANCE.md`](./17_COMPONENT_GOVERNANCE.md) |
| **Downstream Consumers** | `PROMPT 018` (Wireframes / Reusable Component Implementation Readiness), `PROMPT 019–022` (Monorepo `@repo/tokens` & `@repo/ui` Scaffold, Storybook, CI Visual Gates), `PROMPT 026–148` (All 7 Frontend Surfaces), `PROMPT 154–158` (Unit, A11y & E2E Visual Tests) |
| **Originality Benchmark** | Zero visual, color, typographic, icon, or component borrowing from Jotform (no orange/blue ribbons, no navy promotional bands, no pill-heavy "My Forms" chrome, no floating builder bubble buttons) |
| **Implementation Status** | **SPECIFICATION ONLY — `0` UI components coded; `0` packages installed; zero starter application files modified** |
| **Status** | Completed — Awaiting User Approval *(Visual identity direction is a formal proposal pending ratification)* |

> **Roadmap Label & Brand Proposal Disclosures**:
> 1. *Roadmap Reconciliation*: Earlier `DOC-016` referenced `PROMPT 017` under the placeholder label *"Wireframes"*. Per the authoritative user prompt, this deliverable fulfills **PROMPT 017 — Design System and Component Architecture**. Any low/high-fidelity screen wireframes remain downstream unless issued in a subsequent prompt.
> 2. *No Pre-Approved Brand Identity*: Because no formal product name, logo mark, or brand color palette has been approved yet in `DOC-001`–`DOC-016`, this document uses the neutral system namespace **`--ds-*`** and package names **`@repo/tokens`** / **`@repo/ui`**, and **proposes** a distinctive visual direction (*"Architectural Precision — Cool Slate & Signal Cobalt"*) for formal approval. Changing the primary brand hue later requires editing **one primitive scale** without refactoring any component.
> 3. *Scope Boundary*: Per prompt instructions, **no React components, CSS stylesheets, or Storybook stories are implemented in this turn.**

---

## Executive Summary

This specification defines a **single, cohesive, multi-surface enterprise design system** powering all **7 frontend surfaces** (`125` screens cataloged in `DOC-016`) across **3+ Next.js 16 applications** (`apps/web-public`, `apps/web-portal`, `apps/web-pwa`, and isolated `apps/web-admin` build target) using **React 19.3, Tailwind CSS 4.3, Radix UI primitives (`shadcn/ui` CLI v4+ source-ownership model), TypeScript, and Storybook 11**.

Key architectural pillars:
1. **3-Tier Semantic Token Engine** (`Primitive → Semantic → Component`) supporting **Light**, **Dark**, **`venue-hud`** (dim-venue offline Check-In PWA), **`control-plane`** (obsidian Super Admin console), and **guarded Tenant White-Label Overrides** (`SRF-PUB`) with automated WCAG 2.2 AA contrast validation.
2. **Bundle-Isolated Component Library (`@repo/ui`)** enforcing strict sub-path exports (`@repo/ui/core`, `@repo/ui/data`, `@repo/ui/studios`, `@repo/ui/workflow`, `@repo/ui/charts`, `@repo/ui/ai`, `@repo/ui/billing`) so heavy studio dependencies (`React Flow`, `Tiptap`, `Recharts`/`ECharts`, `dnd-kit`) **never** leak into public Event Websites or Form Renderers (`PERF-01` LCP `≤1.8s`, `PERF-02` Form `≤1.2s`).
3. **Calm, Anti-Clutter Enterprise Craft**: Cool neutral canvas (`60%`), crisp hairline structural surfaces (`30%`), disciplined Signal Cobalt accent (`10%`), zero static metadata pills, zero nested card sandwiches, tabular numerals across all numeric data, and unmistakable non-hue state signaling.
4. **Universal 10-State & WCAG 2.2 AA Contract**: Every core (`26`) and advanced SaaS (`16`) component defines exact behavior across `Default`, `Hover`, `Focus`, `Active`, `Disabled`, `Loading`, `Success`, `Error`, `Selected`, and `Empty` states plus full keyboard/ARIA maps and responsive rules.

---

# 1. Visual Identity Direction *(Proposed for Approval)*

### 1.1 Proposed Aesthetic Concept: *"Architectural Precision"*
Inspired by modern drafting instruments, Swiss editorial grids, and high-reliability control studios—rather than noisy marketing SaaS clichés or legacy colorful form builders. The platform feels **quiet when you need focus** (Form/Workflow Studios), **crisp when you scan thousands of rows** (Attendees, Submissions, Financial Ledger), **warm and trustworthy for event attendees** (white-label Microsites & Checkout), and **unmistakably authoritative in operational extremes** (Check-In Scanner HUD & Super Admin Control Plane).

### 1.2 Brand Personality

| Trait | What It **Is** | What It **Is Not** | How It Shows Up in UI |
| :--- | :--- | :--- | :--- |
| **Composed** | Calm, disciplined, generous breathing room, deliberate visual rhythm | Busy, cluttered, loud banner strips, pop-up confetti | Quiet neutral canvases, max 1 primary CTA per header, single-level elevation |
| **Precise** | Exact alignment, predictable math, instant feedback, audit-ready clarity | Rounded candy UI, vague labels, shifting numbers | `4px` spatial grid, `tabular-nums`, explicit RFC 7807 `ERR-###` references, crisp `1px` hairlines |
| **Capable** | Scales seamlessly from a 50-person workshop to a 100K-seat enterprise summit | Toy-like, oversimplified, or intimidatingly dense | Progressive disclosure, collapsible studio drawers, `⌘K` command palette, `Comfortable`/`Compact` density |
| **Trustworthy** | Transparent pricing, honest status, clear security & AI human-in-the-loop boundaries | Opaque dark patterns, deceptive AI claims, hidden fees | Zero-surprise checkout timers, explicit `PUBLIC_EVENT` vs `INTERNAL` tags, `Apply as Draft` AI diff cards |
| **Adaptable** | Effortlessly steps back on white-label event sites and adapts to dim venues | Rigidly stamped with vendor branding everywhere | Tokenized `BrandKitScope` on `SRF-PUB`, locked high-contrast `venue-hud` on Check-In PWA |

### 1.3 Core Visual Principles (7 Binding Rules)

1. **Function & Legibility Before Decoration**: Every rendered element supports a user workflow. Zero spurious icons, dead controls, ghost watermarks, or decorative pulsing dots (dots are reserved exclusively for real live WebSocket/connection states).
2. **Operational Command Canvas Harmony**: One spatial grammar connects every workspace and authoring studio—consistent top context bar, collapsible side rails, right contextual drawers, and anchored footers.
3. **Zero-Pill Metadata Discipline**: Informational metadata (categories, tags, timestamps, author names, ticket counts, IDs) renders as **clean unboxed text** separated by subtle typographic dividers (`·`, `/`). Rounded badges are strictly reserved for **actionable lifecycle/semantic statuses** (`LIVE`, `DRAFT`, `PAID`, `PAST_DUE`, `QUARANTINED`, `EXPIRED`) and interactive filter chips/tabs.
4. **One Focal Anchor per Viewport**: Never place competing filled primary buttons or rival alert banners side by side. Each page header permits **at most 1 Primary filled button**, `≤2` Secondary/Ghost actions, and an overflow menu (`⋮`).
5. **Whitespace Over Nested Cards**: Prohibit wrapping bordered cards inside larger bordered cards. Group related fields and analytics zones using generous vertical spacing (`24px`–`32px`), subtle background shifts, or `1px` hairline dividers.
6. **Non-Hue State Signaling**: Critical state (success, warning, error, info, AI-draft, check-in scan verdict) is **never** communicated by color alone. Always pair semantic color with an **explicit label, icon, or pattern** (plus audio/haptic feedback on `SRF-PWA-STF`).
7. **Dual-Theme & White-Label Optical Parity**: Light, Dark, `venue-hud`, and `control-plane` are first-class peer themes built from semantic CSS variables—never post-hoc CSS inversion hacks.

### 1.4 Color Strategy *(60–30–10 Allocation)*

* **60% Dominant Neutral Canvas** — Strictly cool-tinted architectural slate (`<5%` chroma saturation). Avoid warm-cream + terracotta AI defaults and never mix warm grays with cool grays in the same surface.
  * Light: `#F8FAFC` app canvas / `#FFFFFF` primary surface.
  * Dark: `#0B0F17` app canvas / `#111827` primary surface.
* **30% Structural Surfaces & Hierarchy** — Subtle surface deltas (`≤7%` lightness delta in Light, `≤12%` in Dark), crisp `1px` hairline borders (`#E2E8F0` / `#1E293B`), and 3-tier slate ink (`Primary`, `Secondary`, `Muted` — every text pair `≥4.5:1` WCAG AA).
* **10% High-Intent Accent Budget**:
  * **Primary Action Accent — Signal Cobalt** (`#1D4ED8` light solid / `#60A5FA` dark solid with dark ink): Used strictly for primary CTAs, active tabs/selected borders, focus rings, and interactive links. *(Distinct from Jotform's `#0A1551` navy & `#FF6100` orange and avoids generic SaaS purple gradients.)*
  * **Secondary Accent — Editorial Teal** (`#0F766E` light / `#2DD4BF` dark): Reserved intentionally for **AI Assistance (`⌘J`), automation intelligence, and secondary data series** so users immediately distinguish *AI-proposed draft actions* from *standard human-committed mutations*.
  * **Semantic Status Colors** — Emerald (`Success / Live / Valid`), Amber (`Warning / Pending / Duplicate / Soft-Grace`), Crimson (`Error / Destructive / Revoked / Impersonation Guard`), Sky (`Info / Draft Notice / Syncing`).
* **Agency Workspace Safety Markers**: 8 muted categorical hues (`slate`, `cobalt`, `teal`, `emerald`, `amber`, `rose`, `violet`, `cyan`) appear solely as a crisp `4px` dot/mark inside `OrgWorkspaceSwitcher` and the workspace breadcrumb pill so agencies never confuse Client A with Client B (`DOC-016` §2.4).
* **Multi-Surface Theme Assignment**:

| Surface (`DOC-016`) | Default Theme | User Toggleable? | Distinct Visual Anchor |
| :--- | :--- | :---: | :--- |
| **`SRF-PUB`** (Marketing & White-Label Microsites) | `light` *(or tenant `BrandKit`)* | Optional | Tenant brand tokens allowed strictly within allowlist |
| **`SRF-AUTH`** (Auth & Onboarding) | `light` | Follows OS / pref | Calm centered card, distraction-free neutral backdrop |
| **`SRF-ORG`** (Organizer Portal & Studios) | `light` *(user pref)* | Yes (`Light`/`Dark`/`System`) | Operational Command Canvas + Agency marker |
| **`SRF-PWA-ATT`** (Attendee Mobile Wallet) | `light` *(or event `BrandKit`)* | Yes | High-legibility QR pass card (always pure white QR frame!) |
| **`SRF-PWA-STF`** (Staff Offline Check-In) | **`venue-hud`** *(locked dark)* | No (locked for glare/night) | Oversized verdict banner (`GREEN`/`AMBER`/`RED` + icon) |
| **`SRF-DEV`** (Developer Platform Portal) | `light` *(user pref)* | Yes (`Light`/`Dark`/`System`) | Persistent `Sandbox` (amber) vs `Live` (emerald) scope tag |
| **`SRF-ADM`** (Super Admin Control Plane) | **`control-plane`** *(locked obsidian)* | No (locked for safety) | Obsidian rail + mandatory crimson Impersonation Guard bar |

### 1.5 Typography Direction *(2 + 1 Font Rule)*

Never fall back to lazy defaults (`Inter`, `Geist`, `Roboto`, `Space Grotesk`). This system uses **2 complementary sans families + 1 monospace family** loaded via `next/font` (self-hosted, zero layout shift, `font-display: swap`):

| Role | Proposed Font Family | Weights Loaded | Usage Scope | Fallback Stack |
| :--- | :--- | :--- | :--- | :--- |
| **Display & Headings** | **`Plus Jakarta Sans`** | `500` Medium, `600` SemiBold, `700` Bold | Brand wordmark, hero titles (`SRF-PUB`), page `<h1>` titles, studio headers, KPI hero values | `system-ui, -apple-system, "Segoe UI", sans-serif` |
| **Body & UI Controls** | **`DM Sans`** *(Alternative: `Public Sans` — see `UDD-02`)* | `400` Regular, `500` Medium, `600` SemiBold | Dense tables (`13px`), form inputs, labels, navigation, prose (`15–16px`), tooltips, drawers | `system-ui, -apple-system, "Segoe UI", sans-serif` |
| **Data, IDs & Code** | **`JetBrains Mono`** | `400` Regular, `500` Medium | Order/Ticket/Run IDs, ISO-4217 ledger sums, webhook HMAC/JSON, API snippets, formula tokens, `ERR-###`, `correlationId` | `ui-monospace, SFMono-Regular, Menlo, monospace` |

*(For international scripts in Event Microsites, Badges, and Chromium PDFs, append locale-aware Noto fallbacks: `Noto Sans Arabic`, `Noto Sans CJK`, `Noto Sans Devanagari` per `ADR-013`.)*

**Typographic Discipline Rules**:
* **Tabular Numerals Everywhere**: Apply `font-variant-numeric: tabular-nums lining-nums` on every KPI, table numeric column, countdown timer (`14:59`), price, percentage, quota meter, and timestamp.
* **Balanced Headlines**: Apply `text-wrap: balance` to display/page headlines (`<h1>`, `<h2>`) and limit body prose line measure to **`65ch`–`75ch`** (`leading-relaxed` `1.5–1.65`).
* **No All-Caps Shouting**: Sentence case or natural Title Case for headings, buttons, nav links, and form labels. Reserve uppercase strictly for tiny `10–11px` status tokens (`LIVE`, `DRAFT`, `POST`) and ISO currency/country codes (`USD`, `EUR`).
* **Dark Mode Optical Compensation**: On dark backgrounds (`#0B0F17` / `#111827`), slightly soften pure white text to `#F1F5F9` (prevents halation) and increase body letter-spacing by `+0.01em` where small (`≤13px`) text appears on elevated cards.
* **Zero Ghost Typography**: Large low-opacity watermark words behind hero titles or empty states are strictly banned.

### 1.6 Iconography

* **Library**: **`Lucide React 1.x`** (`DOC-013` verified, tree-shakeable ESM).
* **Stroke & Geometry**: Uniform **`1.5px` stroke** (`1.75px` at `14px` micro-size for crispness), rounded joins/caps matching component corner radius (`6–8px`). Never mix filled icon sets with line icons on the same toolbar.
* **Size Scale**: `14px` (inline inside badges/table headers), `16px` (default buttons, inputs, rail sub-items), `20px` (top context bar, empty-state headers, workflow nodes), `24px` (module cards, modal headers), `40–48px` (empty-state tile focal icon — never garish cartoon clipart).
* **Affordance-Only Rule**: Icons clarify **interactive affordances** (search, sort, expand, copy, external link, delete) or **semantic states** (check, warning triangle, lock, shield). Do **not** prefix every table cell, stat line, or nav paragraph with decorative emoji or icons.
* **Accessibility**: Decorative icons use `aria-hidden="true"`. Icon-only buttons **must** provide an accessible label (`aria-label`) + tooltip matching the label.

### 1.7 Spacing Philosophy & Spatial Math

* **Strict `4px` Base Unit** (supporting crisp `2px` hairline micro-adjustments only inside compact inputs/badges).
* **Proportional Padding Rules**:
  * Container outer padding **`≥`** inner gap between children (`min 16px` on cards/panels, `24px` on desktop sections/drawers).
  * Button padding follows horizontal `≈ 2×` vertical (`py-2 px-4` = `8px × 16px` default `md`; `py-1.5 px-3` `sm`; `py-2.5 px-5` `lg`).
  * **Nested Radius Math**: Whenever an inner element sits flush inside a padded rounded container, compute **`r_inner = max(0, r_outer - padding)`** (e.g., `12px` card with `4px` inner frame → `8px` button/tab inside; prevents distorted corner curves).
* **Two Supported Density Modes** (user-controlled in `UserMenu` & table toolbars):
  * **`Comfortable`** (Default): `44px` table rows, `40px` inputs, `24px` card padding — ideal for Event/Form dashboards & touch tablets.
  * **`Compact`** (Power Users / Finance / Ops): `34px` table rows, `32px` toolbar inputs, `16px` card padding — ideal for 100K+ submissions, CRM rosters, and double-entry ledgers. *(Touch surfaces `SRF-PWA-*` ignore Compact mode and enforce `≥44px` targets.)*

### 1.8 Layout Principles & Surface Contracts

* **Desktop Baseline**: Designed primarily for **`1440px`** wide viewport with crisp scaling down to `1280px` laptops, `768px` tablets, and `390px` phones. Avoid "desert island" narrow cards floating inside empty voids.
* **12-Column Responsive Grid**: Fluid container (`max-w-[1440px]` for dashboards/overview, `max-w-[1200px]` for public editorial content, `100%` fluid edge-to-edge for Studios & high-density data tables). Gutter: `24px` desktop (`lg+`), `16px` tablet/mobile.
* **Top Bar Contract Across Surfaces**:
  * **`SRF-PUB` Marketing**: 1-row, 3-zone header (`64px`) — `[Wordmark]` — `[≤5 single-line nav links]` — `[Sign In + 1 Primary CTA]`. No taglines, badges, or second rows.
  * **`SRF-ORG` Portal**: `52px` fixed Context Bar — `[Home Mark + Org/WS Breadcrumb Switcher]` — `[⌘K Command Trigger]` — `[⌘J AI · Bell · User Menu]`.
  * **Studios (`Form / Site / Workflow / Doc`)**: `52px` Studio Bar — `[← Back + Inline Title + Mode Tag]` — `[Segmented Mode Switcher]` — `[Undo/Redo · Autosave · Health · Preview · 1 Primary Publish CTA]`.
  * **Single-Line Controls**: Every nav link, tab, segmented button, and button label uses `whitespace-nowrap shrink-0` with graceful `truncate` on dynamic names.
* **Mobile Sticky Cap (`≤15%`)**: On mobile viewports (`<768px`), the aggregate height of all fixed/sticky bars (top header + optional banner + bottom tab bar) must never exceed **`15%` of viewport height** (except locked full-screen scanner viewfinder inside `SRF-PWA-STF`).

### 1.9 Surface, Elevation & Border Rules

* **Single-Elevation Depth**: Maximum **1** elevated card tier per viewport region. Distinguish containers with **either** a crisp `1px` hairline border (`border-border-default`) **or** a soft ambient shadow (`shadow-sm` / `shadow-md`) — **never stack heavy borders + heavy drop shadows** on the same resting card.
* **No Thick Left Accent Stripes**: Prohibit `border-l-4` / colored left bars on alert callouts, KPI cards, quote blocks, or workflow nodes. *(Refines `DOC-016` §6.1: Workflow nodes use crisp all-around `1px` hairline borders paired with a soft-tinted icon header tile matching node category for clean architectural unity.)*
* **Elevation Hierarchy**:
  * `Level 0 (Flat Canvas)`: Page background (`--ds-bg-canvas`).
  * `Level 1 (Structural)`: Cards, tables, left rail, top bar (`--ds-surface-default` + `1px` border).
  * `Level 2 (Interactive Lift)`: Hovered cards, sticky bulk action bar, dropdowns (`--ds-surface-raised` + `shadow-md`).
  * `Level 3 (Transient Overlay)`: Drawers, modals, command palette (`--ds-surface-popover` + `shadow-xl` + translucent backdrop scrim).
  * `Level 4 (Floating System)`: Toasts, tooltips, Impersonation Guard (`shadow-2xl`).
* **Media Overlay Scrims**: Any text placed over event cover photography or thumbnails **must** sit atop a measured directional gradient scrim (`linear-gradient(to top, rgba(11,15,23,0.82), rgba(11,15,23,0.35), transparent)`) guaranteeing `≥4.5:1` contrast regardless of image brightness.

### 1.10 Motion & Micro-Interaction Budgets

* **Routine Feedback `≤200ms`**: Button hover/press, toggle switch, tab indicator, checkbox tick, row highlight (`100ms–160ms`).
* **Structural Transitions `≤320ms`**: Drawer slide, modal scale/fade, accordion reveal (`200ms–320ms`).
* **Compositor-Only Rule**: Animate strictly `transform`, `opacity`, and `filter` (never animate `width`, `height`, `top`, `left`, or `margin` during hover/scroll). Use FLIP / CSS grid-row tricks for accordions.
* **Easing Curves**:
  * Enter / Settle: `cubic-bezier(0.16, 1, 0.3, 1)` *(snappy deceleration, zero rubbery bounce)*
  * Exit: `cubic-bezier(0.4, 0, 1, 1)` *(fast departure)*
  * Linear: Progress bars, timers, skeleton shimmer (`1.5s infinite linear`)
* **Reduced Motion**: Wrap root app in `@media (prefers-reduced-motion: reduce)` CSS overrides + `MotionConfig reducedMotion="user"` collapsing spatial slides into instant `opacity` crossfades (`≤80ms`) and pausing shimmer pulses.
* **Zero Arrival Popups**: Never auto-open promotional modals or tour overlays on initial load; require explicit user action (or `≥10s` dwell on marketing prompts only).

---

# 2. Design Token Architecture *(Summary)*

Complete hex/OKLCH values, WCAG contrast ratios, typography scales, spacing, radii, shadows, z-index stacks, breakpoints, Tailwind v4 `@theme` CSS, and W3C DTCG JSON live in **[`docs/design/17_DESIGN_TOKENS.md`](./17_DESIGN_TOKENS.md)**.

### 2.1 Three-Tier Token Flow

```mermaid
flowchart LR
    P["Tier 1: Primitives<br/>(slate-50..950, cobalt-50..950,<br/>teal-50..950, space-1..24)"]
    S["Tier 2: Semantic Tokens<br/>(--ds-bg-canvas, --ds-text-primary,<br/>--ds-primary-solid, --ds-status-error-bg)"]
    C["Tier 3: Component Tokens<br/>(--ds-btn-bg, --ds-input-border,<br/>--ds-table-row-h, --ds-node-trigger-accent)"]
    T["Themes & Modes<br/>light | dark | venue-hud | control-plane<br/>+ White-Label BrandKitScope"]

    P --> S
    T -.->|remaps| S
    S --> C
    C --> UI["@repo/ui Components<br/>(Tailwind v4 @theme utilities)"]
```

**Hard Rule**: Product feature code **never** references Tier 1 raw hex codes or primitive palette names (e.g., never `bg-blue-700` or `#1D4ED8` directly inside screens). Always consume Tier 2 semantic Tailwind utilities (`bg-primary-solid`, `text-fg-secondary`, `border-border-default`, `bg-surface-default`).

---

# 3. Component Architecture (`@repo/tokens` & `@repo/ui`)

Aligned directly with `DOC-011` (`ADR-004`) and `DOC-013` (`pnpm` + `Turborepo` + `Next.js 16` + `React 19.3` + `Tailwind CSS 4.3` + `shadcn/ui CLI v4+` on **`Radix UI`** primitives).

### 3.1 Component Hierarchy (5-Layer Pyramid)

```mermaid
flowchart TB
    L0["Layer 0: Design Tokens (@repo/tokens)<br/>CSS Variables · Tailwind v4 @theme · TS Constants · DTCG JSON"]
    L1["Layer 1: Headless Primitives (Radix UI + TanStack + dnd-kit + Aria)<br/>Dialog, Popover, Tabs, Select, Switch, Table, FocusTrap, RovingTabindex"]
    L2["Layer 2: Core UI Components (@repo/ui/core)<br/>26 Reusable Atoms & Molecules: Button, Input, Select, DatePicker,<br/>Modal, Drawer, Tooltip, Tabs, Badge, Alert, Toast, Skeleton, Pagination"]
    L3["Layer 3: Composite Data & Shell Patterns (@repo/ui/data, @repo/ui/shell)<br/>DataTable, FilterBar, CommandPalette, AppShell, TopContextBar,<br/>DomainRail, OrgWorkspaceSwitcher, UserMenu, EmptyState, ErrorBoundary"]
    L4["Layer 4: Domain SaaS Kits (Lazy / Bundle-Isolated Sub-Paths)<br/>@repo/ui/events · @repo/ui/forms · @repo/ui/workflow ·<br/>@repo/ui/charts · @repo/ui/ai · @repo/ui/billing · @repo/ui/integrations"]
    L5["Layer 5: App-Specific Views (apps/web-public, web-portal, web-pwa, web-admin)<br/>Next.js Route Pages, Data Queries (TanStack Query), Mutations & Auth Guards"]

    L0 --> L2
    L1 --> L2
    L2 --> L3
    L3 --> L4
    L4 --> L5
    L2 --> L5
    L3 --> L5
```

### 3.2 Hybrid Atomic + Feature-Domain Monorepo Organization

Pure strict Atomic Design (*atoms/molecules/organisms*) degrades quickly in 160-FR enterprise SaaS platforms because engineers argue endlessly over whether a `TicketCard` is a molecule or organism. We adopt a **Hybrid Layer + Feature-Domain Structure** inside `packages/`:

```text
packages/
├── tokens/                          # @repo/tokens — Single Source of Truth
│   ├── src/
│   │   ├── primitives/              # Color scales, spacing, typography, radii, shadows
│   │   ├── semantic/                # light.json, dark.json, venue-hud.json, control-plane.json
│   │   └── component/               # Optional component-scoped overrides
│   ├── build.ts                     # Style Dictionary → CSS vars, Tailwind v4 @theme, TS map
│   └── dist/
│       ├── tokens.css               # :root + .dark + [data-surface="*"]
│       ├── theme.css                # Tailwind v4 @theme inline + @custom-variant dark
│       └── index.ts                 # Typed JS constants (for Recharts/ECharts/Canvas/PDF!)
│
└── ui/                              # @repo/ui — Accessible Shared Component System
    ├── package.json                 # Strict "exports" map enforcing bundle isolation!
    └── src/
        ├── lib/                     # cn() (clsx + tailwind-merge), formatters, a11y hooks
        ├── providers/               # ThemeProvider, DensityProvider, BrandKitScope, MotionProvider
        ├── core/                    # Sub-path: @repo/ui/core (zero heavy deps — safe for web-public!)
        │   ├── button/
        │   │   ├── button.tsx
        │   │   ├── button.stories.tsx
        │   │   ├── button.test.tsx
        │   │   └── index.ts
        │   ├── input/ ... (26 core components total)
        │   └── skeleton/
        ├── shell/                   # Sub-path: @repo/ui/shell (Portal, Auth, Public, PWA, Admin shells)
        │   ├── app-shell/
        │   ├── org-workspace-switcher/
        │   ├── command-palette/
        │   ├── user-menu/
        │   └── lifecycle-banner/
        ├── data/                    # Sub-path: @repo/ui/data (TanStack Table v9 + virtualizer)
        │   ├── data-table/
        │   ├── filter-bar/
        │   └── cursor-pagination/
        ├── events/                  # Sub-path: @repo/ui/events (EventCard, Status, TicketCard, AttendeeTable, RegSummary)
        ├── forms/                   # Sub-path: @repo/ui/forms (FormCanvas, FormFieldEditor, PropertyInspector — dnd-kit!)
        ├── workflow/                # Sub-path: @repo/ui/workflow (WorkflowNode, WorkflowEdge — @xyflow/react!)
        ├── charts/                  # Sub-path: @repo/ui/charts (AnalyticsWidget — Recharts + lazy ECharts!)
        ├── ai/                      # Sub-path: @repo/ui/ai (AiAssistantPanel, DiffReviewCard, CitationList)
        ├── integrations/            # Sub-path: @repo/ui/integrations (IntegrationCard, WebhookLogViewer)
        └── billing/                 # Sub-path: @repo/ui/billing (PlanCard, QuotaUsageCard, ProrationDrawer, InvoiceTable)
```

**Bundle Isolation Guarantee (`DOC-013` §1 & `PERF-01`/`PERF-02`)**:
* `apps/web-public` may import **only** `@repo/tokens`, `@repo/ui/core`, `@repo/ui/events` *(read-only `TicketCard`, `RegistrationSummary` sub-exports)*, and lightweight shell pieces.
* CI `dependency-cruiser` **fails the build** if `apps/web-public` imports `@repo/ui/forms`, `@repo/ui/workflow`, `@repo/ui/charts`, `@xyflow/react`, `@dnd-kit/*`, `@tiptap/*`, `recharts`, or `echarts`!

### 3.3 Shared Component Ownership Model

| Layer / Package | Primary Owner | Secondary Reviewers | Merge Gate |
| :--- | :--- | :--- | :--- |
| **`@repo/tokens`** | Design Systems Lead | Principal UI Designer + A11y Steward | Automated WCAG contrast test + cross-app visual diff |
| **`@repo/ui/core`, `shell`, `data`** | Platform Frontend / Design Systems Squad | Security Engineer (for `UserMenu`/`Switcher`/`PII`) | 100% Storybook stories + Vitest + axe-core + visual snapshots |
| **`@repo/ui/events`, `forms`, `workflow`, `ai`, `charts`, `billing`, `integrations`** | Respective Domain Feature Squad (co-owned w/ DS Steward) | Design Systems Steward (API & token adherence) | API conformance review + sub-path bundle check |
| **App Route Compositions (`apps/*`)** | Domain Feature Squad | Product Owner | Playwright E2E + `P157` permission-gating checks |

### 3.4 Design Token Implementation Pipeline

1. **Authoring**: Primitive and semantic tokens are maintained in **W3C Design Tokens Community Group (DTCG) JSON** inside `packages/tokens/src/`.
2. **Build Step (`Style Dictionary v4+`)**: Emits three synchronized artifacts:
   * `tokens.css` — `:root`, `.dark`, `[data-surface="venue-hud"]`, and `[data-surface="control-plane"]` CSS custom properties.
   * `theme.css` — Tailwind v4 `@custom-variant dark (&:where(.dark, .dark *));` plus `@theme inline { --color-primary-solid: var(--ds-primary-solid); ... }`.
   * `index.ts` — Typed JS token dictionary consumed directly by canvas/chart libraries (`Recharts`, `ECharts`, `React Flow`), QR badge rendering, and **Chromium PDF templates** (`ADR-013`).
3. **Zero Drift Check**: CI runs `pnpm --filter @repo/tokens build && git diff --exit-code packages/tokens/dist` so generated outputs never diverge from source JSON.
4. **Figma Parity**: Tokens Studio JSON export/import keeps Figma Variables mapped 1:1 with `packages/tokens/src/`.

### 3.5 `ThemeProvider` & Context Stack Architecture

All Next.js root layouts wrap the application in a deterministic provider hierarchy (with **zero flash of wrong theme / FOUC**):

```tsx
// Target conceptual provider contract (documentation only — NOT implemented here)
<SurfaceThemeProvider
  surface="org"                 // 'public' | 'auth' | 'org' | 'pwa-att' | 'pwa-staff' | 'dev' | 'admin'
  initialPreference="system"    // Read from HttpOnly/UX cookie on SSR (<html class="dark" data-surface="org">)
  lockedSurfaceMode={undefined} // Forces 'venue-hud' on SRF-PWA-STF, 'control-plane' on SRF-ADM
>
  <DensityProvider initial="comfortable">        {/* 'comfortable' | 'compact' (ignored on touch PWA) */}
    <MotionProvider reducedMotion="user">         {/* Honors prefers-reduced-motion */}
      <TooltipProvider delayDuration={300}>
        <ToasterProvider position="bottom-right"> {/* Max 3 stacked, top-center on mobile */}
          {children}
        </ToasterProvider>
      </TooltipProvider>
    </MotionProvider>
  </DensityProvider>
</SurfaceThemeProvider>
```

**White-Label Scoped Overrides (`BrandKitScope`)**:
* Used strictly inside `SRF-PUB` (Event Microsites, Public Forms, Checkout) and `SRF-PWA-ATT` (Event Wallet header/accents).
* Reads tenant's validated Brand Kit JSON from SSR props and writes **only allowlisted CSS custom properties** (`--ds-brand-accent`, `--ds-brand-accent-fg`, `--ds-brand-surface`, `--ds-brand-radius`, `--ds-brand-font-display`) onto a scoped wrapper `<div data-brand-scope="tenant">`.
* **Runtime & Save-Time Contrast Guard**: Computes WCAG luminance ratio of tenant accent vs. white/black foreground and auto-selects `#FFFFFF` or `#0F172A` for button labels (`--ds-brand-accent-fg`), displaying an inline AA warning in `Form Studio → Design` (`SCR-FRM-04`) whenever contrast `<4.5:1`.

**Tenant-Switch Cache Safety (`DOC-011` §1.2)**:
* Switching organizations/workspaces inside `OrgWorkspaceSwitcher` **synchronously clears TanStack Query caches** (`queryClient.clear()`) and resets active `BrandKitScope` / transient Zustand studio drafts before rendering the target workspace.

### 3.6 Component Documentation & Storybook 11 Architecture

Aligned with `DOC-013` (`Storybook 11.1.x` + `@axe-core/playwright` + `Vitest 5.1.x`):
* **Documentation Tool**: Dedicated workspace app (`apps/storybook` or `packages/ui/.storybook`) running **Storybook 11** with **React Vite builder** and **CSF3** (Component Story Format 3) TypeScript stories.
* **Mandatory Global Toolbar Decorators**:
  1. **Theme Switcher**: `Light` · `Dark` · `Venue HUD` · `Control Plane` · `Side-by-Side Light/Dark`
  2. **Density Switcher**: `Comfortable` · `Compact`
  3. **Direction Switcher**: `LTR` · `RTL` *(verifies logical CSS properties `ms-*`/`pe-*`!)*
  4. **Brand Kit Mock**: `Platform Default` · `High-Contrast Teal` · `Dark Plum Event` *(tests white-label resilience)*
* **Required Stories per Component**:
  * `Default` (canonical interactive Controls playground)
  * `AllVariants` (size/tone/intent matrix)
  * `AllStates` (Default, Hover-sim, Focus-visible, Active, Disabled, Loading, Success, Error, Selected, Empty)
  * `DarkAndSpecialSurfaces` (Dark + `venue-hud` or `control-plane` where relevant)
  * `Responsive` (`390px` mobile, `768px` tablet, `1440px` desktop)
  * `KeyboardAndA11y` (play function asserting focus traps, arrow traversal, `aria-*` attributes)
* **Interactive Play Functions**: Critical components (`OrgWorkspaceSwitcher`, `DataTable`, `DateRangePicker`, `Dialog`, `CommandPalette`, `FormCanvas`, `AiAssistantPanel`) include Storybook `play()` tests wired to **`@storybook/addon-vitest`** & **`@storybook/addon-a11y`**.
* **Published Internal Docs**: MDX overview pages covering Visual Principles, Token Cheat Sheet, Copy/UX Writing Tone, Anti-Patterns (*Do vs. Don't*), and RFC 7807 Error Rendering examples.

---

# 4. Global Interaction States Specification

Every interactive element and data component supports a consistent subset of these **10 canonical states**.

| State | Visual Contract (Light Theme) | Visual Contract (Dark Theme) | Cursor / Pointer | ARIA / Accessibility | Motion |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Default** | Resting semantic token fill, hairline border (`--ds-border-default`), primary/secondary text | Dark semantic surface (`--ds-surface-default`), cool hairline border (`#1E293B`), `#F1F5F9` ink | `pointer` (actions) / `text` (inputs) / `default` (static) | Native semantic role (`button`, `textbox`, `row`, etc.) | None (zero ambient jitter) |
| **2. Hover** | Solid button darkens 1 step (`#1D4ED8 → #1E40AF`); ghost/outline gets `--ds-surface-hover` (`#F1F5F9`); row tint shifts subtly | Solid fill lifts slightly or shifts tone; ghost gets `#1E293B`; hairline brightens `#334155` | Same as default | Never reveal *critical-only* controls strictly on hover (keyboard/touch users need persistent access or focus reveal) | `120ms` `ease-out` |
| **3. Focus** | **`focus-visible` only** (never on mouse click for buttons!): **`2px` solid `--ds-border-focus`** with **`2px` offset ring** (`outline-offset: 2px`) + soft halo | Crisp `#60A5FA` `2px` ring with `2px` offset against dark canvas (`≥4.5:1` non-text contrast!) | Inherited | Never `outline: none` without replacement; ring must remain visible over sticky headers (`scroll-margin-top`) | Instant `0ms` ring snap |
| **4. Active / Pressed** | Deepens 1 tone further (`#1E3A8A`) + subtle `scale(0.985)` press feedback (buttons/cards only) | Darkens/intensifies fill + subtle `scale(0.985)` press feedback | `pointer` | `aria-pressed="true"` for toggle buttons; `aria-expanded` for triggers | `80ms` `transform` |
| **5. Disabled** | Neutral washed fill (`--ds-surface-disabled`), muted border, ink at `--ds-text-disabled` (`opacity` applied carefully to icons only, keeping legible label where explanatory tooltip exists!) | Deep muted fill `#111827`, low-contrast hairline `#1E293B`, `#475569` text | `not-allowed` | Prefer `disabled` attribute; use `aria-disabled="true"` when element **must remain focusable** to explain *why* (e.g., `"Cannot remove last Org Owner — ERR-012"`) | Transitions off |
| **6. Loading** | **Controls**: Inline `14–16px` spinner replaces leading icon, label stays readable (width locked — zero jump!), non-clickable.<br>**Containers**: Shimmer skeleton matching exact geometry (`Δ ≤ 2px`). | Same layout-locked spinner; shimmer sweeps `#182234 → #233044 → #182234` (low contrast, non-jarring) | `progress` / `wait` | `aria-busy="true"`; polite `aria-live` announcement (`"Loading attendees..."`) on section fetches; disables double-submit | Spinner `0.8s linear`; Shimmer `1.5s linear` |
| **7. Success** | Emerald soft wash (`--ds-status-success-bg`), `#15803D` text + `CheckCircle2` icon (never color alone!); transient confirmation checkmark inside buttons (`Saved`) | Translucent emerald surface (`rgba(22,163,74,0.14)`), `#4ADE80` text/icon | Default / pointer | `role="status"` (`aria-live="polite"`) for confirmation messages & toasts | `160ms` fade/check settle |
| **8. Error** | Crimson hairline border (`#DC2626`), subtle tint wash (`--ds-status-error-bg`), `#B91C1C` text + `AlertCircle` icon + optional `ERR-###` code / Retry CTA | `#F87171` border/text on dark crimson tint (`rgba(220,38,38,0.14)`) | Default / pointer | `aria-invalid="true"`, `aria-describedby` linking exact field message, `role="alert"` for critical failures; auto-focus first invalid field on submit | Subtle `150ms` border reveal (zero violent shake on `reduced-motion`) |
| **9. Selected** | Active row/card/tab/node receives `--ds-primary-subtle` tint + `1px` `--ds-primary-border` (`#2563EB` on checkbox/radio fill + crisp white check); `aria-selected` / `aria-checked` | `#1E293B` / `rgba(96,165,250,0.14)` fill + `#60A5FA` hairline border; check icon in `#0B0F17` on `#60A5FA` | `pointer` | `aria-selected="true"` (tabs/options/rows), `aria-checked="true"` (checks/radios/switches), `aria-current="page"` (nav) | `120ms` color/border |
| **10. Empty** | Two distinct patterns (`DOC-016` §8.10):<br>*(a)* **First-Run**: Subtle icon tile (`48px`), benefit title, 1-line description, 1 Primary + 1 Secondary/AI CTA.<br>*(b)* **Filtered Zero**: Search icon, active query echo, **`Clear filters`** button. | Identical spatial grammar with soft dark icon tile (`#182234`) and balanced contrast copy | Default (CTAs `pointer`) | Semantic heading + readable paragraph; zero blank white boxes | Static |

---

# 5. Cross-Cutting Accessibility & Responsive Foundations

### 5.1 WCAG 2.2 Level AA Compliance Commitments

| Criterion | Standard Requirement | Design System Enforcement Mechanism |
| :--- | :--- | :--- |
| **Contrast (Text)** | `≥ 4.5:1` normal (`<18pt`/`<14pt` bold), `≥ 3:1` large | All semantic pairs verified mathematically in `17_DESIGN_TOKENS.md`; CI contrast check on `@repo/tokens` & `BrandKitScope` |
| **Contrast (Non-Text UI)** | `≥ 3:1` borders, inputs, focus rings, icons, chart series | `--ds-border-interactive` & `--ds-border-focus` calibrated to `≥ 3:1` against adjacent canvases |
| **Target Size (`2.5.8`)** | Min `24×24px` (our standard raises bar higher!) | **Desktop**: `≥ 40px` primary buttons/inputs (`32px` compact toolbar min w/ hit padding); **Mobile / `SRF-PWA-*`**: **`≥ 44×44px`** mandatory |
| **Focus Not Obscured (`2.4.11`)** | Focused item never hidden behind sticky bars | Global `scroll-padding-top: calc(var(--ds-topbar-h) + var(--ds-banner-h) + 16px)` on scroll containers |
| **Keyboard Operability** | 100% reachable without mouse (`Tab`, `Shift+Tab`, `Arrows`, `Home/End`, `Esc`, `Enter/Space`) | Built on Radix UI roving tabindex + `@dnd-kit` keyboard drag sensor (`Space` lift, `Arrows` move, `Space` drop, `Esc` cancel!) |
| **Dragging Movements (`2.5.7`)** | Single-pointer alternative to drag-and-drop | Form Builder supports **click-to-add**, `/` slash insert, and `Alt+↑/↓` move; Kanban/Agenda expose Move Up/Down menu actions |
| **RTL & Localization (`i18n`)** | Full support for `LTR` & `RTL` (Arabic, Hebrew) + text expansion (`+35%` German/French) | Strictly CSS **logical properties** (`ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `border-s`); no hardcoded `left`/`right` in `@repo/ui`; buttons never fix static pixel widths |
| **Screen Readers** | Predictable landmark regions + dynamic updates | `<header>`, `<nav>`, `<main id="main-content">`, `<aside>`, Skip-to-Content link; `aria-live="polite"` for autosave/filter counts/SSE progress; `aria-live="assertive"` for payment/hold expiry errors |
| **PII Masking Accessibility** | Screen readers don't pronounce bullet dots awkwardly | Masked cell renders visually `m•••@ex••••.com` with `aria-label="Email masked by role policy"` |

### 5.2 Responsive Breakpoint Strategy

| Token | Min Width | Target Devices | Structural Shell Behavior |
| :--- | :---: | :--- | :--- |
| **`xs`** | `0px` (`390px` baseline) | Phones | Single column; Portal rail → slide-over drawer; Drawers → full-screen sheets; DataTable → card stack or horizontal scroll w/ pinned primary col; Bottom tab bar on PWAs |
| **`sm`** | `640px` | Large phones / Phablets | 2-column form grids & KPI pairs; modal widths expand up to `calc(100vw - 32px)` |
| **`md`** | `768px` | Tablets (Portrait) | 2-column dashboards; Event header tabs show primary + `"More ▾"`; Studios collapse Left & Right drawers behind icon toggles |
| **`lg`** | `1024px` | Tablets (Landscape) / Small Laptops | Persistent collapsed `60px` icon rail (`SRF-ORG`); 3-column KPI/Event grids; right inspector drawer overlays or docks |
| **`xl`** | `1280px` | Standard Laptops | Expanded `236px` left domain rail; full 3-pane Form/Site/Workflow Studios open side-by-side (`240px + fluid + 300px`) |
| **`2xl`** | `1440px+` | Desktops / Monitors | Full baseline presence; dashboard inner canvas capped at `1440px` centered; Studios expand fluidly (`260px + fluid + 340px`) |

---

# 6. Open Design Decisions *(For User Approval)*

Because no brand identity has been ratified yet, please confirm these **5 decisions** before Phase 05 (`P019`) packages `@repo/tokens` and `@repo/ui`:

| ID | Decision Item | Proposed Default | Alternatives |
| :--- | :--- | :--- | :--- |
| **`UDD-01`** | **Primary Brand Palette** | **Signal Cobalt** (`#1D4ED8` light / `#60A5FA` dark) + **Editorial Teal** AI secondary (`#0F766E` / `#2DD4BF`) | Deep Emerald-Slate, Royal Indigo, Graphite Monochrome |
| **`UDD-02`** | **UI Body Font Pairing** | `Plus Jakarta Sans` (Display) + **`DM Sans`** (Body) + `JetBrains Mono` (Data) | Swap body to **`Public Sans`** (sharper government/enterprise table density) or `Manrope` |
| **`UDD-03`** | **Product Brand Wordmark & Name** | Neutral placeholder (`--ds-*` tokens) until official name ratified | Supply official commercial name & SVG mark before `P019` |
| **`UDD-04`** | **Default Corner Radius Personality** | **Architectural Medium** (`6px` inputs/buttons, `12px` cards, `16px` modals) | Sharper (`4px` / `8px`) or Softer (`8px` / `16px`) |
| **`UDD-05`** | **Visual Regression Hosting** | **Playwright built-in snapshots in GitHub Actions** (`$0` extra SaaS!) | Chromatic cloud service (paid PR UI diff workflow) |

---

# 7. Acceptance Criteria Verification Checklist

* [x] **Design tokens are complete** — All 17 token categories across Light, Dark, `venue-hud`, `control-plane`, and White-Label scope documented in [`17_DESIGN_TOKENS.md`](./17_DESIGN_TOKENS.md).
* [x] **Light and dark themes are specified** — Complete paired surface/text/border tokens with verified WCAG 2.2 AA contrast ratios + Tailwind v4 `@custom-variant dark` setup.
* [x] **Core and advanced components are documented** — All `26` Core + `16` Advanced SaaS components (`42` total) specified in [`17_COMPONENT_CATALOG.md`](./17_COMPONENT_CATALOG.md).
* [x] **Component interfaces are defined** — Every component includes Purpose, Variants, TypeScript Props, States, Events, Validation, Accessibility, Responsive Behavior, and Usage Example.
* [x] **Accessibility and responsive behavior are included** — Global WCAG 2.2 AA & 6-breakpoint rules (§5) plus per-component ARIA/keyboard/responsive contracts.
* [x] **Design governance is established** — Naming, SemVer, Deprecation, Design Review, Reuse Rules, CI Enforcement, and Visual Regression Testing in [`17_COMPONENT_GOVERNANCE.md`](./17_COMPONENT_GOVERNANCE.md).
* [x] **The system can be implemented consistently across the application** — Monorepo package layout, bundle isolation exports, Style Dictionary pipeline, `ThemeProvider`, and Storybook 11 architecture (§3).
* [x] **Original & non-Jotform** — Independent architectural slate & cobalt direction with zero borrowed visual identity.
* [x] **Zero components implemented** — Specification documentation only; starter repository code untouched.
