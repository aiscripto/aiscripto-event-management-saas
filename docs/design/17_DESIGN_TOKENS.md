# PROMPT 017 — Complete Design Tokens Specification

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-017-DESIGN-TOKENS` |
| **Prompt Number** | `PROMPT 017` *(Companion to [`17_DESIGN_SYSTEM.md`](./17_DESIGN_SYSTEM.md))* |
| **Phase** | Phase 04 — UI/UX (Batch 02: Prompts 011–020) |
| **Document Version** | `1.0.0` (Machine-Ready Token Specification — Proposed Palette Pending `UDD-01`–`UDD-04`) |
| **Date** | `2026-12-30` |
| **Token Namespace** | `--ds-*` (neutral, brand-agnostic prefix inside `@repo/tokens`) |
| **Format Standard** | **W3C Design Tokens Community Group (DTCG)** JSON → Style Dictionary v4 → **Tailwind CSS 4.3 `@theme inline`** + TypeScript Constants |
| **Implementation Status** | **SPECIFICATION ONLY — Zero CSS/JSON source files generated in repo** |

---

## 1. Token Taxonomy & Naming Grammar

```text
--ds-{category}-{role}-{variant}-{state}
```

| Tier | Example | Who Uses It | Editable by Theme? |
| :--- | :--- | :--- | :---: |
| **Tier 1 — Primitive** | `--ds-ref-cobalt-700`, `--ds-ref-slate-900` | **Only** `@repo/tokens` semantic mappings | No |
| **Tier 2 — Semantic** | `--ds-bg-canvas`, `--ds-text-primary`, `--ds-primary-solid` | All `@repo/ui` components & apps via Tailwind utilities | **Yes** (`light`, `dark`, `venue-hud`, `control-plane`) |
| **Tier 3 — Component** | `--ds-btn-height-md`, `--ds-table-row-h`, `--ds-rail-width` | Specialized layouts, studios & data densities | Optional (`density`, `BrandKitScope`) |

---

## 2. Tier 1 — Primitive Color Palettes

Strictly cool-tinted neutrals (`<5%` chroma saturation) paired with crisp Signal Cobalt, Editorial Teal, and colorblind-aware semantic ramps.

### 2.1 Cool Slate (Neutrals)
| Step | Hex | Role Hint |
| :---: | :---: | :--- |
| `0` | `#FFFFFF` | Pure light surface / QR quiet zone |
| `25` | `#FCFDFF` | Ultra-soft card lift |
| `50` | `#F8FAFC` | Light app canvas |
| `100` | `#F1F5F9` | Light sunken surface / hover / dark primary ink |
| `200` | `#E2E8F0` | Light default border / divider |
| `300` | `#CBD5E1` | Light strong border / dark secondary ink |
| `400` | `#94A3B8` | Light placeholder / dark muted ink |
| `500` | `#64748B` | Light muted ink (`4.76:1` on `#FFFFFF`) |
| `600` | `#475569` | Light secondary ink (`7.58:1` on `#FFFFFF`) |
| `700` | `#334155` | Dark strong border / light headings alt |
| `800` | `#1E293B` | Dark default border / dark hover surface |
| `850` | `#182234` | Dark elevated surface / popover |
| `900` | `#111827` | Dark primary surface / light primary ink |
| `925` | `#0F172A` | Light primary ink (`18.0:1` on `#FFFFFF`) / control-plane rail |
| `950` | `#0B0F17` | Dark app canvas / deep obsidian |

### 2.2 Signal Cobalt (Primary Action Ramp)
| Step | `50` | `100` | `200` | `300` | `400` | `500` | `600` | `700` | `800` | `900` | `950` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Hex** | `#EFF6FF` | `#DBEAFE` | `#BFDBFE` | `#93C5FD` | `#60A5FA` | `#3B82F6` | `#2563EB` | `#1D4ED8` | `#1E40AF` | `#1E3A8A` | `#172554` |

### 2.3 Editorial Teal (Secondary / AI & Automation Accent Ramp)
| Step | `50` | `100` | `200` | `300` | `400` | `500` | `600` | `700` | `800` | `900` | `950` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Hex** | `#F0FDFA` | `#CCFBF1` | `#99F6E4` | `#5EEAD4` | `#2DD4BF` | `#14B8A6` | `#0D9488` | `#0F766E` | `#115E59` | `#134E4A` | `#042F2E` |

