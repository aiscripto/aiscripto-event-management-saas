# PROMPT 018 — Responsive Test Matrix

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-018-RESPONSIVE-TEST-MATRIX` |
| **Prompt Number** | `PROMPT 018` *(Companion to [`18_RESPONSIVE_UX_AND_ACCESSIBILITY.md`](./18_RESPONSIVE_UX_AND_ACCESSIBILITY.md))* |
| **Phase** | Phase 04 — UI/UX (Batch 02: Prompts 011–020) |
| **Document Version** | `1.0.0` (Executable QA & Playwright Viewport Matrix) |
| **Date** | `2026-12-30` |
| **Downstream Consumers** | `PROMPT 019–022` (Playwright CI Matrix), `PROMPT 126–129` (PWA Tests), `PROMPT 158` (Complete E2E Responsive QA), `PROMPT 167` (Final Audit) |
| **Status** | Specification Only — Ready for QA Implementation (`0` tests coded in this turn) |

---

## 1. Canonical Test Viewport Profiles

| Profile ID | Tier (`DOC-018` §1) | Width × Height (`px`) | Pointer / Input | Device / Emulation Proxy | Priority |
| :--- | :--- | :---: | :---: | :--- | :---: |
| **`VP-XS`** | Mobile (Reflow Floor) | `320 × 568` | Coarse (Touch) | WCAG 2.2 `1.4.10` (`400%` zoom @ `1280px`) / Compact phone | **P0** |
| **`VP-MB`** | Mobile (Baseline) | `390 × 844` | Coarse (Touch) | iPhone 14/15/16 class (Safari iOS) | **P0** |
| **`VP-LM`** | Large Mobile | `640 × 960` *(also test `480 × 854`)* | Coarse (Touch) | Phablet / Tailwind `sm` threshold / landscape checks (`844×390`) | **P1** |
| **`VP-TB`** | Tablet (Portrait) | `768 × 1024` | Coarse (Touch) | iPad Portrait (Safari / Chrome) | **P0** |
| **`VP-LP`** | Laptop | `1024 × 768` | Fine / Hybrid | iPad Landscape / Small laptop (`lg`) | **P1** |
| **`VP-DK`** | Desktop | `1280 × 800` | Fine (Mouse/KB) | Standard 13"–14" laptop (`xl` — 3-pane Studio threshold!) | **P0** |
| **`VP-LD`** | Large Desktop | `1440 × 900` *(+ `1920 × 1080`)* | Fine (Mouse/KB) | Desktop baseline (`2xl`) & wide monitor containment check | **P0** (`1920`: **P1**) |

---

## 2. Universal Pass/Fail Assertions (Applied to Every Row Below)

Every test case ID **`RT-*`** executes these **8 baseline checks** in addition to screen-specific assertions:
1. **`U-01` Zero Horizontal Page Overflow**: `document.documentElement.scrollWidth <= window.innerWidth` *(except deliberate inner scroll containers: spreadsheet/ledger tables, code blocks, DAG canvas)*.
2. **`U-02` Single-Line Chrome**: Header links, buttons, tabs, and badges never wrap awkwardly onto multiple lines or collide/clip.
3. **`U-03` Target Size**: `≥44×44px` interactive hit areas on `VP-XS`, `VP-MB`, `VP-LM`, `VP-TB`; `≥32px` compact min (`40px` default) + `≥8px` gap on desktop.
4. **`U-04` Input Zoom Safety**: Text inputs/selects/textareas render `≥16px` computed font size on `<640px` (zero iOS Safari focus zoom).
5. **`U-05` Sticky Cap (`<768px`)**: Aggregate fixed top + bottom chrome `≤15%` viewport height (exception: locked full-screen Check-In viewfinder).
6. **`U-06` Focus Not Obscured**: Tabbing through every control keeps the active focus ring fully visible outside sticky headers/footers (`WCAG 2.4.11`).
7. **`U-07` Safe-Area & Virtual Keyboard**: Modals/drawers/composers use `dvh` + `env(safe-area-inset-*)`; Submit/Close buttons stay reachable with virtual keyboard open.
8. **`U-08` Zero Visual Regression & CLS**: `CLS ≤ 0.1`, images preserve aspect ratio with zero stretched/blurry thumbnails, Dark + Light + RTL (`dir="rtl"`) verified on key tiers.

---

## 3. Master Screen × Viewport Test Matrix

*Legend*: **`✅ Full`** = Full native workflow · **`🔄 Adapted`** = Intentionally reshaped layout (cards/list/drawer/sheet) · **`📖 Lite`** = Read/triage/light-edit w/ desktop cue · **`—`** = Desktop preview / secondary (graceful bounded layout)

### 3.1 Public Website, Event Microsites, Forms & Checkout (`SRF-PUB`)

| Test ID | Screen / Surface (`DOC-016`) | `320` / `390` (Mobile) | `480` / `640` (Large Mob) | `768` (Tablet) | `1024` (Laptop) | `1280` (Desktop) | `1440` / `1920` (Large Desk) | Specific Verification Assertions |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`RT-PUB-01`** | Marketing Home & Pricing (`SCR-PUB-01..04`) | 🔄 Stacked | 🔄 2-up cards | 🔄 2-col grid | ✅ Full 3-zone header | ✅ Full | ✅ Capped `1200px` | Menu drawer opens `<1024px`; Pricing table scrolls cleanly w/ pinned Plan col or stacks cards; `LCP ≤1.8s`; JS `≤160 KB`. |
| **`RT-PUB-02`** | Event Microsite (`SCR-PUB-05`) | 🔄 Hero compact + bottom CTA | 🔄 2-col speakers | 🔄 Day-tab agenda | ✅ Multi-track agenda | ✅ Full | ✅ Capped `1200px` | Title + Date+TZ + `Register` CTA visible above fold @ `390×844` & `1440×900`; scrim contrast `≥4.5:1`; sticky bottom bar appears post-hero on `<1024px`. |
| **`RT-PUB-03`** | Public Agenda & Speakers (`SCR-PUB-06`) | 🔄 Day tabs + vertical list | 🔄 2-col speakers | 🔄 3-col speakers | ✅ Grid/Timeline | ✅ 4-col speakers | ✅ Centered `1200px` | Track filter chips scroll horizontally w/o page overflow; speaker cards share uniform `1:1` avatar aspect ratio. |
| **`RT-PUB-04`** | Public Form — Classic (`SCR-PUB-07`) | 🔄 1-col; matrix→cards | 🔄 1–2 col pairs | ✅ `680px` centered | ✅ `680px` centered | ✅ `680px` centered | ✅ `680px` centered | `TTI ≤1.2s`; matrices become vertical radio cards `<640px`; file upload progress fits `320px`; Save & Continue banner compact. |
| **`RT-PUB-05`** | Public Form — Conversational (`SCR-PUB-08`) | 🔄 1 card `100dvh` | 🔄 Same | ✅ Centered `640px` | ✅ Centered | ✅ Centered | ✅ Centered | Keyboard `Enter` advances; `Next/Back` reachable above virtual keyboard; thin top progress bar never clipped. |
| **`RT-PUB-06`** | Survey, Live Poll & Quiz (`SCR-PUB-09`) | 🔄 Large tap options | 🔄 Same | ✅ Centered | ✅ Centered | ✅ Centered | ✅ Centered | Live Poll tallies re-flow cleanly w/o clipping % labels; Quiz countdown stays visible without spamming SR. |
| **`RT-PUB-07`** | Event Checkout & Hold (`SCR-PUB-10`) | 🔄 Collapsible top summary | 🔄 Same | 🔄 Collapsible summary | ✅ 2-col w/ sticky summary | ✅ 2-col | ✅ 2-col centered | `15:00` hold timer readable on all widths; Stripe/PayPal hosted element fits `320px`; promo code expands cleanly on mobile. |
| **`RT-PUB-08`** | Order Confirmation & QR (`SCR-PUB-12`) | ✅ QR `≥220×220` white | ✅ Centered | ✅ Centered | ✅ Card centered | ✅ Card centered | ✅ Card centered | Pure `#FFFFFF` QR quiet zone in Light & Dark modes; PDF download & Add to Portal single-tap accessible. |
| **`RT-PUB-09`** | Public E-Sign View (`SCR-PUB-13`) | 🔄 PDF pinch/fit-width + sheet pad | 🔄 Same | ✅ Full pad | ✅ Split/centered | ✅ Full | ✅ Centered | Signature canvas supports touch + typed alternative; ESIGN consent checkbox `≥44px` hit height. |

