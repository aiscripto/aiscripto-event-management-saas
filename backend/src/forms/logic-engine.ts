/**
 * Deterministic Form Conditional Logic AST Engine (PROMPT 057).
 * Zero arbitrary JS evaluation; bounded complexity and cycle detection.
 */
import { sanitizeThemeText } from './theme-presets.ts';
import { validateFieldAnswer, type FieldAdapterInput } from './field-adapters.ts';

export const LOGIC_OPERATORS = [
  'EQUALS',
  'NOT_EQUALS',
  'CONTAINS',
  'NOT_CONTAINS',
  'STARTS_WITH',
  'ENDS_WITH',
  'IS_EMPTY',
  'IS_NOT_EMPTY',
  'GREATER_THAN',
  'LESS_THAN',
  'GREATER_OR_EQUAL',
  'LESS_OR_EQUAL',
  'SELECTED',
  'NOT_SELECTED',
] as const;

export type LogicOperator = (typeof LOGIC_OPERATORS)[number];

export const LOGIC_ACTION_TYPES = [
  'SHOW_FIELD',
  'HIDE_FIELD',
  'REQUIRE_FIELD',
  'OPTIONAL_FIELD',
  'SHOW_SECTION',
  'HIDE_SECTION',
  'NAVIGATE_TO_PAGE',
  'SKIP_PAGE',
  'DISPLAY_CONTENT',
] as const;

export type LogicActionType = (typeof LOGIC_ACTION_TYPES)[number];

export interface LogicLeafCondition {
  readonly kind: 'CONDITION';
  readonly fieldKey: string;
  readonly operator: LogicOperator;
  readonly value?: string | number | boolean | readonly string[] | null;
}

export interface LogicConditionGroup {
  readonly kind: 'GROUP';
  readonly combinator: 'AND' | 'OR';
  readonly items: ReadonlyArray<LogicLeafCondition | LogicConditionGroup>;
}

export interface LogicAction {
  readonly type: LogicActionType;
  readonly targetFieldKey?: string | null;
  readonly targetSectionKey?: string | null;
  readonly targetPageKey?: string | null;
  readonly contentText?: string | null;
}

export interface FormLogicRuleInput {
  readonly ruleKey: string;
  readonly ruleType?: string;
  readonly conditionAst: LogicConditionGroup;
  readonly action: LogicAction;
  readonly priority: number;
  readonly isEnabled: boolean;
}

export interface LogicSectionRef {
  readonly sectionKey: string;
  readonly sectionType: string;
}

export interface LogicEvaluationResult {
  readonly fieldVisibility: Record<string, boolean>;
  readonly fieldRequired: Record<string, boolean>;
  readonly sectionVisibility: Record<string, boolean>;
  readonly skippedPages: ReadonlySet<string>;
  readonly navigateToPageKey: string | null;
  readonly conditionalMessages: ReadonlyArray<{ readonly ruleKey: string; readonly text: string }>;
}

const MAX_AST_DEPTH = 3;
const MAX_CONDITIONS_PER_RULE = 25;

function collectConditionFieldKeys(
  node: LogicLeafCondition | LogicConditionGroup,
  depth: number,
  out: string[]
): void {
  if (depth > MAX_AST_DEPTH) {
    throw new Error(`Condition nesting depth exceeds maximum of ${MAX_AST_DEPTH}.`);
  }
  if (node.kind === 'CONDITION') {
    out.push(node.fieldKey);
    if (out.length > MAX_CONDITIONS_PER_RULE) {
      throw new Error(`Rule exceeds maximum of ${MAX_CONDITIONS_PER_RULE} conditions.`);
    }
    return;
  }
  for (const child of node.items) {
    collectConditionFieldKeys(child, depth + 1, out);
  }
}