### 2.4 Semantic Status Ramps
| Family | `50` | `100` | `200` | `400` | `500` | `600` | `700` | `800` | `950` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Success (Emerald)** | `#F0FDF4` | `#DCFCE7` | `#BBF7D0` | `#4ADE80` | `#22C55E` | `#16A34A` | `#15803D` | `#166534` | `#052E16` |
| **Warning (Amber)** | `#FFFBEB` | `#FEF3C7` | `#FDE68A` | `#FBBF24` | `#F59E0B` | `#D97706` | `#B45309` | `#92400E` | `#451A03` |
| **Error (Crimson)** | `#FEF2F2` | `#FEE2E2` | `#FECACA` | `#F87171` | `#EF4444` | `#DC2626` | `#B91C1C` | `#991B1B` | `#450A0A` |
| **Info (Sky)** | `#F0F9FF` | `#E0F2FE` | `#BAE6FD` | `#38BDF8` | `#0EA5E9` | `#0284C7` | `#0369A1` | `#075985` | `#082F49` |

### 2.5 Agency Workspace Safety Marker Palette (8 Categorical Dots)
Used strictly inside `OrgWorkspaceSwitcher` and breadcrumb workspace indicators (`DOC-016` §2.4):
`cobalt (#2563EB)` · `teal (#0D9488)` · `emerald (#16A34A)` · `amber (#D97706)` · `rose (#E11D48)` · `violet (#7C3AED)` · `cyan (#0891B2)` · `slate (#475569)`.

---

## 3. Tier 2 — Semantic Color Tokens (Light & Dark + Verified Contrast)

> Every text/background pairing below meets **WCAG 2.2 AA (`≥4.5:1` normal text, `≥3.0:1` large text & UI controls)**. Contrast ratios are computed from WCAG 2.1 relative luminance formula.

### 3.1 Primary Colors
| Token | Light | Dark | Contrast Pair Check | Usage |
| :--- | :---: | :---: | :--- | :--- |
| `--ds-primary-solid` | `#1D4ED8` | `#60A5FA` | L: `#FFFFFF` = `6.70:1` · D: `#0B0F17` = `7.54:1` | Primary CTA fills, active checkboxes, radios |
| `--ds-primary-hover` | `#1E40AF` | `#93C5FD` | L: `#FFFFFF` = `8.72:1` · D: `#0B0F17` = `10.56:1` | Hover fill for primary buttons |
| `--ds-primary-active` | `#1E3A8A` | `#3B82F6` | L: `#FFFFFF` = `10.54:1` · D: `#0B0F17` = `5.21:1` | Pressed/active fill |
| `--ds-primary-subtle` | `#EFF6FF` | `#172554` | L: `#1E40AF` = `8.04:1` · D: `#93C5FD` = `8.07:1` | Selected row/tab/node wash |
| `--ds-primary-subtle-hover` | `#DBEAFE` | `#1E3A8A` | L: `#1E3A8A` = `8.72:1` · D: `#BFDBFE` = `7.29:1` | Hover over selected item |
| `--ds-primary-border` | `#93C5FD` | `#2563EB` | Non-text UI emphasis | Active card/tab/selection hairline |
| `--ds-primary-text` | `#1D4ED8` | `#60A5FA` | L on `#FFF`: `6.70:1` · D on `#111827`: `6.91:1` | Links, active nav text, primary ghost buttons |
| `--ds-primary-on-solid` | `#FFFFFF` | `#0B0F17` | Paired strictly with `--ds-primary-solid` | Text & icons inside primary CTA buttons |

### 3.2 Secondary Colors
| Token | Light | Dark | Contrast Pair Check | Usage |
| :--- | :---: | :---: | :--- | :--- |
| `--ds-secondary-solid` | `#0F172A` | `#E2E8F0` | L: `#FFF` = `18.0:1` · D: `#0B0F17` = `13.4:1` | High-contrast neutral alternate action |
| `--ds-secondary-hover` | `#1E293B` | `#F8FAFC` | L: `#FFF` = `14.6:1` · D: `#0B0F17` = `18.8:1` | Hover state for secondary solid |
| `--ds-secondary-subtle` | `#F1F5F9` | `#1E293B` | L: `#0F172A` = `16.4:1` · D: `#F1F5F9` = `12.6:1` | Secondary buttons, segmented tracks, chips |
| `--ds-secondary-subtle-hover` | `#E2E8F0` | `#334155` | L: `#0F172A` = `14.2:1` · D: `#F1F5F9` = `9.05:1` | Hover on neutral secondary controls |
| `--ds-secondary-on-solid` | `#FFFFFF` | `#0B0F17` | Paired with `--ds-secondary-solid` | Text/icons on solid secondary button |