### 3.2 Authentication & Onboarding (`SRF-AUTH` → `SRF-ORG`)

| Test ID | Screen / Surface (`DOC-016`) | `320` / `390` | `480` / `640` | `768` | `1024` | `1280` | `1440` / `1920` | Specific Verification Assertions |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`RT-AUTH-01`** | Sign-In / Signup / Reset (`SCR-AUTH-01..05`) | 🔄 Single card | 🔄 `440px` card | 🔄 `460px` card | ✅ 2-col split | ✅ 2-col split | ✅ Centered `1120px` | Paste enabled on password/TOTP (`3.3.8`); Google button full-width; submit visible with mobile keyboard open. |
| **`RT-AUTH-02`** | MFA Challenge (`SCR-AUTH-04`) | ✅ 6-box/single OTP fit | ✅ Same | ✅ Centered | ✅ 2-col | ✅ 2-col | ✅ 2-col | `autocomplete="one-time-code"` triggers OS autofill; Passkey prompt does not trap focus on cancel. |
| **`RT-AUTH-03`** | Onboarding Wizard (`SCR-ONB-01..04`) | 🔄 `Step X of 4` bar | 🔄 Same | ✅ Full stepper | ✅ Full stepper | ✅ Centered | ✅ Centered | Stepper never overflows at `320px`; Plan cards stack `1 → 2 → 3–4` cols cleanly. |

