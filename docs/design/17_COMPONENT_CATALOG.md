# PROMPT 017 — Complete Component Catalog & API Standards

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-017-COMPONENT-CATALOG` |
| **Prompt Number** | `PROMPT 017` *(Companion to [`17_DESIGN_SYSTEM.md`](./17_DESIGN_SYSTEM.md))* |
| **Phase** | Phase 04 — UI/UX (Batch 02: Prompts 011–020) |
| **Document Version** | `1.0.0` (Authoritative API Contract Specification — `42` Components) |
| **Date** | `2026-12-30` |
| **Coverage** | **26 Core Components** (`@repo/ui/core`, `shell`, `data`) + **16 Advanced SaaS Components** (`@repo/ui/shell`, `events`, `forms`, `workflow`, `charts`, `ai`, `integrations`, `billing`) |
| **Per-Component Contract** | All 9 mandatory API sections: **Purpose · Variants · Props · States · Events · Validation · Accessibility · Responsive · Usage Example** |
| **Implementation Status** | **SPECIFICATION ONLY — Zero components coded; zero app files modified** |

---

## Universal API Conventions (Inherited by All 42 Components)

* Every primitive forwards `ref`, accepts `className` (merged via `cn()`), and passes native HTML/ARIA attributes.
* **Event Handlers**: Named `on<Action>` (`onChange`, `onOpenChange`, `onSelect`, `onApplyDraft`).
* **Boolean Props**: Prefixed `is`, `has`, or `can` (`isLoading`, `isDisabled`, `isReadOnly`, `hasError`). Native shorthand `disabled`/`checked`/`open` permitted where mirroring HTML/Radix contracts directly.
* **Common Error Contract**: Server-driven components accept `error?: ApiProblemError` matching `DOC-014` RFC 7807 (`errId`, `code`, `detail`, `correlationId`, `retryable`, `fieldErrors`).
* **Bundle Safety**: Imports clearly state their exact sub-path (`@repo/ui/core` is safe in `apps/web-public`; `@repo/ui/forms`, `workflow`, `charts`, `ai`, `billing` are portal/studio isolated).

---

# Part A — Core Components (26)

## 1. Button (`@repo/ui/core/button`)
Exports: `Button`, `IconButton`, `ButtonGroup`.
* **Purpose**: Trigger primary, secondary, contextual, or destructive actions with locked layout geometry across loading states.
* **Variants**: `primary` (Signal Cobalt solid), `secondary` (neutral subtle), `outline` (hairline border), `ghost` (transparent), `danger` (Crimson solid/outline), `accent` (Editorial Teal for AI triggers), `link` (underline text). Sizes: `sm` (`32px`), `md` (`40px`), `lg` (`48px`), `icon`.
* **Props**:
```ts
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'accent' | 'link';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  loadingLabel?: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  asChild?: boolean; // Radix Slot for <Link> rendering
  fullWidth?: boolean;
}
interface IconButtonProps extends Omit<ButtonProps, 'children' | 'leadingIcon' | 'trailingIcon'> {
  icon: React.ReactNode;
  'aria-label': string; // Required
  tooltip?: string;
}
```
* **States**: Default, Hover, `focus-visible` ring, Active (`scale(0.985)`), Disabled (`disabled` or focusable `aria-disabled`), Loading (inline spinner replacing leading icon, width locked, click suppressed), Success (optional transient check swap).
* **Events**: `onClick`, `onFocus`, `onBlur`.
* **Validation**: `IconButton` fails TypeScript compile without `aria-label`. Never allow `type="submit"` to default silently inside menus (`type="button"` default).
* **Accessibility**: Native `<button>`, `aria-busy={isLoading}`, `whitespace-nowrap shrink-0`, `≥40px` desktop / `≥44px` mobile hit area (expanded invisible touch padding if `sm` used on mobile).
* **Responsive**: `fullWidth` collapses cleanly to `w-full` on `<640px` modal/drawer footers; action labels never wrap onto two lines (`truncate` fallback).
* **Usage**: `<Button variant="primary" isLoading={isSaving} loadingLabel="Saving..." onClick={handleSave}>Publish Event</Button>`

## 2. Input (`@repo/ui/core/input`)
Exports: `Input`, `InputGroup`, `FieldWrapper`.
* **Purpose**: Single-line text, email, password, number, URL, search, and currency input field wrapped with label, description, and RFC 7807 error slots.
* **Variants**: `default`, `mono` (slugs/IDs/hex), `currency` (tabular right-aligned w/ ISO prefix), `password` (reveal toggle). Sizes: `sm`, `md`, `lg`.
* **Props**:
```ts
interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  description?: string;
  error?: string;
  size?: 'sm' | 'md' | 'lg';
  leadingAddon?: React.ReactNode;
  trailingAddon?: React.ReactNode;
  isClearable?: boolean;
  onClear?: () => void;
  isMaskedPii?: boolean;
}
```
* **States**: Default, Hover (border strong), Focus (cobalt ring), Active, Disabled, Read-only, Success (optional check addon), Error (`aria-invalid`, red hairline, inline message), Loading (trailing micro-spinner e.g. slug availability check).
* **Events**: `onChange`, `onBlur`, `onFocus`, `onClear`, `onKeyDown`.
* **Validation**: Integrates seamlessly with React Hook Form + Zod 4 (`fieldErrors` mapping); suppresses native browser tooltip bubbles in favor of inline accessible messages (`noValidate` on form). Never accept raw PAN/CVV (`NEG-054`).
* **Accessibility**: Explicit `<label htmlFor>`, `aria-describedby` linking description + error IDs, `aria-invalid`, password toggle announces `"Show password"` / `"Hide password"`.
* **Responsive**: `text-[16px]` min font size on mobile (`<640px`) prevents iOS Safari auto-zoom; always `w-full` inside fluid field grids.
* **Usage**: `<Input label="Event URL slug" leadingAddon="events/" error={errors.slug?.message} isLoading={checkingSlug} {...register('slug')} />`

## 3. Textarea (`@repo/ui/core/textarea`)
* **Purpose**: Multi-line plain-text input for event descriptions, rejection reasons, notes, AI prompts, and legal notices.
* **Variants**: `default`, `autoResize` (grows to `maxRows`), `mono` (JSON/templates/robots).
* **Props**:
```ts
interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  description?: string;
  error?: string;
  maxCharacters?: number;
  isAutoResize?: boolean;
  maxRows?: number;
  showCharCount?: boolean;
}
```
* **States**: Default, Hover, Focus, Disabled, Read-only, Error, Success, Loading.
* **Events**: `onChange`, `onBlur`, `onKeyDown` (supports `⌘+Enter` submit hook in prompt/comment composers).
* **Validation**: Soft warning at `≥90%` of `maxCharacters`; hard Zod error on submit over limit (no silent truncation).
* **Accessibility**: Linked `<label>`, `aria-describedby` including live char counter announced politely near limit (`aria-live="polite"`).
* **Responsive**: Minimum `3` rows mobile, `4` rows desktop; `resize-y` disabled when `isAutoResize` active.
* **Usage**: `<Textarea label="Rejection reason" isAutoResize maxCharacters={500} showCharCount error={err} required />`

## 4. Select & Combobox (`@repo/ui/core/select`)
Exports: `Select` (Radix Select), `Combobox` (searchable single/multi select).
* **Purpose**: Choose one or multiple options from static or async server-filtered lists (ticket tiers, IANA timezones, roles, CRM tags).
* **Variants**: `single`, `multi` (compact selected count / removable chips), `searchable` (Combobox), `grouped` (categorized options).
* **Props**:
```ts
interface SelectOption<T = string> {
  value: T; label: string; description?: string; icon?: React.ReactNode; disabled?: boolean; group?: string;
}
interface SelectProps<T = string> {
  label?: string; placeholder?: string; error?: string; description?: string;
  options: SelectOption<T>[]; value?: T | T[]; defaultValue?: T | T[];
  isMulti?: boolean; isSearchable?: boolean; isClearable?: boolean; isLoading?: boolean;
  onValueChange: (value: T | T[]) => void; onSearchChange?: (query: string) => void;
  emptyText?: string;
}
```
* **States**: Default, Hover, Focus, Open, Selected (`Check` icon + tint), Disabled (per-option or whole), Loading (async spinner), Error, Empty (`"No matching options"`).
* **Events**: `onValueChange`, `onOpenChange`, `onSearchChange`.
* **Validation**: Required field validation surfaces beneath trigger on blur/submit; prevents selecting disabled options.
* **Accessibility**: Radix `listbox` / ARIA 1.2 `combobox`, type-ahead search, `↑/↓` navigation, `Home/End`, `Enter` select, `Esc` close, focus restored to trigger.
* **Responsive**: Desktop popover (`max-h-[320px]`); converts automatically to bottom sheet Drawer on `<640px` when `options.length > 8` or `isSearchable`.
* **Usage**: `<Select label="Currency" options={currencies} value={currency} isSearchable onValueChange={setCurrency} />`

## 5. Checkbox (`@repo/ui/core/checkbox`)
Exports: `Checkbox`, `CheckboxGroup`.
* **Purpose**: Binary opt-in/consent controls, table row multi-selection, and multi-answer form questions.
* **Variants**: `default` (inline label), `card` (selectable bordered option tile), `indeterminate` (bulk table header).
* **Props**:
```ts
interface CheckboxProps {
  id?: string; label?: React.ReactNode; description?: string; error?: string;
  checked?: boolean | 'indeterminate'; defaultChecked?: boolean;
  disabled?: boolean; required?: boolean; variant?: 'default' | 'card';
  onCheckedChange: (checked: boolean | 'indeterminate') => void;
}
```
* **States**: Unchecked, Checked, Indeterminate (`Minus` icon), Hover, Focus-visible ring, Disabled, Error.
* **Events**: `onCheckedChange`.
* **Validation**: Legal consent checkboxes require explicit `checked === true` (never pre-checked by default for GDPR/privacy compliance!).
* **Accessibility**: Radix `role="checkbox"`, `aria-checked="true|false|mixed"`, `Space` toggles; `CheckboxGroup` wrapped in `<fieldset>` + `<legend>`.
* **Responsive**: Touch wrapper expands interactive hit zone to `≥44px` height on mobile.
* **Usage**: `<Checkbox label="I agree to the Event Refund Policy" checked={agreed} onCheckedChange={setAgreed} error={errors.agreed} />`

## 6. Radio Button (`@repo/ui/core/radio`)
Exports: `RadioGroup`, `RadioCard`.
* **Purpose**: Mutually exclusive single selection from `2–6` visible choices (event format, Classic vs Conversational mode, billing cycle, quorum policy).
* **Variants**: `inline` (horizontal), `stacked` (vertical), `card` (bordered rich tile w/ title + short description + optional price).
* **Props**:
```ts
interface RadioGroupProps<T extends string = string> {
  name: string; label?: string; value?: T; defaultValue?: T;
  orientation?: 'horizontal' | 'vertical'; variant?: 'default' | 'card';
  options: Array<{ value: T; label: string; description?: string; icon?: React.ReactNode; disabled?: boolean }>;
  error?: string; onValueChange: (value: T) => void;
}
```
* **States**: Unselected, Selected (inner dot + border emphasis on `card`), Hover, Focus-visible, Disabled, Error.
* **Events**: `onValueChange`.
* **Validation**: Required selection error rendered under `<fieldset>`.
* **Accessibility**: Radix `radiogroup` / `radio`, roving tabindex, `Arrow` keys move & select, `<legend>` label.
* **Responsive**: `card` variant adapts `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`.
* **Usage**: `<RadioGroup name="format" label="Event Format" variant="card" value={format} onValueChange={setFormat} options={formatOpts} />`

## 7. Switch (`@repo/ui/core/switch`)
* **Purpose**: Immediate-effect binary preference toggle (e.g., *Auto-promote Waitlist*, *Dark Mode*, *Email Reminders On/Off*, *Require Approval*).
* **Variants**: `sm`, `md`; label placement `start` or `end`.
* **Props**:
```ts
interface SwitchProps {
  label: string; description?: string; checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  size?: 'sm' | 'md'; disabled?: boolean; isLoading?: boolean;
  labelPosition?: 'start' | 'end';
}
```
* **States**: Off, On (Signal Cobalt track), Hover, Focus-visible, Disabled, Loading (thumb micro-spinner during optimistic API mutation).
* **Events**: `onCheckedChange`.
* **Validation**: Do **not** use `Switch` inside deferred submit forms requiring Save button when legal consent is involved—prefer `Checkbox` for form submissions.
* **Accessibility**: Radix `role="switch"`, `aria-checked`, `Space`/`Enter` toggles; paired text never relies on red/green track color alone.
* **Responsive**: Full-width settings row (`flex justify-between items-center gap-4`) with `≥44px` row tap area on mobile.
* **Usage**: `<Switch label="Enable automatic waitlist promotion" checked={autoPromote} isLoading={isUpdating} onCheckedChange={togglePromote} />`

## 8. Date Picker (`@repo/ui/core/date-picker`)
Exports: `DatePicker`, `DateRangePicker`.
* **Purpose**: Select single calendar dates or start/end date ranges with optional quick presets (`7d`, `30d`, `90d`, `YTD`) for events, sales windows, and analytics filters.
* **Variants**: `single`, `range` (2-month desktop calendar + preset sidebar).
* **Props**:
```ts
interface DateRange { from: string | null; to: string | null; } // ISO YYYY-MM-DD
interface DatePickerProps {
  label?: string; mode?: 'single' | 'range';
  value: string | DateRange | null;
  onChange: (value: string | DateRange | null) => void;
  minDate?: string; maxDate?: string; locale?: string; timezone?: string;
  presets?: Array<{ label: string; range: DateRange }>;
  error?: string; isClearable?: boolean; disabled?: boolean;
}
```
* **States**: Default, Open, Selected, In-Range (soft wash), Today ring, Disabled dates, Error, Focus-visible.
* **Events**: `onChange`, `onOpenChange`.
* **Validation**: Prevents `to < from`, respects `minDate`/`maxDate`, accepts manual typed ISO/locale entry with graceful inline parse error.
* **Accessibility**: Keyboard grid navigation (`Arrows`, `PageUp/PageDown` month, `Shift+Page` year, `Home/End`), `aria-label` announcing full localized weekday + date.
* **Responsive**: Dual-month popover on `md+`; single-month bottom sheet drawer on `<768px`.
* **Usage**: `<DateRangePicker label="Analytics period" value={range} presets={ANALYTICS_PRESETS} onChange={setRange} />`

## 9. Time Picker & Timezone Select (`@repo/ui/core/time-picker`)
Exports: `TimePicker`, `TimezoneSelect`.
* **Purpose**: Accurate local event start/end time entry explicitly paired with IANA timezone selection and DST transition notices (`EC-017`).
* **Variants**: `12h` / `24h` (locale auto-default), `step` (`5/15/30 min`).
* **Props**:
```ts
interface TimePickerProps {
  label?: string; value: string; // HH:mm
  onChange: (value: string) => void;
  stepMinutes?: 5 | 15 | 30; format?: '12h' | '24h';
  timezone?: string; dstWarning?: string; error?: string; disabled?: boolean;
}
```
* **States**: Default, Open, Selected, Focus, Disabled, Warning (amber DST ambiguity notice when clocks spring/fall back), Error.
* **Events**: `onChange`.
* **Validation**: Rejects invalid `HH:mm` or nonexistent DST wall times; surfaces explicit UTC offset preview.
* **Accessibility**: Accessible listbox or spinbutton with keyboard type-ahead; announces DST warning via `aria-describedby`.
* **Responsive**: Compact side-by-side (`Date + Time + TZ`) on `md+`, stacked cleanly on mobile.
* **Usage**: `<TimePicker label="Doors open" value={startTime} timezone="America/New_York" onChange={setStartTime} />`

## 10. Modal (`@repo/ui/core/dialog`)
Exports: `Dialog`, `ConfirmDialog`, `DestructiveSlugDialog`.
* **Purpose**: Blocking centered overlay strictly for **short, atomic decisions (`≤4` inputs)**: confirmations, Quick Create, Share/ACL, Ownership Transfer, or typed-slug deletion (`DOC-016` §8.7).
* **Variants**: `sm` (`440px` confirm), `md` (`560px` standard), `lg` (`720px` share/preview), `destructive` (explicit red confirm + slug verification).
* **Props**:
```ts
interface DialogProps {
  open: boolean; onOpenChange: (open: boolean) => void;
  title: string; description?: string; size?: 'sm' | 'md' | 'lg';
  isDismissable?: boolean; // false during mid-flight payment/commit
  footer?: React.ReactNode; children: React.ReactNode;
}
interface DestructiveSlugDialogProps extends Omit<DialogProps, 'children'> {
  requiredPhrase: string; // e.g. org slug
  confirmLabel: string; isConfirming?: boolean; onConfirm: () => Promise<void>;
}
```
* **States**: Closed, Opening (`240ms`), Open, Submitting (locks close/Esc + spinner), Error (inline RFC 7807 alert — never auto-closes on failure!).
* **Events**: `onOpenChange`, `onConfirm`, `onEscapeKeyDown`.
* **Validation**: `DestructiveSlugDialog` enables confirm button **only** when exact string matches; destructive buttons are never bound to default `Enter`.
* **Accessibility**: Radix `role="dialog"` (`alertdialog` for confirms), `aria-modal="true"`, strict focus trap, restores focus to trigger on close, `Esc` dismisses when allowed.
* **Responsive**: Centered on `sm+` with `max-h-[85vh]` scrollable body & pinned header/footer; bottom-anchored sheet on `<640px`.
* **Usage**: `<DestructiveSlugDialog open={open} title="Delete Organization" requiredPhrase="acme-events" confirmLabel="Schedule Deletion" onConfirm={scheduleDelete} />`

## 11. Drawer (`@repo/ui/core/drawer`)
Exports: `Drawer`, `InspectorDrawer`.
* **Purpose**: Slide-over side panel preserving background list/canvas scroll position for inspection, editing (`≤` multi-section forms), Pre-Publish Checklists, 360° profiles, Approvals, and AI Sidecar (`DOC-016` §8.8).
* **Variants**: `end` (right default in LTR, flips in RTL), `start` (mobile nav), `bottom` (mobile filter/select sheet). Widths: `sm` (`420px`), `md` (`520px`), `lg` (`640px`).
* **Props**:
```ts
interface DrawerProps {
  open: boolean; onOpenChange: (open: boolean) => void;
  side?: 'start' | 'end' | 'bottom'; size?: 'sm' | 'md' | 'lg';
  title: string; subtitle?: string; headerActions?: React.ReactNode;
  footer?: React.ReactNode; isDirty?: boolean; // triggers Discard prompt on close
  isModal?: boolean; // false for non-blocking docked Studio Inspector
  children: React.ReactNode;
}
```
* **States**: Closed, Opening/Closing (`320ms` transform), Open, Dirty-Close Guard (inline prompt), Loading (skeleton body), Error.
* **Events**: `onOpenChange`, `onDiscardConfirmed`.
* **Validation**: Intercepts outside-click and `Esc` when `isDirty === true` to prevent silent work loss.
* **Accessibility**: Focus trap when `isModal={true}`; non-modal docked drawers participate cleanly in page landmark tab order (`aside`); `aria-label` title.
* **Responsive**: Full-screen sheet (`100vw`) on `<768px` with sticky close button and safe-area inset bottom padding.
* **Usage**: `<Drawer open={!!selectedId} title="Attendee Profile" size="md" isDirty={dirty} onOpenChange={close}><Attendee360 /></Drawer>`

## 12. Tooltip (`@repo/ui/core/tooltip`)
* **Purpose**: Brief supplementary hover/focus text (`≤12 words`) explaining icon buttons, truncated cells, masked PII lock rules, or disabled constraints.
* **Variants**: `default` (inverse slate), `kbd` (displays shortcut badge e.g., `⌘K`).
* **Props**:
```ts
interface TooltipProps {
  content: React.ReactNode; shortcut?: string;
  side?: 'top' | 'bottom' | 'left' | 'right'; delayDuration?: number;
  children: React.ReactElement;
}
```
* **States**: Closed, Delayed-Open (`300ms`), Open (`z-120`), Closing.
* **Events**: `onOpenChange`.
* **Validation**: Never hide critical instructions, required rules, or error messages strictly inside tooltips (invisible on touch screens!).
* **Accessibility**: Radix `role="tooltip"`, triggered by both hover AND keyboard focus, dismissible via `Esc`, `aria-describedby` linked.
* **Responsive**: Hover-only micro-tooltips suppressed on touch-only devices (use inline helper text or popover instead).
* **Usage**: `<Tooltip content="Open Command Palette" shortcut="⌘K"><IconButton icon={<Search />} aria-label="Search" /></Tooltip>`

## 13. Dropdown (`@repo/ui/core/dropdown-menu`)
Exports: `DropdownMenu`, `ActionMenu`.
* **Purpose**: Contextual action menu (`⋮` overflow, `+ Create ▾` split menu, column chooser) supporting submenus, checkable items, keyboard shortcuts, and separated destructive zones.
* **Variants**: `default`, `checkboxItem`, `radioItem`, `destructiveItem`, `subMenu`.
* **Props**:
```ts
interface MenuActionItem {
  id: string; label: string; icon?: React.ReactNode; shortcut?: string;
  intent?: 'default' | 'danger'; disabled?: boolean; disabledReason?: string;
  onSelect: () => void; children?: MenuActionItem[];
}
interface DropdownMenuProps {
  trigger: React.ReactNode; items: Array<MenuActionItem | 'separator' | { heading: string }>;
  align?: 'start' | 'end'; width?: number;
}
```
* **States**: Closed, Open, Item Hover/Focus, Active, Disabled (with optional tooltip reason), Loading (async menu item).
* **Events**: `onSelect`, `onOpenChange`.
* **Validation**: Destructive items always placed after a separator at the bottom and route to `ConfirmDialog`.
* **Accessibility**: Radix `role="menu"`, `menuitem`, `menuitemcheckbox`, `Arrows` navigate, `Enter` executes, `Esc` closes and restores focus to trigger.
* **Responsive**: Collision-aware Popper flips automatically near viewport edges; `max-h-[70vh] overflow-y-auto`.
* **Usage**: `<ActionMenu trigger={<IconButton icon={<MoreVertical />} aria-label="Event actions" />} items={eventActions} />`

## 14. Tabs & Segmented Control (`@repo/ui/core/tabs`)
Exports: `Tabs`, `SegmentedControl`.
* **Purpose**: Switch between sibling views inside the same entity context (`Tabs`: Event Workspace, Settings, Form Logic) OR toggle mutually exclusive view modes (`SegmentedControl`: `Classic | Conversational`, `List | Grid | Calendar`, `Light | Dark`).
* **Variants**: `underline` (page sub-nav tabs), `segmented` (compact mode switcher inside muted track with nested radius math `r_outer 8 - p 4 = r_inner 4`).
* **Props**:
```ts
interface TabItem {
  value: string; label: string; icon?: React.ReactNode; count?: number; disabled?: boolean;
  href?: string; // URL-synced routing support
}
interface TabsProps {
  variant?: 'underline' | 'segmented'; value: string; onValueChange: (val: string) => void;
  items: TabItem[]; overflowMode?: 'scroll' | 'more-menu'; ariaLabel: string;
}
```
* **States**: Active (`aria-selected="true"`, bottom cobalt hairline or raised white pill), Inactive, Hover, Focus-visible, Disabled.
* **Events**: `onValueChange`.
* **Validation**: Never mix >7 visible horizontal tabs without enabling `overflowMode="more-menu"` (`DOC-016` §2.5).
* **Accessibility**: WAI-ARIA `tablist`/`tab`/`tabpanel`, `←/→` keys shift focus, `Home/End` jump ends, `whitespace-nowrap shrink-0`.
* **Responsive**: Horizontal scrollable strip w/ fade mask or automatic `"More ▾"` overflow popover on `<768px`.
* **Usage**: `<Tabs variant="underline" value={tab} onValueChange={setTab} items={eventTabs} overflowMode="more-menu" ariaLabel="Event sections" />`

## 15. Navigation (`@repo/ui/shell`)
Exports: `AppShell`, `TopContextBar`, `DomainRail`, `BottomTabBar`, `PublicHeader`.
* **Purpose**: Persistent application chrome implementing the exact multi-surface topology of `DOC-016` (`SRF-PUB`, `SRF-ORG`, `SRF-PWA-*`, `SRF-DEV`, `SRF-ADM`).
* **Variants**: `portal` (rail + 52px bar), `studio` (collapsed/hidden rail + 52px Studio Bar), `public` (3-zone 64px header), `pwa-attendee` (5-tab bottom bar), `pwa-staff` (4-tab dark HUD bar), `admin` (obsidian rail + impersonation slot).
* **Props**:
```ts
interface NavItem {
  id: string; label: string; href: string; icon: React.ReactNode;
  badgeCount?: number; section?: string; requiredPermission?: string;
}
interface AppShellProps {
  surface: 'org' | 'dev' | 'admin'; navItems: NavItem[];
  isRailCollapsed?: boolean; onToggleRail?: () => void;
  topBar: React.ReactNode; banner?: React.ReactNode; children: React.ReactNode;
}
```
* **States**: Active route (`aria-current="page"`), Expanded (`236px`), Collapsed (`60px` icon-only w/ tooltips), Mobile Drawer Open, Offline Banner Visible.
* **Events**: `onToggleRail`, `onNavigate`.
* **Validation**: Items requiring permissions omitted cleanly when unauthorized (server remains authoritative!).
* **Accessibility**: Skip-to-main link (`#main-content`), `<nav aria-label="Primary">`, single-line labels, `≤15%` mobile sticky cap.
* **Responsive**: Rail persistent `xl+`, auto-collapsed `lg`, slide-over drawer `<1024px`.
* **Usage**: `<AppShell surface="org" navItems={filteredNav} topBar={<TopContextBar />} banner={quotaBanner}>{children}</AppShell>`