### 3.3 Accent Colors (AI Assistants, Automation & Charts)
| Token | Light | Dark | Contrast Pair Check | Usage |
| :--- | :---: | :---: | :--- | :--- |
| `--ds-accent-solid` | `#0F766E` | `#2DD4BF` | L: `#FFF` = `5.47:1` · D: `#0B0F17` = `10.1:1` | AI `Apply as Draft`, Automation emphasis |
| `--ds-accent-hover` | `#115E59` | `#5EEAD4` | L: `#FFF` = `7.55:1` · D: `#0B0F17` = `12.6:1` | Hover state for AI CTA |
| `--ds-accent-subtle` | `#F0FDFA` | `#042F2E` | L: `#0F766E` = `5.25:1` · D: `#5EEAD4` = `10.5:1` | AI Review & Diff Card wash, `⌘J` active bg |
| `--ds-accent-border` | `#5EEAD4` | `#0F766E` | Non-text AI container border | AI Diff Card / AI node accent border |
| `--ds-accent-text` | `#0F766E` | `#2DD4BF` | L on `#FFF`: `5.47:1` · D on `#111827`: `9.29:1` | AI labels, inline citations, spark triggers |
| `--ds-accent-on-solid` | `#FFFFFF` | `#0B0F17` | Paired with `--ds-accent-solid` | Text inside solid accent buttons |

**Chart Categorical Series Palette (8 Colorblind-Safe Data Viz Tokens)**:
| Series | Light Hex | Dark Hex | Suggested Usage |
| :--- | :---: | :---: | :--- |
| `--ds-chart-1` | `#1D4ED8` | `#60A5FA` | Primary metric (Revenue / Total Registrations) |
| `--ds-chart-2` | `#0F766E` | `#2DD4BF` | Secondary metric (Check-Ins / Completions) |
| `--ds-chart-3` | `#B45309` | `#FBBF24` | Pending / Waitlist / Promo Share |
| `--ds-chart-4` | `#475569` | `#94A3B8` | Prior Period / Comparison Baseline |
| `--ds-chart-5` | `#7C3AED` | `#A78BFA` | VIP / Enterprise Tier / Direct Channel |
| `--ds-chart-6` | `#BE185D` | `#F472B6` | Refunds / Drop-Off / Bounce |
| `--ds-chart-7` | `#0369A1` | `#38BDF8` | Organic / Partner Channel |
| `--ds-chart-8` | `#15803D` | `#4ADE80` | Converted / Passed / Net Positive |

### 3.4 Backgrounds
| Token | Light | Dark | Usage |
| :--- | :---: | :---: | :--- |
| `--ds-bg-canvas` | `#F8FAFC` | `#0B0F17` | Primary page & workspace backdrop (`60%` budget) |
| `--ds-bg-canvas-subtle` | `#F1F5F9` | `#0F141F` | Studio pasteboard (Form/Workflow dot-grid bg) |
| `--ds-bg-canvas-inset` | `#E2E8F0` | `#06090F` | Deep recessed frame (code preview shell, PDF viewer) |
| `--ds-bg-canvas-dot` | `#CBD5E1` | `#1E293B` | Workflow canvas dot-grid pattern marker |
| `--ds-bg-scrim` | `rgba(15, 23, 42, 0.48)` | `rgba(0, 0, 0, 0.68)` | Modal/Drawer/Command Palette backdrop |

### 3.5 Surfaces *(Brightness Delta ≤7% Light / ≤12% Dark)*
| Token | Light | Dark | Usage |
| :--- | :---: | :---: | :--- |
| `--ds-surface-default` | `#FFFFFF` | `#111827` | Cards, tables, form paper, panels (Level 1) |
| `--ds-surface-raised` | `#FFFFFF` | `#182234` | Elevated dropdowns, sticky bars, active cards (Level 2) |
| `--ds-surface-sunken` | `#F8FAFC` | `#0E1420` | Input wells, table header row, metadata strips |
| `--ds-surface-popover` | `#FFFFFF` | `#182234` | Modals, drawers, menus, tooltips, `⌘K` palette (Level 3) |
| `--ds-surface-header` | `rgba(255, 255, 255, 0.92)` | `rgba(17, 24, 39, 0.92)` | Sticky top bars (with `backdrop-blur-md`) |
| `--ds-surface-rail` | `#FCFDFF` | `#0E1420` | Left domain navigation rail & Studio sidebars |
| `--ds-surface-hover` | `#F1F5F9` | `#1E293B` | Table row / menu item / ghost button hover |
| `--ds-surface-selected` | `#EFF6FF` | `#172554` | Selected rows, active nav item, selected canvas field |
| `--ds-surface-disabled` | `#F1F5F9` | `#0F172A` | Disabled inputs & inactive controls |
| `--ds-surface-inverse` | `#0F172A` | `#F1F5F9` | Tooltips, high-contrast snackbars |

