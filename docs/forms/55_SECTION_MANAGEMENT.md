# 55 — Section Management

**Prompt:** 055 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Database & Schema Extensions
- **Migration `20270101002000_form_section_layout_metadata`**: Added `description` (`VARCHAR(1000)`) and `layout_jsonb` (`JSONB`) to `form_sections`.
- **Zod Validation**: `formSectionLayoutSchema` and `formSectionInputSchema` in `backend/src/forms/schemas.ts`.

## 2. Builder Section Operations (`VisualFormBuilderView.tsx`)
- **Create / Rename / Edit Description**: Inline section & page editing in the right inspector.
- **Reorder**: Move sections Up/Down within their parent page (`moveSection`).
- **Duplicate**: Clone section + child fields with unique keys (`duplicateSection`).
- **Safe Delete**: Deleting a section (`deleteSection`) automatically reassigns any child fields to the parent page so no fields are lost.
- **Collapse / Expand**: Builder-side collapse toggle (`collapsedSections`) and public-side `collapsible` / `defaultCollapsed` option.