## 16. Breadcrumbs (`@repo/ui/core/breadcrumbs`)
* **Purpose**: Show hierarchical path for views **≥2 levels deep** (`Events / Global Summit 2027 / Tickets`). Never renders as redundant single item.
* **Variants**: `default` (slash `/` separator), `chevron` (`›`), `collapsible` (ellipsis middle popover on narrow screens).
* **Props**:
```ts
interface BreadcrumbSegment { label: string; href?: string; onClick?: () => void; }
interface BreadcrumbsProps { items: BreadcrumbSegment[]; separator?: 'slash' | 'chevron'; maxVisibleMobile?: number; }
```
* **States**: Ancestor link (muted → primary on hover), Current segment (`aria-current="page"`, medium ink), Focus-visible, Truncated popover.
* **Events**: `onClick` / navigation.
* **Validation**: Last item automatically marked current & non-link.
* **Accessibility**: `<nav aria-label="Breadcrumb"><ol>...</ol></nav>`, decorative separator `aria-hidden="true"`.
* **Responsive**: Middle segments collapse into interactive `…` dropdown below `768px`, keeping root + current visible.
* **Usage**: `<Breadcrumbs items={[{ label: 'Events', href: '/events' }, { label: event.title, href: `/events/${id}` }, { label: 'Tickets' }]} />`