### 3.6 Borders & Hairlines
| Token | Light | Dark | Usage |
| :--- | :---: | :---: | :--- |
| `--ds-border-subtle` | `#F1F5F9` | `#1A2332` | Ultra-soft row separators inside cards/tables |
| `--ds-border-default` | `#E2E8F0` | `#1E293B` | Standard `1px` card, rail, header & table hairlines |
| `--ds-border-strong` | `#CBD5E1` | `#334155` | Hovered cards, prominent dividers, drag handles |
| `--ds-border-interactive` | `#94A3B8` | `#475569` | Text inputs, selects, unchecked checkboxes (`≥3:1` check on focus/active) |
| `--ds-border-focus` | `#1D4ED8` | `#60A5FA` | Global `focus-visible` `2px` outline ring |
| `--ds-border-divider` | `#E2E8F0` | `#1E293B` | Horizontal/vertical structural section dividers |

### 3.7 Text Colors
| Token | Light | Dark | Contrast on Default Surface | Usage |
| :--- | :---: | :---: | :---: | :--- |
| `--ds-text-primary` | `#0F172A` | `#F1F5F9` | L: `18.0:1` · D: `16.4:1` | Headings, primary data values, active labels |
| `--ds-text-secondary` | `#475569` | `#CBD5E1` | L: `7.58:1` · D: `11.8:1` | Body prose, table cell secondary, descriptions |
| `--ds-text-muted` | `#64748B` | `#94A3B8` | L: `4.76:1` · D: `6.22:1` | Timestamps, unboxed metadata, helper captions |
| `--ds-text-placeholder` | `#64748B` | `#64748B` | L: `4.76:1` · D: `3.6:1` *(placeholder exempt, kept legible)* | Input placeholder text |
| `--ds-text-disabled` | `#94A3B8` | `#475569` | Non-actionable muted state | Disabled controls (paired w/ `aria-disabled`) |
| `--ds-text-inverse` | `#FFFFFF` | `#0F172A` | Paired with `--ds-surface-inverse` | Tooltip copy, inverse badges |
| `--ds-text-link` | `#1D4ED8` | `#60A5FA` | L: `6.70:1` · D: `6.91:1` | Inline & standalone hyperlinks |
| `--ds-text-link-hover` | `#1E40AF` | `#93C5FD` | L: `8.72:1` · D: `9.7:1` | Link hover with underline |

### 3.8 Success, Warning, Error & Information Tokens
| Status Family | Token Suffix | Light | Dark | Light Contrast (Text on Bg) | Dark Contrast (Text on Bg) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Success** | `-solid` | `#15803D` | `#4ADE80` | `5.14:1` (`#FFF`) | `11.1:1` (`#0B0F17`) |
| | `-bg` | `#F0FDF4` | `rgba(34,197,94,0.14)` | `4.87:1` (`#15803D`) | `9.8:1` (`#4ADE80`) |
| | `-border` | `#BBF7D0` | `rgba(74,222,128,0.32)` | — | — |
| | `-text` | `#15803D` | `#4ADE80` | `5.14:1` on `#FFF` | `10.1:1` on `#111827` |
| **Warning** | `-solid` | `#B45309` | `#FBBF24` | `5.02:1` (`#FFF`) | `11.6:1` (`#0B0F17`) |
| | `-bg` | `#FFFBEB` | `rgba(245,158,11,0.14)` | `4.81:1` (`#B45309`) | `10.2:1` (`#FBBF24`) |
| | `-border` | `#FDE68A` | `rgba(251,191,36,0.34)` | — | — |
| | `-text` | `#B45309` | `#FBBF24` | `5.02:1` on `#FFF` | `10.6:1` on `#111827` |
| **Error** | `-solid` | `#B91C1C` | `#F87171` | `6.47:1` (`#FFF`) | `6.98:1` (`#0B0F17`) |
| | `-bg` | `#FEF2F2` | `rgba(239,68,68,0.14)` | `5.84:1` (`#B91C1C`) | `6.1:1` (`#F87171`) |
| | `-border` | `#FECACA` | `rgba(248,113,113,0.36)` | — | — |
| | `-text` | `#B91C1C` | `#F87171` | `6.47:1` on `#FFF` | `6.37:1` on `#111827` |
| **Info** | `-solid` | `#0369A1` | `#38BDF8` | `5.93:1` (`#FFF`) | `8.98:1` (`#0B0F17`) |
| | `-bg` | `#F0F9FF` | `rgba(14,165,233,0.14)` | `5.49:1` (`#0369A1`) | `7.9:1` (`#38BDF8`) |
| | `-border` | `#BAE6FD` | `rgba(56,189,248,0.32)` | — | — |
| | `-text` | `#0369A1` | `#38BDF8` | `5.93:1` on `#FFF` | `8.19:1` on `#111827` |

