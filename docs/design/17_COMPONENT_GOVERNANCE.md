# PROMPT 017 — Design System & Component Governance

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-017-COMPONENT-GOVERNANCE` |
| **Prompt Number** | `PROMPT 017` *(Companion to [`17_DESIGN_SYSTEM.md`](./17_DESIGN_SYSTEM.md))* |
| **Phase** | Phase 04 — UI/UX (Batch 02: Prompts 011–020) |
| **Document Version** | `1.0.0` (Operational Governance Specification) |
| **Date** | `2026-12-30` |
| **Scope** | All contributors modifying `@repo/tokens`, `@repo/ui`, Storybook 11, or UI layers across `apps/web-public`, `apps/web-portal`, `apps/web-pwa`, `apps/web-admin` |
| **Implementation Status** | **GOVERNANCE SPECIFICATION ONLY — Zero CI scripts or lint rules added in this turn** |

---

## 1. Component Naming Conventions

Consistent naming eliminates ambiguity across Figma Variables, TypeScript exports, Storybook stories, CSS custom properties, and analytics/QA selectors.

| Artifact | Convention | Valid Example | Prohibited Example |
| :--- | :--- | :--- | :--- |
| **Folder / File** | `kebab-case` | `org-workspace-switcher/org-workspace-switcher.tsx` | `OrgSwitcher.tsx`, `Switcher_v2.tsx` |
| **React Component Export** | `PascalCase`, noun/domain clear | `OrgWorkspaceSwitcher`, `CursorPagination`, `WorkflowNode` | `NewModal`, `CustomCard2`, `MyButton` |
| **Props Interface** | `<ComponentName>Props` | `ButtonProps`, `EventCardProps` | `IButton`, `Props`, `ButtonCfg` |
| **Sub-Path Package Export** | `@repo/ui/<layer>/<component>` | `@repo/ui/core/button`, `@repo/ui/events/ticket-card` | `@repo/ui/src/core/button/button.tsx` |
| **CSS Token** | `--ds-{category}-{role}-{variant}-{state}` | `--ds-primary-solid`, `--ds-status-error-bg` | `--blue-button`, `--mainColor`, `--jot-orange` |
| **Boolean Props** | `is` / `has` / `can` (or native HTML/Radix) | `isLoading`, `hasConditionalLogic`, `canViewUnmaskedPii` | `loadingFlag`, `showErr`, `noBorder` *(avoid negated booleans!)* |
| **Event Handler Props** | `on<PastOrAction>` | `onSelectWorkspace`, `onApplyDraft`, `onOpenChange` | `handleClick`, `cb`, `doSubmit` |
| **Data Attributes** | `data-ds-*` / `data-slot` | `data-surface="venue-hud"`, `data-slot="header"` | `data-comp="btn1"` |
| **Storybook Title** | `<Layer>/<Domain>/<Component>` | `Core/Inputs/DateRangePicker`, `SaaS/AI/AiAssistantPanel` | `Misc/Test/Picker` |
| **Test Selectors** | Semantic role queries first; `data-testid` last | `getByRole('button', { name: 'Publish Event' })` | Brittle CSS class selectors `.bg-blue-700` |

**No Vague Suffixes Rule**: Names containing `New`, `Old`, `V2`, `Temp`, `Final`, `Fixed`, or `Custom` are rejected during code review (use SemVer + deprecation lifecycle instead).

---

## 2. Versioning Strategy

Both `@repo/tokens` and `@repo/ui` use **Semantic Versioning (`MAJOR.MINOR.PATCH`)** managed via **Changesets** inside the `pnpm` monorepo (`P019`):

| Bump Level | Trigger Criteria | Migration Requirement | Release Approval |
| :--- | :--- | :--- | :--- |
| **`PATCH`** (`x.y.Z`) | Bug fix, contrast tweak within AA, internal perf optimization, doc/story fix, keyboard focus fix | Zero consumer changes required | 1 DS Reviewer |
| **`MINOR`** (`x.Y.0`) | New component added, new optional prop/variant, new semantic token, soft-deprecation notice (`@deprecated` JSDoc) | Backwards compatible; release notes announce new capability | DS Lead + A11y check |
| **`MAJOR`** (`X.0.0`) | Removed/renamed prop or component, changed default behavior affecting visual layout or validation, removed deprecated token, dropped Radix/React peer version | **RFC approved + automated codemod (if >5 call sites) + migration guide in `CHANGELOG.md`** | Principal Frontend Architect + Design Systems Lead |

**Monorepo Lockstep Policy**: Feature apps consume workspace packages (`"@repo/ui": "workspace:*"`) during initial buildout; once external SDK/Developer Portal consumers or separate release trains appear, pin exact SemVer tags with automated Renovate updates.

---

## 3. Deprecation Lifecycle Policy

Never delete a shared component, variant, or token in a single surprise PR. Every removal follows a **4-stage, minimum 60-day / 2-minor-release lifecycle**:

| Stage | Timeline | Required Actions | Developer Experience |
| :--- | :--- | :--- | :--- |
| **1. `Active`** | Baseline | Fully supported, documented in Storybook, covered by visual snapshots | Normal usage |
| **2. `Soft-Deprecated`** | Day 0 (`MINOR` release) | Add `@deprecated Use <Replacement> instead` JSDoc; tag Storybook entry `[Deprecated]`; add entry to `DEPRECATIONS.md` w/ migration snippet | IDE strikethrough + Storybook yellow migration banner |
| **3. `Hard-Deprecated`** | Day 30+ (next `MINOR`) | Enable **ESLint warning/error rule** (`no-restricted-imports` / custom `@repo/eslint-plugin-ds`) blocking *new* call sites; run repo usage scan & assign migration PRs to owning squads | CI blocks new usage; existing call sites tracked on dashboard |
| **4. `Removed`** | Day 60+ (`MAJOR` release) | Verify `0` active imports across all apps (`grep` CI gate); delete component/token + update snapshots + record in `CHANGELOG.md` | Clean codebase, zero dead CSS |

**Emergency Security/A11y Exception**: Vulnerabilities (e.g., XSS sanitization bypass or severe WCAG blocker) may bypass the 60-day window with immediate patch/migration across the monorepo.

---

## 4. Design Review & Contribution Process

Every net-new shared component or breaking API change moves through a lightweight **7-stage pipeline**:

```mermaid
flowchart LR
    S1["1. Need Check<br/>(Reuse / Extend /<br/>New RFC)"]
    S2["2. Figma & Spec<br/>(All 10 states,<br/>Light/Dark, Mobile)"]
    S3["3. Design Critique<br/>(SLA: 48h)"]
    S4["4. A11y & Token<br/>Review"]
    S5["5. Implementation PR<br/>(+ Stories & Tests)"]
    S6["6. Visual + Axe<br/>CI Gate"]
    S7["7. Release &<br/>Docs Publish"]

    S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7