## 17. Card & StatCard (`@repo/ui/core/card`)
Exports: `Card`, `CardHeader`, `CardContent`, `CardFooter`, `StatCard`.
* **Purpose**: Single-elevation structural container for dashboards, settings sections, and KPI summaries. **Never nest bordered cards inside bordered cards.**
* **Variants**: `bordered` (`1px` hairline, no shadow — default), `elevated` (soft shadow, no border), `interactive` (hover border lift, clickable), `flat` (sunken subtle tint).
* **Props**:
```ts
interface CardProps extends React.HTMLAttributes<HTMLElement> {
  variant?: 'bordered' | 'elevated' | 'interactive' | 'flat';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  as?: 'div' | 'section' | 'article';
}
interface StatCardProps {
  label: string; value: string | number; delta?: { value: string; trend: 'up' | 'down' | 'neutral'; label?: string };
  sparklineData?: number[]; href?: string; isLoading?: boolean; error?: string;
}
```
* **States**: Default, Hover (`interactive`), Focus-visible (if link/button), Loading (skeleton matching exact height), Error (inline retry), Empty.
* **Events**: `onClick` (interactive variant only).
* **Validation**: `StatCard` enforces `tabular-nums` and concise `delta` units (e.g., `"+14.2% vs prior 30d"`).
* **Accessibility**: Clickable cards wrap single semantic `<a>`/`<button>` rather than `onClick` on `<div>`; sparkline marked `aria-hidden` with textual delta alternative.
* **Responsive**: Fluid inside CSS grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6`).
* **Usage**: `<StatCard label="Paid Tickets" value="4,280" delta={{ value: '+18.4%', trend: 'up', label: 'vs last 30d' }} href="/analytics" />`

## 18. Table / DataTable (`@repo/ui/data/data-table`)
Powered by **TanStack Table v9 + Virtualizer** (`DOC-013`).
* **Purpose**: Enterprise high-density grid for 100K+ submissions, orders, CRM contacts, ledger journals, audit logs, and workflow runs.
* **Variants**: `default`, `selectable` (checkboxes + floating sticky Bulk Action Bar), `virtualized` (windowed scrolling), `sortable`, `density` (`comfortable` `44px` / `compact` `34px`).
* **Props**:
```ts
interface DataTableProps<TData> {
  columns: ColumnDef<TData>[]; data: TData[]; getRowId: (row: TData) => string;
  isLoading?: boolean; error?: ApiProblemError; onRetry?: () => void;
  sorting?: SortingState; onSortingChange?: (s: SortingState) => void;
  selection?: Record<string, boolean>; onSelectionChange?: (s: Record<string, boolean>) => void;
  bulkActions?: React.ReactNode; emptyState?: React.ReactNode; filteredEmptyState?: React.ReactNode;
  density?: 'comfortable' | 'compact'; stickyFirstColumn?: boolean;
  onRowClick?: (row: TData) => void;
}
```
* **States**: Populated, Loading (`TableSkeleton` exact row delta `≤2px`), Hover row, Selected row, Sorted column (`aria-sort`), Empty (First-Run vs Filtered Zero), Error (inline retry + `ERR-###`), Masked PII cells (`m•••@ex••••.com` + lock tooltip).
* **Events**: `onSortingChange`, `onSelectionChange`, `onRowClick`, `onRetry`.
* **Validation**: Numeric/currency/date columns **must** right-align with `tabular-nums`; never use client-side sorting on cursor-paginated 100K+ server sets without signaling `manualSorting`.
* **Accessibility**: Semantic `<table>` / `role="grid"`, `scope="col"`, `aria-sort`, keyboard row navigation, screen-reader PII mask labels.
* **Responsive**: Horizontal scroll with pinned primary identifier column (`sticky start-0`) + subtle edge shadow; optional mobile card-list slot `<640px`.
* **Usage**: `<DataTable columns={orderCols} data={orders} getRowId={(o) => o.id} bulkActions={<OrderBulkBar />} stickyFirstColumn />`