### 3.3 Portal Shell, Dashboards, Approvals & Tables (`SRF-ORG`)

| Test ID | Screen / Surface (`DOC-016`) | `320` / `390` | `480` / `640` | `768` | `1024` | `1280` | `1440` / `1920` | Specific Verification Assertions |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`RT-SHL-01`** | `AppShell` + `DomainRail` + `TopContextBar` | 🔄 Off-canvas drawer | 🔄 Drawer | 🔄 Drawer | ✅ `60px` collapsed rail | ✅ `236px` expanded | ✅ `236px` expanded | Max 5 icons on `<768px` top bar; Agency WS color dot always visible; `⌘K` palette full-screen `<768px`; backdrop locks scroll (`inert`). |
| **`RT-DSH-01`** | Home & Org Dashboards (`SCR-DSH-01..02`) | 🔄 1-col KPIs (row) | 🔄 2-col KPIs | 🔄 2-col zones | ✅ 4-col KPIs, 12-col | ✅ Full 12-col | ✅ Capped `1440px` | Urgent alerts render first on mobile; Quick Actions scroll horizontally w/o page overflow; independent card skeletons (`CLS ≤0.02`). |
| **`RT-DSH-02`** | Approvals Inbox (`SCR-DSH-03`) | 🔄 Card list + full sheet | 🔄 Card list | 🔄 Table + overlay drawer | ✅ Split / drawer | ✅ Split / drawer | ✅ Fluid | Decision bar (`Approve / Reject`) sticky at sheet bottom `<768px`; comment validation error stays visible above keyboard. |
| **`RT-TBL-01`** | Directory Tables (`Events`, `Attendees`, `Orders`, `Contacts`, `Tenants`) | 🔄 **Card-list view** | 🔄 Card-list | 🔄 Reduced cols + scroll | ✅ Full table | ✅ Full table | ✅ Fluid `100%` | Zero crushed `<60px` columns; PII mask (`m•••@`) identical on cards & rows; Bulk Action Bar respects safe-area bottom inset. |
| **`RT-TBL-02`** | Spreadsheet / Ledger Grids (`SCR-FRM-08`, `SCR-FIN-03`, `SCR-SET-08`) | 🔄 H-scroll + pinned col | 🔄 Same | 🔄 H-scroll + pinned col | ✅ Full grid | ✅ Full grid | ✅ Fluid `100%` | Opaque pinned left ID col (zero bleed-through); `tabular-nums` right-aligned; cursor pagination fixed *outside* scroll box; `aria-rowcount` set when virtualized. |

