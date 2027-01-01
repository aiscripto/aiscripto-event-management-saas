# 57 — Conditional Logic Engine

**Prompt:** 057 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. AST & Operators (`backend/src/forms/logic-engine.ts`)
- **14 Operators**: `EQUALS`, `NOT_EQUALS`, `CONTAINS`, `NOT_CONTAINS`, `STARTS_WITH`, `ENDS_WITH`, `IS_EMPTY`, `IS_NOT_EMPTY`, `GREATER_THAN`, `LESS_THAN`, `GREATER_OR_EQUAL`, `LESS_OR_EQUAL`, `SELECTED`, `NOT_SELECTED`.
- **Logical Groups**: Nested `AND` / `OR` groups (`LogicConditionGroup`).
- **9 Actions**: `SHOW_FIELD`, `HIDE_FIELD`, `REQUIRE_FIELD`, `OPTIONAL_FIELD`, `SHOW_SECTION`, `HIDE_SECTION`, `NAVIGATE_TO_PAGE`, `SKIP_PAGE`, `DISPLAY_CONTENT`.

## 2. Deterministic Evaluation & Hidden Value Handling
- Rules evaluate in `priority ASC` order in a single bounded pass.
- Hidden sections cascade visibility to child fields; hidden fields are automatically marked non-required.
- During `validateSubmissionWithLogic`, values belonging to hidden fields are **excluded** from `normalizedAnswers` so hidden data is never persisted or leaked, while client state in `PublicFormRenderer.tsx` preserves entered values while navigating pages or toggling conditions.