export function validateFormLogicRules(
  rules: ReadonlyArray<FormLogicRuleInput>,
  fields: ReadonlyArray<Pick<FieldAdapterInput, 'fieldKey'>>,
  sections: ReadonlyArray<LogicSectionRef>
): { readonly valid: true; readonly warnings: string[] } | { readonly valid: false; readonly errors: Array<{ field: string; rule: string; message: string }> } {
  const errors: Array<{ field: string; rule: string; message: string }> = [];
  const warnings: string[] = [];
  const fieldSet = new Set(fields.map((f) => f.fieldKey));
  const sectionSet = new Set(sections.map((s) => s.sectionKey));
  const pageSet = new Set(sections.filter((s) => s.sectionType === 'PAGE').map((s) => s.sectionKey));

  // Graph: sourceFieldKey -> Set<targetFieldKey>
  const graph = new Map<string, Set<string>>();
  const targetActions = new Map<string, Set<string>>();

  for (const rule of rules) {
    const referencedFields: string[] = [];
    try {
      collectConditionFieldKeys(rule.conditionAst, 1, referencedFields);
    } catch (err) {
      errors.push({
        field: rule.ruleKey,
        rule: 'COMPLEXITY_LIMIT',
        message: err instanceof Error ? err.message : 'Condition AST exceeds complexity limit.',
      });
      continue;
    }

    for (const fk of referencedFields) {
      if (!fieldSet.has(fk)) {
        errors.push({
          field: rule.ruleKey,
          rule: 'UNKNOWN_FIELD',
          message: `Condition references nonexistent field "${fk}".`,
        });
      }
    }

    const act = rule.action;
    if (
      act.type === 'SHOW_FIELD' ||
      act.type === 'HIDE_FIELD' ||
      act.type === 'REQUIRE_FIELD' ||
      act.type === 'OPTIONAL_FIELD'
    ) {
      if (!act.targetFieldKey || !fieldSet.has(act.targetFieldKey)) {
        errors.push({
          field: rule.ruleKey,
          rule: 'UNKNOWN_TARGET_FIELD',
          message: `Action ${act.type} references nonexistent target field "${act.targetFieldKey ?? ''}".`,
        });
      } else {
        for (const src of referencedFields) {
          if (src === act.targetFieldKey) {
            errors.push({
              field: rule.ruleKey,
              rule: 'SELF_DEPENDENCY',
              message: `Rule "${rule.ruleKey}" cannot target its own condition field "${src}".`,
            });
          } else {
            const adj = graph.get(src) ?? new Set<string>();
            adj.add(act.targetFieldKey);
            graph.set(src, adj);
          }
        }
        const seen = targetActions.get(act.targetFieldKey) ?? new Set<string>();
        if (
          (act.type === 'SHOW_FIELD' && seen.has('HIDE_FIELD')) ||
          (act.type === 'HIDE_FIELD' && seen.has('SHOW_FIELD'))
        ) {
          warnings.push(`Conflicting SHOW/HIDE rules target field "${act.targetFieldKey}".`);
        }
        seen.add(act.type);
        targetActions.set(act.targetFieldKey, seen);
      }
    } else if (act.type === 'SHOW_SECTION' || act.type === 'HIDE_SECTION') {
      if (!act.targetSectionKey || !sectionSet.has(act.targetSectionKey)) {
        errors.push({
          field: rule.ruleKey,
          rule: 'UNKNOWN_TARGET_SECTION',
          message: `Action ${act.type} references nonexistent section "${act.targetSectionKey ?? ''}".`,
        });
      }
    } else if (act.type === 'NAVIGATE_TO_PAGE' || act.type === 'SKIP_PAGE') {
      if (!act.targetPageKey || !pageSet.has(act.targetPageKey)) {
        errors.push({
          field: rule.ruleKey,
          rule: 'UNKNOWN_TARGET_PAGE',
          message: `Action ${act.type} references nonexistent page "${act.targetPageKey ?? ''}".`,
        });
      }
    }
  }

  // DFS Cycle detection across field dependency graph
  const visiting = new Set<string>();
  const visited = new Set<string>();
  function hasCycle(node: string): boolean {
    if (visiting.has(node)) return true;
    if (visited.has(node)) return false;
    visiting.add(node);
    for (const next of graph.get(node) ?? []) {
      if (hasCycle(next)) return true;
    }
    visiting.delete(node);
    visited.add(node);
    return false;
  }

  for (const node of graph.keys()) {
    if (hasCycle(node)) {
      errors.push({
        field: 'logicRules',
        rule: 'CIRCULAR_DEPENDENCY',
        message: `Circular dependency detected involving field "${node}".`,
      });
      break;
    }
  }

  if (errors.length > 0) return { valid: false, errors };
  return { valid: true, warnings };
}

