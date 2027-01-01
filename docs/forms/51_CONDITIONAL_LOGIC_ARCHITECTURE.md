# 51 — Conditional Logic Architecture

**Prompt**: 051 — Form Builder Architecture and Domain Model

---

## 1. Rule & AST Model (`form_logic_rules`)

- **Boolean Expression AST (`condition_ast_jsonb`)**:
  - Group node: `{ op: 'AND' | 'OR', children: ConditionNode[] }` (bounded max nesting depth = `3`).
  - Leaf predicate: `{ fieldKey: string, operator: 'EQ' | 'NEQ' | 'CONTAINS' | 'NOT_CONTAINS' | 'GT' | 'GTE' | 'LT' | 'LTE' | 'IN' | 'IS_EMPTY' | 'IS_NOT_EMPTY', value?: unknown }`.
- **Supported Rule Types (`rule_type`) & Actions (`action_jsonb`)**:
  - `VISIBILITY`: `SHOW_FIELD`, `HIDE_FIELD`, `SHOW_SECTION`, `HIDE_SECTION`
  - `REQUIREMENT`: `SET_REQUIRED`, `SET_OPTIONAL`
  - `NAVIGATION`: `SKIP_TO_PAGE`, `END_FORM`
  - `CALCULATION`: `SET_COMPUTED_VALUE` (pure arithmetic/string AST, zero `eval()`)

## 2. Deterministic Evaluation & Conflict Prevention

1. **Topological / Cycle Check**: At save & publish time, build a dependency graph (`source fieldKey -> target fieldKey/sectionKey`). Any cycle (A depends on B, B depends on A) is rejected with `422 ValidationError`.
2. **Hidden-Field Validation Bypass**: Server-side submission validator executes the exact same shared pure-TS AST evaluator (`evaluateFormLogic(schema, answers)`) so fields hidden by conditional logic are never falsely enforced as required and hidden-field answers are cleared/excluded.
3. **Deterministic Priority**: Rules execute in ascending `(priority, rule_key)` order.