*(Note: `--ds-status-*-on-solid` uses `#FFFFFF` in Light and `#0B0F17` in Dark for guaranteed contrast.)*

---

## 4. Specialized Surface Theme Overrides

### 4.1 `venue-hud` (`[data-surface="venue-hud"]` — `SRF-PWA-STF` Check-In Scanner)
Locked ultra-high-contrast dark palette engineered for dim auditoriums, glare, and peripheral-vision scan verdicts:
* `--ds-bg-canvas`: `#05080D` · `--ds-surface-default`: `#0F1622` · `--ds-text-primary`: `#F8FAFC`
* `--ds-scan-valid-bg`: `#14532D` · `--ds-scan-valid-border`: `#22C55E` · `--ds-scan-valid-text`: `#F0FDF4` *(paired w/ giant check icon + `"CHECKED IN"` + single chime)*
* `--ds-scan-duplicate-bg`: `#78350F` · `--ds-scan-duplicate-border`: `#FBBF24` · `--ds-scan-duplicate-text`: `#FFFBEB` *(paired w/ alert icon + prior gate/time + double buzz)*
* `--ds-scan-invalid-bg`: `#7F1D1D` · `--ds-scan-invalid-border`: `#EF4444` · `--ds-scan-invalid-text`: `#FEF2F2` *(paired w/ X icon + reason + triple buzz)*
* `--ds-qr-quiet-bg`: `#FFFFFF` *(always pure white on Attendee & Badge QR frames, regardless of dark mode!)*

### 4.2 `control-plane` (`[data-surface="control-plane"]` — `SRF-ADM` Super Admin)
Visually unmistakable from tenant workspaces to prevent operator mistakes (`DOC-016` §2.13):
* `--ds-bg-canvas`: `#090C12` · `--ds-surface-rail`: `#06080C` · `--ds-surface-default`: `#101620`
* `--ds-border-default`: `#243044` · `--ds-primary-solid`: `#38BDF8` (`--ds-primary-on-solid`: `#06080C`)
* `--ds-impersonation-bg`: `#991B1B` · `--ds-impersonation-text`: `#FFFFFF` · `--ds-impersonation-border`: `#F87171` *(mandatory sticky guard bar during audited support sessions `ERR-112`)*

---

## 5. Typography Tokens

### 5.1 Families & Weights
| Token | Value |
| :--- | :--- |
| `--ds-font-display` | `"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif` |
| `--ds-font-sans` | `"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif` |
| `--ds-font-mono` | `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace` |
| `--ds-weight-regular` | `400` |
| `--ds-weight-medium` | `500` |
| `--ds-weight-semibold` | `600` |
| `--ds-weight-bold` | `700` |

### 5.2 Type Scale & Composite Presets
| Preset Token | Font | Size (`rem` / `px`) | Line Height | Weight | Tracking | Extra Rules |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **`display-hero`** | Display | `clamp(2.25rem, 4vw, 3.5rem)` (`36–56px`) | `1.10` | `700` | `-0.03em` | `text-wrap: balance` (Marketing / Event Hero) |
| **`display-section`** | Display | `clamp(1.75rem, 2.6vw, 2.25rem)` (`28–36px`) | `1.18` | `600` | `-0.025em` | `text-wrap: balance` |
| **`heading-page`** | Display | `1.5rem` (`24px`) | `1.25` | `600` | `-0.02em` | Single `<h1>` per portal screen |
| **`heading-section`** | Display | `1.125rem` (`18px`) | `1.33` | `600` | `-0.015em` | Section headers inside workspaces |
| **`heading-card`** | Display | `0.9375rem` (`15px`) | `1.40` | `600` | `-0.01em` | Card titles, drawer titles |
| **`kpi-value`** | Display | `1.75rem` (`28px`) | `1.15` | `600` | `-0.025em` | `tabular-nums lining-nums` |
| **`body-lg`** | Sans | `1rem` (`16px`) | `1.60` | `400` | `0` | Public editorial prose (`max 70ch`) |
| **`body-md`** | Sans | `0.875rem` (`14px`) | `1.50` | `400` | `0` *(Dark: `+0.008em`)* | Default portal copy, inputs, forms |
| **`body-sm`** | Sans | `0.8125rem` (`13px`) | `1.45` | `400` | `0` *(Dark: `+0.01em`)* | Dense data tables, sidebars, inspectors |
| **`label-md`** | Sans | `0.875rem` (`14px`) | `1.40` | `500` | `0` | Form labels, primary buttons |
| **`label-sm`** | Sans | `0.75rem` (`12px`) | `1.35` | `500` | `+0.01em` | Small buttons, table headers, tabs |
| **`caption`** | Sans | `0.75rem` (`12px`) | `1.40` | `400` | `+0.005em` | Unboxed metadata, field hints, timestamps |
| **`badge-micro`** | Sans | `0.6875rem` (`11px`) | `1.20` | `600` | `+0.03em` | Status badges (`LIVE`, `DRAFT`, `PAID`) |
| **`mono-metric`** | Mono | `0.8125rem` (`13px`) | `1.40` | `500` | `-0.01em` | Ledger minor units, exact prices, timers |
| **`mono-id`** | Mono | `0.75rem` (`12px`) | `1.40` | `400` | `0` | `ERR-###`, `correlationId`, order/run IDs |
| **`mono-code`** | Mono | `0.8125rem` (`13px`) | `1.55` | `400` | `0` | API snippets, webhook JSON, formulas |

