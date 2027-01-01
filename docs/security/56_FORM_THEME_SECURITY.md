# 56 — Form Theme Security & Accessibility

**Prompt:** 056 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Injection & Asset Protections
- **No Raw CSS / Script Injection**: `formThemeTokensSchema` is `.strict()`, rejecting arbitrary CSS strings, unknown keys, or unapproved font names.
- **Color & URL Validation**: All colors must match `/^#[0-9a-fA-F]{6}$/`. Asset/logo/header URLs must be `https://` or validated `/api/v1/public/forms/assets/...` paths (`javascript:` rejected).
- **Text Sanitization**: `sanitizeThemeText` strips HTML tags, `javascript:`, and `on*=` handlers from `footerText`, `successTitle`, and `successMessage`.
- **Image Magic-Byte Verification**: `uploadThemeAsset` verifies PNG, JPEG, and WEBP magic bytes before writing to object storage.

## 2. Accessibility
- `computeContrastRatio` checks WCAG 2.1 luminance contrast on `text` vs `surface` and `buttonText` vs `buttonBg`, surfacing live AA warnings in `FormThemeEditorPanel.tsx`.