## 19. Pagination (`@repo/ui/data/cursor-pagination`)
* **Purpose**: Deterministic **cursor-based pagination** matching `DOC-014` (`limit <= 100`) — never slow broken SQL offsets on 1M+ row tables.
* **Variants**: `cursor` (default: `Previous · Next` + page size `25/50/100`), `compact` (mobile/drawer).
* **Props**:
```ts
interface CursorPaginationProps {
  hasPrevious: boolean; hasNext: boolean; pageSize: 25 | 50 | 100;
  shownCount: number; totalEstimate?: number; isLoading?: boolean;
  onPrevious: () => void; onNext: () => void; onPageSizeChange: (size: 25 | 50 | 100) => void;
}
```
* **States**: Default, Loading (disables buttons cleanly), Start/End boundary disabled, Compact.
* **Events**: `onPrevious`, `onNext`, `onPageSizeChange`.
* **Validation**: `totalEstimate` labeled explicitly (`"~12,400"` or exact only when cheap/indexed).
* **Accessibility**: `<nav aria-label="Pagination">`, descriptive labels (`"Previous page"`, `"Next page"`).
* **Responsive**: Hides page-size dropdown into compact select on `<640px`.
* **Usage**: `<CursorPagination hasPrevious={page.hasPrev} hasNext={page.hasNext} pageSize={25} shownCount={rows.length} onNext={loadNext} onPrevious={loadPrev} onPageSizeChange={setSize} />`

## 20. Search (`@repo/ui/core/search-input` & `@repo/ui/shell/command-palette`)
Exports: `SearchInput`, `CommandPalette` (`⌘K` / `Ctrl+K`).
* **Purpose**: Debounced inline list search (`/` shortcut) + global permission-filtered Command Palette jumping across Events, Forms, Contacts, Workflows, Reports, and Create commands (`DOC-016` §8.6).
* **Variants**: `inline` (`240–320px` toolbar), `command-palette` (centered modal overlay w/ prefixes `ev:`, `fm:`, `ct:`, `wf:`).
* **Props**:
```ts
interface SearchInputProps {
  value: string; onChange: (val: string) => void; placeholder?: string;
  debounceMs?: number; isLoading?: boolean; shortcutHint?: string; // '/'
  matchCount?: number;
}
interface CommandPaletteProps {
  open: boolean; onOpenChange: (open: boolean) => void;
  recentItems: CommandItem[]; quickActions: CommandItem[];
  onSearch: (query: string) => Promise<CommandItem[]>;
}
```
* **States**: Idle, Typing/Debouncing (`300ms`), Loading, Results, Empty (`"No matches for 'query'"` + Clear), Error (preserves static nav actions!).
* **Events**: `onChange`, `onSelect`, `onOpenChange`.
* **Validation**: Escapes query cleanly; respects user's effective RBAC permissions (never returns unauthorized entities).
* **Accessibility**: `role="search"`, `combobox` + `listbox`, `↑/↓` select, `Enter` navigate, `Esc` dismiss, focus trap on `CommandPalette`.
* **Responsive**: Inline shrinks fluidly on mobile; Command Palette expands to full top-anchored dialog on `<640px`.
* **Usage**: `<SearchInput value={q} onChange={setQ} placeholder="Search attendees..." matchCount={rows.length} shortcutHint="/" />`

## 21. Filters (`@repo/ui/data/filter-bar`)
Exports: `FilterBar`, `ActiveFilterChips`, `SavedViewsPicker`.
* **Purpose**: URL-synced horizontal filter toolbar (max `4` inline facets + `+ Filter` overflow popover), active dismissible chips, and saved filter presets (`DOC-016` §8.5).
* **Variants**: `inline`, `popover-only` (mobile/compact).
* **Props**:
```ts
interface FilterFacet { key: string; label: string; type: 'select' | 'multi' | 'date' | 'boolean'; options?: SelectOption[]; }
interface FilterBarProps {
  facets: FilterFacet[]; activeValues: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void; onClearAll: () => void;
  search?: React.ReactNode; savedViews?: Array<{ id: string; name: string }>;
  onSelectView?: (viewId: string) => void; onSaveView?: (name: string) => void;
}
```
* **States**: Default, Facet Active (highlighted trigger + count), Popover Open, Empty Active, Loading.
* **Events**: `onChange`, `onClearAll`, `onSelectView`, `onSaveView`.
* **Validation**: Syncs filter state bidirectionally to URL search params (shareable, back-button safe).
* **Accessibility**: Each chip includes explicit accessible remove button (`"Remove filter Status: Published"`).
* **Responsive**: Collapses into single `"Filters (N)"` button opening bottom-sheet Drawer below `768px`.
* **Usage**: `<FilterBar facets={eventFacets} activeValues={filters} onChange={setFilter} onClearAll={resetFilters} search={<SearchInput ... />} />`

## 22. Badge (`@repo/ui/core/badge`)
Exports: `StatusBadge`, `CountBadge`.
* **Purpose**: Compact indicator reserved strictly for **actionable lifecycle/semantic statuses** (`LIVE`, `DRAFT`, `PAID`, `PENDING_APPROVAL`, `PAST_DUE`, `QUARANTINED`) and numeric unread counts. **Never wrap static tags, dates, or categories in pill badges** (render those as unboxed text with `·` separators per Zero-Pill Rule!).
* **Variants**: `neutral`, `info`, `success`, `warning`, `error`, `accent` (AI draft). `shape`: subtle rounded rectangle (`rounded-sm 6px`), `CountBadge` compact numeric.
* **Props**:
```ts
interface StatusBadgeProps {
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'error' | 'accent';
  label: string; icon?: React.ReactNode; size?: 'sm' | 'md';
  isLiveStream?: boolean; // ONLY true for real active WebSocket/live connections
}
```
* **States**: Static semantic tint (zero pulsing unless `isLiveStream={true}`!).
* **Events**: None (non-interactive; use `Button` or `FilterChip` for clickable elements!).
* **Validation**: Icon + text pairing required for semantic statuses (no hue-only or dot-only badges).
* **Accessibility**: Readable `11–12px` text with `≥4.5:1` contrast; `aria-label` clarifies count badges (`"5 pending approvals"`).
* **Responsive**: `whitespace-nowrap shrink-0` single-line guaranteed.
* **Usage**: `<StatusBadge tone="success" icon={<CheckCircle2 className="size-3.5" />} label="Published" />`

## 23. Alert (`@repo/ui/core/alert`)
Exports: `AlertBanner`, `SystemLifecycleBanner`.
* **Purpose**: Persistent contextual guidance inside pages/forms (`AlertBanner`) or sticky workspace-wide lifecycle alerts (`Quota ≥80%/95%/100%`, `PAST_DUE_GRACE`, `SCHEDULED_DELETION`, `Impersonation Guard`, `Offline`). **Clean all-around `1px` hairline + icon + tint wash — never thick left border stripes!**
* **Variants**: `info`, `success`, `warning`, `error`, `impersonation` (crimson solid on `SRF-ADM`).
* **Props**:
```ts
interface AlertBannerProps {
  tone: 'info' | 'success' | 'warning' | 'error' | 'impersonation';
  title: string; description?: React.ReactNode;
  errId?: string; correlationId?: string;
  action?: React.ReactNode; isDismissable?: boolean; onDismiss?: () => void;
}
```
* **States**: Visible, Dismissing, Action-Loading.
* **Events**: `onDismiss`, action click.
* **Validation**: Displays copyable `correlationId` for `5xx` errors (`DOC-014`); `impersonation` cannot be dismissed without revoking session!
* **Accessibility**: `role="alert"` for `error`/`impersonation`/`warning`, `role="status"` for `info`/`success`.
* **Responsive**: Stacks action CTA cleanly below copy on `<640px`.
* **Usage**: `<AlertBanner tone="warning" title="Quota at 92%" description="Approaching monthly submissions limit." action={<Button size="sm">View Usage</Button>} />`