---

## 6. Spacing, Sizing & Layout Tokens

### 6.1 Base Spatial Scale (`4px` Unit)
| Token | `0` | `0.5` | `1` | `1.5` | `2` | `2.5` | `3` | `4` | `5` | `6` | `8` | `10` | `12` | `16` | `20` | `24` |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **`px`** | `0` | `2` | `4` | `6` | `8` | `10` | `12` | `16` | `20` | `24` | `32` | `40` | `48` | `64` | `80` | `96` |
| **`rem`** | `0` | `.125` | `.25` | `.375` | `.5` | `.625` | `.75` | `1` | `1.25` | `1.5` | `2` | `2.5` | `3` | `4` | `5` | `6` |

### 6.2 Semantic Layout & Density Tokens
| Token | `Comfortable` *(Default)* | `Compact` *(Power/Data)* | Usage |
| :--- | :---: | :---: | :--- |
| `--ds-topbar-h` | `52px` (`64px` on `SRF-PUB`) | `48px` | Top Context / Studio Bar |
| `--ds-rail-w-expanded` | `236px` | `220px` | Left Domain Navigation Rail |
| `--ds-rail-w-collapsed` | `60px` | `52px` | Icon-only tablet/studio rail |
| `--ds-studio-left-w` | `260px` | `240px` | Form Field / Workflow Node Catalog |
| `--ds-studio-right-w` | `320px` | `300px` | Contextual Property / Node Inspector |
| `--ds-drawer-sm` / `md` / `lg` | `420px` / `520px` / `640px` | Same | Contextual right drawers |
| `--ds-modal-sm` / `md` / `lg` | `440px` / `560px` / `720px` | Same | Centered atomic modals |
| `--ds-container-portal` | `1440px` | `100%` | Dashboard max inner width |
| `--ds-container-editorial` | `1200px` | Same | Public marketing & event site width |
| `--ds-control-h-sm/md/lg` | `32px / 40px / 48px` | `28px / 34px / 40px` | Buttons, inputs, selects (`44px+` on touch!) |
| `--ds-table-row-h` | `44px` | `34px` | `DataTable` / `AttendeeTable` rows |
| `--ds-card-p` | `24px` (`16px` mobile) | `16px` | Card outer padding (`≥` inner gap!) |

---

## 7. Border Radius Tokens

| Token | Value | Usage |
| :--- | :---: | :--- |
| `--ds-radius-none` | `0px` | Sharp full-bleed bands, ledger grid frames |
| `--ds-radius-xs` | `4px` | Checkboxes, micro code chips, inner active tabs (`r_inner`) |
| `--ds-radius-sm` | `6px` | Buttons, inputs, selects, dropdown items, status badges |
| `--ds-radius-md` | `8px` | Popovers, nested sub-panels, segmented tracks, tooltips |
| `--ds-radius-lg` | `12px` | Cards, workflow nodes, form fields on canvas, tables |
| `--ds-radius-xl` | `16px` | Centered modals, QR pass cards, public checkout frame |
| `--ds-radius-full` | `9999px` | Switches, avatars, agency dot markers, circular progress |

*Nested Radius Verification*: Segmented track `rounded-md (8px)` with `p-1 (4px)` → active tab `rounded-xs (4px)` (`8 - 4 = 4px` ✅). Card `rounded-lg (12px)` with `p-1.5 (6px)` media inset → image `rounded-sm (6px)` (`12 - 6 = 6px` ✅).

---

## 8. Shadow & Elevation Tokens

