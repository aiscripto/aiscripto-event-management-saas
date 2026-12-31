# PROMPT 018 — Responsive UX and Accessibility Specification

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-018-RESPONSIVE-UX-AND-ACCESSIBILITY` |
| **Prompt Number** | `PROMPT 018` |
| **Prompt Title** | Responsive UX and Accessibility Specification |
| **Phase** | Phase 04 — UI/UX (Batch 02: Prompts 011–020) |
| **Authoring Role** | Senior Responsive UX Architect, Accessibility Engineer & Frontend Quality Specialist |
| **Document Version** | `1.0.0` (Authoritative Responsive & WCAG 2.2 AA Baseline Specification) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 011` (`docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md`), `PROMPT 013` (`docs/architecture/13_TECHNOLOGY_STACK.md`), `PROMPT 016` (`docs/design/16_INFORMATION_ARCHITECTURE.md`, `16_SCREEN_INVENTORY.md`, `16_NAVIGATION_MAP.md`), `PROMPT 017` (`docs/design/17_DESIGN_SYSTEM.md`, `17_DESIGN_TOKENS.md`, `17_COMPONENT_CATALOG.md`, `17_COMPONENT_GOVERNANCE.md`) |
| **Companion Deliverables** | [`docs/design/18_RESPONSIVE_TEST_MATRIX.md`](./18_RESPONSIVE_TEST_MATRIX.md), [`docs/design/18_ACCESSIBILITY_CHECKLIST.md`](./18_ACCESSIBILITY_CHECKLIST.md) |
| **Downstream Consumers** | `PROMPT 019–022` (Monorepo `@repo/ui` & Playwright/axe-core CI Gates), `PROMPT 026–148` (All 7 Frontend Surfaces & Mobile PWAs), `PROMPT 126–129` (PWA Architecture, Attendee Mobile & Offline Staff Check-In), `PROMPT 154–158` (Unit, E2E, Responsive & Accessibility QA), `PROMPT 167` (Final Audit) |
| **Target Accessibility Standard** | **WCAG 2.2 Level AA** *(with documented target exceptions and verification protocols — zero false certification claims per `CON-05`)* |
| **Implementation Status** | **SPECIFICATION ONLY — `0` UI components coded; `0` frontend files modified; `0` packages installed** |
| **Status** | Completed — Awaiting User Approval |

