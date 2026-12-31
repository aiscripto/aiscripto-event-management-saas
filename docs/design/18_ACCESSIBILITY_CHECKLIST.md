# PROMPT 018 — WCAG 2.2 Level AA Accessibility Checklist

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-018-ACCESSIBILITY-CHECKLIST` |
| **Prompt Number** | `PROMPT 018` *(Companion to [`18_RESPONSIVE_UX_AND_ACCESSIBILITY.md`](./18_RESPONSIVE_UX_AND_ACCESSIBILITY.md))* |
| **Phase** | Phase 04 — UI/UX (Batch 02: Prompts 011–020) |
| **Document Version** | `1.0.0` (Testable Engineering & QA Sign-Off Checklist) |
| **Date** | `2026-12-30` |
| **Target Standard** | **WCAG 2.2 Level AA** *(Principles 1–4: Perceivable, Operable, Understandable, Robust)* |
| **Verification Basis** | `Auto` = ESLint/axe-core/Vitest/Token CI · `KB` = Keyboard-Only · `SR` = Screen Reader (VO/NVDA/TalkBack/JAWS) · `Manual` = Human Expert Visual/UX |
| **Compliance Status** | **TARGET SPECIFICATION — `0` screens audited/implemented yet (Evidence collected in `P158` & `P167`)** |

> **Status Key**: `[ ]` Not yet implemented/verified · `[~]` Partial / Exception noted · `[x]` Verified w/ archived evidence (`SCR-ADM-10`) · `N/A` Not applicable to surface.

---

## Principle 1 — Perceivable

| Check ID | WCAG 2.2 Criterion | Level | Testable Engineering Requirement | Test Method | Applies To | Status |
| :--- | :--- | :---: | :--- | :---: | :--- | :---: |
| **`AC-P-01`** | `1.1.1` Non-text Content | A | Decorative icons/graphics use `aria-hidden="true"` / `alt=""`. Meaningful images (event hero, speaker photos) have contextual `alt`. QR code SVG carries `role="img"` + `aria-label` w/ plain-text order code beneath. | `Auto` + `SR` | All Surfaces | `[ ]` |
| **`AC-P-02`** | `1.2.1–1.2.5` Time-Based Media | A/AA | Any organizer/marketing video with speech provides captions (`<track kind="captions">`) and audio transcript; zero auto-playing unmuted audio. | `Manual` | `SRF-PUB`, Help | `[ ]` |
| **`AC-P-03`** | `1.3.1` Info and Relationships | A | Exactly one `<h1>` per view; logical `h1→h2→h3` outline. Landmarks (`header`, `nav`, `main`, `aside`, `footer`) labeled uniquely. Groups use `<fieldset>`/`<legend>`; tables use `<caption>`, `<thead>`, `<th scope="col/row">`. | `Auto` + `SR` | All Surfaces | `[ ]` |
| **`AC-P-04`** | `1.3.2` Meaningful Sequence | A | DOM order matches visual reading order across `LTR` & `RTL` (`CSS logical properties` only — no CSS `order` scrambling focus!). | `KB` + `SR` | All Surfaces | `[ ]` |
| **`AC-P-05`** | `1.3.3` Sensory Characteristics | A | Instructions never rely solely on shape, size, or position (e.g., never *"Click the blue button on the right"* — say *"Click Publish Event"*). | `Manual` | All Copy & AI | `[ ]` |
| **`AC-P-06`** | `1.3.4` Orientation | AA | No surface locks portrait or landscape arbitrarily; Staff Check-In HUD & Attendee Wallet work cleanly in both orientations. | `Manual` | All Surfaces | `[ ]` |
| **`AC-P-07`** | `1.3.5` Identify Input Purpose | AA | Standard personal fields include valid HTML `autocomplete` (`email`, `given-name`, `family-name`, `tel`, `organization`, `postal-code`, `one-time-code`). | `Auto` + `Manual` | Forms, Auth, Checkout | `[ ]` |
| **`AC-P-08`** | `1.4.1` Use of Color | A | Status badges, Check-In verdicts (`GREEN`/`AMBER`/`RED`), form errors, required markers, workflow cycles, and `>3`-series charts pair color with **text, icon, dash, or shape**. | `Manual` *(Grayscale)* | All Surfaces | `[ ]` |
| **`AC-P-09`** | `1.4.3` Contrast (Minimum) | AA | Normal text **`≥4.5:1`**, large text (`≥24px` or `≥18.67px` bold) **`≥3.0:1`** across `light`, `dark`, `venue-hud`, `control-plane`, AND tenant `BrandKitScope` + image overlay scrims. | `Auto` (Token CI + axe) | All Surfaces | `[ ]` |
| **`AC-P-10`** | `1.4.4` Resize Text | AA | Text scales cleanly to **`200%`** browser font zoom with zero clipped words, overlapping labels, or lost functionality. | `Manual` | All Surfaces | `[ ]` |
| **`AC-P-11`** | `1.4.10` Reflow | AA | Zero 2D horizontal page scrolling at **`320px` CSS width** (`400%` zoom @ `1280px`). Exceptions strictly limited to spreadsheet/ledger data grids, code blocks, and DAG canvas (`DOC-018` §1.2). | `Auto` (`VP-XS`) + `Manual` | All Surfaces | `[ ]` |
| **`AC-P-12`** | `1.4.11` Non-text Contrast | AA | Input borders, unchecked checks/radios, switch tracks, focus rings, icon buttons, and chart bars/lines meet **`≥3.0:1`** against adjacent surface colors. | `Auto` + `Manual` | All Surfaces | `[ ]` |
| **`AC-P-13`** | `1.4.12` Text Spacing | AA | No clipped/overlapping UI when user overrides: line-height `1.5×`, paragraph spacing `2×`, letter-spacing `0.12em`, word-spacing `0.16em`. | `Manual` (Bookmarklet) | `SRF-PUB`, `SRF-ORG` | `[ ]` |
| **`AC-P-14`** | `1.4.13` Content on Hover or Focus | AA | Tooltips & hover menus are **dismissable** (`Esc`), **hoverable** (pointer can move onto tooltip), and **persistent** until dismissed/blur. Never hide critical actions on hover only! | `KB` + `Manual` | `Tooltip`, Popovers, Studios | `[ ]` |
| **`AC-P-15`** | *Platform Extension: PII Masking* | AA+ | Masked PII (`m•••@ex••••.com`) wraps bullet glyphs in `aria-hidden="true"` with `sr-only` text (`"Email masked by role policy"`). | `SR` | Tables, Drawers, Analytics | `[ ]` |
| **`AC-P-16`** | *Platform Extension: Charts Parity* | AA+ | Every `AnalyticsWidget` exposes descriptive `<figure>` summary, colorblind-safe palette + dashes, and keyboard-accessible **`View as Data Table`** toggle + CSV export. | `KB` + `SR` | Dashboards, Analytics | `[ ]` |

---

## Principle 2 — Operable

| Check ID | WCAG 2.2 Criterion | Level | Testable Engineering Requirement | Test Method | Applies To | Status |
| :--- | :--- | :---: | :--- | :---: | :--- | :---: |
| **`AC-O-01`** | `2.1.1` Keyboard | A | 100% of core journeys (Login, MFA, Switch Org, Checkout, Form Studio, Workflow Studio, Check-In Lookup, `DataTable` sort/select, Approvals, Billing) work completely without mouse/touch. | `KB` + Playwright | All Surfaces | `[ ]` |
| **`AC-O-02`** | `2.1.2` No Keyboard Trap | A | Focus moves freely into & out of Modals, Drawers, React Flow canvas, Tiptap rich text (`Esc` exit hint), and embedded payment iframes. | `KB` | Studios, Overlays, Checkout | `[ ]` |
| **`AC-O-03`** | `2.1.4` Character Key Shortcuts | A | Single-key shortcuts (`/`, `F`, `C`, `L`, `[`, `]`) are **disabled** while typing in inputs/`contenteditable`, and can be turned off in `Account → Accessibility`. | `Auto` + `KB` | `SRF-ORG`, Studios | `[ ]` |
| **`AC-O-04`** | `2.2.1` Timing Adjustable | A | Checkout `15:00` hold timer and session idle timeout warn clearly (`2:00` remaining) and offer Extend/Re-select option without silent data loss (note atomic inventory exception documented for expired holds). | `Manual` + `SR` | Checkout, Auth | `[ ]` |
| **`AC-O-05`** | `2.2.2` Pause, Stop, Hide | A | Zero auto-playing carousels or moving banners >5s without visible Pause control. Skeletons & animations pause cleanly under reduced motion. | `Manual` | `SRF-PUB`, `SRF-ORG` | `[ ]` |
| **`AC-O-06`** | `2.3.1` Three Flashes or Below | A | Zero flashing/strobing UI exceeding 3 flashes/sec (incl. Check-In verdict transitions & Live Poll animations). | `Manual` | All Surfaces | `[ ]` |
| **`AC-O-07`** | `2.4.1` Bypass Blocks | A | First tab stop on every page is **`"Skip to main content"`** (plus `"Skip to canvas toolbar"` in Studios), visibly revealed on `:focus-visible`. | `Auto` + `KB` | All Surfaces | `[ ]` |
| **`AC-O-08`** | `2.4.2` Page Titled | A | Every route updates `<title>` uniquely & descriptively (`<Screen> · <Entity> · <Brand>`). | `Auto` | All Surfaces | `[ ]` |
| **`AC-O-09`** | `2.4.3` Focus Order | A | Focus follows logical reading sequence; `tabindex > 0` banned. Opening Dialog/Drawer traps focus + marks background `inert`; closing restores focus to trigger. | `KB` + `SR` | All Surfaces, Modals | `[ ]` |
| **`AC-O-10`** | `2.4.4` Link Purpose (In Context) | A | Link/button labels are unique & descriptive (`"Edit Early Bird ticket"`, never 10 identical `"Edit"`/`"Click here"` links without row context). | `Auto` + `SR` | All Surfaces | `[ ]` |
| **`AC-O-11`** | `2.4.5` Multiple Ways | AA | `SRF-ORG` provides Rail Nav, Breadcrumbs, **`⌘K` Command Palette**, and Search; `SRF-PUB` provides Header, Footer & search/sitemap. | `Manual` | `SRF-ORG`, `SRF-PUB` | `[ ]` |
| **`AC-O-12`** | `2.4.6` Headings and Labels | AA | Form labels, section headings, and tab names clearly describe purpose and stay unique per scope. | `Manual` | All Surfaces | `[ ]` |
| **`AC-O-13`** | `2.4.7` Focus Visible | AA | Universal `2px` `--ds-border-focus` ring + `2px` offset (`≥6.7:1` contrast) visible on every interactive element (`outline: none` banned w/o replacement). Works in Windows Forced Colors! | `KB` + `Manual` | All Surfaces | `[ ]` |
| **`AC-O-14`** | **`2.4.11` Focus Not Obscured (Min)** *(New 2.2!)* | AA | Focused elements are **never** completely hidden behind sticky Top Context Bars, Lifecycle Banners, Bottom Tab Bars, or floating Bulk Action Bars (`scroll-padding-*` set globally!). | `KB` + Playwright | All Surfaces | `[ ]` |
| **`AC-O-15`** | `2.5.1` Pointer Gestures | A | Pinch-zoom and canvas pan offer single-tap buttons (`+`, `−`, `Fit View`); zero multipoint-only gestures. | `Manual` (Touch) | Studios, Maps, PDF | `[ ]` |
| **`AC-O-16`** | `2.5.2` Pointer Cancellation | A | Destructive & commit buttons trigger on `click`/`pointerup` (abortable by sliding pointer away); never `mousedown`/`touchstart`! | `Manual` | All Buttons, `STF` | `[ ]` |
| **`AC-O-17`** | `2.5.3` Label in Name | A | Visible text label is contained inside the element's accessible name (`aria-label`) for voice-control users (e.g., Dragon/Voice Control). | `Auto` + `Manual` | All Controls | `[ ]` |
| **`AC-O-18`** | `2.5.4` Motion Actuation | A | Zero shake/tilt-only triggers (e.g., shake-to-undo never sole Undo path). | `Manual` | Mobile PWAs | `[ ]` |
| **`AC-O-19`** | **`2.5.7` Dragging Movements** *(New 2.2!)* | AA | Every drag-and-drop operation has a **single-pointer / keyboard alternative**: Form (`+ Add`, `/`, `Move Up/Down`, `Alt+↑/↓`), Workflow (`+ Insert Step`, `Connect To…`, `Auto-Layout`), Agenda/Kanban (`Move`). | `KB` + Touch | Form, Site, Workflow, Agenda | `[ ]` |
| **`AC-O-20`** | **`2.5.8` Target Size (Minimum)** *(New 2.2!)* | AA | Exceeds `24×24px` AA floor: **`≥44×44px`** hit areas on touch (`<768px`, `SRF-PWA-*`); `≥32px` compact toolbar (`40px` default) + `≥8px` gap on desktop. | `Auto` + `Manual` | All Surfaces | `[ ]` |
| **`AC-O-21`** | *Platform Extension: Reduced Motion* | AA+ | `prefers-reduced-motion: reduce` converts slides to `≤80ms` fades, stops skeleton shimmer, pauses replay dash animation (`MotionConfig reducedMotion="user"`). | `Manual` + Playwright | All Surfaces | `[ ]` |

---

## Principle 3 — Understandable

| Check ID | WCAG 2.2 Criterion | Level | Testable Engineering Requirement | Test Method | Applies To | Status |
| :--- | :--- | :---: | :--- | :---: | :--- | :---: |
| **`AC-U-01`** | `3.1.1` / `3.1.2` Language of Page & Parts | A/AA | Accurate `<html lang="en" dir="ltr|rtl">`; user/event locale updates `lang` dynamically; mixed-language speaker names/bios tag `lang` where authored. | `Auto` | All Surfaces | `[ ]` |
| **`AC-U-02`** | `3.2.1` / `3.2.2` On Focus / On Input | A | Focusing inputs or selecting dropdown options never triggers unexpected page navigation or unannounced form submit (explicit button or announced auto-filter w/ live count). | `KB` + `Manual` | Forms, Filters, `Select` | `[ ]` |
| **`AC-U-03`** | `3.2.3` / `3.2.4` Consistent Nav & ID | AA | `TopContextBar`, `DomainRail`, `Breadcrumb`, and Studio bar preserve exact position & icon meanings across all modules (`DOC-016` §8, `DOC-017`). | `Manual` | `SRF-ORG`, Studios | `[ ]` |
| **`AC-U-04`** | `3.2.6` Consistent Help *(New 2.2!)* | A | Support / Documentation / Help trigger stays in the same consistent location (User Menu / Footer / `SRF-PWA-ATT` `Support` tab). | `Manual` | All Surfaces | `[ ]` |
| **`AC-U-05`** | `3.3.1` Error Identification | A | Inline text error + `AlertCircle` icon + `aria-invalid="true"` + `aria-describedby` identify exact invalid field (never native disappearing tooltips!). Summary banner (`role="alert"`) on `>4` field forms. | `Auto` + `SR` | Forms, Auth, Checkout | `[ ]` |
| **`AC-U-06`** | `3.3.2` Labels or Instructions | A | Visible `<label htmlFor>` on every control (never placeholder-only!), explicit format hints (`YYYY-MM-DD`, currency ISO, password rules, `(required)`). | `Auto` + `Manual` | All Forms | `[ ]` |
| **`AC-U-07`** | `3.3.3` Error Suggestion | AA | Validation and RFC 7807 errors provide concrete correction guidance (e.g., *"End date must follow start date"* + copyable `correlationId` for `5xx`). | `Manual` | All Forms, API UI | `[ ]` |
| **`AC-U-08`** | `3.3.4` Error Prevention (Legal/Financial) | AA | Paid checkout shows full Review Summary pre-charge; Cancel Event shows refund impact counts; Delete Org uses `DestructiveSlugDialog` (type slug + non-default `Enter`). | `Manual` | Checkout, Finance, Danger | `[ ]` |
| **`AC-U-09`** | **`3.3.7` Redundant Entry** *(New 2.2!)* | A | Multi-step checkout auto-offers *"Same as Buyer"* copy toggle for Attendee 1 / Billing info; auto-populates known logged-in user profile fields. | `Manual` | Checkout, Wizards | `[ ]` |
| **`AC-U-10`** | **`3.3.8` Accessible Authentication (Min)** *(New 2.2!)* | AA | **Zero** cognitive-function puzzles (no distorted-text/image-grid CAPTCHAs — Turnstile passive mode!), **paste never blocked** on password/MFA fields, WebAuthn Passkeys & Magic Links supported. | `Manual` + `Auto` | `SRF-AUTH`, `SRF-PUB` | `[ ]` |

---

## Principle 4 — Robust

| Check ID | WCAG 2.2 Criterion | Level | Testable Engineering Requirement | Test Method | Applies To | Status |
| :--- | :--- | :---: | :--- | :---: | :--- | :---: |
| **`AC-R-01`** | `4.1.2` Name, Role, Value | A | Custom controls built on Radix UI emit valid ARIA roles/states (`aria-expanded`, `aria-selected`, `aria-checked`, `aria-sort`, `aria-busy`). TypeScript rejects `IconButton` without `aria-label`. | `Auto` (`axe` + TS) | All `@repo/ui` | `[ ]` |
| **`AC-R-02`** | `4.1.3` Status Messages | AA | Autosave, route navigation, filter counts, toast confirmations, AI completion, and drag reorders use `aria-live="polite"`; payment/hold/scan errors use `aria-live="assertive"`. **Zero timer/token spam!** | `SR` | All Surfaces | `[ ]` |
| **`AC-R-03`** | *Table Virtualization Robustness* | AA+ | Virtualized `DataTable` sets accurate `aria-rowcount` & `aria-rowindex` so SRs announce true dataset size, not just mounted DOM window rows. | `SR` + `Auto` | Submissions, Roster, Ledger | `[ ]` |
| **`AC-R-04`** | *Cross-Assistive-Tech Smoke* | AA | Zero blocking regressions across `VoiceOver/Safari` (macOS + iOS), `NVDA/Edge` (Win11), `TalkBack/Chrome` (Android), and `JAWS/Chrome` (Enterprise P1). | `SR` | Top 10 Core Journeys | `[ ]` |

---

## Documented Exceptions Sign-Off Table *(Mirrors `DOC-018` §5.13)*

| Exception ID | Feature / Screen | Mitigation Provided | Owner | Review Trigger |
| :--- | :--- | :--- | :--- | :--- |
| **`A11Y-EXC-01`** | Badge 300 DPI Designer (`SCR-EVT-14`) | Numeric X/Y/W/H Inspector inputs + keyboard nudging + accessible merge-token list | Event Squad | `P072`, `P158` |
| **`A11Y-EXC-02`** | Tenant-Authored Content & Uploads | Inline WCAG checker (`SCR-FRM-04`), alt-text prompts, accessible organizer statement slot | Forms/Sites Squad | `P052`, `P076` |
| **`A11Y-EXC-03`** | Staff Camera QR Viewfinder (`SCR-MST-01`) | Full-parity keyboard/SR `Lookup` tab (`SCR-MST-02`) + audio/haptic scan verdicts | Mobile PWA Squad | `P128`, `P158` |
| **`A11Y-EXC-04`** | Hosted PSP Payment Iframes | Select VPAT-compliant providers; verify iframe `title` & focus handoff | Payments Squad | `P101`, `P158` |
| **`A11Y-EXC-05`** | Dense Canvas Heatmaps (`ECharts`) | Mandatory `View as Data Table` toggle + CSV export on every widget | Analytics Squad | `P122`, `P158` |

---

## Release Audit Sign-Off Block *(Populated in `P158` / `P167`)*

| Gate | Required Evidence | Reviewer Role | Date | Result |
| :--- | :--- | :--- | :---: | :---: |
| **Phase 05 (`P019–022`)** | ESLint `jsx-a11y`, Storybook `addon-a11y`, `@repo/tokens` contrast CI green | Platform Frontend Lead | — | Pending |
| **Phase 31 (`P158`)** | Playwright + `@axe-core` (`0` Crit/Ser) + Full SR Matrix report archived | QA & A11y Steward | — | Pending |
| **Phase 33 (`P167`)** | Independent Accessibility Audit + VPAT/ACR draft review | External A11y Specialist / Security | — | Pending |