| Token | Light Mode Value | Dark Mode Value | Usage |
| :--- | :--- | :--- | :--- |
| `--ds-shadow-none` | `none` | `none` | Flat resting cards with `1px` border |
| `--ds-shadow-xs` | `0 1px 2px 0 rgba(15, 23, 42, 0.04)` | `0 1px 2px 0 rgba(0, 0, 0, 0.35)` | Active segmented pill, subtle inputs |
| `--ds-shadow-sm` | `0 1px 3px 0 rgba(15, 23, 42, 0.07), 0 1px 2px -1px rgba(15, 23, 42, 0.05)` | `0 1px 3px 0 rgba(0, 0, 0, 0.45), 0 1px 2px -1px rgba(0, 0, 0, 0.35)` | Sticky headers, hovered cards |
| `--ds-shadow-md` | `0 4px 12px -2px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.04)` | `0 6px 16px -4px rgba(0, 0, 0, 0.55)` | Dropdown menus, popovers, bulk bar |
| `--ds-shadow-lg` | `0 12px 28px -6px rgba(15, 23, 42, 0.12), 0 4px 8px -4px rgba(15, 23, 42, 0.06)` | `0 16px 36px -8px rgba(0, 0, 0, 0.65)` | Drawers, `⌘K` Command Palette |
| `--ds-shadow-xl` | `0 24px 48px -12px rgba(15, 23, 42, 0.18)` | `0 24px 56px -12px rgba(0, 0, 0, 0.78)` | Centered modals, critical dialogs |
| `--ds-shadow-focus` | `0 0 0 2px #FFFFFF, 0 0 0 4px #1D4ED8` | `0 0 0 2px #0B0F17, 0 0 0 4px #60A5FA` | Accessible `focus-visible` ring |
| `--ds-shadow-focus-error` | `0 0 0 2px #FFFFFF, 0 0 0 4px #B91C1C` | `0 0 0 2px #0B0F17, 0 0 0 4px #F87171` | Invalid focused input ring |

---

## 9. Breakpoint & Z-Index Tokens

### 9.1 Breakpoints
| Token | Min Width | Media Query |
| :--- | :---: | :--- |
| `--ds-bp-xs` | `390px` | Baseline mobile portrait |
| `--ds-bp-sm` | `640px` | `@media (min-width: 640px)` |
| `--ds-bp-md` | `768px` | `@media (min-width: 768px)` |
| `--ds-bp-lg` | `1024px` | `@media (min-width: 1024px)` |
| `--ds-bp-xl` | `1280px` | `@media (min-width: 1280px)` |
| `--ds-bp-2xl` | `1440px` | `@media (min-width: 1440px)` |

### 9.2 Strict Semantic Z-Index Stack
| Token | Value | Layer Occupants |
| :--- | :---: | :--- |
| `--ds-z-base` | `0` | Page content, canvas, tables |
| `--ds-z-sticky` | `10` | Sticky table headers, pinned columns, Event Context Header |
| `--ds-z-header` | `20` | Top Context Bar, Studio Bar, Public Marketing Header |
| `--ds-z-rail` | `30` | Left Domain Rail, Mobile Bottom Tab Bar |
| `--ds-z-floating` | `40` | Bulk Action Bar, Canvas Mini-Map, Zoom Controls |
| `--ds-z-backdrop` | `50` | Modal / Drawer translucent scrim |
| `--ds-z-drawer` | `60` | Slide-over Drawers, AI Sidecar (`⌘J`), Notifications Bell |
| `--ds-z-modal` | `70` | Centered Dialogs, Confirmations, Preview Overlays |
| `--ds-z-popover` | `80` | Dropdown menus, Selects, DatePickers, Popovers |
| `--ds-z-command` | `90` | Global Command Palette (`⌘K`) |
| `--ds-z-toast` | `100` | Transient notification Toasts |
| `--ds-z-guard` | `110` | Super Admin Impersonation Guard Bar, Offline Hard Banner |
| `--ds-z-tooltip` | `120` | Hover/Focus Tooltips (always legible above drawers/modals) |
| `--ds-z-scanner` | `130` | Full-screen `venue-hud` Check-In Verdict Overlay |

---

## 10. Motion & Timing Tokens

| Token | Value | Usage |
| :--- | :---: | :--- |
| `--ds-duration-instant` | `0ms` | Focus ring snap, `prefers-reduced-motion` override |
| `--ds-duration-fast` | `100ms` | Active press, checkbox/radio tick, button hover |
| `--ds-duration-normal` | `160ms` | Switch slide, row tint, tab indicator, tooltip fade |
| `--ds-duration-moderate` | `240ms` | Dropdowns, popovers, modal scale/fade, toast enter |
| `--ds-duration-slow` | `320ms` | Slide-over drawers, mobile nav sheet |
| `--ds-ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Primary enter/settle curve |
| `--ds-ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Exit / dismiss curve |
| `--ds-ease-linear` | `linear` | Progress fills, countdowns, skeleton shimmer |