### 3.4 Event Management (`SCR-EVT-01..16`)

| Test ID | Screen / Surface (`DOC-016`) | `320` / `390` | `480` / `640` | `768` | `1024` | `1280` | `1440` / `1920` | Specific Verification Assertions |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`RT-EVT-01`** | Sticky Event Context Header & Tabs | 🔄 1 CTA + `⋮`, scroll tabs | 🔄 Scroll tabs | 🔄 `More ▾` overflow | ✅ All primary tabs | ✅ Full | ✅ Full | Tab strip stays strictly **1 row**; active tab scrolls into view automatically on route load. |
| **`RT-EVT-02`** | Agenda & Sessions (`SCR-EVT-05`) | 🔄 Day tabs + list | 🔄 Vertical list | 🔄 List + edit drawer | ✅ Multi-track / Timeline | ✅ Full timeline | ✅ Fluid | Session create/edit sheet full-screen `<768px`; non-drag `Move / Reschedule` controls work via touch & keyboard. |
| **`RT-EVT-03`** | Tickets, Waitlist & Promos (`SCR-EVT-07..08`) | 🔄 Tier cards | 🔄 1–2 col cards | 🔄 2-col / compact tbl | ✅ Full | ✅ Full | ✅ Full | Sold/Held/Cap meter legible at `320px`; integer minor-unit prices never wrap mid-currency (`whitespace-nowrap`). |
| **`RT-EVT-04`** | Attendee 360° Drawer (`SCR-EVT-13`) | 🔄 Full-screen `100dvh` | 🔄 Full-screen | 🔄 `520px` overlay | ✅ `520px` right | ✅ `560px` right | ✅ `640px` right | Tabs (`Profile · Order · Answers · Check-Ins · Emails`) scroll single line; Transfer/Refund confirm bottom-sheets `<640px`. |
| **`RT-EVT-05`** | Event Site Studio & Badge Designer (`SCR-EVT-11`, `14`) | 📖 Read/preview + banner | 📖 Light edits | 🔄 Touch canvas + drawers | 🔄 Collapsed catalog | ✅ Full 3-pane | ✅ Expanded 3-pane | Honest mobile banner for freeform badge mm-canvas; numeric X/Y/W/H inputs work keyboard-only. |

### 3.5 Complex Editors — Form Studio & Workflow DAG Studio (`SCR-FRM-*`, `SCR-WFL-*`)