## 24. Toast (`@repo/ui/core/toast`)
Exports: `Toaster`, `toast()` imperative API.
* **Purpose**: Transient low-risk feedback (`Saved`, `Link copied`, `Export queued`). **Never put critical legal, payment, or validation errors solely inside disappearing toasts!**
* **Variants**: `neutral`, `success`, `warning`, `error`, `info`.
* **Props**:
```ts
interface ToastOptions {
  tone?: 'neutral' | 'success' | 'warning' | 'error' | 'info';
  title: string; description?: string;
  action?: { label: string; onClick: () => void }; // e.g., Undo
  durationMs?: number; // Default 4000; 7000 when Undo present; Infinity for manual dismiss
}
```
* **States**: Entering, Visible (max `3` stacked), Paused-on-hover/focus, Exiting.
* **Events**: `action.onClick`, `onDismiss`.
* **Validation**: Auto-pauses dismiss timer when hovered or keyboard-focused (WCAG `2.2.1`).
* **Accessibility**: `aria-live="polite"` (`assertive` for rare error), keyboard-reachable close/undo buttons.
* **Responsive**: Bottom-right desktop (`24px` inset); top-center mobile (`≤16px` margin).
* **Usage**: `toast({ tone: 'success', title: 'Event archived', action: { label: 'Undo', onClick: restoreEvent } })`

## 25. Progress Indicator (`@repo/ui/core/progress`)
Exports: `ProgressBar`, `CircularProgress`, `StepIndicator`, `QuotaMeter`.
* **Purpose**: Communicate completion, upload transfer, onboarding step progress, sold/capacity inventory, and SaaS soft-grace quota consumption.
* **Variants**: `linear`, `circular`, `indeterminate`, `segmented-steps`, `quota` (displays `80%` amber & `100%` soft-grace buffer markers).
* **Props**:
```ts
interface ProgressBarProps {
  label: string; value: number; max?: number; isIndeterminate?: boolean;
  tone?: 'primary' | 'success' | 'warning' | 'error' | 'accent';
  valueDisplay?: string; // e.g. "420 / 500"
}
interface StepIndicatorProps {
  steps: Array<{ id: string; label: string; status: 'complete' | 'current' | 'upcoming' | 'error' }>;
  orientation?: 'horizontal' | 'vertical';
}
```
* **States**: `0%`, In-Progress, Threshold Warning (`≥80%`), Over-Limit Soft-Grace (`>100%`), Complete, Indeterminate.
* **Events**: Optional `onStepClick` (completed steps only).
* **Validation**: Clamps visual bar `0–100%` while displaying exact numeric ratio (`tabular-nums`).
* **Accessibility**: `role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-label`; `StepIndicator` marks `aria-current="step"`.
* **Responsive**: `StepIndicator` collapses labels into compact `"Step 2 of 4 · Organization Profile"` bar on `<640px`.
* **Usage**: `<QuotaMeter label="Monthly AI Budget" value={420} max={500} valueDisplay="$420 / $500" />`

## 26. Skeleton Loader (`@repo/ui/core/skeleton`)
Exports: `Skeleton`, `TableSkeleton`, `CardSkeleton`, `StudioSkeleton`.
* **Purpose**: Low-contrast geometry-matched loading placeholders (`Δ ≤ 2px` from loaded content) preventing layout shifts (`CLS ≤ 0.1`).
* **Variants**: `text`, `rect`, `circle`, `table` (`rows`, `columns`), `card`, `studio`.
* **Props**:
```ts
interface SkeletonProps { className?: string; variant?: 'text' | 'rect' | 'circle'; isAnimated?: boolean; }
interface TableSkeletonProps { rows?: number; columns?: number; density?: 'comfortable' | 'compact'; }
```
* **States**: Shimmering (`1.5s linear`), Static (`prefers-reduced-motion`).
* **Events**: None.
* **Validation**: Must match exact row heights (`44px` / `34px`) and card paddings of live components.
* **Accessibility**: Individual bars `aria-hidden="true"`; wrapping container announces `aria-busy="true"` + polite `sr-only` `"Loading content..."`.
* **Responsive**: Mirrors responsive grid column counts of the target screen.
* **Usage**: `{isLoading ? <TableSkeleton rows={8} columns={6} density={density} /> : <DataTable ... />}`

---

# Part B — Advanced SaaS Components (16)

## 27. Organization Switcher (`@repo/ui/shell/org-workspace-switcher`)
* **Purpose**: Dual breadcrumb popover navigating `Tenant / Organization → Department (≤3 levels) → Workspace` with unmistakable **Agency Color Marker**, pending invite badge, and `+ Create Organization` trigger (`DOC-016` §2.4, §7).
* **Variants**: `topbar` (expanded `Org / Workspace` breadcrumb), `rail-compact` (collapsed mobile/icon trigger).
* **Props**:
```ts
interface WorkspaceNode { id: string; name: string; colorToken: AgencyColorKey; role: string; departmentPath?: string; }
interface OrgSummary { id: string; name: string; slug: string; status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE_GRACE' | 'SUSPENDED'; workspaces: WorkspaceNode[]; }
interface OrgWorkspaceSwitcherProps {
  organizations: OrgSummary[]; activeOrgId: string; activeWorkspaceId: string; pendingInviteCount?: number;
  onSelectWorkspace: (orgId: string, workspaceId: string) => Promise<void>;
  onCreateOrganization: () => void; onOpenInvites: () => void;
}
```
* **States**: Closed, Open (searchable popover), Switching (global transition spinner), Empty search, Suspended org indicator (amber/crimson badge w/ Billing link), Error (rollback to previous active org).
* **Events**: `onSelectWorkspace`, `onCreateOrganization`, `onOpenInvites`.
* **Validation**: **Mandatory Security Contract** — `onSelectWorkspace` clears TanStack Query cache (`queryClient.clear()`) and resets transient Zustand studio state before rendering target workspace (`DOC-011` §1.2).
* **Accessibility**: ARIA `combobox`/`listbox` keyboard traversal, explicit active checkmark, color dot paired with text workspace name (never color-only!).
* **Responsive**: Truncates gracefully in `52px` bar (`max-w-[140px] sm:max-w-[260px]`); opens bottom sheet on `<640px`.
* **Usage**: `<OrgWorkspaceSwitcher organizations={orgs} activeOrgId={org.id} activeWorkspaceId={ws.id} onSelectWorkspace={switchWs} ... />`

## 28. User Menu (`@repo/ui/shell/user-menu`)
* **Purpose**: Account hub exposing personal identity settings, MFA/Active Sessions, Appearance (`Light`/`Dark`/`System`), Density (`Comfortable`/`Compact`), Language, cross-surface switching (`Attendee`/`Developer`/`Super Admin`), and Sign Out.
* **Variants**: `portal` (avatar + optional name), `pwa-compact` (avatar only).
* **Props**:
```ts
interface UserMenuProps {
  user: { name: string; email: string; avatarUrl?: string; roleLabel: string; hasMfa: boolean };
  theme: 'light' | 'dark' | 'system'; onThemeChange: (t: 'light' | 'dark' | 'system') => void;
  density: 'comfortable' | 'compact'; onDensityChange: (d: 'comfortable' | 'compact') => void;
  availableSurfaces: Array<'org' | 'attendee' | 'developer' | 'admin'>;
  onNavigate: (href: string) => void; onSignOut: () => Promise<void>;
}
```
* **States**: Closed, Open, Signing Out (loading disabled state), Fallback Initials Avatar (zero broken `<img>`).
* **Events**: `onThemeChange`, `onDensityChange`, `onNavigate`, `onSignOut`.
* **Validation**: Never expose `admin` surface option unless user holds verified platform role claim (`PER-01`/`02`).
* **Accessibility**: Radix `DropdownMenu`, `role="menuitemradio"` for theme/density switches, avatar `alt` fallback.
* **Responsive**: Compact circular avatar trigger on `<1024px`.
* **Usage**: `<UserMenu user={me} theme={theme} onThemeChange={setTheme} density={density} onDensityChange={setDensity} availableSurfaces={surfaces} ... />`

## 29. Event Card (`@repo/ui/events/event-card`)
* **Purpose**: Concise summary card for Events Hub grid views and Dashboard `Live & Upcoming` panels (`SCR-EVT-01`, `SCR-DSH-01`). **Zero pill sandwich** — clean cover image (w/ measured scrim), direct title, unboxed `Date · Venue · Format` metadata, inline status indicator, and sold/capacity progress bar.
* **Variants**: `grid` (vertical card w/ 16:9 cover), `compact-row` (horizontal dashboard strip), `public` (attendee microsite list card).
* **Props**:
```ts
interface EventCardProps {
  id: string; title: string; slug: string; status: EventLifecycleStatus;
  startAtIso: string; timezone: string; format: 'IN_PERSON' | 'VIRTUAL' | 'HYBRID';
  venueLabel?: string; coverUrl?: string; soldCount: number; capacity: number;
  waitlistCount?: number; revenueFormatted?: string; canManage?: boolean;
  onOpen: (id: string) => void; onQuickAction?: (action: 'copy-url' | 'checkin' | 'analytics' | 'duplicate', id: string) => void;
}
```
* **States**: Default, Hover (subtle border emphasis + image zoom `scale(1.02)`), Focus-visible, Loading (`CardSkeleton`), Missing cover (domain CSS/SVG fallback — zero broken images!), Sold-Out (highlights waitlist count).
* **Events**: `onOpen`, `onQuickAction`.
* **Validation**: Formats date strictly in event's IANA `timezone` with short TZ label (`"Oct 14, 2027 · 9:00 AM EDT"`).
* **Accessibility**: Single semantic card link + separate keyboard-reachable overflow menu button (no nested interactive tags!).
* **Responsive**: `grid-cols-1 md:grid-cols-2 xl:grid-cols-3`.
* **Usage**: `<EventCard {...event} soldCount={412} capacity={500} onOpen={openEvent} onQuickAction={handleAction} />`

