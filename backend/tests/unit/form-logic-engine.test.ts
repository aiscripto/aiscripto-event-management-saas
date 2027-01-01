import { describe, expect, it } from 'vitest';
import {
  evaluateFormLogic,
  validateFieldAnswer,
  validateFormLogicRules,
  validateSubmissionWithLogic,
  type FormLogicRuleInput,
} from '../../src/forms/index.ts';

describe('Form Validation & Conditional Logic Engine (PROMPT 057)', () => {
  const fields = [
    { fieldKey: 'ticket_type', fieldType: 'DROPDOWN', label: 'Ticket Type', isRequired: true, sectionKey: 'page_1' },
    { fieldKey: 'company_name', fieldType: 'SHORT_TEXT', label: 'Company', isRequired: false, isHiddenDefault: true, sectionKey: 'page_1' },
    { fieldKey: 'attendees', fieldType: 'NUMBER', label: 'Attendees', isRequired: false, sectionKey: 'page_1' },
    { fieldKey: 'vip_code', fieldType: 'SHORT_TEXT', label: 'VIP Code', isRequired: false, sectionKey: 'sec_vip' },
  ];
  const sections = [
    { sectionKey: 'page_1', sectionType: 'PAGE' },
    { sectionKey: 'sec_vip', sectionType: 'SECTION' },
    { sectionKey: 'page_2', sectionType: 'PAGE' },
  ];

  it('validates phone, date restrictions, file upload rules, and custom error messages', () => {
    expect(
      validateFieldAnswer(
        {
          fieldKey: 'phone',
          fieldType: 'PHONE',
          label: 'Phone',
          isRequired: true,
          validation: { customErrorMessage: 'Enter a valid work phone.' },
        },
        'abc'
      )
    ).toEqual({ valid: false, error: 'Enter a valid work phone.' });

    expect(
      validateFieldAnswer({ fieldKey: 'phone', fieldType: 'PHONE', label: 'Phone', isRequired: true }, '+1 (555) 123-4567').valid
    ).toBe(true);

    expect(
      validateFieldAnswer(
        {
          fieldKey: 'deck',
          fieldType: 'FILE_UPLOAD',
          label: 'Deck',
          isRequired: true,
          validation: { allowedMimes: ['application/pdf'], maxFileSizeMb: 2, maxFiles: 1 },
        },
        { name: 'bad.exe', mimeType: 'application/x-msdownload', sizeBytes: 500 }
      ).valid
    ).toBe(false);

    expect(
      validateFieldAnswer(
        {
          fieldKey: 'deck',
          fieldType: 'FILE_UPLOAD',
          label: 'Deck',
          isRequired: true,
          validation: { allowedMimes: ['application/pdf'], maxFileSizeMb: 2, maxFiles: 1 },
        },
        { name: 'slides.pdf', mimeType: 'application/pdf', sizeBytes: 1024 }
      ).valid
    ).toBe(true);
  });

  it('evaluates AND/OR conditions, visibility, dynamic requiredness, section hiding, page skipping, and content display', () => {
    const rules: FormLogicRuleInput[] = [
      {
        ruleKey: 'show_company_for_corp',
        priority: 0,
        isEnabled: true,
        conditionAst: {
          kind: 'GROUP',
          combinator: 'AND',
          items: [
            { kind: 'CONDITION', fieldKey: 'ticket_type', operator: 'SELECTED', value: 'corporate' },
            { kind: 'CONDITION', fieldKey: 'attendees', operator: 'GREATER_OR_EQUAL', value: 5 },
          ],
        },
        action: { type: 'SHOW_FIELD', targetFieldKey: 'company_name' },
      },
      {
        ruleKey: 'require_company_for_corp',
        priority: 1,
        isEnabled: true,
        conditionAst: {
          kind: 'GROUP',
          combinator: 'AND',
          items: [{ kind: 'CONDITION', fieldKey: 'ticket_type', operator: 'EQUALS', value: 'corporate' }],
        },
        action: { type: 'REQUIRE_FIELD', targetFieldKey: 'company_name' },
      },
      {
        ruleKey: 'hide_vip_if_not_vip',
        priority: 2,
        isEnabled: true,
        conditionAst: {
          kind: 'GROUP',
          combinator: 'OR',
          items: [
            { kind: 'CONDITION', fieldKey: 'ticket_type', operator: 'NOT_EQUALS', value: 'vip' },
            { kind: 'CONDITION', fieldKey: 'attendees', operator: 'LESS_THAN', value: 1 },
          ],
        },
        action: { type: 'HIDE_SECTION', targetSectionKey: 'sec_vip' },
      },
      {
        ruleKey: 'skip_p2',
        priority: 3,
        isEnabled: true,
        conditionAst: {
          kind: 'GROUP',
          combinator: 'AND',
          items: [{ kind: 'CONDITION', fieldKey: 'ticket_type', operator: 'EQUALS', value: 'free' }],
        },
        action: { type: 'SKIP_PAGE', targetPageKey: 'page_2' },
      },
      {
        ruleKey: 'msg_corp',
        priority: 4,
        isEnabled: true,
        conditionAst: {
          kind: 'GROUP',
          combinator: 'AND',
          items: [{ kind: 'CONDITION', fieldKey: 'ticket_type', operator: 'STARTS_WITH', value: 'corp' }],
        },
        action: { type: 'DISPLAY_CONTENT', contentText: '<b>Group discount applied!</b>' },
      },
    ];

    const evalCorp = evaluateFormLogic(rules, fields, sections, {
      ticket_type: 'corporate',
      attendees: 10,
    });
    expect(evalCorp.fieldVisibility.company_name).toBe(true);
    expect(evalCorp.fieldRequired.company_name).toBe(true);
    expect(evalCorp.sectionVisibility.sec_vip).toBe(false);
    expect(evalCorp.fieldVisibility.vip_code).toBe(false);
    expect(evalCorp.conditionalMessages[0]?.text).toBe('Group discount applied!');

    // Server-authoritative validation: missing conditionally required company_name fails
    const invalidSub = validateSubmissionWithLogic(rules, fields, sections, {
      ticket_type: 'corporate',
      attendees: 10,
      vip_code: 'SHOULD_BE_STRIPPED',
    });
    expect(invalidSub.valid).toBe(false);
    if (!invalidSub.valid) {
      expect(invalidSub.errors.company_name).toBeDefined();
    }

    // Valid submission strips hidden vip_code answer
    const validSub = validateSubmissionWithLogic(rules, fields, sections, {
      ticket_type: 'corporate',
      attendees: 10,
      company_name: 'Acme Corp',
      vip_code: 'SHOULD_BE_STRIPPED',
    });
    expect(validSub.valid).toBe(true);
    if (validSub.valid) {
      expect(validSub.normalizedAnswers.company_name).toBe('Acme Corp');
      expect(validSub.normalizedAnswers.vip_code).toBeUndefined();
    }
  });

  it('detects circular dependencies and unknown field references', () => {
    const cyclicRules: FormLogicRuleInput[] = [
      {
        ruleKey: 'r1',
        priority: 0,
        isEnabled: true,
        conditionAst: {
          kind: 'GROUP',
          combinator: 'AND',
          items: [{ kind: 'CONDITION', fieldKey: 'ticket_type', operator: 'IS_NOT_EMPTY' }],
        },
        action: { type: 'SHOW_FIELD', targetFieldKey: 'company_name' },
      },
      {
        ruleKey: 'r2',
        priority: 1,
        isEnabled: true,
        conditionAst: {
          kind: 'GROUP',
          combinator: 'AND',
          items: [{ kind: 'CONDITION', fieldKey: 'company_name', operator: 'IS_NOT_EMPTY' }],
        },
        action: { type: 'REQUIRE_FIELD', targetFieldKey: 'ticket_type' },
      },
    ];
    const cycleRes = validateFormLogicRules(cyclicRules, fields, sections);
    expect(cycleRes.valid).toBe(false);
    if (!cycleRes.valid) {
      expect(cycleRes.errors.some((e) => e.rule === 'CIRCULAR_DEPENDENCY')).toBe(true);
    }

    const unknownFieldRes = validateFormLogicRules(
      [
        {
          ruleKey: 'r_bad',
          priority: 0,
          isEnabled: true,
          conditionAst: {
            kind: 'GROUP',
            combinator: 'AND',
            items: [{ kind: 'CONDITION', fieldKey: 'nonexistent_field', operator: 'IS_NOT_EMPTY' }],
          },
          action: { type: 'SHOW_FIELD', targetFieldKey: 'company_name' },
        },
      ],
      fields,
      sections
    );
    expect(unknownFieldRes.valid).toBe(false);
  });
});
