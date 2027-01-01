import type { BuilderField } from '@/lib/form-registry';

export type LogicOperator =
  | 'EQUALS'
  | 'NOT_EQUALS'
  | 'CONTAINS'
  | 'NOT_CONTAINS'
  | 'STARTS_WITH'
  | 'ENDS_WITH'
  | 'IS_EMPTY'
  | 'IS_NOT_EMPTY'
  | 'GREATER_THAN'
  | 'LESS_THAN'
  | 'GREATER_OR_EQUAL'
  | 'LESS_OR_EQUAL'
  | 'SELECTED'
  | 'NOT_SELECTED';

export type LogicActionType =
  | 'SHOW_FIELD'
  | 'HIDE_FIELD'
  | 'REQUIRE_FIELD'
  | 'OPTIONAL_FIELD'
  | 'SHOW_SECTION'
  | 'HIDE_SECTION'
  | 'NAVIGATE_TO_PAGE'
  | 'SKIP_PAGE'
  | 'DISPLAY_CONTENT';

export interface LogicLeafCondition {
  kind: 'CONDITION';
  fieldKey: string;
  operator: LogicOperator;
  value?: string | number | boolean | string[] | null;
}

export interface LogicConditionGroup {
  kind: 'GROUP';
  combinator: 'AND' | 'OR';
  items: Array<LogicLeafCondition | LogicConditionGroup>;
}

export interface LogicAction {
  type: LogicActionType;
  targetFieldKey?: string | null;
  targetSectionKey?: string | null;
  targetPageKey?: string | null;
  contentText?: string | null;
}

export interface FormLogicRule {
  ruleKey: string;
  ruleType?: string;
  conditionAst: LogicConditionGroup;
  action: LogicAction;
  priority: number;
  isEnabled: boolean;
}

export const OPERATOR_LABELS: Record<LogicOperator, string> = {
  EQUALS: 'Is equal to',
  NOT_EQUALS: 'Is not equal to',
  CONTAINS: 'Contains',
  NOT_CONTAINS: 'Does not contain',
  STARTS_WITH: 'Starts with',
  ENDS_WITH: 'Ends with',
  IS_EMPTY: 'Is empty',
  IS_NOT_EMPTY: 'Is not empty',
  GREATER_THAN: 'Greater than',
  LESS_THAN: 'Less than',
  GREATER_OR_EQUAL: 'Greater than or equal to',
  LESS_OR_EQUAL: 'Less than or equal to',
  SELECTED: 'Selected',
  NOT_SELECTED: 'Not selected',
};

export const ACTION_LABELS: Record<LogicActionType, string> = {
  SHOW_FIELD: 'Show field',
  HIDE_FIELD: 'Hide field',
  REQUIRE_FIELD: 'Make field required',
  OPTIONAL_FIELD: 'Make field optional',
  SHOW_SECTION: 'Show section',
  HIDE_SECTION: 'Hide section',
  NAVIGATE_TO_PAGE: 'Navigate to page',
  SKIP_PAGE: 'Skip page',
  DISPLAY_CONTENT: 'Display conditional content',
};

export function getCompatibleOperators(fieldType: string): readonly LogicOperator[] {
  if (['NUMBER', 'CURRENCY', 'RATING', 'SCALE', 'CALCULATION'].includes(fieldType)) {
    return ['EQUALS', 'NOT_EQUALS', 'GREATER_THAN', 'LESS_THAN', 'GREATER_OR_EQUAL', 'LESS_OR_EQUAL', 'IS_EMPTY', 'IS_NOT_EMPTY'];
  }
  if (['DROPDOWN', 'SEARCHABLE_DROPDOWN', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'MULTI_SELECT', 'YES_NO', 'CHECKBOX'].includes(fieldType)) {
    return ['SELECTED', 'NOT_SELECTED', 'EQUALS', 'NOT_EQUALS', 'IS_EMPTY', 'IS_NOT_EMPTY'];
  }
  if (['DATE', 'TIME', 'DATETIME'].includes(fieldType)) {
    return ['EQUALS', 'NOT_EQUALS', 'GREATER_THAN', 'LESS_THAN', 'IS_EMPTY', 'IS_NOT_EMPTY'];
  }
  return ['EQUALS', 'NOT_EQUALS', 'CONTAINS', 'NOT_CONTAINS', 'STARTS_WITH', 'ENDS_WITH', 'IS_EMPTY', 'IS_NOT_EMPTY'];
}

function isEmptyVal(val: unknown): boolean {
  return val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
}

function evalLeaf(cond: LogicLeafCondition, answers: Record<string, unknown>): boolean {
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
      return String(raw ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'NOT_CONTAINS':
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
      return String(raw ?? '') === String(expected ?? '');
    case 'NOT_SELECTED':
      if (Array.isArray(raw)) return !raw.map(String).includes(String(expected ?? ''));
      return String(raw ?? '') !== String(expected ?? '');
  }
}

export function evalGroup(group: LogicConditionGroup, answers: Record<string, unknown>): boolean {
  if (group.items.length === 0) return false;
  if (group.combinator === 'AND') {
    return group.items.every((i) => (i.kind === 'GROUP' ? evalGroup(i, answers) : evalLeaf(i, answers)));
  }
  return group.items.some((i) => (i.kind === 'GROUP' ? evalGroup(i, answers) : evalLeaf(i, answers)));
}

export function evaluateFormLogicClient(
  rules: readonly FormLogicRule[],
  fields: readonly BuilderField[],
  sections: ReadonlyArray<{ sectionKey: string }>,
  answers: Record<string, unknown>
) {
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

  const ordered = [...rules].filter((r) => r.isEnabled).sort((a, b) => a.priority - b.priority);
  for (const rule of ordered) {
    if (!evalGroup(rule.conditionAst, answers)) continue;
    const act = rule.action;
    if (act.type === 'SHOW_FIELD' && act.targetFieldKey) fieldVisibility[act.targetFieldKey] = true;
    else if (act.type === 'HIDE_FIELD' && act.targetFieldKey) fieldVisibility[act.targetFieldKey] = false;
    else if (act.type === 'REQUIRE_FIELD' && act.targetFieldKey) fieldRequired[act.targetFieldKey] = true;
    else if (act.type === 'OPTIONAL_FIELD' && act.targetFieldKey) fieldRequired[act.targetFieldKey] = false;
    else if (act.type === 'SHOW_SECTION' && act.targetSectionKey) sectionVisibility[act.targetSectionKey] = true;
    else if (act.type === 'HIDE_SECTION' && act.targetSectionKey) sectionVisibility[act.targetSectionKey] = false;
    else if (act.type === 'SKIP_PAGE' && act.targetPageKey) skippedPages.add(act.targetPageKey);
    else if (act.type === 'NAVIGATE_TO_PAGE' && act.targetPageKey && !navigateToPageKey) navigateToPageKey = act.targetPageKey;
    else if (act.type === 'DISPLAY_CONTENT' && act.contentText) {
      conditionalMessages.push({ ruleKey: rule.ruleKey, text: act.contentText });
    }
  }

  for (const f of fields) {
    if (f.sectionKey && sectionVisibility[f.sectionKey] === false) fieldVisibility[f.fieldKey] = false;
    if (!fieldVisibility[f.fieldKey]) fieldRequired[f.fieldKey] = false;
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