## 30. Event Status Indicator (`@repo/ui/events/event-status-indicator`)
* **Purpose**: Canonical, single-source visual mapper for the **Event Lifecycle State Machine** (`DOC-011` / `DOC-016`): `DRAFT`, `PENDING_APPROVAL`, `PUBLISHED`, `LIVE`, `PAUSED`, `SOLD_OUT`, `ENDED`, `CANCELLED`, `ARCHIVED`.
* **Variants**: `badge` (icon + uppercase micro-label), `inline` (clean text + icon inside dense tables).
* **Props**:
```ts
type EventLifecycleStatus =
  | 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'LIVE'
  | 'PAUSED' | 'SOLD_OUT' | 'ENDED' | 'CANCELLED' | 'ARCHIVED';
interface EventStatusIndicatorProps {
  status: EventLifecycleStatus; variant?: 'badge' | 'inline'; showTooltip?: boolean;
  updatedAtIso?: string;
}
```
* **States**: Exact semantic mapping (`LIVE` = Success + live Radio icon, `DRAFT` = Neutral + FileEdit, `PENDING_APPROVAL` = Warning + Clock, `PUBLISHED` = Info + Globe, `SOLD_OUT` = Warning + TicketCheck, `PAUSED` = Warning + Pause, `CANCELLED` = Error + XCircle, `ENDED`/`ARCHIVED` = Neutral + Archive).
* **Events**: None (tooltip hover/focus only).
* **Validation**: Exhaustive TypeScript switch — fails build if a new lifecycle state lacks visual mapping.
* **Accessibility**: Always icon + readable text label (zero hue-only dots!).
* **Responsive**: Single-line `whitespace-nowrap`.
* **Usage**: `<EventStatusIndicator status={event.status} showTooltip />`

## 31. Attendee Table (`@repo/ui/events/attendee-table`)
* **Purpose**: Domain wrapper over `DataTable` preconfigured for Event Attendees (`SCR-EVT-12`, `SCR-ATT-01`) with **Buyer/Attendee linkage, Ticket Tier, Check-In state, Waiver Signed state, Tags, RBAC PII Masking**, and Bulk Actions (`Message`, `Tag`, `Print Badges`, `Export`, `Resend QR`).
* **Variants**: `event-scoped` (includes session check-in badge), `workspace-directory` (adds Event column).
* **Props**:
```ts
interface AttendeeRow {
  id: string; fullName: string; email: string; isEmailMasked: boolean;
  ticketTier: string; orderCode: string; paymentStatus: string;
  checkInStatus: 'NOT_CHECKED_IN' | 'CHECKED_IN' | 'REVOKED'; checkedInAt?: string;
  waiverStatus: 'NOT_REQUIRED' | 'PENDING' | 'SIGNED'; tags: string[];
}
interface AttendeeTableProps {
  rows: AttendeeRow[]; isLoading?: boolean; error?: ApiProblemError;
  canViewUnmaskedPii: boolean; canMessage: boolean; canRefund: boolean;
  onOpenProfile: (id: string) => void;
  onBulkAction: (action: 'message' | 'tag' | 'export' | 'badges' | 'resend-qr', ids: string[]) => void;
}
```
* **States**: Populated, Loading, Selected (sticky Bulk Action Bar), Filtered Empty, First-Run Empty, PII Masked, Error (`ERR-063` async export fallback note).
* **Events**: `onOpenProfile`, `onBulkAction`, cursor pagination & filter callbacks.
* **Validation**: Masks emails/phones automatically when `canViewUnmaskedPii === false` (server enforces too — UI mirrors cleanly!).
* **Accessibility**: Full table keyboard semantics + `aria-label` on masked PII lock icons.
* **Responsive**: Pinned attendee name column; secondary cols hidden progressively below `1024px` (accessible inside 360° Drawer).
* **Usage**: `<AttendeeTable rows={attendees} canViewUnmaskedPii={canSeePii} onOpenProfile={open360} onBulkAction={runBulk} />`

## 32. Registration Summary (`@repo/ui/events/registration-summary`)
Safe for `apps/web-public` checkout (`SCR-PUB-10`).
* **Purpose**: Sticky checkout order breakdown showing ticket line items, **15-minute atomic inventory hold countdown**, promo code entry, tax breakdown, **`0%` platform surcharge transparency** (on eligible plans), and server-calculated integer minor-unit totals.
* **Variants**: `checkout-sidebar` (desktop sticky), `checkout-accordion` (mobile collapsible top bar), `confirmation` (frozen receipt state).
* **Props**:
```ts
interface OrderLineItem { id: string; label: string; quantity: number; unitMinor: number; lineTotalMinor: number; }
interface RegistrationSummaryProps {
  currency: string; lineItems: OrderLineItem[]; subtotalMinor: number;
  discountMinor?: number; taxMinor?: number; totalMinor: number;
  holdExpiresAtIso?: string; promoCode?: string; promoError?: string;
  platformFeeNote?: string; isLoadingTotals?: boolean;
  onApplyPromo?: (code: string) => Promise<void>; onRemovePromo?: () => void;
}
```
* **States**: Empty cart, Active Hold (`tabular-nums` timer e.g. `14:32`), Hold Warning (`<2:00` amber + polite SR alert), Hold Expired (`410 ERR-035` crimson lock + Re-Select CTA), Recalculating shimmer, Promo Applied / Invalid (`422`).
* **Events**: `onApplyPromo`, `onRemovePromo`, `onHoldExpired`.
* **Validation**: Never computes authoritative payable total client-side — displays strictly server-returned integer minor units (`@repo/pricing-math` preview only).
* **Accessibility**: `<aside aria-label="Order summary">`, timer announces only at key thresholds (`5:00`, `2:00`, `0:30`, `0:00`) — never spams screen reader every second!
* **Responsive**: Sticky right column `lg+`; collapsible summary header bar on `<1024px`.
* **Usage**: `<RegistrationSummary currency="USD" lineItems={items} totalMinor={24500} holdExpiresAtIso={hold.expiresAt} onApplyPromo={applyPromo} />`

## 33. Ticket Card (`@repo/ui/events/ticket-card`)
Exports: `TicketTierCard` (organizer/checkout selection), `AttendeePassCard` (QR wallet).
* **Purpose**: Serve both **organizer/buyer tier selection** (price, sales window, sold/held meter, qty stepper) and **attendee digital QR pass** (`SRF-PWA-ATT` — pure `#FFFFFF` QR quiet zone, auto-brightness hint, offline verification indicator, transfer/add-wallet actions).
* **Variants**: `tier-manage` (organizer), `tier-select` (checkout w/ qty stepper), `qr-pass` (wallet card).
* **Props**:
```ts
interface TicketTierCardProps {
  mode: 'manage' | 'select'; id: string; name: string; description?: string;
  priceMinor: number; currency: string; availableQty: number; totalCap: number;
  status: 'ON_SALE' | 'SOLD_OUT' | 'UPCOMING' | 'HIDDEN' | 'ENDED';
  selectedQty?: number; onQtyChange?: (qty: number) => void; onEdit?: () => void;
}
interface AttendeePassCardProps {
  eventTitle: string; attendeeName: string; tierName: string; orderCode: string;
  qrPayload: string; seatOrTrack?: string; isOfflineVerified: boolean;
  onBrightnessBoost?: () => void; onTransfer?: () => void; onDownloadPdf?: () => void;
}
```
* **States**: Available, Low Stock (`<10%`), Sold Out (switches CTA to `"Join Waitlist"`), Hidden Access-Code tier, Checked-In (pass muted w/ timestamp), Revoked/Transferred (`INVALID` watermark stamp).
* **Events**: `onQtyChange`, `onEdit`, `onBrightnessBoost`, `onTransfer`, `onDownloadPdf`.
* **Validation**: Enforces min/max per-order ticket limits cleanly inside stepper (`sold + held <= cap`).
* **Accessibility**: Stepper buttons explicitly labeled (`"Increase quantity of VIP Pass"` / `"Decrease..."`); QR image has accessible order-code text alternative directly beneath.
* **Responsive**: Stacked full-width mobile (`QR ≥ 220×220px` crisp SVG); clean 2-col or list layout on desktop.
* **Usage**: `<AttendeePassCard eventTitle="Summit 2027" attendeeName="A. Rivera" tierName="VIP" orderCode="ORD-9281" qrPayload={sig} isOfflineVerified />`

