# 56 — Form Theme Engine

**Prompt:** 056 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Architecture
Form appearance is stored separately from field definitions and submission answers:
- **Reusable Organization Themes**: Persisted in `form_themes` (`tokens_jsonb`) and referenced by `forms.theme_id`.
- **Per-Form Inline Overrides**: Stored in `forms.settings_jsonb.inlineTheme` and validated by `formThemeTokensSchema`.
- **Immutable Publish Snapshots**: `publishForm` resolves the active theme tokens and embeds `theme` into `form_versions.schema_jsonb` so published forms always render consistently.

## 2. Token Categories (`FormThemeTokens`)
- **Colors**: `primary`, `secondary`, `background`, `surface`, `text`, `mutedText`, `border`, `buttonBg`, `buttonText`, `error`, `success` (strict `#RRGGBB` hex).
- **Typography**: Approved `fontFamily`, `headingSize`, `bodySize`, `labelSize`, `fontWeight`, `lineHeight`.
- **Layout**: `formWidth`, `fieldSpacing`, `sectionSpacing`, `borderRadius`, `borderThickness`, `shadow`, `inputHeight`, `buttonShape`, `alignment`.
- **Background**: `solid`, `gradient` (`gradientFrom`, `gradientTo`, `gradientAngle`), or `image` (`imageUrl`).