| Test ID | Screen / Surface (`DOC-016`) | `320` / `390` | `480` / `640` | `768` | `1024` | `1280` | `1440` / `1920` | Specific Verification Assertions |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`RT-FRM-01`** | Form Studio — Build Canvas (`SCR-FRM-02`) | 📖 **Ordered Field List** | 📖 Ordered list | 🔄 Canvas + 2 drawers | 🔄 Coll. catalog + Insp | ✅ **Full 3-pane** | ✅ Expanded 3-pane | Zero desktop drag requirement on `<768px`! `Up/Down` + `+ Add` sheet work; `Alt+↑/↓` & `@dnd-kit` keyboard move work `≥768px`; Canvas `≥640px` wide @ `1024px`. |
| **`RT-FRM-02`** | Form Studio — Logic & Math (`SCR-FRM-03`) | 🔄 Rule List view only | 🔄 Rule List view | 🔄 Rule List / Graph tab | ✅ Split view | ✅ Full split | ✅ Fluid | Graph view shows desktop-preferred cue `<768px`; formula chips wrap neatly w/o overflow; Kahn cycle alerts focus offending rule. |
| **`RT-FRM-03`** | Form Studio — Design & Preview (`SCR-FRM-04..05`) | 🔄 Stacked controls | 🔄 Stacked | 🔄 Drawer + Preview | ✅ Full | ✅ Full | ✅ Full | Live WCAG contrast warning legible in both Light/Dark; Preview viewport switcher (`1280/768/390`) scales cleanly w/o clipping. |
| **`RT-WFL-01`** | Workflow DAG Studio (`SCR-WFL-02`) | 📖 **Linear Step Outline** | 📖 Linear Outline | 🔄 Touch pan/pinch canvas | 🔄 Coll. catalog + Insp | ✅ **Full 3-pane + Map** | ✅ Fluid + Map | `touch-action: none` strictly on DAG box; 2-finger pinch + `+ / − / Fit` buttons work; mid-edge `+ Insert Step` `≥44px` hitbox; Tab escapes canvas cleanly! |
| **`RT-WFL-02`** | Runs, Replay & DLQ (`SCR-WFL-03..04`) | 🔄 Step timeline list | 🔄 Timeline list | 🔄 List + sheet diff | ✅ Split trace | ✅ Canvas replay + JSON | ✅ Fluid | JSON payloads scroll *inside* code pane; `Edit & Replay` full-screen sheet `<768px`. |

### 3.6 AI Workspace, Analytics, Billing, Settings & Modals

| Test ID | Screen / Surface (`DOC-016`) | `320` / `390` | `480` / `640` | `768` | `1024` | `1280` | `1440` / `1920` | Specific Verification Assertions |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`RT-AI-01`** | AI Hub & `⌘J` Sidecar (`SCR-AI-01..02`) | 🔄 Full-screen `100dvh` | 🔄 Full-screen | 🔄 `440px` overlay | ✅ `440px` sidecar | ✅ Dock/overlay | ✅ Dock `440px` | Composer stays pinned cleanly above mobile keyboard; `Apply as Draft` diff card scrolls internally w/ zero clipping; budget meter subtle. |
| **`RT-ANL-01`** | Analytics & Charts (`SCR-ANL-01..03`) | 🔄 Filter sheet + tap tips | 🔄 Same | 🔄 2-col charts | ✅ Full filter bar | ✅ Full grid | ✅ Capped `1440px` | `View as Data Table` toggle visible & functional at ALL widths; X-axis ticks thinned `<640px`; heatmap pans horizontally w/ pinned labels. |
| **`RT-BIL-01`** | Billing Plans, Quotas & Proration (`SCR-BIL-01..03`) | 🔄 1-col plans | 🔄 1–2 col | 🔄 2-col plans | ✅ 2–4 col plans | ✅ 4-col plans | ✅ Capped `1440px` | Proration drawer becomes full-screen `<768px`; `ERR-102` trim list readable w/ tabular counts. |
| **`RT-SET-01`** | Roles Matrix & SSO (`SCR-SET-05..06`) | 🔄 Role list → perm sheet | 🔄 Same | 🔄 Tabs/drawers | ✅ 2-col layout | ✅ 2-col layout | ✅ Capped `1440px` | Permission toggles `≥44px` row tap area mobile; locked anti-escalation toggles carry tooltip/text. |
| **`RT-OVL-01`** | `Dialog` / `DestructiveSlugDialog` / `Toast` | 🔄 Bottom sheet (`92dvh`) | 🔄 Sheet / `sm` modal | ✅ Centered modal | ✅ Centered | ✅ Centered | ✅ Centered | Toasts top-center `<768px`, bottom-right `≥768px`; max 3 stacked; `Enter` never confirms destructive action. |

### 3.7 Mobile PWAs (`SRF-PWA-ATT` & `SRF-PWA-STF`), Developer Portal & Super Admin