> **Roadmap Label & Alignment Disclosures**:
> 1. *Roadmap Reconciliation*: `docs/PROJECT_STATUS.md` previously referenced `PROMPT 018` under Phase 04's summary placeholder (*"reusable components"*). Per the authoritative user prompt, this deliverable fulfills **PROMPT 018 — Responsive UX and Accessibility Specification**. Reusable component APIs and tokens remain codified in `DOC-017`.
> 2. *Breakpoint Reconciliation with `DOC-017`*: `17_DESIGN_TOKENS.md` §9.1 defines 6 CSS tokens (`xs: 390px`, `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `2xl: 1440px`). Section 1 below maps **all 6 required device tiers** (Mobile, Large Mobile, Tablet, Laptop, Desktop, Large Desktop) cleanly onto those tokens and adds **one optional intermediate token** (`--ds-bp-ml: 480px`) plus a wide-monitor containment guideline (`1920px+`) so `DOC-017` and `DOC-018` stay 100% synchronized.
> 3. *Scope Boundary*: Per prompt instructions, **no frontend application code, stylesheets, or test scripts are created or modified in this turn.**

---

## Executive Summary

Our Enterprise AI-Powered Event Management SaaS serves **125 cataloged screens** across **7 distinct frontend surfaces** (`SRF-PUB`, `SRF-AUTH`, `SRF-ORG`, `SRF-PWA-ATT`, `SRF-PWA-STF`, `SRF-DEV`, `SRF-ADM`) used on phones in dim concert venues, tablets at registration desks, laptops in agency operations rooms, and ultra-wide monitors in finance/control centers.

Core architectural commitments in this specification:
1. **Intentional Multi-Device Adaptation (Not Shrinking Desktop)**: Every major surface switches layout grammar intentionally across **6 device tiers** (`320px` WCAG reflow floor up to `1920px+` wide monitors). Mobile staff check-in and attendee wallets are designed as independent, thumb-first PWA experiences (`SRF-PWA-STF`, `SRF-PWA-ATT`).
2. **Realistic Complex-Editor Strategies**: Visual Form Builder (`SCR-FRM-02`) and Workflow DAG Studio (`SCR-WFL-02`) **do not pretend desktop drag-and-drop works identically on phones**. Below `1024px`, authoring switches deliberately to click/tap insertion, list-order editors, bottom-sheet inspectors, and explicit read-only/light-edit guardrails on `<640px`.
3. **Testable WCAG 2.2 Level AA Baseline**: Concrete engineering contracts covering semantic HTML, keyboard operability, focus non-obscuration (`2.4.11`), dragging alternatives (`2.5.7`), touch targets (`2.5.8` raised to `44×44px` on touch surfaces), screen-reader live regions, accessible charts/tables/modals, PII-mask announcements, and `prefers-reduced-motion`.
4. **Performance-First Responsiveness**: Aligned with `DOC-011` and `DOC-007` SLOs (`PERF-01` Event Microsite LCP `≤1.8s`, `PERF-02` Form interactive `≤1.2s`, `PERF-05` Offline scan `≤50ms`, `PERF-07` BI reads `≤800ms`, `INP ≤200ms`, `CLS ≤0.1`) with explicit bundle isolation, responsive images, virtualized grids, and low-bandwidth venue strategies.

---

# 1. Responsive Breakpoints

### 1.1 Six-Tier Breakpoint System *(Mobile-First `min-width` Media Queries)*

All CSS uses **mobile-first progressive enhancement** (`min-width`). Minimum supported CSS viewport width for reflow (WCAG 2.2 `1.4.10 Reflow`) is **`320px`**.

| # | Tier Name | Width Range (`px`) | CSS Token (`DOC-017` Sync) | Primary Devices | Canonical QA Test Width(s) | Grid Columns | Outer Gutter / Margin |
| :-: | :--- | :---: | :--- | :--- | :---: | :---: | :---: |
| **1** | **Mobile** | `320 – 479` | Base (`0px+`) · `--ds-bp-xs` baseline `390px` | Compact & standard smartphones (iPhone SE `375px`, iPhone `390px`, Android `360–412px`, `320px` zoom/reflow) | **`320px`**, **`390px`** | `4` *(stacked 1-up content)* | `16px` (`px-4`) |
| **2** | **Large Mobile** | `480 – 767` | `--ds-bp-ml` (`480px`, *proposed*) · **`--ds-bp-sm` (`640px`)** | Phablets, foldables (outer), landscape phones | **`480px`**, **`640px`** | `4` *(640+: 6-col fluid)* | `16px` (`20px` @ `640+`) |
| **3** | **Tablet** | `768 – 1023` | **`--ds-bp-md` (`768px`)** | iPad Portrait (`768×1024`, `820×1180`), Android tablets, split-screen desktop panes | **`768px`** | `8` | `20px`–`24px` (`px-6`) |
| **4** | **Laptop** | `1024 – 1279` | **`--ds-bp-lg` (`1024px`)** | iPad Landscape (`1024×768`), MacBook Air split/scaled, small laptops | **`1024px`** | `12` | `24px` (`px-6`) |
| **5** | **Desktop** | `1280 – 1439` | **`--ds-bp-xl` (`1280px`)** | Standard 13"–15" laptops (`1280×800`, `1366×768`), 1080p zoomed `150%` | **`1280px`** | `12` | `24px` (`px-6`) |
| **6** | **Large Desktop** | `1440+` *(w/ `1920px` wide cap)* | **`--ds-bp-2xl` (`1440px`)** · `--ds-bp-3xl` (`1920px`, *optional wide cap*) | 1440p/4K monitors, command centers, agency studios | **`1440px`**, **`1920px`** | `12` *(fluid edge-to-edge in Studios/Tables)* | `32px` *(inner max `1440px` dashboards, `1200px` editorial)* |

> **Container Queries (`@container`) Mandate**: Reusable cards (`EventCard`, `TicketTierCard`, `QuotaUsageCard`, `AnalyticsWidget`, `IntegrationCard`) **must** respond to **parent container width** via CSS Container Queries where embedded inside varying dashboard columns, split-view sidebars, or preview frames — preventing cramped card layouts when a 12-col dashboard sits beside an open `440px` `⌘J` AI Sidecar!

### 1.2 Design Rationale for Each Breakpoint Boundary
* **`320px` Floor (WCAG 2.2 `1.4.10 Reflow`)**: A `1280px` desktop viewport zoomed to **`400%`** produces an effective **`320px`** CSS width. Ensuring zero unintended 2D horizontal scrolling at `320px` guarantees low-vision zoom compliance and supports narrow phones simultaneously.
* **`390px` Design Baseline**: Dominant real-world viewport for attendee QR wallets (`SRF-PWA-ATT`), event checkout, and staff scanners (`SRF-PWA-STF`).
* **`480px` (Large Mobile Sub-step)**: Enables clean `2-up` KPI number pairs, side-by-side modal footer buttons (`Cancel` / `Confirm`), and horizontal stepper comfort without prematurely introducing desktop multi-column forms.
* **`640px` (`sm`)**: Matches Tailwind CSS v4 default and separates single-column portrait phone stacks from 2-column form rows, wider action bars, and inline dialog layouts (`calc(100vw - 32px)`).
* **`768px` (`md`)**: Industry-standard tablet portrait threshold. Unlocks `2-column` dashboard zones, dual-pane Auth split layouts, persistent top bar action labels, and docked inline filters (`FilterBar`). Still keeps persistent navigation rail collapsed behind a drawer so tables retain breathing room.
* **`1024px` (`lg`)**: Separates touch-first portrait tablets from landscape tablets and small laptops. Unlocks the persistent **collapsed `60px` icon rail** (`SRF-ORG`), `3-column` grids, sticky checkout order summaries (`SCR-PUB-10`), and full **desktop table presentation**.
* **`1280px` (`xl`)**: Critical studio threshold. Calculating **`236px` expanded Domain Rail + `1044px` main** gives comfortable operational clarity, and inside full-screen Studios (**`260px` left catalog + `700px` canvas + `320px` right inspector = `1280px`**), all three authoring panes fit simultaneously without crushing the canvas.
* **`1440px` (`2xl`) & `1920px+` Containment**: Baseline desktop target (`DOC-017` §1.8). At `1920px`–`2560px`, reading-focused pages (`SRF-PUB` editorial, `SRF-AUTH`, `SRF-ORG` Overview/Settings) cap line measures (`65–75ch` prose, `1440px` dashboard container centered with cool canvas gutters) to prevent eye-travel fatigue and "desert island" stretched forms, **while** data tables, Submissions Grid, and Workflow/Form Studios expand fluidly to exploit extra horizontal canvas.

### 1.3 Height-Sensitive Viewport Rules (Short Laptops & Mobile Keyboards)
* Use **dynamic viewport units (`dvh` / `svh`)** instead of rigid `100vh` for full-screen modals, PWAs, mobile nav drawers, and the `AiAssistantPanel` composer so iOS Safari / Android Chrome URL bars and on-screen virtual keyboards **never** hide submit buttons.
* Support **short landscape viewports (`max-height: 600px`)**: Top bars compress slightly (`44px`–`48px`), modal headers/footers stay sticky while bodies scroll internally (`overflow-y-auto`), and mobile bottom tab bars hide safely while an `<input>`/`<textarea>` holds focus so keyboards keep `≥50%` vertical reading space.
* **Aggregate Mobile Sticky Cap (`≤15%` viewport height, `DOC-017` §1.8)**: On `<768px`, combined fixed top + bottom chrome height must not exceed `15%` of `svh` (e.g., `52px` top + `56px` bottom = `108px` on an `844px` phone = `12.8%`). System lifecycle banners scroll naturally or collapse into a single compact `36px` expandable pill on phones. *(Exception: full-screen camera viewfinder in `SRF-PWA-STF`.)*

---

# 2. Responsive Layouts (All 13 Required UI Areas)

Every layout rule below maps directly to `DOC-016` surfaces/screens and `DOC-017` components (`AppShell`, `TopContextBar`, `DomainRail`, `DataTable`, `Dialog`, `Drawer`, etc.).

### 2.1 Main Application Shell (`AppShell` across 7 Surfaces)

| Viewport Tier | `SRF-ORG` (Portal) | `SRF-PUB` (Marketing / Microsite) | `SRF-AUTH` (Auth / Onboarding) | `SRF-PWA-ATT` / `STF` | `SRF-DEV` (Dev Portal) | `SRF-ADM` (Control Plane) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Mobile (`320–479`)** | Top Bar (`52px`) + full-width scrollable `<main>` (`p-4`). Rail hidden in off-canvas drawer. Sticky banners compact. | Single column; `60px` header w/ Logo + CTA + Menu icon. Safe-area padding (`env(safe-area-inset-*)`). | Centered single card (`px-4`, zero side art). Full-width buttons (`48px`). | Native-feeling app shell; **bottom tab bar** (`56px` + safe area). Viewfinder fills `100dvh` on `STF`. | Single column docs; Sandbox/Live pill in header; nav drawer. | **Warning Banner** recommending desktop (`≥1024px`) for destructive ops; drawer rail; read-only triage functional. |
| **Large Mobile (`480–767`)** | Same drawer shell; `2-up` KPI summaries & wider horizontal sheets. | Slightly wider editorial padding (`px-5`); sticky CTA stays clean. | Card max `440px` centered with generous margin. | Same bottom tabs; landscape QR wallet places QR left / details right. | Docs stack; code blocks scroll horizontally inside container (no page scroll!). | Drawer rail + compact KPI grid. |
| **Tablet (`768–1023`)** | Top Bar + drawer rail (`260px` overlay on tap) + `<main>` (`p-6`). Optional right drawers overlay full-height (`≤520px`). | Editorial `2-col` hero/features; nav links inline if `≤5` fit, else menu drawer. | Split-pane or centered `460px` card. | Comfortable tablet layout (great for desk check-in!); QR scanner + recent scans side-by-side in `STF` landscape. | Sidebar drawer + readable `70ch` doc pane + inline Try-It panel. | Collapsed `60px` icon rail or drawer; full tables w/ pinned primary col. |
| **Laptop (`1024–1279`)** | Persistent **collapsed `60px` icon rail** (`DomainRail` expands as overlay on toggle) + `<main>` fluid. | Full `64px` 3-zone header; `max-w-[1200px]` centered container. | Balanced 2-col split (form left + trust/brand panel right). | Responsive centered max-width wrapper if opened on desktop browser (`max-w-[480px]` `ATT`, fluid tablet HUD `STF`). | Persistent left docs nav (`220px`) + fluid reference pane. | Persistent `60px` obsidian rail + crimson Impersonation Bar (when active). |
| **Desktop (`1280–1439`)** | Persistent **expanded `236px` Domain Rail** (user-collapsible to `60px`) + fluid `<main>` (`max-w-[1440px]` dashboards). | Full editorial grid (`12-col`, `max-w-[1200px]`). | Same 2-col split (`max-w-[1120px]` centered). | Centered preview / desk check-in layout. | Left nav (`240px`) + center prose + right Try-It code column (`3-pane`). | Expanded `236px` obsidian rail + fluid operational grids. |
| **Large Desktop (`1440+`)** | Expanded `236px` rail; dashboards centered at `1440px`; tables & studios expand `100%` fluid. | Full-bleed subtle section bands; inner text capped `1200px` (`65–75ch`). | Centered `1120px` split panel on neutral canvas. | Same bounded comfort shell (QR passes never stretch comically wide). | 3-pane caps prose at `75ch` while code/JSON pane widens cleanly. | Full-width high-density observability & tenant tables (`100%` fluid). |

### 2.2 Sidebar (`DomainRail`)
* **Mobile / Large Mobile / Tablet (`<1024px`)**: Off-canvas **slide-over drawer** (`width: min(300px, 86vw)`) triggered by a `44×44px` Menu button in `TopContextBar`. Includes Org/Workspace Switcher at top, all permission-filtered groups (collapsible accordions), and closes cleanly on route navigation, backdrop tap, or `Esc`. Body scroll is locked (`overflow: hidden` / `inert` on `<main>`).
* **Laptop (`1024–1279px`)**: Defaults to **`60px` collapsed icon-only rail** showing group dividers, icons with right-side hover/focus tooltips, and unread badge dots. Toggling expand opens the `236px` rail as a temporary overlay so page content does not thrash horizontally.
* **Desktop / Large Desktop (`≥1280px`)**: Defaults to **`236px` expanded rail** (user preference persisted in cookie/local pref; auto-collapses to `60px` or hides completely inside Full-Screen Studios: Form, Site, Workflow, Doc). Supports keyboard navigation (`Tab` + roving arrow option inside nav groups) and `aria-current="page"`.

### 2.3 Top Navigation (`TopContextBar` / `PublicHeader` / `StudioBar`)
* **Zero Wrapping Rule**: All nav items, buttons, and tabs apply `whitespace-nowrap shrink-0` (`DOC-017` §1.8). Dynamic names (`Org Name`, `Event Title`, `Form Title`) truncate gracefully (`truncate max-w-[160px..320px]`) with full tooltip on hover/focus.
* **Progressive Element Shedding (`SRF-ORG` `52px` Top Context Bar)**:
  * `≥1280px`: `[Home Mark] [Org / Workspace Switcher w/ Agency dot] [⌘K Search bar w/ shortcut kbd] [⌘J AI] [Bell w/ badge] [Avatar + Name]`
  * `1024–1279px`: Same layout; `⌘K` bar shrinks to compact input (`min-w-[200px]`); User Menu shows avatar + caret (name inside popover).
  * `768–1023px`: `[Menu ☰] [Org/WS Compact Switcher] [Search Icon ⌘K] [AI Icon] [Bell] [Avatar]`
  * `<768px`: `[Menu ☰] [Active WS Badge / Truncated Title] [Search Icon] [Bell] [Avatar]` — **`⌘J` AI trigger** moves neatly into the top of the Menu drawer or floating contextual action inside supported screens so the bar never crowds past 5 touch targets!
* **`SRF-PUB` Marketing Header (`64px`)**: Full `≤5` single-line center links (`Product`, `Solutions`, `Enterprise`, `Developers`, `Pricing`) + `Sign In` + `Start Free` on `≥1024px`. Below `1024px`, links fold into an accessible full-height mobile menu drawer while keeping **Brand Mark + `Start Free` + Menu Icon** visible.

### 2.4 Dashboards (`SCR-DSH-01`, `SCR-DSH-02`, `SCR-EVT-04`)
Uses CSS Grid (`grid-cols-12`) + Container Queries:
* **KPI Strip (4–5 cards)**:
  * `320–479px`: `1 col` (compact horizontal row cards — Label left, Value + Delta right to keep vertical height crisp and show 3+ KPIs above the fold!)
  * `480–767px`: `2 cols` (`gap-3`)
  * `768–1023px`: `2 cols` (`gap-4`, 5th card spans full width or scrolls smoothly in single-row snap strip)
  * `1024–1279px`: `4 cols` (`gap-4`; 5-KPI views use `3+2` or responsive auto-fit `minmax(200px, 1fr)`)
  * `≥1280px`: `4–5 cols` equal width (`gap-6`)
* **Content Zones (Events Summary, Tasks/Approvals, Velocity Chart, AI Recs, Activity Feed)**:
  * `<768px`: Single-column vertical stack prioritized **above the fold**: (1) Urgent Alert Strip → (2) Compact KPIs → (3) Pending Approvals / Next Live Event → (4) Quick Actions horizontal scroll row → (5) Charts → (6) AI Recommendations → (7) Activity.
  * `768–1023px`: `2 cols` (`8/8` for charts & tables, `4/4` side-by-side for summary cards).
  * `≥1024px`: Exact `DOC-016` §3.1 asymmetric `12-col` split (`8 cols` primary panel + `4 cols` Tasks/AI rail).

### 2.5 Tables (`DataTable`, `AttendeeTable`, `Submissions`, `InvoiceTable`, `Ledger`)
Tables **never** squash 9 columns into illegible 40px vertical slivers! Two explicit strategies apply based on table type:
1. **Entity Directory Tables** *(Events, Forms, Attendees, Orders, Contacts, Approvals, Tenants)*:
   * **`≥1024px`**: Full tabular grid with sticky header, user-adjustable `Comfortable (44px)` / `Compact (34px)` density, pinned left identifier column (`Name`/`Order #`), right-aligned `tabular-nums` financial/numeric columns, and pinned right `⋯` actions column.
   * **`768–1023px` (Tablet)**: Hide low-priority secondary columns via declarative `responsivePriority: 'low' | 'medium' | 'essential'` metadata (e.g., show `Name · Status · Tier · Check-In · Actions`; move `Created At`, `UTM`, `Phone`, `Tags` into row expand or 360° Profile Drawer!). Horizontal scroll container with subtle edge-fade shadow indicator when columns overflow.
   * **`<768px` (Mobile)**: **Adaptive Card-List Transformation** (`@repo/ui/data` `mobileVariant="cards"`). Each row renders as a clean scannable card: Line 1 = Primary Identifier + Status Badge, Line 2 = 2 key metadata pairs (`Tier · Order #`), Line 3 = Primary metric (`$245.00 USD`) + tap opens full 360° Drawer / `⋮` overflow menu. Multi-select checkboxes remain accessible via toggleable *"Select"* mode revealing the sticky bottom Bulk Action Bar.
2. **Dense Spreadsheet / Financial Grids** *(Submissions Spreadsheet View `SCR-FRM-08`, Double-Entry Ledger `SCR-FIN-03`, Audit Diff Table)*:
   * Remain **true horizontal-scrolling data grids** across all widths (card-conversion destroys cross-row column comparison in accounting/submissions!).
   * Pin the **first identifier column** (`Submission ID` / `Entry #`) with subtle `box-shadow` separator, enable momentum touch scrolling (`-webkit-overflow-scrolling: touch`), display a clear subtle *"Scroll horizontally to view all columns"* cue on touch, and keep **Cursor Pagination + Filter Bar** fixed outside the horizontal scroll container so pagination never scrolls off-screen!

### 2.6 Forms *(Portal Settings, Wizards, Admin Forms & Public Forms)*
* **Public Single-Column Focus (`SRF-PUB` Classic & Checkout)**: `max-w-[680px]` centered column (prevents tiring eye sweeps on wide monitors). Conversational mode centers `max-w-[640px]` vertically at comfortable reading height.
* **Grid-Aware Form Layouts**:
  * `<640px`: **100% single-column stack** (`grid-cols-1 gap-4`). Forced full-width inputs (`min-height: 44px`, **`font-size: 16px` minimum** to prevent iOS Safari auto-zoom on focus per `DOC-017`!).
  * `640–1023px`: `2-column` pairs allowed strictly for tightly coupled short fields (`First Name / Last Name`, `City / Postal Code`, `Date / Time`). Long labels, addresses, textareas, and matrices stay full-width.
  * `≥1024px`: Up to `2-col` inside authoring wizards & Settings (`max-w-[760px]` left form column + optional right sticky help/summary panel); never stretch standalone `<input>` controls past `640px`!
* **Form Matrices / Likert Scales on Mobile (`<640px`)**: Automatically transform multi-column grid matrices into **stacked per-row Radio Card groups** (`Row label → vertical/segmented choice buttons`), eliminating painful horizontal pinch-scrolling on phones.
* **Form Actions / Sticky Footers**: Save/Continue/Submit bars sit at natural end of short forms, and become **compact sticky bottom bars** on multi-step mobile flows (with `padding-bottom: env(safe-area-inset-bottom)` and hiding gracefully when virtual keyboard opens if obstructing inputs).

### 2.7 Event Pages (`SCR-PUB-05/06`, `SCR-EVT-04..16`)
* **Public Event Microsite (`SRF-PUB`)**:
  * **Hero**: `16:9` / `21:9` desktop banner with measured gradient scrim (`DOC-017` §1.9) → `4:3` or clean typography-first header on mobile (`<640px`) so Event Title, Date+TZ, Location, and **`Register`** CTA fit **above the fold** without giant image pushdown!
  * **Ticket CTA Bar on Mobile (`<1024px`)**: Fixed crisp `60px` bottom conversion strip (`From $99 · [Register Now]`, respecting safe-area inset) appears once the hero CTA scrolls out of view.
  * **Agenda Schedule**: Desktop `≥1024px` offers Multi-Track side-by-side matrix OR Timeline list; Tablet/Mobile `<1024px` switches to **Day tabs + vertical chronological list** with collapsible track filter chips (`All Tracks · Main · Workshop`).
  * **Speakers Grid**: `1 col` (`320–479`), `2 cols` (`480–767`), `3 cols` (`768–1279`), `4 cols` (`1280+`).
* **Organizer Event Workspace (`SCR-EVT-04..16`)**:
  * **Sticky Event Context Header**: Desktop displays `Title · Status · Date/TZ · Live URL · [Preview] [Check-In] [Publish]`. Mobile collapses actions to `[Primary CTA] + [⋮]`, moves Live URL copy inside `⋮`, and lets the **Secondary Horizontal Tab Strip** scroll cleanly with snap alignment + subtle right-fade gradient OR **`More ▾`** overflow menu so tabs never wrap onto 2–3 cluttered rows!

### 2.8 Form Builder (`SCR-FRM-02..07`)
*(Full touch/keyboard/mobile interaction strategy detailed in §4.)*
* **`≥1280px` (Desktop / Large Desktop)**: Full 3-pane workbench (`260px` Field Library + fluid Canvas w/ viewport simulator + `320px` Property Inspector). Side panes expand slightly to `280px / 360px` on `1440+`.
* **`1024–1279px` (Laptop)**: Auto-collapses Organization left rail; **Canvas + Right Inspector** docked (`300px`); **Field Library** toggles smoothly as an overlay drawer or compact rail (`56px` category icons + `240px` expand) so the form canvas always keeps **`≥640px` width**.
* **`768–1023px` (Tablet)**: Both Field Library and Property Inspector convert to **slide-over overlay drawers** triggered from top studio bar buttons (`+ Fields` | `Canvas` | `Inspector`). Full canvas width belongs to editing.
* **`<768px` (Mobile / Large Mobile)**: **Read-Safe Structural Mode** (never cramped 3-pane desktop replica!). Replaces freeform drag canvas with a clean **vertical ordered Field List view** (move up/down, duplicate, delete, tap field → full-screen Property Editor Sheet, **`+ Add Field`** bottom sheet, Preview & Share/Publish toggles). Subtle dismissible banner notes: *"Best for quick edits & reviews — use tablet or desktop for multi-column layouts & complex logic graphs."*

### 2.9 Workflow Builder (`SCR-WFL-02..04`)
*(Full DAG touch/keyboard/mobile interaction strategy detailed in §4.)*
* **`≥1280px`**: Full 3-pane DAG Studio (`240px` Node Catalog + infinite dot-grid React Flow canvas w/ mini-map + `320px` Node Inspector + collapsible bottom Dry-Run Console).
* **`1024–1279px`**: Node Catalog collapses behind `+ Add Node` drawer; Canvas + Right Inspector stay open; Mini-map auto-collapses to toggle icon.
* **`768–1023px` (Tablet)**: Full-width touch pan/zoom canvas (mini-map hidden by default); tapping `+ Add Node` or a node opens a right/bottom slide-over sheet (`max-w-[460px]`); tapping mid-edge `+` inserts steps without dragging wires!
* **`<768px` (Mobile / Large Mobile)**: **Linear Step-Outline Fallback Mode** (no unusable tiny node graph!). Displays the workflow DAG as a clean indented vertical **Execution Outline / Branch List** (`Trigger → Condition [If/Else] → Action / Approval`), allowing staff to **inspect live status, toggle Active/Paused, view Run traces, retry DLQ items, approve human gates, and edit existing node text/fields** safely. Creating complex new branching graphs prompts *"Switch to tablet or desktop to edit visual connections."*

### 2.10 Analytics (`SCR-ANL-01..03`, `SCR-EVT-15`)
* **Global Filter Bar**:
  * `≥1024px`: Single sticky horizontal row (`Date Range · Compare · Workspace/Event · Segment · Timezone · Export`).
  * `<1024px`: Compact single line showing active `Date Range` chip + **`Filters (N)`** button opening a clean bottom sheet drawer containing all remaining facets.
* **Charts (`AnalyticsWidget` — Recharts / lazy ECharts)**:
  * Maintain legible minimum heights (`220px` mobile, `280px` desktop) — never shrink aspect ratios below readable text sizes!
  * Below `640px`: Rotate or thin X-axis labels (`max 4–5 ticks`), wrap multi-series legends horizontally into compact scrollable rows, and switch **hover tooltips to tap-to-inspect sticky summary readout** directly above/below the chart (touchscreens have no hover!).
  * Heavy **Heatmaps & Cross-Tabs** (`ECharts`) enable horizontal pan with pinned row-header labels on `<768px` + one-tap **`View as Table`** toggle.
* **Custom Report Builder (`SCR-ANL-02`)**: Desktop `3-pane` (Dataset Fields + Config + Live Preview); Tablet uses tabbed switcher (`Fields · Filters · Preview`); Mobile defaults to **View Saved Reports & Export** with clear desktop-authoring cue for multi-join builder.

### 2.11 Modals (`Dialog`, `ConfirmDialog`, `DestructiveSlugDialog`)
* **`≥640px`**: Centered viewport modal (`sm: 440px`, `md: 560px`, `lg: 720px`), `max-h-[calc(100dvh-64px)]`, sticky header/footer when body scrolls, `16px` radius, backdrop scrim + `Esc` dismiss.
* **`<640px` (Mobile)**: Converts automatically to a **bottom-anchored Sheet** (`w-full max-h-[92dvh] rounded-t-2xl`, drag-handle bar optional, full-width stacked footer buttons w/ primary CTA on top or prominent bottom per thumb ergonomics — destructive confirm always separated). Prevents awkward tiny side margins and virtual keyboard clipping!

### 2.12 Drawers (`Drawer` — Slide-Over Panels)
* **`≥1024px`**: Docked right-hand slide-over (`sm: 420px`, `md: 520px`, `lg: 640px`), `100dvh` height, subtle backdrop scrim (non-blocking dock option for Property Inspector / `⌘J` AI Sidecar on `≥1280px`).
* **`768–1023px` (Tablet)**: Right overlay drawer capped at `min(520px, 75vw)`.
* **`<768px` (Mobile)**: **Full-screen slide-in panel (`100vw × 100dvh`)** with sticky top bar (`← Back / Close` + Title + Overflow) and sticky bottom action bar so users have 100% editing space for Attendee 360° profiles, Approvals, Ticket editors, and AI chats.

### 2.13 Public Registration & Checkout Pages (`SCR-PUB-07..12`)
* **Event Checkout (`SCR-PUB-10`)**:
  * **`≥1024px`**: 2-column layout — Left (`60%` fluid): Step 1 Tickets → Step 2 Buyer/Attendee Forms & Waiver → Step 3 Hosted Payment Element; Right (`40%`, `min-w-[340px]`): Sticky `RegistrationSummary` with **`15:00` atomic hold countdown**.
  * **`<1024px` (Mobile & Tablet Portrait)**: Single-column flow with a **compact sticky top collapsible Order Summary bar** (`2 Tickets · $245.00 USD · Hold 14:32 [Details ▾]`). Expands smoothly to show line items, promo code, tax, and fee breakdown without forcing users to scroll all the way down/up while typing.
* **Hosted Payment Element (Stripe/PayPal)**: Always full-width inside container, auto-adapts theme (`light`/`dark`), zero horizontal iframe overflow down to `320px`.
* **Order Confirmation (`SCR-PUB-12`)**: Crisp centered mobile-first QR Pass card (`≥220×220px` pure `#FFFFFF` quiet zone!) + single-tap *Save to Phone / Add to Attendee Portal*, *Download Receipt PDF*, and *Sign Pending Waiver*.

---

# 3. Mobile Experience (Independent Experience Architecture)

Mobile is **not** a squeezed desktop back-office. Field operators, organizers in hallways, and attendees standing in queue lines have distinct urgency, lighting, one-handed ergonomics, and network constraints.

### 3.1 Mobile Navigation Architecture
* **`SRF-PWA-ATT` (Attendee Portal — `m.<domain>`)**: Fixed **5-tab thumb-reach bottom bar** (`56px + env(safe-area-inset-bottom)`):
  1. `Passes` (`SCR-MAT-01` — default landing; zero login wall via signed magic link!)
  2. `Agenda` (`SCR-MAT-02`)
  3. `Docs` (`SCR-MAT-03` — invoices, waivers, certificates)
  4. `Support` (`SCR-MAT-04` — `PUBLIC_EVENT` RAG AI + human escalation)
  5. `Profile` (`SCR-MAT-05` — notifications, DSR, sign out)
* **`SRF-PWA-STF` (Staff Check-In PWA — `checkin.<domain>`)**: Locked **`venue-hud` dark theme**, fixed **4-tab oversized bottom bar (`64px` high!)** optimized for one-handed gloved/walking operation:
  1. `Scan` (`SCR-MST-01` — full-screen camera viewfinder)
  2. `Lookup` (`SCR-MST-02` — instant local search)
  3. `Sessions` (`SCR-MST-03` — gate/breakout switcher)
  4. `Sync` (`SCR-MST-04` — offline queue + device status)
* **`SRF-ORG` (Organizer Portal on Mobile Web)**: Hamburger menu drawer + streamlined contextual bottom action bar *only* on high-frequency field tasks (Approvals decision bar, Event Day quick jump to `Check-In PWA`). Preserves clean `<15%` sticky cap.
* **Gesture Safety**: Support native OS swipe-back navigation cleanly; never hijack horizontal edge swipes (`0–24px` from screen edges) for app drawers or carousels so iOS Safari back-navigation never breaks!

### 3.2 Mobile Dashboard (`SCR-DSH-01` Mobile Layout)
Designed for **"60-second pulse check while walking to a session"**:
1. **Top Focus Strip**: Active Workspace switcher (Agency color dot) + compact live-event shortcut pill if an event is `LIVE` today (`"Open Check-In →"`).
2. **Urgent Alert Strip** *(conditional)*: Dunning / Quota `≥95%` / SLA-overdue Approval count.
3. **4 Compact KPI Tiles** (`2×2` grid on `480+` / crisp stacked rows on `320–479`): Gross Revenue, Registrations Today, Check-In %, Pending Approvals — all `tabular-nums`, tap drills straight to list.
4. **Horizontal Quick Actions Strip**: Scrollable thumb pills (`+ Create Event`, `Scan QR`, `Approvals`, `Ask AI`, `Send Reminder`).
5. **Actionable Today Feed**: Top 3 Pending Approvals (tap opens full-screen Approve/Reject sheet) + Active Events compact cards.
6. **Below the Fold**: Collapsed/lightweight spark chart + AI Insight summary (max 2 cards) + Recent Activity.

### 3.3 Mobile Event Management (`SCR-EVT-*`)
* **Primary Mobile Use Cases**: Check live sales/capacity, pause/resume ticket sales, edit session room/time last minute, inspect speaker contact info, trigger quick event announcement, monitor check-in pace, approve refunds, launch Staff Scanner.
* **Layout & Flows**:
  * Event cards display compact **status badge + live sold/cap progress bar + date/TZ** + primary tap (`Open Event`) + quick menu (`Copy Link`, `Open Check-In`).
  * `Agenda & Sessions` switches cleanly to **Day tabs + vertical timeline list**; tapping any session opens a full-screen edit sheet (room, start/end, speaker, capacity) without dragging fragile Gantt timelines on a phone.
  * `Tickets & Waitlist` renders tier cards with instant sold/held/available bars and quick **Pause / Resume / Edit Cap / Promote Next Waitlist** actions inside full-screen drawers.
  * **Guardrail**: Full **Website Block Studio** (`SCR-EVT-11`) and **300 DPI Badge Designer** (`SCR-EVT-14`) display an honest mobile read/preview view with *"Switch to tablet or desktop to design layouts."*

### 3.4 Mobile Registration Management (`SCR-TKT-01`, `SCR-FRM-08`)
* Search-first header bar (`Search order #, email, name`) sticky below top bar.
* Filter pills (`All · Paid · Pending · Refunded · Waitlist · Unverified`) in horizontal scroll strip + `More Filters` sheet.
* Each registration card shows: **Buyer/Attendee Name · Order # · Ticket Qty/Tier · Total (`tabular-nums`) · Payment Status**.
* Tapping opens the **Order / Submission Detail Sheet**: instant buttons for **Resend QR Ticket**, **Copy Receipt Link**, **Transfer Ticket**, **Approve/Issue Refund** *(role-gated, confirmation modal w/ exact amount!)*, and **View Answers / Scanned Attachments**.

### 3.5 Mobile Attendee Lookup (`SCR-EVT-12`, `SCR-MST-02`)
* **`SRF-PWA-STF` (Offline-First Venue Lookup)**:
  * Auto-focuses search bar **only** when staff taps the Search pill (avoids unwanted keyboard popups masking results!).
  * Searches **AES-GCM encrypted local IndexedDB manifest** (`≤50ms` for 50,000 attendees!) by **name, email, order code, company, or last 4 ticket digits** with typo-tolerant prefix matching (`pg_trgm`-like lightweight client index).
  * Shows crisp **VIP / Check-In Status / Waiver Pending** indicators; **one thumb tap** executes `Check In` (+ optional `Print Badge`) with immediate Undo toast (`7s`) or Supervisor Undo modal.
* **`SRF-ORG` (Organizer Roster)**: Same card list + server cursor pagination + **`pii:read_unmasked`** masking (`m•••@ex••••.com`) honored strictly on mobile too!

### 3.6 Mobile Check-In Experience (`SRF-PWA-STF` — Flagship Field Experience)
* **First Launch**: PIN / Event-scoped pairing QR scan (minimal friction for temporary volunteers `PER-08`!) → downloads encrypted manifest + public Ed25519 QR key with explicit percentage progress bar (`"Ready for offline check-in · 4,820 tickets cached"`).
* **Camera Viewfinder (`SCR-MST-01`)**:
  * Occupies `100%` of screen above bottom tab bar; subtle viewfinder reticle, torch/flashlight toggle, front/rear camera flip, pinned **Gate / Session Pill** at top, tiny **Online / Offline + Pending Queue Count** pill.
  * **High-Contrast Peripheral-Vision Verdict Overlay (`--ds-z-scanner: 130`, holds `1.5s–2.5s` or tap-to-dismiss instantly for fast lines!)**:
    * **`GREEN` (`#14532D` / `#22C55E`)**: Giant Checkmark icon + `"CHECKED IN"` + Attendee Name + Tier + Seat/Track + **Single crisp chime + short haptic pulse**.
    * **`AMBER` (`#78350F` / `#FBBF24`)**: Alert icon + `"ALREADY CHECKED IN"` + exact **Prior Time & Gate** + optional `Supervisor Undo` / `Details` + **Double low buzz + double haptic**.
    * **`RED` (`#7F1D1D` / `#EF4444`)**: X-Circle icon + `"INVALID / REVOKED"` / `"WRONG SESSION"` + plain-language reason + **Triple alert buzz + long haptic**.
  * **Silent / Accessible Mode**: Toggleable audio/haptics independently; screen-reader polite/assertive announcement reads verdict immediately; huge full-screen color+icon+text guarantees accessibility for deaf/hard-of-hearing or colorblind staff in loud halls!
  * **Wake Lock**: Requests Screen Wake Lock API (`navigator.wakeLock`) while scanner active so screens don't dim mid-queue.
  * **Remote Revocation (`ERR-098`)**: Displays clear full-screen lock notice once revoked and wipes local IndexedDB cache immediately.

### 3.7 Mobile Notifications (`SCR-DSH-04` + Web Push)
* **In-App Drawer**: Opens as full-screen sheet (`<768px`) with 4 clean segmented tabs (`All · Action Required · Mentions · System`). Supports pull-to-refresh, single-tap inline action (`Approve`, `Open Scan`, `View Invoice`), and `Mark all read`.
* **Push Notification Design (Opt-in PWA Web Push, `P129`)**:
  * Never auto-prompt browser permission on page load! Display an contextual **in-app soft prompt** (*"Get session reminders 15 min before start"* for Attendees; *"Get gate capacity & sync alerts"* for Staff).
  * Deep-link notifications directly to exact entity (`/m/agenda?session=...`, `/w/:wsId/approvals/:id`), never dump users on generic home screens.
  * **Privacy Safe**: Lock-screen push bodies never contain sensitive PII, payment details, or private submission content.

### 3.8 Mobile Profile & Security Settings (`SCR-ACC-01/02`, `SCR-MAT-05`)
* Single-column **iOS/Material-clean grouped list rows** (`min-height: 48px`, trailing chevron `›`) instead of cramped side-by-side desktop forms.
* **Key Mobile Actions**: Profile & Avatar (native camera/photo picker), IANA Timezone, Theme (`Light / Dark / System`), Push/Email/SMS Preferences toggles, **Passkey / FaceID / TouchID enrollment** (highest mobile UX priority!), Active Sessions list (`Sign out other devices` single button), Privacy DSR Export/Deletion request, and Sign Out.

---

# 4. Complex Editor Experiences (Form Studio & Workflow DAG Studio)

Desktop drag-and-drop mice, hover menus, and tiny connector handles **fail catastrophically** on touchscreens and assistive technologies. Both authoring studios define explicit multi-modal interaction architectures.

### 4.1 Interaction Matrix Comparison Across Input Modalities

| Capability | Form Studio (`SCR-FRM-02..04`) | Workflow DAG Studio (`SCR-WFL-02`) |
| :--- | :--- | :--- |
| **Desktop Pointer (`≥1024px`)** | Drag from Field Library → hairline drop indicator; drag field handle to reorder; resize 1↔2 col snap; hover reveals quick bar (`Duplicate / Delete`). | Pan canvas (space+drag / middle mouse); scroll-wheel zoom; drag nodes from catalog or click port → wire connection; click mid-edge `+` to insert step. |
| **Touch Interactions (`Tablet 768–1023px`)** | **1-finger scroll** scrolls the form (never accidentally drags a field!); **Dedicated drag handle (`44×44px`)** or **long-press (`350ms`)** with subtle haptic + lift scale initiates reorder. Preferred fast flow: **Tap Field Library item → inserts below active selection**! | **1-finger drag** pans canvas; **2-finger pinch** zooms (`25%–200%`); **Tap node** selects & opens Inspector sheet; **Tap `+` button on edge / node output** inserts next step via searchable Action Picker (no fragile dragging of 8px wires!). |
| **Drag-and-Drop Alternatives** *(WCAG 2.2 `2.5.7` Mandatory!)* | 1. **Click / Tap to Append** (or insert after active)<br>2. **Inline `/` Slash Command Picker**<br>3. **Floating Action Bar `↑ Move Up` / `↓ Move Down` buttons**<br>4. **`Move to Page…` dropdown menu** | 1. **Mid-Edge `+ Insert Step` button** (`aria-label`)<br>2. **Node `+ Add Next Step` / `Branch` action**<br>3. **`Auto-Layout (Dagre)` button** eliminates manual node positioning<br>4. **Edge target picker inside Inspector (`Connect To…` dropdown)** |
| **Property Panel Behavior** | `≥1280px`: Docked right (`320px`).<br>`1024–1279px`: Docked right (`300px`).<br>`768–1023px`: Right overlay drawer (`420px`, closes on `Esc`/scrim).<br>`<768px`: Full-screen bottom sheet with sticky `Done` header. | `≥1280px`: Docked right (`320px`).<br>`1024–1279px`: Docked right (`300px`).<br>`768–1023px`: Slide-over Inspector drawer (`440px`).<br>`<768px`: Full-screen Node Config sheet launched from Outline Step List. |
| **Zoom & Pan** | Simulated Preview **Viewport Zoom** (`Fit · 100% · 75%` inside canvas frame for wide Desktop preview inside a Laptop pane); standard vertical native scroll for authoring. | Bottom-end compact control bar (`−` · `100%` · `+` · `Fit View` · `Auto-Layout` · `Mini-Map toggle`). Clamped range **`25% – 200%`**. Supports Trackpad pinch, `Ctrl/⌘ + +/-`, `0` (Fit View), `Shift+1` (Zoom to Selection). Touch: **2-finger pinch zoom**, preventing page-level browser zoom inside canvas wrapper (`touch-action: none` strictly on DAG viewport!). |
| **Selection Controls** | Click/Tap selects single field (cobalt hairline ring + floating top-end action bar). **`Shift+Click` / `Cmd+Click`** multi-selects on desktop (`Duplicate Group`, `Move to Page`, `Delete`). Mobile uses optional `"Select"` mode. Clicking canvas background deselects & shows **Global Form Settings** in Inspector. | Tap/Click selects single node or edge (highlights connected path softly). Desktop supports **`Shift+Drag` marquee box select** (`Move`, `Duplicate`, `Delete`). `Esc` deselects and restores Global Workflow Settings. Clicking any **DAG Health Warning** (`ERR-048`/`049`) auto-pans & zooms (`Fit Node`) directly onto the offending node/edge! |
| **Keyboard Alternatives** *(100% Mouse-Free!)* | • `Tab` / `Shift+Tab`: Navigate top bar → catalog → canvas fields → inspector<br>• `Arrow ↑/↓`: Move focus between canvas fields<br>• `Enter`: Focus into Inspector / edit label<br>• **`Alt+↑` / `Alt+↓`**: Reorder selected field immediately (live region announces new position!)<br>• **`Space`** on drag handle: `@dnd-kit` lift → `Arrows` move → `Space` drop → `Esc` cancel<br>• `[` / `]`: Collapse Left / Right rails<br>• `Cmd/Ctrl+D`: Duplicate · `Delete/Backspace`: Delete *(w/ Undo toast!)*<br>• `Cmd/Ctrl+Z` / `Shift+Z`: Undo / Redo · `/` : Slash insert | • `Tab`: Move through toolbar, nodes (logical topological order!), edges & `+ Insert Step` buttons<br>• `Enter`: Select node & focus Node Inspector<br>• `Arrow Keys` (when canvas focused): Pan canvas (`Shift+Arrow` moves selected node `20px` grid-snap!)<br>• **`C` shortcut / Inspector `Connect To…`**: Create directed edge via searchable dropdown (no mouse wire drag required!)<br>• `F`: Fit View · `+` / `-`: Zoom · `L`: Auto-Layout<br>• `Delete/Backspace`: Delete selected node/edge (with Undo toast)<br>• `Cmd/Ctrl+Z` / `Shift+Z`: Undo / Redo |
| **Small-Screen Limitations (`<640px` Explicit Policy)** | **Allowed on Phone**: Reorder single-column fields (Up/Down buttons), edit labels/placeholders/required toggles/options, add basic fields via bottom sheet, run Preview, toggle Classic/Conv, view Submissions, share URL/QR, pause/publish.<br>**Restricted (Banner + Read-Only)**: 2-column drag resizing, complex multi-condition dependency graph view *(rule list form remains editable!)*, custom CSS/Brand Kit live side-by-side matrix. | **Allowed on Phone**: Switch to **Linear Step-Outline List**; toggle Active/Paused; inspect Run History & node JSON diffs; approve/reject human gates; edit simple message/email text on existing nodes; Retry/Replay DLQ items; Run Dry-Run test.<br>**Restricted (Read-Only)**: Freeform infinite 2D DAG canvas editing, creating complex parallel splits/switches, connecting arbitrary multi-branch wires. Clear calm banner guides: *"Open on tablet (`≥768px`) or desktop to edit workflow canvas connections."* |

### 4.2 Undo/Redo, Live Regions & Unsaved-Work Safeguards
* **Live Screen-Reader Announcements** (`aria-live="polite"` off-screen region): Every keyboard/touch mutation announces concrete state: *"Inserted Email Address at position 4 of 9"*, *"Moved Ticket Tier above Dietary Preferences"*, *"Connected Trigger to Send Confirmation Email"*, *"Cycle detected between Step 4 and Step 2 (`ERR-048`)"*.
* **Canvas Focus Trap Avoidance**: Pressing `Esc` or `Tab` out of the React Flow canvas **never** traps keyboard users inside infinite pan space! Explicit *"Skip to Node Inspector"* and *"Skip to Workflow Toolbar"* landmark links remain reachable.
* **Website Block Studio (`SCR-EVT-11`) & Badge Designer (`SCR-EVT-14`)**: Inherit the exact same Form Studio touch/alternative pattern (`Up/Down` block reorder, tap-to-add sections, right/bottom Inspector, `<640px` content-editing outline w/ desktop warning for freeform pixel/mm badge canvas).

---

# 5. Accessibility Specification (WCAG 2.2 Level AA Target Baseline)

> **Honesty & Compliance Posture (`CON-05`)**: **WCAG 2.2 Level AA** is the engineering target baseline for all 7 frontend surfaces and embedded widgets. Formal public conformance statements (VPAT/ACR) may **only** be published after Phase 31 (`P158` automated + manual SR audits) and Phase 33 (`P167` independent audit) complete with verified evidence.

### 5.1 Semantic HTML & Landmark Architecture
* **Exact Single `<h1>` per Page/Screen** representing the current view title (`DOC-016` §8.2). Headings descend strictly logically (`h1 → h2 → h3`) without skipping levels for styling purposes.
* **Standard Landmark Regions**: Every shell emits `<header>`, `<nav aria-label="...">` (distinct labels when >1 nav: `"Primary navigation"`, `"Breadcrumb"`, `"Event sections"`, `"Pagination"`), **`<main id="main-content" tabindex="-1">`**, `<aside aria-label="...">` (Inspector, AI Sidecar, Order Summary), and `<footer>`.
* **Skip Links**: First focusable DOM element on every page is **`"Skip to main content"`** (plus **`"Skip to navigation"`** / **`"Skip to canvas toolbar"`** in Studios), visually hidden until `:focus-visible`.
* **Native Elements Before ARIA**: Use `<button>` for actions (never clickable `<div>`/`<span>`), `<a href>` for navigation, `<fieldset>` + `<legend>` for grouped choices, `<table>`/`<thead>`/`<tbody>`/`<th scope="col|row">` for tabular data, and `<time datetime="...">` for timestamps.
* **Document Metadata**: Accurate `<html lang="en" dir="ltr|rtl">` dynamically updated per user/event locale + descriptive `<title>` pattern (`Tickets · Summit 2027 · <Brand>`).

### 5.2 Keyboard Navigation Standards
* **100% Keyboard Operable (`2.1.1`)**: Every workflow across all 125 screens — including login, MFA, org switching, checkout, Form Studio, Workflow Studio, `DataTable` sorting/selection, charts table view, and Check-In lookup — must be completable without a mouse or pointer.
* **Zero Keyboard Traps (`2.1.2`)**: Verified explicitly on React Flow canvases, Tiptap rich text editors (`Esc` exits editor or `Tab` moves cleanly — toggle hint `"Press Esc then Tab to leave editor"`), embedded payment iframes, and nested popovers inside drawers.
* **Logical Focus Order (`2.4.3`)**: Visual reading order (`LTR`/`RTL` via CSS logical properties) matches DOM tab order. Prohibit `tabindex > 0`.
* **Single-Key Shortcut Guard (`2.1.4`)**: Single-character shortcuts (`/` search, `F` fit, `C` connect, `L` layout, `[` / `]` rails) **are strictly disabled whenever focus resides inside an `<input>`, `<textarea>`, `contenteditable` (Tiptap), or `<select>`**, and offer a user preference toggle in `Account Settings → Accessibility` to disable single-key shortcuts entirely! Modifier shortcuts (`⌘K`, `⌘J`) respect OS defaults safely.
* **Widget Key Patterns**: Standard WAI-ARIA Authoring Practices (APG) via Radix UI primitives:
  * **Tabs / RadioGroup / Menus / Toolbar**: Roving `tabindex` + `Arrow` keys + `Home`/`End`.
  * **Modals / Drawers / Popovers / Combobox**: `Esc` closes innermost overlay layer only (layered escape stack!).
  * **DataTable**: `Tab` enters table header/controls; arrow keys navigate sortable/actionable cells or standard Tab flow across row actions (zero forced Excel-mode trap).

### 5.3 Focus Management & Focus Not Obscured (`2.4.7`, `2.4.11`, `2.4.13`)
* **Visible `focus-visible` Ring**: Universal **`2px` solid `--ds-border-focus`** (`#1D4ED8` light / `#60A5FA` dark) with **`2px` offset** (`--ds-shadow-focus`), ensuring **`≥3:1` (actual `≥6.7:1`!)** non-text contrast against adjacent canvas/surface colors and `≥2px` perimeter thickness (`2.4.13` AAA-aligned craftsmanship!). Never set `outline: none` without this replacement.
* **Focus Not Obscured (`2.4.11` — New in WCAG 2.2!)**: Every scrollable container applies:
  ```css
  scroll-padding-top: calc(var(--ds-topbar-h) + var(--ds-banner-h, 0px) + 16px);
  scroll-padding-bottom: calc(var(--ds-bottombar-h, 0px) + var(--ds-bulkbar-h, 0px) + 16px);
  ```
  guaranteeing focused form inputs, links, and table buttons are **never hidden** beneath sticky headers, lifecycle banners, mobile bottom tabs, or floating Bulk Action Bars!
* **SPA Route Transitions**: On Next.js client navigation, move focus programmatically to `<main>` (or `<h1>` with `tabindex="-1"`) **and** update a polite route-announcer (`"Navigated to Tickets & Orders"`), preventing focus from getting orphaned on unmounted nav links.
* **Overlay Open/Close Restoration**: Opening a Modal, Drawer, `⌘K` Palette, or Popover moves focus to the first interactive element (or heading for destructive confirms so users don't accidentally press `Enter` on *Delete*!). Closing **always** restores focus to the exact trigger element (or logical nearest sibling if the trigger row was deleted!).
* **Inline Error Focus**: On failed form submission, move focus to the **Error Summary Banner** (linked list of invalid fields) OR directly to the **first invalid input**.

### 5.4 Screen Reader Support & Live Regions
* **Live Region Allocation (Anti-Spam Rule)**:
  * **`aria-live="polite"` (`role="status"`)**: Route changes, autosave status (`"Saved"`), filter result counts (`"24 attendees match filter"`), async export complete, AI streaming **completion** *(NOT every streamed token!)*, drag-and-drop reorder announcements, toast confirmations.
  * **`aria-live="assertive"` (`role="alert"`)**: Critical blockers — checkout payment failure (`402 ERR-065`), hold expired (`410 ERR-035`), session expiry warning, Staff Check-In `RED/INVALID` scan verdict, server `5xx` error during active submit.
  * **High-Frequency Timers (`15:00` checkout hold)**: Announce **only** at threshold milestones (`5:00`, `2:00`, `0:30`, `0:00`) — never announce every second!
* **Accessible Names (`4.1.2`)**: Every icon-only button (`IconButton` TypeScript contract in `DOC-017`) requires explicit `aria-label` describing *action + context* (e.g., `"Delete Ticket Tier Early Bird"`, **not** repeated generic `"Delete"` across 10 rows!).
* **Masked PII Pronunciation**: Masked values (`m•••@ex••••.com`) wrap visual bullets in `aria-hidden="true"` paired with `<span class="sr-only">Email masked by role policy</span>` so screen readers never drone `"bullet bullet bullet"`.
* **QR Codes & Decorative Graphics**: Attendee/Order QR SVGs include `role="img"` + `aria-label="QR Ticket for Order ORD-9281"` with plain-text order code rendered cleanly directly below. Decorative illustrations/icons use `aria-hidden="true"` (`alt=""`).
* **AI Streaming & Citations**: `AiAssistantPanel` marks user/assistant turns cleanly with semantic roles/headings; citation pills read `"Source 1: Event Parking FAQ (Public Event Knowledge Base)"`.

### 5.5 Color Contrast & Non-Hue Signaling (`1.4.1`, `1.4.3`, `1.4.11`)
* **Text Contrast (`1.4.3`)**:
  * Normal text (`<18pt` / `<14pt` bold): **`≥ 4.5:1`** (all `--ds-text-*` tokens mathematically verified in `DOC-017` §3.7: Light `#0F172A` `18.0:1`, `#475569` `7.58:1`, `#64748B` `4.76:1`; Dark `#F1F5F9` `16.4:1`, `#CBD5E1` `11.8:1`, `#94A3B8` `6.22:1`).
  * Large text (`≥18pt` / `≥24px` or `≥14pt` / `≥18.67px` bold): **`≥ 3.0:1`**.
* **Non-Text UI Contrast (`1.4.11`)**: Input borders, unchecked checkboxes/radios, toggle tracks, slider thumbs, focus rings, icon buttons, and chart series lines achieve **`≥ 3.0:1`** against adjacent backgrounds.
* **Image Scrim Guarantee**: Text over event photography always sits atop the measured directional gradient scrim (`DOC-017` §1.9).
* **Zero Color-Only Meaning (`1.4.1`)**: Every status badge, check-in scan verdict (`GREEN`/`AMBER`/`RED`), form error, required field (`*` + `(required)` SR text), chart series (distinct line dashes/marker shapes when `>3` series), and workflow edge (`True`/`False` labels + dashed crimson for cycles) pairs color with **text label and/or distinct icon/shape**.
* **Tenant White-Label Guard (`BrandKitScope`)**: Server- and client-side luminance checker auto-selects `--ds-brand-accent-fg` (`#FFFFFF` or `#0F172A`) for `≥4.5:1` buttons and blocks/warns tenant color combinations failing AA in `Form Studio → Design` (`SCR-FRM-04`).
* **Windows High Contrast / `forced-colors: active`**: Avoid relying solely on `box-shadow` for borders or focus rings — always pair with transparent/real `border` and CSS `outline` so Forced Colors Mode renders crisp native outlines!

### 5.6 Accessible Forms & Input Ergonomics (`1.3.1`, `1.3.5`, `3.3.1–3.3.8`)
* **Explicit Label Binding**: Every input pairs `<label htmlFor={id}>` (never placeholder-only labels!). Helper descriptions and errors connect via `aria-describedby` (space-delimited IDs).
* **Input Purpose (`1.3.5`)**: Standard personal inputs populate exact HTML `autocomplete` tokens (`name`, `given-name`, `family-name`, `email`, `tel`, `organization`, `street-address`, `postal-code`, `country`, `one-time-code` for TOTP!).
* **Accessible Authentication (`3.3.8` — New in WCAG 2.2!)**: Login, MFA, and Reset Password **never** block paste (`onPaste` always allowed for password managers!), never enforce cognitive CAPTCHA puzzles (Cloudflare Turnstile passive/invisible check + alternative path), and offer **Passkeys/WebAuthn + Magic Links + Copyable TOTP**.
* **Redundant Entry (`3.3.7` — New in WCAG 2.2!)**: Multi-step checkout (`Buyer → Attendee 1 → Billing Address`) auto-offers *"Same as Buyer"* copy toggle so users never retype identical info needlessly.
* **Disabled Submit Anti-Pattern**: Do **not** silently grey out form Submit buttons with zero explanation. Keep submit active to surface clear validation summaries on click (exception: `DestructiveSlugDialog` & in-flight `isLoading` double-submit lock).
* **Custom Form Renderer Guarantee (`SCR-PUB-07/08`)**: All 35+ dynamic field types emit compliant `<fieldset>`, `<legend>`, `<label>`, `aria-required`, and `aria-invalid` structures automatically regardless of organizer configuration.

### 5.7 Error Announcements & Recovery (`3.3.1`, `3.3.3`, `3.3.4`)
* **Suppress Native Tooltip Bubbles**: Forms set `noValidate` and display persistent, high-contrast **inline error text + `AlertCircle` icon** beneath each offending field so errors never vanish on mobile blur or hide behind screen keyboards.
* **Error Summary Banner**: For forms with `>4` fields or server `422 ERR-025` responses, render a top summary card (`role="alert"`, focusable `tabindex="-1"`) listing `"Please fix 3 issues"` with **anchor links clicking straight into each invalid field**.
* **Constructive Suggestion (`3.3.3`)**: Messages state *what went wrong + how to fix it* (e.g., `"End date must be after start date (2027-05-12)"`, never `"Invalid input"`). RFC 7807 `5xx` errors include a copyable `correlationId` (`ERR-###`).
* **Financial & Irreversible Safeguards (`3.3.4`)**: Checkout review summary before charging, Cancellation/Bulk Refund impact preview modal, and `DestructiveSlugDialog` (type org slug + non-default `Enter`) prevent irreversible mistakes.

### 5.8 Modal & Drawer Accessibility
* Implemented strictly on Radix UI `Dialog` / `AlertDialog` primitives:
  * `role="dialog"` (standard/share/drawers) or **`role="alertdialog"`** (destructive confirms & session timeouts).
  * `aria-modal="true"`, `aria-labelledby` (title ID), `aria-describedby` (description ID).
  * **Strict Focus Trap** + background content marked `inert` / `aria-hidden="true"` (screen readers cannot virtual-cursor behind the modal!).
  * **Focus Restoration** to exact trigger on close.
  * `Esc` closes overlay **except** during irreversible in-flight payment commit (`isDismissable={false}` clearly announced `"Processing payment, please wait"`).
  * **Scrollable Body Safety**: When modal body overflows vertically, clicking scrollbar works smoothly without trapping focus; keyboard scrolling works via `PageUp/PageDown/Arrows`.

### 5.9 Table Accessibility (`DataTable`, `AttendeeTable`, `Ledger`)
* Semantic `<table>`, `<caption>` (visible or `sr-only` summarizing dataset + count, e.g., `"Attendees for Global Summit 2027, 25 of 1,420 shown"`), `<thead>`, `<tbody>`, `<th scope="col">`, row headers `<th scope="row">` on primary identifier column.
* **Sortable Headers**: `<button>` nested inside `<th>` (never bare click handler on `<th>`!), `aria-sort="ascending | descending | none"` on the `<th>`.
* **Row Selection**: Individual row checkboxes carry unique accessible names (`"Select attendee Maya Lin, Order ORD-4821"`). Header select-all supports `aria-checked="mixed"` indeterminate state.
* **Sticky Column Contrast**: Pinned columns use opaque semantic surface backgrounds (`--ds-surface-default`, never translucent!) so scrolling text never bleeds behind focused names.
* **Virtualized Table Caveat (`TanStack Virtual`)**: Set explicit `aria-rowcount={totalVisible}` and `aria-rowindex={index + 1}` on virtualized rows so screen readers announce accurate table size instead of claiming `"20 rows"` when `100,000` exist!
* **Pagination**: `<nav aria-label="Pagination">`, explicit `aria-current="page"`, accessible labels on `Previous`/`Next` icon buttons, polite announcement on page change (`"Showing rows 26 to 50"`).

### 5.10 Accessible Charts & Data Visualizations
Every `AnalyticsWidget` (`Recharts` / `Apache ECharts`) guarantees parity for blind, low-vision, and colorblind users:
1. **Chart Summary (`aria-label` / `<figure>` + `<figcaption>`)**: Concise human takeaway + range (e.g., `"Registration Velocity, last 30 days: peaked at 412 tickets on May 14, total 3,280."`).
2. **Colorblind-Safe Encoding**: Strictly `--ds-chart-1..8` palette paired with **distinct dash patterns** (solid / dashed / dotted) or **point markers** (circle / square / triangle) whenever `>3` series share a line/area chart.
3. **Mandatory `"View as Data Table"` Toggle**: Every dashboard chart exposes a clean keyboard-focusable toggle swapping/revealing an equivalent accessible `<table>` (`aria-label` linked) containing exact numbers & units!
4. **Keyboard Tooltip Inspection**: Users can focus chart points/bars with `ArrowLeft`/`ArrowRight` (or read exact rows inside Table Mode) — tooltips are never mouse-hover-only!
5. **High-Contrast Labels**: Axis labels, grid text, and direct value labels meet `≥4.5:1` contrast (never pale `#CBD5E1` micro-text on white!).
6. **Accessible CSV Export**: Every chart supports CSV download for spreadsheet / screen-reader power users.

### 5.11 Reduced Motion (`2.2.2`, `2.3.1`, `2.3.3`)
* Root layout wraps app in `<MotionConfig reducedMotion="user">` + global CSS rule:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
  ```
* **Exceptions & Graceful Substitutes**:
  * Spatial slides (Drawers, Modals, Conversational card steps) replace sliding transforms with instant or **`≤80ms` opacity crossfades**.
  * **Skeleton shimmer** stops sliding sweep and shows a calm static low-contrast placeholder block.
  * **Workflow Replay animated dashes** switch to crisp static emerald/crimson solid highlighted edges.
  * **Live Spinners**: Remain subtle/static or low-frequency pulse only where communicating active work (always paired with text `"Saving..."` / `"Loading..."`).
  * **Auto-Play / Flashing Ban (`2.3.1`, `2.2.2`)**: Zero auto-playing carousels, zero background video loops without visible Pause control, zero flashes `>3/sec`.

### 5.12 Touch Target & Pointer Ergonomics (`2.5.7`, `2.5.8`)
* **WCAG 2.2 Minimum**: `24×24px` (`2.5.8` Target Size Minimum).
* **Our Stricter Platform Standard**:
  * **Desktop Mouse Controls**: `≥32px` compact toolbar minimum (default `40px` `md`, `48px` `lg`), with minimum **`8px` spacing** between adjacent icon buttons (`Delete` never directly touching `Edit`!).
  * **Mobile / Touch / `SRF-PWA-*` (`pointer: coarse` or `<768px`)**: **`≥44×44px` minimum interactive hit target** across ALL buttons, checkboxes, radio labels, switches, tabs, bottom nav icons, calendar dates, drag handles, and close `×` buttons (implemented via invisible padded pseudo-elements if the visual glyph is `16–20px`!).
  * **No Path-Based / Multipoint-Only Gestures (`2.5.1`)**: Every pinch-zoom or canvas drag has a **single-tap button alternative** (`+` / `−` zoom buttons, `Fit View`, `Move Up/Down`).
  * **Drag-Cancel Safety (`2.5.2`)**: Actions trigger on **`up` event** (never `mousedown`/`touchstart`), allowing users to slide off a button to cancel accidental taps.

### 5.13 Documented Target Exceptions & Mitigation Registry
WCAG 2.2 AA is our baseline, subject to these transparently tracked engineering edge cases (never swept under the rug!):

| Exception ID | Surface / Feature | Challenge | Mitigation & Conformance Path |
| :--- | :--- | :--- | :--- |
| **`A11Y-EXC-01`** | **300 DPI Freeform Badge Canvas** (`SCR-EVT-14`) | Pixel/mm WYSIWYG placement is inherently visual-spatial | Keyboard nudge controls + numeric X/Y/W/H coordinate inputs in Inspector + accessible merge-token list + PDF alt-text review. |
| **`A11Y-EXC-02`** | **Tenant-Authored Event Content & Uploaded PDFs** (`SRF-PUB`) | Platform cannot control organizer alt-text, colors, or legacy scanned PDFs | Mandatory inline warnings in `Form Studio → Design`, alt-text required prompt in Site Builder, automated PDF tagging for platform-generated receipts/invoices, and organizer Accessibility Statement slot. |
| **`A11Y-EXC-03`** | **Live QR Camera Viewfinder** (`SCR-MST-01`) | Hardware camera aiming is inherently visual | **100% functionally equivalent fallback** via instant `Lookup` tab (`SCR-MST-02`) with full keyboard/screen-reader support + audio/haptic scan verdicts. |
| **`A11Y-EXC-04`** | **Third-Party Hosted Payment Iframes** (`Stripe/PayPal Elements`) | Owned by external PSP origin | Select providers carrying current VPAT/ACR WCAG 2.2 AA compliance; verify iframe focus handoff & `title` attribute in `P158`. |
| **`A11Y-EXC-05`** | **Legacy / Exotic Complex Heatmaps (`ECharts`)** | Canvas-rendered dense matrices lack native DOM tree nodes | Mandatory keyboard-accessible **`View as Data Table`** toggle & CSV export on every single `AnalyticsWidget`. |

---

# 6. Accessibility Testing Strategy

Quality is enforced continuously across **6 testing layers** (automated gates + real assistive-tech human verification), aligned with `DOC-013` (`Vitest 5`, `Storybook 11`, `Playwright 1.65`, `@axe-core/playwright 4.14`, `eslint-plugin-jsx-a11y`) and `DOC-017` governance.

### 6.1 Six-Layer Testing Protocol

| Layer | Tooling / Method | Scope & What It Catches | Gate & Frequency | Pass Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **1. Static Lint (Shift-Left)** | `eslint-plugin-jsx-a11y` (strict ruleset) + TypeScript `IconButton` required `aria-label` | Missing `alt`, invalid ARIA attributes, clickable `<div>`, missing `<label htmlFor>`, positive `tabindex` | Every local save & **PR CI blocker** | **`0` errors** |
| **2. Component / Automated A11y** | `@storybook/addon-a11y` + `vitest-axe` + **`@axe-core/playwright`** (WCAG 2.0/2.1/2.2 A + AA tags: `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) | Contrast violations, missing landmark/label, duplicate IDs, focus/ARIA role errors, target size checks across **all 4 themes** (`light`, `dark`, `venue-hud`, `control-plane`) + **RTL** | Every PR on `@repo/ui` + nightly full-route sweep (`P158`) | **`0` Critical · `0` Serious violations** *(Moderate logged w/ triage ticket)* |
| **3. Keyboard-Only Testing** | Automated Playwright `Tab` / `Arrow` / `Esc` / `Alt+↑↓` `play()` tests **+** manual mouse-free walkthrough | Keyboard traps (React Flow, Tiptap, Modals), focus restoration, `2.4.11` sticky bar obscuring, skip links, Form/Workflow keyboard alternatives | PR for interactive widgets; **every release** on top 10 user journeys | 100% tasks completable keyboard-only; visible focus ring at every stop |
| **4. Screen Reader Testing** | Real assistive-tech matrix (not just DOM simulators!) | Live-region verbosity (timer/streaming spam!), PII mask pronunciation, chart table toggle, QR alt text, dialog `inert` background, dynamic validation errors | Pre-release of each UI phase (`P053`, `P064`, `P079`, `P128`, `P158`) & quarterly | Zero blocking announcement failures across **primary SR matrix** below |
| **5. Color Contrast & Vision Simulation** | Automated token math script in `@repo/tokens` CI **+** Chrome DevTools Vision Deficiency (Protanopia, Deuteranopia, Tritanopia, Achromatopsia) **+** Windows Forced Colors check | Token pairs `<4.5:1` / `<3:1`, white-label brand kits, image overlay scrims, hue-only charts/badges, forced-colors invisible borders | Every token PR + manual check on new charts/themes | `100%` text pairs `≥4.5:1` (`≥3:1` large/UI); distinguishable in grayscale |
| **6. Manual Expert Review & Regression** | Structured audit using [`18_ACCESSIBILITY_CHECKLIST.md`](./18_ACCESSIBILITY_CHECKLIST.md) + Playwright snapshot/a11y baseline diffs (`P158`, `P167`) | Logical reading order, meaningful copy/labels, cognitive load, error suggestion clarity (`3.3.3`), zoom `200%` & **`400%` (`320px`) reflow**, `prefers-reduced-motion` | **Every milestone release** + **`P167` Independent Audit** (external specialist recommended pre-Enterprise GA) | Zero open Sev-1/Sev-2 blockers; signed evidence archived in Compliance Center (`SCR-ADM-10`) |

### 6.2 Mandatory Screen Reader + Browser Test Matrix
| OS / Platform | Screen Reader | Browser | Priority | Primary Test Surfaces |
| :--- | :--- | :--- | :---: | :--- |
| **macOS** | **VoiceOver** | Safari (latest) | **P0** | `SRF-PUB`, `SRF-ORG`, Studios, `SRF-DEV` |
| **Windows 11** | **NVDA** (latest) | Firefox / Edge | **P0** | `SRF-PUB`, Checkout, `SRF-ORG`, `DataTable`, Forms |
| **Windows 11** | **JAWS** (latest) | Chrome / Edge | **P1** *(Enterprise)* | Public Forms, Checkout, Portal Admin/Analytics |
| **iOS (iPhone)** | **VoiceOver** | Safari | **P0** | `SRF-PUB`, Checkout, `SRF-PWA-ATT`, `SRF-PWA-STF` |
| **Android** | **TalkBack** | Chrome | **P0** | `SRF-PUB`, `SRF-PWA-ATT`, `SRF-PWA-STF` |

### 6.3 Accessibility Regression Testing Governance
* **Ratchet Policy**: Once a screen or `@repo/ui` component achieves `0` critical/serious axe violations, CI locks a **zero-regression baseline** — PRs introducing a new violation **fail merge** automatically.
* **Custom Form Engine Guard**: Unit/integration tests assert that **every** newly added Form Field type (`P048`) ships passing axe checks in both Classic & Conversational renderers before merge.
* **Tracked Audit Log**: Quarterly manual audit findings feed Jira/GitHub tickets tagged `a11y:wcag22` with SLAs: **Sev-1 Blocker (`48h`–`1 sprint`)**, **Sev-2 Major (`1–2 sprints`)**, **Sev-3 Minor (`backlog`)**. Evidence snapshots upload to `SCR-ADM-10` (*Compliance Evidence Center*).

---

# 7. Performance and Usability Across Devices

Performance **is** accessibility and mobile usability—especially for attendees checking out over crowded 4G conference towers or staff checking in 5,000 guests on flaky convention Wi-Fi.

### 7.1 Target Performance SLOs (`DOC-011` / `DOC-007` Alignment)
| Surface / Action | Metric | Target Budget | Measurement Method |
| :--- | :--- | :---: | :--- |
| **`SRF-PUB` Event Microsites** | `LCP` / `INP` / `CLS` / `TTFB` | `≤1.8s` / `≤200ms` / `≤0.10` / `≤200ms` | Lighthouse CI (Slow 4G Mobile preset) + Sentry RUM (`PERF-01`) |
| **`SRF-PUB` Public Form Renderer** | Time to Interactive | **`≤1.2s` p95** | Playwright trace + RUM (`PERF-02`) |
| **`SRF-PUB` JS Bundle Ceiling** | Initial First-Load JS (gzipped) | **`≤160 KB`** *(zero studio deps!)* | Next.js bundle analyzer + CI `dependency-cruiser` (`DOC-017` §3.2) |
| **`SRF-ORG` Initial App Shell** | `LCP` / `INP` / `CLS` | `≤2.2s` / `≤200ms` / `≤0.10` | Sentry RUM + Lighthouse desktop/laptop |
| **`SRF-PWA-STF` Offline QR Scan** | Local Crypto Validate → Verdict UI | **`≤50ms` p95** (`≤200ms` online) | Unit/E2E offline benchmark (`PERF-05`) |
| **`SRF-ORG` BI Dashboards** | API p95 (`100K` / `1M+` rows) | `≤800ms` / `≤2.5s` | k6 + Read Replica (`PERF-07`) |

### 7.2 Responsive Media & Image Handling
* **Framework Pipeline**: `next/image` (backed by Cloudflare CDN / R2 `public-media-cdn`) serving **`AVIF → WebP → JPEG/PNG`** fallback automatically.
* **Explicit Dimensions (Zero CLS)**: Every image, logo, avatar, and speaker headshot reserves exact `aspect-ratio` (`16:9` event cover, `1:1` headshot, `3:1` logo slot) so loading never shifts buttons under a user's finger (`CLS ≤0.1`).
* **Responsive `sizes` Attribute**: Never serve a `2400px` desktop hero to a `390px` phone! Example: `sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"` for event grid cards.
* **LCP Priority Rule**: Exactly **one** above-the-fold hero image uses `priority` / `fetchpriority="high"`; **all** below-the-fold images use `loading="lazy" decoding="async"`.
* **Low-Data Microsite Mode**: Automatically skips decorative hero background videos when `navigator.connection?.saveData === true` or `prefers-reduced-motion: reduce`, rendering crisp poster image instead.
* **SVG Hygiene**: User-uploaded SVGs are sanitized server-side (`ADR-009`) or rasterized for untrusted embeds; QR codes render crisp resolution-independent `<svg>` inside `#FFFFFF` quiet zone.

### 7.3 Lazy Loading & Code Splitting
* **Strict Route & Package Isolation (`DOC-017` §3.2)**:
  * Heavy studio libraries (**`@xyflow/react`**, **`@dnd-kit`**, **`@tiptap`**, **`recharts`**, **`echarts`**, PDF viewers, badge designers) load **exclusively via dynamic `import()`** on their owning portal routes — **never** inside `apps/web-public` or `SRF-ORG` root layout!
* **Below-the-Fold Widgets**: Analytics heatmaps, AI transcript history, Version History diff viewer, and Map embeds mount lazily when scrolled into view (`IntersectionObserver`) or when tab/drawer opens.
* **Zero Blocking Modals/Scripts**: Cookie banners, optional tenant GA4/analytics snippets, and Turnstile widgets load non-blocking (`afterInteractive` / `defer`) without stalling hero painting.

### 7.4 Skeleton Loading & Perceived Speed
* **Geometry-Matched Skeletons**: Every skeleton mirrors its target component's exact row count, height, and aspect ratio (`Δ ≤ 2px`) so **CLS stays `≤0.02`** upon data arrival.
* **200ms Delay Threshold**: Do not flash jarring skeletons for fast `<150ms` cache hits! Render subtle shimmer only when fetch exceeds `~150–200ms`; retain previous data transparently (`placeholderData: keepPreviousData` in TanStack Query) during filter/page switches with a tiny top progress hairline.
* **Independent Zone Loading**: On dashboards (`SCR-DSH-01`), KPI cards, Events Summary, Approvals, and Charts load **independently** — one slow BI query never blocks the user from approving a task or opening Check-In!
* **No Spinner Soup**: Never show 6 competing spinning wheels on one screen; use calm skeleton blocks + single accessible `aria-busy="true"` region announcement.

### 7.5 Content Prioritization (Mobile-First Value Order)
* **Event Microsite (`SCR-PUB-05`)**: (1) Event Title + Date/TZ + Location → (2) **`Register / Get Tickets` CTA** → (3) Ticket Price Summary → (4) Highlights / Agenda → (5) Speakers → (6) Venue / Map → (7) Sponsors / FAQ.
* **Checkout (`SCR-PUB-10`)**: (1) Active Hold Countdown + Order Total Bar → (2) Step Inputs → (3) Promo / Tax → (4) Payment CTA.
* **Organizer Dashboard (`SCR-DSH-01`)**: (1) Urgent Alerts & Active Event Shortcut → (2) Top KPIs → (3) Pending Approvals → (4) Quick Actions → (5) Charts → (6) Activity.
* **Mobile `DataTable` Cards**: Primary ID + Status → 2 key attributes → Primary value/action. Secondary fields (UTMs, internal UUIDs, audit timestamps) load on tap inside the 360° Drawer.

### 7.6 Mobile & Venue Network Resilience (`3G / Flaky Wi-Fi / Offline`)
* **Bandwidth-Lean Payloads**: All list APIs use **cursor pagination** (`limit ≤ 25` default on mobile, `25/50/100` desktop) and narrow DTO projections — never dump 50-field objects into list views!
* **Optimistic UI & Idempotency**: Non-destructive toggles (bookmark session, mark notification read, check-in scan) reflect immediately with automatic rollback + toast on failure. All mutating checkout/submission/check-in requests carry deterministic **`Idempotency-Key`** headers so flaky mobile retries **never double-charge or double-submit**.
* **Save-and-Continue Auto-Drafts**: Public forms (`SCR-PUB-07/08`) and Form Studio drafts persist locally in memory/IndexedDB during brief tunnel/elevator dropouts (`"Offline — answers saved on device, retrying…"`).
* **Service Worker Caching (`apps/web-pwa` — `Serwist 9.6`)**: App shell cached stale-while-revalidate; **encrypted IndexedDB manifest** holds up to 50K attendees offline (`R-06`); delta-sync uses exponential backoff + jitter and surfaces transparent **last synced timestamp + queued count**.

### 7.7 Large-Table Behavior (`10K – 1M+` Rows)
* **Server-Side Only Sorting/Filtering/Search**: Never pull `10,000+` rows into browser memory! Debounce search (`300ms`), sync filters to URL query params, use cursor pagination (`Previous / Next`, avoiding expensive `OFFSET` scans).
* **DOM Virtualization (`TanStack Virtual`)**: Whenever a table renders `>50` visible rows (Submissions spreadsheet, CRM batch view, Audit stream), virtualize rows with fixed row heights (`44px` Comfortable / `34px` Compact) so scrolling stays locked at **`60fps`**, even on mid-range laptops.
* **Column Pinning & Freezing**: Use GPU-composited `position: sticky` (zero JS scroll listeners!) keeping ID + Status anchored during horizontal scroll.
* **Async Heavy Exports (`>10,000` rows)**: Never lock browser tabs downloading giant CSVs; trigger `worker-batch` async export (`ERR-063` fallback) and notify via Bell + signed `files.<domain>` download email.

### 7.8 Long-Form Behavior (`50 – 150+` Field Forms & Multi-Page Surveys)
* **Uncontrolled Ref Inputs (`React Hook Form 7.94`)**: Prevents full-form re-renders on every keystroke (`DOC-013` §1). Conditional logic re-evaluates **only** subscribed dependent fields (`useWatch` scoped).
* **Progressive Chunking**: Encourage multi-page steps (`5–10` fields/step) or Conversational mode (`1` question/screen) with clear progress bar (`"Step 2 of 5 · ~2 min left"`), **Save & Continue Later** magic link, and `localStorage`/session-encrypted draft recovery (never persisting raw sensitive payment/PII fields!).
* **Sticky Progress & Error Jump**: Long single-page forms display a slim sticky progress/step rail (`≥1024px` left/top, `<1024px` thin `3px` progress bar + `"Step 2/5"` compact header) and auto-scroll smoothly directly to the first invalid field on submit.
* **File Upload UX**: Pre-signed direct-to-S3 PUT uploads with per-file progress bar, cancel button, `RETRY`, and instant MIME/size validation **before** upload starts (plus clear virus-scan status badge!).

### 7.9 Interaction Performance (`INP ≤ 200ms`)
* **React 19 Responsiveness**: Use `useTransition` / `useDeferredValue` for heavy filter searches, large client-side combobox filtering, Form Studio rule recalculations, and live canvas selection switches so typing never stutters.
* **Compositor-Only Animations**: Strictly `transform`, `opacity`, and `filter` (`DOC-017` §1.10); never animate `width`/`height`/`left`/`top`.
* **Canvas Throttling**: Workflow DAG pan/zoom & drag operations bypass full React tree reconciliation via `React Flow` / `Zustand` selector subscriptions; Form Studio debounces server autosave (`800ms–1.5s`) and avoids synchronous local JSON schema diffing on every keystroke.
* **Input Latency**: Touch buttons remove 300ms legacy tap delay (`touch-action: manipulation`); hover states wrap cleanly inside `@media (hover: hover)` so touch taps never produce sticky phantom hover states!

---

# 8. Responsive Acceptance Criteria (Summary by Major Screen Category)

> Detailed per-screen × 6-viewport pass/fail assertions live in **[`docs/design/18_RESPONSIVE_TEST_MATRIX.md`](./18_RESPONSIVE_TEST_MATRIX.md)**. Below are the binding **acceptance gates** per screen category.

| # | Screen Category | Target Viewports Tested | Binding Testable Acceptance Criteria |
| :-: | :--- | :--- | :--- |
| **1** | **Public Marketing & Event Microsites** (`SCR-PUB-01..06`) | `320`, `390`, `640`, `768`, `1024`, `1440`, `1920` | • Zero horizontal page overflow at all widths incl. `320px` (`400%` zoom).<br>• Event title, Date+TZ, and `Register` CTA visible above the fold at `390×844` and `1440×900`.<br>• Sticky bottom CTA bar appears on `<1024px` once hero exits; safe-area respected.<br>• LCP `≤1.8s`, CLS `≤0.1`, first-load JS `≤160 KB` gzip.<br>• Agenda transforms cleanly from multi-track (`≥1024px`) to Day-tab list (`<1024px`). |
| **2** | **Public Forms, Surveys, Polls & Checkout** (`SCR-PUB-07..15`) | `320`, `390`, `640`, `768`, `1024`, `1440` | • All inputs `≥16px` font size on `<640px` (zero iOS zoom) and `≥44px` hit height.<br>• Multi-column fields stack `1-col` at `<640px`; Likert matrices convert to vertical radio cards.<br>• Checkout displays sticky collapsible Hold Timer + Total bar on `<1024px`; sticky right rail on `≥1024px`.<br>• Hosted payment iframe fits `320px` with zero horizontal clipping.<br>• Form interactive `≤1.2s` p95; `0` axe-core critical/serious errors. |
| **3** | **Auth & Onboarding** (`SCR-AUTH-01..07`, `SCR-ONB-01..04`) | `320`, `390`, `768`, `1024`, `1440` | • Single clean card `<1024px`; split 2-col `≥1024px`.<br>• Paste enabled on password/MFA fields (`WCAG 3.3.8`).<br>• Virtual keyboard never obscures focused input or Submit CTA on `390px`.<br>• Stepper compresses cleanly into `Step 2 of 4` bar at `<640px`. |
| **4** | **Portal Shell & Dashboards** (`SCR-DSH-01..06`) | `320`, `390`, `640`, `768`, `1024`, `1280`, `1440`, `1920` | • Navigation rail: Drawer `<1024px` → `60px` icon rail `1024–1279px` → `236px` expanded `≥1280px`.<br>• Mobile sticky chrome aggregate `≤15%` viewport height.<br>• Top bar links stay single-line (`whitespace-nowrap`) with zero overlap across all widths.<br>• KPI cards reflow `1 → 2 → 4–5` cols; dashboard inner container caps cleanly at `1440px` centered on `1920px`.<br>• `scroll-padding-top` prevents focused items hiding behind top bar (`WCAG 2.4.11`). |
| **5** | **Data Tables, Attendees, Submissions & Finance** (`SCR-EVT-12`, `SCR-FRM-08`, `SCR-FIN-*`, `SCR-CRM-*`) | `320`, `390`, `768`, `1024`, `1280`, `1440` | • Directory tables transform cleanly to scannable cards at `<768px` (zero crushed slivers!).<br>• Spreadsheet/Ledger grids preserve horizontal scroll with **opaque pinned identifier column** & pagination fixed outside scroll box.<br>• Tabular numerals right-aligned on amounts/counts; PII masking persists identically across mobile cards and desktop rows.<br>• Bulk Action Bar stays legible and clear of mobile safe-area inset. |
| **6** | **Event Management** (`SCR-EVT-01..16`) | `390`, `640`, `768`, `1024`, `1280`, `1440` | • Sticky Event Header secondary tab strip scrolls single-line w/ fade or `More ▾` menu (zero multi-row wrapping!).<br>• Pre-Publish Readiness, Session, Speaker & Ticket editors open cleanly as full-screen sheets `<768px` and right drawers `≥768px`.<br>• Event Analytics charts switch hover tooltips to tap-summary + expose `View as Table`. |
| **7** | **Form Studio & Website Studio** (`SCR-FRM-02..07`, `SCR-EVT-11`) | `390`, `768`, `1024`, `1280`, `1440`, `1920` | • Full 3-pane opens strictly at `≥1280px` (`260 + fluid + 320`); collapses cleanly behind toggles at `768–1279px`.<br>• `<768px` renders clean vertical **Ordered Field List** (zero broken desktop drag canvas!) + honest desktop banner for multi-col layouts.<br>• `100%` drag alternatives work via keyboard (`Alt+↑/↓`, `Space+Arrows`) and tap (`+ Add`, `Move Up/Down`). |
| **8** | **Workflow DAG Studio & AI Workspace** (`SCR-WFL-02..04`, `SCR-AI-01..05`) | `390`, `768`, `1024`, `1280`, `1440`, `1920` | • Full 3-pane DAG canvas opens at `≥1280px`; tablet `768–1279px` uses full touch canvas (`2-finger` pinch + `44px` `+` buttons).<br>• `<768px` renders **Linear Step-Outline Fallback Mode** allowing inspection, status toggle, DLQ replay & approvals.<br>• `⌘J` AI Sidecar opens full-screen (`100dvh`) on `<768px` with composer always visible above mobile keyboard.<br>• Canvas never traps `Tab` keyboard focus; Cycle/SSRF warnings zoom/focus exact node. |
| **9** | **Analytics & Custom Reports** (`SCR-ANL-01..03`) | `390`, `640`, `768`, `1024`, `1280`, `1440` | • Filter bar collapses into `Filters (N)` bottom sheet `<1024px`.<br>• Every chart exposes keyboard-accessible `View as Data Table` toggle & CSV export.<br>• X-axis ticks thin cleanly `<640px`; legends wrap cleanly; zero clipped tooltip popovers. |
| **10** | **Modals, Drawers & Notifications** (`Dialog`, `Drawer`, `SCR-DSH-04`) | `320`, `390`, `640`, `768`, `1024`, `1440` | • Modals become bottom-sheets `<640px` (`max-h-[92dvh]`); Drawers become full-screen `<768px` (`100dvh`).<br>• Focus trapped inside + background `inert` + focus restored to exact trigger on close.<br>• Toasts position top-center on `<768px` and bottom-right on `≥768px` (max 3 stacked). |
| **11** | **Attendee & Staff Check-In PWAs** (`SCR-MAT-01..05`, `SCR-MST-01..04`) | `320`, `390`, `430`, `768`, `1024` | • Bottom tab bars `56px` (`ATT`) / `64px` (`STF`) + safe area inset; all interactive targets `≥44×44px`.<br>• QR quiet zone renders crisp `#FFFFFF` `≥220×220px` even in dark mode.<br>• `STF` scan verdicts (`GREEN`/`AMBER`/`RED`) include giant icon + text + haptic/audio + SR announcement in `≤50ms` offline.<br>• Lookup works offline identically via keyboard + TalkBack/VoiceOver. |
| **12** | **Developer Portal & Platform Admin** (`SRF-DEV`, `SRF-ADM`) | `390`, `768`, `1024`, `1280`, `1440`, `1920` | • Code snippets/JSON payloads scroll horizontally *inside* their container (never causing whole-page overflow!).<br>• `Sandbox / Live` badge stays visible at all widths in `SRF-DEV`.<br>• `SRF-ADM` shows non-dismissible warning banner on `<1024px` recommending desktop for destructive tenant ops; crimson Impersonation Bar stays sticky & readable on all widths. |

---

# 9. Companion Deliverables & Verification Checklist

* **Companion Deliverables**:
  * [`docs/design/18_RESPONSIVE_TEST_MATRIX.md`](./18_RESPONSIVE_TEST_MATRIX.md) — Executable screen-by-screen × 6-viewport QA matrix + Playwright viewport configuration reference.
  * [`docs/design/18_ACCESSIBILITY_CHECKLIST.md`](./18_ACCESSIBILITY_CHECKLIST.md) — Complete testable WCAG 2.2 Level AA checklist mapped across all 4 principles (POUR), criteria, UI patterns, test methods, owners & sign-off gates.
* **Prompt Acceptance Verification**:
  * [x] **Responsive behavior is defined across major screens** — All 13 layout areas (§2) + 12 screen categories (§8) + full matrix.
  * [x] **Mobile experiences are considered independently** — Dedicated Attendee PWA, Staff Check-In HUD, mobile dashboard, event/reg/lookup, notifications & settings (§3).
  * [x] **Complex editors have mobile interaction strategies** — Form Studio, Workflow DAG Studio, Website & Badge designers with touch, non-drag alternatives, zoom/pan, keyboard parity & explicit `<640px` fallbacks (§4).
  * [x] **Accessibility requirements are testable** — Concrete engineering rules, ARIA/SR behaviors, focus traps, contrast checks, automated + manual SR matrices (§5–§6, Checklist).
  * [x] **WCAG 2.2 AA is used as a target baseline** — Covers WCAG 2.2 additions (`2.4.11` Focus Not Obscured, `2.5.7` Dragging Movements, `2.5.8` Target Size, `3.3.7` Redundant Entry, `3.3.8` Accessible Authentication) with documented exceptions (`§5.13`).
  * [x] **Responsive acceptance criteria are documented** — §8 + full `18_RESPONSIVE_TEST_MATRIX.md`.
  * [x] **Can guide implementation and QA** — Direct mapping to `DOC-016` screen IDs, `DOC-017` tokens/components, and `P019`/`P158`/`P167` CI/QA gates.
  * [x] **Zero frontend code written** in this prompt.