```

### 4.1 Stage Entry & Exit Criteria
1. **Need Check**: Author checks `17_COMPONENT_CATALOG.md` and Storybook to verify no existing component covers `≥80%` of the need via composition or a small variant prop.
2. **Design Spec**: Figma draft (or spec sheet) showing **all applicable states**, **Light & Dark**, **390px mobile & 1440px desktop**, RTL check, and exact token bindings (no detached raw hex!).
3. **Design Critique** *(Async Slack/PR or 30m bi-weekly sync; **48h SLA**)*: Evaluates anti-clutter rules (zero-pill metadata, single elevation, focus anchor, non-Jotform originality).
4. **Accessibility & Token Review**: Validates keyboard map, focus trap/restoration, `aria-*` semantics, non-hue state pairing, and contrast ratios (`≥4.5:1` / `≥3:1`).
5. **Implementation PR**: Ships component + TypeScript props + Vitest unit tests + Storybook CSF3 stories (`Default`, `AllVariants`, `AllStates`, `DarkAndSpecialSurfaces`, `Responsive`, `play()` a11y test).
6. **Automated CI Gate**: Zero ESLint/TS errors, zero `axe-core` critical/serious violations, passing Playwright visual diff snapshots, bundle-size delta within budget.
7. **Release & Publish**: Merge triggers Changeset bump, Storybook static docs publish, and announcement summary in `#design-system` changelog channel.

### 4.2 Decision RACI
| Activity | Feature Engineer | Product Designer | Design Systems Lead | A11y Steward | Security Lead |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Feature-local component | **R** | **C** | **I** | **C** | **I** |
| Extend `@repo/ui/core` prop/variant | **R** | **C** | **A** | **C** | **I** |
| New `@repo/tokens` semantic token | **C** | **R** | **A** | **C** | **I** |
| Auth / Switcher / PII Masking / AI Review UI | **R** | **C** | **A** | **C** | **C/A** |
| Breaking `MAJOR` API removal | **C** | **C** | **A** | **I** | **I** |

*(R = Responsible, A = Accountable, C = Consulted, I = Informed)*

---