function isEmptyVal(val: unknown): boolean {
  return (
    val === undefined ||
    val === null ||
    val === '' ||
    (Array.isArray(val) && val.length === 0)
  );
}

function evaluateLeaf(cond: LogicLeafCondition, answers: Record<string, unknown>): boolean {
  const raw = answers[cond.fieldKey];
  const expected = cond.value;

  switch (cond.operator) {
    case 'IS_EMPTY':
      return isEmptyVal(raw);
    case 'IS_NOT_EMPTY':
      return !isEmptyVal(raw);
    case 'EQUALS':
      if (Array.isArray(raw)) return raw.map(String).includes(String(expected ?? ''));
      return String(raw ?? '').toLowerCase() === String(expected ?? '').toLowerCase();
    case 'NOT_EQUALS':
      if (Array.isArray(raw)) return !raw.map(String).includes(String(expected ?? ''));
      return String(raw ?? '').toLowerCase() !== String(expected ?? '').toLowerCase();
    case 'CONTAINS':
      if (Array.isArray(raw)) return raw.map((x) => String(x).toLowerCase()).includes(String(expected ?? '').toLowerCase());
      return String(raw ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'NOT_CONTAINS':
      if (Array.isArray(raw)) return !raw.map((x) => String(x).toLowerCase()).includes(String(expected ?? '').toLowerCase());
      return !String(raw ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'STARTS_WITH':
      return String(raw ?? '').toLowerCase().startsWith(String(expected ?? '').toLowerCase());
    case 'ENDS_WITH':
      return String(raw ?? '').toLowerCase().endsWith(String(expected ?? '').toLowerCase());
    case 'GREATER_THAN':
      return !isEmptyVal(raw) && Number(raw) > Number(expected);
    case 'LESS_THAN':
      return !isEmptyVal(raw) && Number(raw) < Number(expected);
    case 'GREATER_OR_EQUAL':
      return !isEmptyVal(raw) && Number(raw) >= Number(expected);
    case 'LESS_OR_EQUAL':
      return !isEmptyVal(raw) && Number(raw) <= Number(expected);
    case 'SELECTED':
      if (Array.isArray(raw)) return raw.map(String).includes(String(expected ?? ''));
      if (typeof raw === 'boolean') return expected === undefined ? raw : String(raw) === String(expected);
      return String(raw ?? '') === String(expected ?? '');
    case 'NOT_SELECTED':
      if (Array.isArray(raw)) return !raw.map(String).includes(String(expected ?? ''));
      if (typeof raw === 'boolean') return expected === undefined ? !raw : String(raw) !== String(expected);
      return String(raw ?? '') !== String(expected ?? '');
  }
}

export function evaluateConditionGroup(
  group: LogicConditionGroup,
  answers: Record<string, unknown>
): boolean {
  if (group.items.length === 0) return false;
  if (group.combinator === 'AND') {
    return group.items.every((item) =>
      item.kind === 'GROUP'
        ? evaluateConditionGroup(item, answers)
        : evaluateLeaf(item, answers)
    );
  }
  return group.items.some((item) =>
    item.kind === 'GROUP'
      ? evaluateConditionGroup(item, answers)
      : evaluateLeaf(item, answers)
  );
}

export function evaluateFormLogic(
  rules: ReadonlyArray<FormLogicRuleInput>,
  fields: ReadonlyArray<FieldAdapterInput & { readonly isHiddenDefault?: boolean; readonly sectionKey?: string | null }>,
  sections: ReadonlyArray<LogicSectionRef>,
  answers: Record<string, unknown>
): LogicEvaluationResult {
  const fieldVisibility: Record<string, boolean> = {};
  const fieldRequired: Record<string, boolean> = {};
  const sectionVisibility: Record<string, boolean> = {};
  const skippedPages = new Set<string>();
  let navigateToPageKey: string | null = null;
  const conditionalMessages: Array<{ ruleKey: string; text: string }> = [];

  for (const s of sections) sectionVisibility[s.sectionKey] = true;
  for (const f of fields) {
    fieldVisibility[f.fieldKey] = !f.isHiddenDefault;
    fieldRequired[f.fieldKey] = Boolean(f.isRequired);
  }

  const ordered = [...rules]
    .filter((r) => r.isEnabled)
    .sort((a, b) => a.priority - b.priority || a.ruleKey.localeCompare(b.ruleKey));

  for (const rule of ordered) {
    if (!evaluateConditionGroup(rule.conditionAst, answers)) continue;
    const act = rule.action;
    switch (act.type) {
      case 'SHOW_FIELD':
        if (act.targetFieldKey) fieldVisibility[act.targetFieldKey] = true;
        break;
      case 'HIDE_FIELD':
        if (act.targetFieldKey) fieldVisibility[act.targetFieldKey] = false;
        break;
      case 'REQUIRE_FIELD':
        if (act.targetFieldKey) fieldRequired[act.targetFieldKey] = true;
        break;
      case 'OPTIONAL_FIELD':
        if (act.targetFieldKey) fieldRequired[act.targetFieldKey] = false;
        break;
      case 'SHOW_SECTION':
        if (act.targetSectionKey) sectionVisibility[act.targetSectionKey] = true;
        break;
      case 'HIDE_SECTION':
        if (act.targetSectionKey) sectionVisibility[act.targetSectionKey] = false;
        break;
      case 'SKIP_PAGE':
        if (act.targetPageKey) skippedPages.add(act.targetPageKey);
        break;
      case 'NAVIGATE_TO_PAGE':
        if (act.targetPageKey && !navigateToPageKey) navigateToPageKey = act.targetPageKey;
        break;
      case 'DISPLAY_CONTENT': {
        const clean = sanitizeThemeText(act.contentText);
        if (clean) conditionalMessages.push({ ruleKey: rule.ruleKey, text: clean });
        break;
      }
    }
  }

  // Cascade hidden section -> hidden fields, and hidden field -> not required
  for (const f of fields) {
    if (f.sectionKey && sectionVisibility[f.sectionKey] === false) {
      fieldVisibility[f.fieldKey] = false;
    }
    if (!fieldVisibility[f.fieldKey]) {
      fieldRequired[f.fieldKey] = false;
    }
  }

  return {
    fieldVisibility,
    fieldRequired,
    sectionVisibility,
    skippedPages,
    navigateToPageKey,
    conditionalMessages,
  };
}

/**
 * Authoritative server-side submission validator:
 * Recomputes conditional visibility & requirements and strips hidden answers.
 */
export function validateSubmissionWithLogic(
  rules: ReadonlyArray<FormLogicRuleInput>,
  fields: ReadonlyArray<FieldAdapterInput & { readonly isHiddenDefault?: boolean; readonly sectionKey?: string | null }>,
  sections: ReadonlyArray<LogicSectionRef>,
  rawAnswers: Record<string, unknown>
):
  | { readonly valid: true; readonly normalizedAnswers: Record<string, unknown>; readonly logic: LogicEvaluationResult }
  | { readonly valid: false; readonly errors: Record<string, string>; readonly logic: LogicEvaluationResult } {
  const logic = evaluateFormLogic(rules, fields, sections, rawAnswers);
  const normalizedAnswers: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  for (const field of fields) {
    if (!logic.fieldVisibility[field.fieldKey]) {
      // Hidden fields are excluded from accepted submission payload
      continue;
    }
    const effectiveField: FieldAdapterInput = {
      ...field,
      isRequired: Boolean(logic.fieldRequired[field.fieldKey]),
    };
    const res = validateFieldAnswer(effectiveField, rawAnswers[field.fieldKey]);
    if (!res.valid) {
      errors[field.fieldKey] = res.error;
    } else if (res.normalized !== null) {
      normalizedAnswers[field.fieldKey] = res.normalized;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, logic };
  }
  return { valid: true, normalizedAnswers, logic };
}