---

## 11. Tailwind CSS v4 Implementation Reference *(Not Written to Repo)*

Mandatory `@custom-variant dark` prevents split-brain light/dark overrides when toggling `.dark` on `<html>`:

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

@theme inline {
  --color-canvas: var(--ds-bg-canvas);
  --color-surface: var(--ds-surface-default);
  --color-surface-raised: var(--ds-surface-raised);
  --color-surface-sunken: var(--ds-surface-sunken);
  --color-surface-hover: var(--ds-surface-hover);
  --color-border-subtle: var(--ds-border-subtle);
  --color-border-default: var(--ds-border-default);
  --color-border-strong: var(--ds-border-strong);
  --color-fg-primary: var(--ds-text-primary);
  --color-fg-secondary: var(--ds-text-secondary);
  --color-fg-muted: var(--ds-text-muted);
  --color-primary-solid: var(--ds-primary-solid);
  --color-primary-hover: var(--ds-primary-hover);
  --color-primary-subtle: var(--ds-primary-subtle);
  --color-primary-on-solid: var(--ds-primary-on-solid);
  --color-accent-solid: var(--ds-accent-solid);
  --color-accent-subtle: var(--ds-accent-subtle);
  --color-success-bg: var(--ds-status-success-bg);
  --color-success-text: var(--ds-status-success-text);
  --color-warning-bg: var(--ds-status-warning-bg);
  --color-warning-text: var(--ds-status-warning-text);
  --color-error-bg: var(--ds-status-error-bg);
  --color-error-text: var(--ds-status-error-text);
  --color-info-bg: var(--ds-status-info-bg);
  --color-info-text: var(--ds-status-info-text);
  --font-display: var(--ds-font-display);
  --font-sans: var(--ds-font-sans);
  --font-mono: var(--ds-font-mono);
  --radius-sm: var(--ds-radius-sm);
  --radius-md: var(--ds-radius-md);
  --radius-lg: var(--ds-radius-lg);
  --radius-xl: var(--ds-radius-xl);
}
```

---

## 12. Tenant White-Label Allowlist (`BrandKitScope`)

Tenants customizing public Event Microsites, Public Forms, or Checkout (`SRF-PUB`, `SRF-PWA-ATT`) may override **strictly** these 6 tokens (server-validated & sanitized — zero raw CSS/JS injection):

| Allowlisted Token | Validation Rule | Contrast Guard |
| :--- | :--- | :--- |
| `--ds-brand-accent` | Valid `#RRGGBB` hex | Drives button/link fills inside `data-brand-scope` |
| `--ds-brand-accent-fg` | Auto-computed (`#FFFFFF` or `#0F172A`) | Guaranteed `≥4.5:1` against `--ds-brand-accent` |
| `--ds-brand-canvas` | Light/dark `#RRGGBB` within allowed luminance band | Ensures body copy retains `≥4.5:1` |
| `--ds-brand-surface` | `#RRGGBB` hex | Card/form background surface |
| `--ds-brand-radius` | Enum: `0px \| 4px \| 6px \| 10px \| 14px` | Scales controls proportionally |
| `--ds-brand-font-display` | Enum of verified Google/self-hosted webfont list | Zero external arbitrary font URLs (CSP-safe!) |

**Strictly Non-Overridable**: Semantic error/warning/success colors, `focus-visible` ring visibility, QR quiet-zone `#FFFFFF`, security/consent banner legibility, and `SRF-ORG` / `SRF-ADM` chrome.

---

## 13. W3C DTCG Token JSON Example (`packages/tokens/src/semantic/color.tokens.json`)

```json
{
  "primary": {
    "solid": {
      "$type": "color",
      "$description": "Primary CTA fill and active selection fill",
      "$value": "{ref.cobalt.700}",
      "$extensions": {
        "mode": {
          "light": "{ref.cobalt.700}",
          "dark": "{ref.cobalt.400}",
          "control-plane": "#38BDF8"
        }
      }
    },
    "onSolid": {
      "$type": "color",
      "$description": "Paired foreground color guaranteeing >= 4.5:1 contrast on primary.solid",
      "$value": "{ref.slate.0}",
      "$extensions": {
        "mode": {
          "light": "{ref.slate.0}",
          "dark": "{ref.slate.950}",
          "control-plane": "#06080C"
        }
      }
    }
  }
}
```