## 34. Form Field Editor (`@repo/ui/forms/form-field-editor`)
Isolated inside `@repo/ui/forms` (**banned from `apps/web-public`**).
* **Purpose**: Interactive authoring card representing a single form field on the `FormCanvas` (`SCR-FRM-02`) with drag handle, inline editable label, live input preview, subtle rule markers (`Required`, `Logic`, `Formula`, `CRM`, `Hidden`), and quick duplicate/delete toolbar.
* **Variants**: `classic` (grid row item), `conversational` (focused single-question deck card), `page-break`, `repeating-group`.
* **Props**:
```ts
interface FormFieldEditorProps {
  field: FormFieldAst; index: number; isSelected: boolean; isDragging?: boolean;
  columnSpan: 1 | 2; hasConditionalLogic: boolean; hasFormula: boolean; isCrmMapped: boolean;
  hasAccessibilityIssue?: boolean; onSelect: (id: string) => void;
  onUpdateLabel: (id: string, label: string) => void;
  onDuplicate: (id: string) => void; onDelete: (id: string) => void;
  onMove: (id: string, direction: 'up' | 'down') => void;
}
```
* **States**: Default, Hover (subtle drag handle reveal), Selected (Signal Cobalt hairline border + floating top-end action bar), Dragging (`opacity-70` + lift shadow), Error/A11y-Warning (amber triangle icon linking Inspector), Disabled/Locked (published read-only preview).
* **Events**: `onSelect`, `onUpdateLabel`, `onDuplicate`, `onDelete`, `onMove`.
* **Validation**: Surfaces non-blocking rule conflict badge (e.g., hidden required field `EC-022`) and WCAG contrast warnings inline.
* **Accessibility**: Full keyboard reorder (`Alt+↑/↓` + `@dnd-kit` keyboard sensor), action icons stay keyboard-focusable (not hover-only!).
* **Responsive**: Column span `2` automatically renders full-width inside mobile preview viewport simulation.
* **Usage**: `<FormFieldEditor field={f} index={i} isSelected={selId === f.id} columnSpan={f.span} onSelect={setSelId} ... />`

## 35. Form Canvas (`@repo/ui/forms/form-canvas`)
Isolated inside `@repo/ui/forms`.
* **Purpose**: Fluid pasteboard hosting the live Classic or Conversational form authoring surface with `@dnd-kit` drop zones, hairline insertion indicators, `/` slash-command inline field picker, multi-page tabs, and viewport width simulator (`Desktop 1280 · Tablet 768 · Mobile 390`).
* **Variants**: `classic`, `conversational`, `preview-readonly`.
* **Props**:
```ts
interface FormCanvasProps {
  mode: 'classic' | 'conversational'; previewViewport: 'desktop' | 'tablet' | 'mobile';
  pages: FormPageAst[]; activePageId: string; selectedFieldIds: string[];
  autosaveStatus: 'saved' | 'saving' | 'offline-queued' | 'conflict';
  onDropField: (fieldType: string, targetPageId: string, targetIndex: number) => void;
  onReorderField: (fieldId: string, toIndex: number) => void;
  onOpenSlashInsert: (anchor: { pageId: string; index: number }) => void;
  onSelectField: (id: string, additive: boolean) => void;
}
```
* **States**: Empty Page (`"Click a field or type / to start"` + `"Generate w/ AI"` CTA), Drag-Over (cobalt `2px` hairline drop indicator), Multi-Selected (`Shift+Click`), Conflict Banner (`409 ERR-022`), Offline Queued, Loading (`StudioSkeleton`).
* **Events**: `onDropField`, `onReorderField`, `onOpenSlashInsert`, `onSelectField`, `onPageChange`.
* **Validation**: Rejects nested repeating groups exceeding max depth; highlights unreachable pages post-logic check.
* **Accessibility**: Live region announces drag picks & drops (`"Moved Email field to position 3 of 8"`).
* **Responsive**: Simulated viewport frame constrains paper width while outer studio remains responsive; auto-collapses side rails below `1280px`.
* **Usage**: `<FormCanvas mode={mode} previewViewport={vp} pages={ast.pages} activePageId={pageId} onDropField={insertField} ... />`

## 36. Property Inspector (`@repo/ui/forms/property-inspector`)
Isolated inside `@repo/ui/forms` / reusable in `Website` & `Workflow` studios.
* **Purpose**: Contextual right docked panel (`320px`) displaying **strictly schema-applicable properties** for the selected canvas node/field (or global document settings when deselected), organized into `Content · Validation · Data / CRM · Advanced` tabs.
* **Variants**: `field-inspector`, `form-settings`, `workflow-node-inspector`, `site-block-inspector`.
* **Props**:
```ts
interface InspectorTab { id: string; label: string; content: React.ReactNode; hasError?: boolean; }
interface PropertyInspectorProps {
  entityTypeLabel: string; entityTitle: string; tabs: InspectorTab[];
  activeTabId: string; onTabChange: (id: string) => void;
  footerMeta?: React.ReactNode; onClose?: () => void;
}
```
* **States**: Selected Entity, Empty/No Selection (shows Global Form/Workflow properties), Validation Error Dot on tab, Read-Only (locked version), Dirty autosaving.
* **Events**: `onTabChange`, `onClose`, field mutations passed down cleanly via React Hook Form.
* **Validation**: Presets for regex prevent ReDoS patterns; `fieldId` auto-validates unique `snake_case`; displays inline WCAG AA contrast ratio when editing colors.
* **Accessibility**: `<aside aria-label="Property Inspector">`, tablist keyboard navigation, `Esc` closes overlay drawer on tablet/mobile.
* **Responsive**: Docked `300–340px` pane on `xl+`; slide-over `Drawer` on `<1280px`.
* **Usage**: `<PropertyInspector entityTypeLabel="Single Choice" entityTitle={field.label} tabs={tabs} activeTabId={tab} onTabChange={setTab} />`

## 37. Workflow Node (`@repo/ui/workflow/workflow-node`)
Isolated inside `@repo/ui/workflow` (`@xyflow/react`).
* **Purpose**: Custom React Flow node representing workflow steps (`TRIGGER`, `CONDITION`, `SWITCH`, `WAIT`, `APPROVAL`, `ACTION`, `AI_STEP`). Uses crisp **all-around `1px` hairline border + tinted icon header tile** (zero thick left stripes!).
* **Variants**: `trigger` (Cobalt tint), `logic` (Slate tint), `approval` (Amber tint), `action` (Info Sky tint), `ai` (Editorial Teal tint), `error-handler` (Crimson tint).
* **Props**:
```ts
interface WorkflowNodeData {
  category: 'trigger' | 'logic' | 'approval' | 'action' | 'ai';
  title: string; subtitle: string; iconKey: string;
  configSummary?: string; // e.g. "Quorum: Majority · SLA 24h"
  executionState?: 'idle' | 'running' | 'succeeded' | 'waiting' | 'failed' | 'dlq';
  validationIssues?: Array<{ code: string; message: string }>; // e.g. SSRF ERR-049
  isDisabled?: boolean;
}
```
* **States**: Idle, Hover (reveals connection port handles), Selected (Cobalt ring), Running (subtle progress spinner), Succeeded (emerald check icon), Waiting Approval (amber clock), Failed/DLQ (crimson icon + click-to-inspect), Validation Warning (amber alert triangle).
* **Events**: `onSelect`, `onTestStep`, `onOpenMenu` (`Duplicate`, `Disable`, `Delete`).
* **Validation**: Highlights missing required config, unreachable nodes, and `ERR-049` SSRF warnings directly on node header.
* **Accessibility**: Keyboard-focusable node card, `aria-label` reading `"Approval Step: Finance Refund Review, Waiting Approval"`, keyboard connect helper.
* **Responsive**: Fixed crisp width (`260px`–`280px`) scaling smoothly inside React Flow pan/zoom viewport w/ mini-map.
* **Usage**: Registered inside React Flow `nodeTypes={{ workflowNode: WorkflowNode }}`.

## 38. Workflow Connection (`@repo/ui/workflow/workflow-edge`)
Isolated inside `@repo/ui/workflow` (`@xyflow/react`).
* **Purpose**: Smooth-step/bezier directed graph edge linking Workflow Nodes with readable branch labels (`True`, `False`, `VIP Tier`, `Approved`, `Rejected`, `Timed Out`), mid-edge **`+ Insert Step`** affordance, and replay/cycle states.
* **Variants**: `default`, `branch-labeled`, `conditional-true`, `conditional-false`, `invalid-cycle`, `replay-traversed`.
* **Props**:
```ts
interface WorkflowEdgeData {
  label?: string; tone?: 'default' | 'success' | 'warning' | 'error';
  isInvalidCycle?: boolean; isOrphaned?: boolean; isReplayActive?: boolean;
  onInsertStep?: (edgeId: string) => void;
}
```
* **States**: Default (muted slate `1.5px` stroke), Hover (thickens + reveals `+` button), Selected (Cobalt), Replay-Traversed (emerald/crimson animated dash respecting `prefers-reduced-motion`!), Cycle Error (`ERR-048` dashed crimson + badge).
* **Events**: `onInsertStep`, `onSelect`, `onDelete`.
* **Validation**: Driven directly by Kahn cycle detector (`ERR-048`) inside graph validator.
* **Accessibility**: Edge label button keyboard-focusable (`aria-label="Insert step between Trigger and Send Email"`).
* **Responsive**: Pointer hitbox widened (`20px` transparent SVG path) for effortless trackpad/touch selection.
* **Usage**: Registered inside React Flow `edgeTypes={{ workflowEdge: WorkflowEdge }}`.

