# 54 — Field Configuration System

**Prompt:** 054 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Overview
The field configuration system separates **builder-time property editing** (`FormFieldConfigPanel.tsx`) from **field preview rendering** (`FormFieldPreview.tsx`) and **server-side schema enforcement** (`formFieldConfigSchema` in `backend/src/forms/schemas.ts`).

## 2. Supported Configuration Properties
- **Core Metadata**: `label`, `fieldKey` (enforced lowercase `snake_case`: `/^[a-z][a-z0-9_]*$/`), `sectionKey`, `helpText`, `placeholder`, `defaultValue`, `width` (`full` | `half` | `third`), `piiClassification`, `logicRef`.
- **Behavioral Flags**: `isRequired`, `isHiddenDefault`, `disabled`, `readOnly`.
- **Text & URL Validation**: `minLength`, `maxLength` (enforced `minLength <= maxLength`), `pattern`.
- **Numeric & Currency**: `min`, `max` (enforced `min <= max`), `step`, `currencyCode` (3-letter uppercase ISO code).
- **Rating & Linear Scale**: `scaleMin`, `scaleMax` (enforced `scaleMin < scaleMax`), `scaleMinLabel`, `scaleMaxLabel`.
- **Choice Options**: Add, edit, delete, reorder (Up/Down), `value`/`label` separation, `allowOther`, `randomizeOptions`, `minSelect`, `maxSelect` (enforced `minSelect <= maxSelect`).
- **Uploads**: `allowedMimes`, `maxFileSizeMb`, `maxFiles`, `allowMultiple`.
- **Matrix / Grid**: `matrixRows`, `matrixColumns`, `matrixInputType` (`RADIO` | `CHECKBOX`).
- **Calculation**: `formulaExpression`, `decimalPlaces`.
- **Layout**: `spacerHeightPx`.