| Test ID | Screen / Surface (`DOC-016`) | `320` / `390` | `480` / `640` | `768` | `1024` | `1280` | `1440` / `1920` | Specific Verification Assertions |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`RT-MAT-01`** | Attendee PWA (`SCR-MAT-01..05`) | ✅ **Primary target** | ✅ Full | ✅ Centered shell | — Bounded `480px` | — Bounded | — Bounded | 5-tab `56px` bottom bar + safe-area; swipe QR passes w/o hijacking OS back edge; offline badge legible. |
| **`RT-MST-01`** | Staff Check-In Scanner HUD (`SCR-MST-01..04`) | ✅ **Primary target** | ✅ Landscape split | ✅ **Desk Tablet HUD** | ✅ Landscape kiosk | — Preview | — Preview | `64px` 4-tab bar; `venue-hud` locked dark; GREEN/AMBER/RED verdict fills screen (`≤50ms` offline); Lookup works w/o camera! |
| **`RT-DEV-01`** | Developer Portal (`SCR-DEV-01..05`) | 🔄 Single col + drawer | 🔄 Same | 🔄 Docs + sheet Try-It | ✅ 2-pane | ✅ 3-pane OpenAPI | ✅ Fluid code pane | Code blocks scroll internally (zero page overflow!); `Sandbox / Live` badge persistent at all widths. |
| **`RT-ADM-01`** | Super Admin Console (`SRF-ADM`) | 📖 Warning banner + triage | 📖 Warning + triage | 📖 Tablet warning | ✅ Full `60px` rail | ✅ Full `236px` rail | ✅ Fluid `100%` | Non-dismissible `<1024px` warning before destructive tenant actions; crimson Impersonation Guard bar sticky & non-truncating ticket `#`. |

---

## 4. Playwright CI Viewport Matrix Configuration Reference *(For `P019` / `P158`)*

*Documentation blueprint only — not added to repo yet.*

| Playwright Project Name | Viewport | `hasTouch` | `isMobile` | Color Schemes Tested | Mandatory Tags |
| :--- | :---: | :---: | :---: | :--- | :--- |
| `mobile-reflow-320` | `320 × 568` | `true` | `true` | `light` | `@reflow @p0` |
| `mobile-chromium-390` | `390 × 844` | `true` | `true` | `light`, `dark` | `@responsive @a11y @pwa` |
| `mobile-safari-390` | `390 × 844` | `true` | `true` | `light` | `@responsive @ios-zoom` |
| `tablet-ipad-768` | `768 × 1024` | `true` | `true` | `light`, `dark` | `@responsive @studios @checkin` |
| `laptop-1024` | `1024 × 768` | `false` | `false` | `light` | `@responsive @rail` |
| `desktop-1280` | `1280 × 800` | `false` | `false` | `light`, `dark` | `@responsive @studios @a11y` |
| `desktop-1440` | `1440 × 900` | `false` | `false` | `light`, `dark`, `rtl` | `@responsive @visual @a11y` |
| `desktop-wide-1920` | `1920 × 1080` | `false` | `false` | `light` | `@containment` |

*(Plus specialized context flags in `P158`: `reducedMotion: 'reduce'`, `forcedColors: 'active'`, `offline: true` for `SRF-PWA-STF`.)*

---

## 5. Responsive Defect Severity Classification

| Severity | Definition | Release Gate | Examples |
| :---: | :--- | :---: | :--- |
| **Sev-1 (Blocker)** | Core task impossible, data obscured, payment/check-in blocked, horizontal page overflow hiding CTA on `VP-XS`/`VP-MB` | **Blocks Release** | Checkout Pay button hidden behind keyboard; QR clipped; `>100%` page overflow on Form Renderer; `venue-hud` verdict unreadable. |
| **Sev-2 (Major)** | Degraded layout forcing painful zoom/pan, crushed table cols, touch target `<44px` on critical mobile action, missing fallback banner | **Blocks GA / Fix Next Sprint** | Directory table un-carded @ `390px`; Form Studio dragging broken on tablet; sticky chrome `>15%` viewport height on mobile. |
| **Sev-3 (Minor)** | Cosmetic spacing drift, awkward truncation on rare long org name, suboptimal empty whitespace at `1920px` | Backlog | Minor chart X-axis crowding @ `320px` (table toggle intact); `2–4px` padding asymmetry. |