## 39. Analytics Widget (`@repo/ui/charts/analytics-widget`)
Isolated inside `@repo/ui/charts` (`Recharts 3` default + lazy `Apache ECharts 6` for heavy heatmaps/geo/10K+ series).
* **Purpose**: Standardized BI chart & dashboard container enforcing uniform header, date-range context, legend toggles, tabular tooltips, **empty/loading/error/async-export states**, and `"Ask AI About This"` hook.
* **Variants**: `line`, `area`, `bar`, `stacked-bar`, `funnel`, `donut`, `heatmap` *(lazy ECharts)*, `table-preview`.
* **Props**:
```ts
interface AnalyticsWidgetProps {
  title: string; subtitle?: string; metricUnit?: string;
  chartType: 'line' | 'area' | 'bar' | 'funnel' | 'donut' | 'heatmap';
  data: unknown[]; series: Array<{ key: string; label: string; colorToken: string }>;
  isLoading?: boolean; error?: ApiProblemError;
  onRetry?: () => void; onExportCsv?: () => void; onAskAi?: () => void;
  height?: number; // default 280
}
```
* **States**: Populated, Series-Hidden (legend toggle), Hover Tooltip (`tabular-nums` dark/light popover), Loading (axis-matched skeleton), Empty (`"No events recorded in this period"`), Error (`ERR-063` heavy query → suggests async export!).
* **Events**: `onSeriesToggle`, `onPointClick` (cross-filter drill-down!), `onExportCsv`, `onAskAi`, `onRetry`.
* **Validation**: Uses strictly colorblind-safe `--ds-chart-1..8` tokens paired with line dash/shape variations where >3 series appear.
* **Accessibility**: Includes toggleable `"View as Data Table"` screen-reader alternative + descriptive `aria-label` summary.
* **Responsive**: `ResponsiveContainer` reflows cleanly; rotates/thins X-axis ticks below `640px`.
* **Usage**: `<AnalyticsWidget title="Registration Velocity" chartType="area" data={daily} series={series} onExportCsv={exportData} onAskAi={openBiAi} />`

## 40. AI Assistant Panel (`@repo/ui/ai/ai-assistant-panel`)
Isolated inside `@repo/ui/ai` (`SCR-AI-*` & global `⌘J` sidecar).
* **Purpose**: Enterprise-governed workspace hub & slide-over sidecar for all **8 specialized AI Assistants** (`DOC-016` §6.2). Features SSE streaming, **structured Human-in-the-Loop Review & Diff Cards**, clickable RAG citations, monthly budget meter, `BR-040` lock notice, and human escalation fallback.
* **Variants**: `sidecar` (`440px` right drawer `⌘J`), `workspace-full` (`/w/:wsId/ai`), `public-support` (compact attendee widget restricted to `PUBLIC_EVENT` KB!).
* **Props**:
```ts
interface AiDraftProposal {
  id: string; summary: string; diffStats: string[]; // ['+ 8 fields', '+ 2 rules']
  guardrails: Array<{ label: string; status: 'pass' | 'warn' }>; // JSON Schema Valid, WCAG OK
  citations: Array<{ sourceId: string; title: string; scope: 'PUBLIC_EVENT' | 'INTERNAL' }>;
  previewNode?: React.ReactNode;
}
interface AiAssistantPanelProps {
  mode: 'sidecar' | 'workspace' | 'public-support';
  assistantName: string; contextLabel?: string; // e.g. "Summit 2027 Form"
  messages: AiMessage[]; isStreaming: boolean;
  budgetPct?: number; // 0..100
  policyState: 'enabled' | 'disabled-by-policy' | 'budget-exhausted'; // ERR-056 / ERR-055
  onSendMessage: (prompt: string) => void; onStopStream: () => void;
  onApplyDraft?: (draftId: string) => Promise<void>; // NEVER auto-publishes!
  onDiscardDraft?: (draftId: string) => void; onEscalateToHuman?: () => void;
}
```
* **States**: Idle (suggested context prompts), Streaming (token fade + Stop button), Draft Review Ready (`Apply as Draft` / `Refine` / `Copy` / `Discard`), Low-Confidence Fallback (`"Escalate to organizer team"`), Budget Exhausted (`402 ERR-055` honest notice + Billing link), Policy Disabled (`ERR-056`), Stream Error + Retry.
* **Events**: `onSendMessage`, `onStopStream`, `onApplyDraft`, `onDiscardDraft`, `onEscalateToHuman`.
* **Validation**: **Zero unilateral mutations (`BR-040`)** — Review Card visually stamps `"Draft only — requires your approval"`. Public widget never renders `INTERNAL` scope citations (`BR-041`).
* **Accessibility**: `aria-live="polite"` announces response completion (not every individual token!); `⌘J` toggles focus into composer cleanly; `Esc` closes sidecar.
* **Responsive**: Full-screen overlay on `<768px` with mobile-friendly composer keyboard inset (`dvh`).
* **Usage**: `<AiAssistantPanel mode="sidecar" assistantName="Form Optimizer" contextLabel={form.title} policyState="enabled" onApplyDraft={applyToDraft} ... />`

## 41. Integration Card (`@repo/ui/integrations/integration-card`)
Isolated inside `@repo/ui/integrations` (`SCR-INT-*`).
* **Purpose**: Display Marketplace catalog apps and actively connected OAuth/webhook integrations (Stripe, HubSpot, Salesforce, Zoom, Slack, Google Workspace, QuickBooks, DocuSign) with connection health, token expiry warnings, scopes summary, and quick test/configure actions.
* **Variants**: `marketplace` (unconnected discovery card), `connected` (health status, last sync, scopes, Configure/Disconnect).
* **Props**:
```ts
interface IntegrationCardProps {
  id: string; name: string; category: string; description: string; logoUrl?: string;
  connectionState: 'DISCONNECTED' | 'CONNECTED' | 'TOKEN_EXPIRING' | 'ERROR';
  lastSyncAtIso?: string; scopes?: string[]; requiredPlanTier?: string;
  onConnect?: (id: string) => void; onConfigure?: (id: string) => void;
  onTest?: (id: string) => Promise<void>; onDisconnect?: (id: string) => void;
}
```
* **States**: Disconnected, Connecting (OAuth popup waiting), Connected (`StatusBadge` success), Token Expiring (`warning` Reconnect CTA), Sync Error (`error` + View Logs), Plan Locked (upgrade link).
* **Events**: `onConnect`, `onConfigure`, `onTest`, `onDisconnect`.
* **Validation**: Disconnect triggers `ConfirmDialog` noting affected active workflows before revoking vault token.
* **Accessibility**: Clean logo fallback tile + explicit status text + single primary button per card (no badge soup!).
* **Responsive**: `grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-6`.
* **Usage**: `<IntegrationCard id="hubspot" name="HubSpot" category="CRM" connectionState="CONNECTED" lastSyncAtIso={ts} onConfigure={openDrawer} />`

## 42. Billing Components (`@repo/ui/billing`)
Isolated inside `@repo/ui/billing` (`SCR-BIL-*`, `SCR-PUB-03`).
Exports: `PlanCard`, `QuotaUsageCard`, `ProrationDrawer`, `InvoiceTable`, `DunningBanner`.
* **Purpose**: Transparent enterprise SaaS subscription, soft-grace usage metering, zero-surprise proration previews, immutable invoice PDFs, and recovery-oriented dunning (`DOC-016` §7, §2.11).
* **Variants**: `PlanCard` (`public` / `manage` / `current` / `recommended`), `QuotaUsageCard` (`healthy` / `warning ≥80%` / `soft-grace` / `hard-cap`), `DunningBanner` (`PAST_DUE_GRACE`).
* **Props**:
```ts
interface PlanCardProps {
  id: string; name: string; audienceSubtitle: string; // "For scaling operations"
  priceMinor: number; currency: string; billingCadence: 'monthly' | 'annual';
  ticketFeeLabel: string; // "0% platform fee"
  limits: Array<{ label: string; value: string }>; // concrete limits, no vague checks!
  isCurrent?: boolean; isRecommended?: boolean; ctaLabel: string; onSelect: (planId: string) => void;
}
interface QuotaUsageCardProps {
  metricLabel: string; used: number; limit: number; softGraceLimit?: number; unit: string;
  resetDateIso?: string; onUpgrade?: () => void;
}
interface ProrationDrawerProps {
  open: boolean; onOpenChange: (o: boolean) => void;
  fromPlan: string; toPlan: string; lineItems: OrderLineItem[]; dueTodayMinor: number; currency: string;
  trimBlockers?: Array<{ resource: string; current: number; newLimit: number }>; // ERR-102 downgrade check!
  isConfirming?: boolean; onConfirm: () => Promise<void>;
}
```
* **States**: Current Plan, Recommended (single subtle Cobalt border, zero neon glow), Downgrade Blocked (`ERR-102` exact Trim List!), Soft-Grace Active (amber notice reassuring live checkouts continue!), Past Due Grace Banner, Invoice Downloading.
* **Events**: `onSelect`, `onUpgrade`, `onConfirm`, `onDownloadInvoice`.
* **Validation**: Never collects or renders raw PAN/CVV fields — card/ACH management strictly opens hosted tokenized Payment Portal (`NEG-054`).
* **Accessibility**: All monetary values use `mono-metric` / `tabular-nums` + ISO-4217 code (`$299.00 USD`); quota bars announce exact counts (`aria-valuenow`).
* **Responsive**: Plan grid `grid-cols-1 md:grid-cols-2 xl:grid-cols-4`; `InvoiceTable` pins invoice # and Amount columns.
* **Usage**: `<QuotaUsageCard metricLabel="Monthly Submissions" used={8420} limit={10000} softGraceLimit={11500} unit="submissions" onUpgrade={openPlans} />`

---

## Component Coverage Checklist (`42 / 42`)
* **Core (`26 / 26`)**: Button · Input · Textarea · Select · Checkbox · Radio · Switch · Date Picker · Time Picker · Modal · Drawer · Tooltip · Dropdown · Tabs · Navigation · Breadcrumbs · Card · Table · Pagination · Search · Filters · Badge · Alert · Toast · Progress · Skeleton.
* **Advanced SaaS (`16 / 16`)**: Organization Switcher · User Menu · Event Card · Event Status Indicator · Attendee Table · Registration Summary · Ticket Card · Form Field Editor · Form Canvas · Property Inspector · Workflow Node · Workflow Connection · Analytics Widget · AI Assistant Panel · Integration Card · Billing Components.
