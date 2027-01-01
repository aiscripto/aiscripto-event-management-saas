# 57 — Rule Engine Security

**Prompt:** 057 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Security Controls
- **Zero Arbitrary JS Execution**: Rules are stored as strict Zod-validated AST JSON (`saveFormLogicRulesBodySchema.strict()`) and evaluated by a deterministic interpreter.
- **Bounded Complexity**: Maximum nesting depth of `3` and maximum `25` conditions per rule (`MAX_AST_DEPTH`, `MAX_CONDITIONS_PER_RULE`), and `100` rules per form.
- **Circular Dependency Prevention**: `validateFormLogicRules` builds a directed field dependency graph and rejects cycles (`A -> B -> A`) and self-dependencies (`A -> A`) with `422 Unprocessable Entity`.
- **Reference Integrity & Tenant Isolation**: Rejects references to nonexistent fields, sections, or pages; `form_logic_rules` is protected by PostgreSQL `FORCE ROW LEVEL SECURITY`.
- **Server-Authoritative Validation**: `validateSubmissionWithLogic` recomputes conditional requirements server-side and strips hidden field answers.