## 5. Reuse Rules & Anti-Duplication Policy

### 5.1 Promotion Ladder ("Rule of 2 & 3")
* **Used in 1 feature screen**: Keep **feature-local** inside `apps/<app>/src/features/<domain>/components/`. Do **not** prematurely bloat `@repo/ui`.
* **Needed in 2 different features/surfaces**: Open a lightweight reuse check — extract shared headless helper or promote to `@repo/ui/<domain>`.
* **Needed in 3+ places OR across 2+ apps (`web-portal` + `web-public` / `web-pwa`)**: **Mandatory** promotion to `@repo/ui/core`, `shell`, or `data` with full Storybook & visual regression coverage.

### 5.2 Extend vs. Compose vs. Fork
1. **Compose First**: Build `EventFilterToolbar` by composing `FilterBar + SearchInput + Select` instead of adding `isEventMode` boolean soup onto `FilterBar`.
2. **Extend Second**: Add a clean, domain-agnostic variant/slot prop when composition cannot express the behavior (e.g., `trailingAddon` on `Input`).
3. **Never Copy-Paste Fork**: Copying a `@repo/ui` file into `apps/*` to tweak padding/color is **prohibited**. Override via token/composition or fix upstream.

### 5.3 Automated CI Reuse & Guardrail Rules
Configured in Phase 05 (`P019–022`) via ESLint + `dependency-cruiser` + bundle check:

| Rule | Enforcement | What It Catches |
| :--- | :---: | :--- |
| **No Raw Hex / Primitive Color Utility** | ESLint Error | Blocks `#1D4ED8`, `bg-blue-600`, `text-gray-500` in app/component code — mandates semantic tokens (`bg-primary-solid`, `text-fg-muted`) |
| **No Raw Interactive HTML in Apps** | ESLint Warning → Error | Flags raw `<button>`, `<input>`, `<select>`, `<dialog>` inside `apps/web-portal` when `@repo/ui/core` covers it (exemptions allowed via comment reason inside headless wrappers) |
| **Strict Sub-Path Bundle Isolation** | `dependency-cruiser` Error | **Fails build** if `apps/web-public` imports `@repo/ui/forms`, `workflow`, `charts`, `ai`, `billing`, `@xyflow/react`, `@dnd-kit/*`, `recharts`, `echarts`, or `@tiptap/*` |
| **No Unilateral Left Accent Borders** | Lint Regex / PR Check | Flags `border-l-4` / `border-l-2` callout clichés & `animate-pulse` decorative dots |
| **No Raw PAN/CVV Field Names** | Security ESLint Rule | Blocks creating `cardNumber`/`cvv` inputs outside hosted PSP iframe integrations (`NEG-054`) |
| **Logical CSS Properties Only** | Stylelint / ESLint | Flags `ml-*`, `mr-*`, `pl-*`, `pr-*`, `text-left`/`text-right` in `@repo/ui` — enforces `ms-*`/`me-*`/`ps-*`/`pe-*`/`text-start`/`text-end` for RTL safety |
| **No Token Drift** | CI Shell Check | `pnpm --filter @repo/tokens build && git diff --exit-code packages/tokens/dist` |

### 5.4 Bundle-Size Budgets (Enforced in CI)
| App / Sub-Path | Max Gzip JS Budget |
| :--- | :---: |
| **`@repo/ui/core`** (all 26 primitives combined) | `≤ 45 KB` gzip |
| **`apps/web-public` Initial Route JS** (Microsite / Form Renderer) | `≤ 130 KB` gzip (`PERF-01` / `PERF-02`) |
| **`apps/web-pwa` Check-In Shell** | `≤ 160 KB` gzip (fast venue boot) |
| **Studio Lazy Chunks** (`FormCanvas`, `WorkflowNode`, `ECharts`) | Loaded **on-demand** via `next/dynamic` only on studio/BI routes |

---

## 6. Visual Regression Testing & Quality Gates

Aligned with `DOC-013` (`Playwright 1.65.x` + `@axe-core/playwright 4.14.x` + `Storybook 11.1.x`). Primary recommended mode is **Playwright Snapshot Testing in GitHub Actions** (`$0` SaaS cost — see `UDD-05`, swap-ready for Chromatic).

### 6.1 Snapshot Matrix Strategy
Running every story × every viewport × every theme causes slow CI bloat. We run a **targeted high-signal matrix**:

| Tier | Trigger | Matrix Coverage | Estimated Runtime |
| :--- | :--- | :--- | :---: |
| **PR Fast Check** *(All PRs touching `packages/ui` or `packages/tokens`)* | Every PR | Key stories (`AllStates`, `AllVariants`) × **`Light` & `Dark`** × **`1440px` & `390px`** + **`venue-hud`** (PWA comps) + **`control-plane`** (Admin comps) | `~2–4 min` |
| **Full Nightly Sweep** | Nightly + Release Branches | All `42` components × `Light/Dark` × `390px / 768px / 1440px` + `RTL` spot-check + `Compact` density | `~8–12 min` |

### 6.2 Flake Prevention & Determinism Rules
* **Frozen Time & Data**: All stories use fixed deterministic timestamps (`2027-10-14T13:00:00Z`) and fixed seeded fixture data — zero `Math.random()` or `Date.now()`.
* **Disabled CSS Motion**: Playwright test config runs with `animations: 'disabled'` and `reducedMotion: 'reduce'` during screenshot capture.
* **Webfont Pre-Load**: Wait for `await document.fonts.ready` before asserting pixel diff.
* **Pixel Diff Threshold**: `maxDiffPixelRatio: 0.005` (`0.5%` tolerance) to absorb minor cross-OS anti-aliasing while catching real layout/color/border regressions.
* **Linux Reference Container**: Generate and compare baseline PNGs strictly inside pinned Playwright Docker image (`mcr.microsoft.com/playwright:v1.65.x-jammy`) so macOS vs. Linux font rendering never creates false positives.

### 6.3 Automated Accessibility Gate (`@axe-core/playwright`)
* **Zero Tolerance**: Any **`critical`** or **`serious`** WCAG 2.2 AA violation (contrast, missing label, broken ARIA parent/child, duplicate ID, missing focusable role) **fails the PR merge**.
* **`moderate` / `minor`**: Tracked as PR annotations requiring either fix or logged exception ticket with target resolution sprint.

### 6.4 Baseline Approval Workflow
1. When a PR intentionally alters UI visuals, CI attaches side-by-side **Expected / Actual / Diff** PNG artifacts.
2. **Product Designer** (or DS Steward) inspects diffs and confirms intentionality (checking Light **and** Dark, desktop **and** mobile).
3. Author runs `pnpm test:visual:update` inside the pinned Docker container and commits updated snapshots — never blindly approve failing diffs to turn CI green!

---

## 7. Governance Review & Audit Cadence

| Cadence | Audit Activity | Owner | Deliverable |
| :--- | :--- | :--- | :--- |
| **Every PR** | Token, Lint, A11y (`axe`), Bundle Budget, Visual Diffs | Automated CI + Reviewers | Green merge checks |
| **Monthly** | Deprecation tracker scan & reuse-duplication sweep | Design Systems Lead | Updated `DEPRECATIONS.md` |
| **Quarterly** | Full WCAG 2.2 AA manual keyboard & screen-reader audit (VoiceOver/NVDA on top 10 user journeys) + Figma ↔ `@repo/tokens` drift check | A11y Steward + DS Lead | Audit report feeding `P158` |
| **Annually** | Typography, brand relevance & major Radix/Tailwind/Storybook upgrade review | Principal UI Designer + Frontend Architect | Roadmap RFC |

---

## 8. Pull Request Checklist (`@repo/ui` & UI Features)

Copy into `.github/pull_request_template.md` during Phase 05 (`P022`):

- [ ] Uses `@repo/tokens` semantic utilities only (zero raw hex codes or primitive color classes).
- [ ] Verified in **both Light and Dark modes** (plus `venue-hud` / `control-plane` if surface-scoped).
- [ ] Zero static metadata wrapped in pill badges (unboxed text with `·` separators).
- [ ] Single-elevation depth (no nested cards-within-cards; no thick left accent stripes).
- [ ] All numeric metrics, prices, IDs & timers use `tabular-nums` / `font-mono`.
- [ ] States implemented: Default, Hover, `focus-visible`, Active, Disabled, Loading (skeleton `Δ≤2px`), Error (`ERR-###`), Empty (First-Run + Filtered).
- [ ] Logical CSS properties used (`ms`/`me`/`ps`/`pe`/`text-start`/`text-end`) for RTL parity.
- [ ] Keyboard operable + `@axe-core/playwright` passes with **0 critical/serious** issues.
- [ ] Mobile (`390px`) touch targets `≥44px` and sticky bars `≤15%` viewport height.
- [ ] `apps/web-public` bundle isolation check passed (no heavy studio deps leaked).
- [ ] Storybook stories & visual snapshots updated and reviewed.
