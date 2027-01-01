import { describe, expect, it } from 'vitest';
import {
  FORM_FIELD_TYPES,
  formFieldConfigSchema,
  saveFormDraftBodySchema,
  serializeFieldAnswer,
  validateFieldAnswer,
} from '../../src/forms/index.ts';

describe('Advanced Form Field Registry, Config Schema & Adapters (PROMPT 054)', () => {
  it('includes all 32 supported field types including MULTI_SELECT, DATE_RANGE, and SPACER', () => {
    expect(FORM_FIELD_TYPES.length).toBe(32);
    expect(FORM_FIELD_TYPES).toContain('MULTI_SELECT');
    expect(FORM_FIELD_TYPES).toContain('DATE_RANGE');
    expect(FORM_FIELD_TYPES).toContain('SPACER');
    expect(FORM_FIELD_TYPES).toContain('MATRIX');
    expect(FORM_FIELD_TYPES).toContain('CALCULATION');
  });

  it('validates strict formFieldConfigSchema and rejects unknown keys or inverted bounds', () => {
    const valid = formFieldConfigSchema.safeParse({
      minLength: 2,
      maxLength: 50,
      min: 0,
      max: 100,
      scaleMin: 1,
      scaleMax: 10,
      minSelect: 1,
      maxSelect: 3,
      currencyCode: 'USD',
      matrixRows: ['Quality', 'Speed'],
      matrixColumns: ['Poor', 'Good', 'Excellent'],
    });
    expect(valid.success).toBe(true);

    const unknownKey = formFieldConfigSchema.safeParse({
      minLength: 1,
      arbitraryMaliciousFlag: true,
    });
    expect(unknownKey.success).toBe(false);

    const badLength = formFieldConfigSchema.safeParse({ minLength: 20, maxLength: 5 });
    expect(badLength.success).toBe(false);

    const badBounds = formFieldConfigSchema.safeParse({ min: 50, max: 10 });
    expect(badBounds.success).toBe(false);

    const badScale = formFieldConfigSchema.safeParse({ scaleMin: 5, scaleMax: 5 });
    expect(badScale.success).toBe(false);

    const badSelect = formFieldConfigSchema.safeParse({ minSelect: 4, maxSelect: 2 });
    expect(badSelect.success).toBe(false);
  });

  it('enforces lowercase snake_case fieldKey in saveFormDraftBodySchema', () => {
    const ok = saveFormDraftBodySchema.safeParse({
      lockVersion: 1,
      sections: [],
      fields: [
        {
          fieldKey: 'full_name_1',
          fieldType: 'SHORT_TEXT',
          label: 'Full Name',
          isRequired: true,
          validation: { minLength: 2, maxLength: 80 },
        },
      ],
    });
    expect(ok.success).toBe(true);

    const badKey = saveFormDraftBodySchema.safeParse({
      lockVersion: 1,
      sections: [],
      fields: [
        {
          fieldKey: 'Full Name!',
          fieldType: 'SHORT_TEXT',
          label: 'Full Name',
        },
      ],
    });
    expect(badKey.success).toBe(false);
  });

  it('validates and serializes text, email, URL, numeric/currency, boolean, multi-select, date, matrix, and layout fields', () => {
    // Text
    const textBad = validateFieldAnswer(
      { fieldKey: 'bio', fieldType: 'SHORT_TEXT', label: 'Bio', isRequired: true, validation: { minLength: 5 } },
      'abc'
    );
    expect(textBad.valid).toBe(false);

    const textOk = validateFieldAnswer(
      { fieldKey: 'bio', fieldType: 'SHORT_TEXT', label: 'Bio', isRequired: true, validation: { minLength: 3 } },
      '  hello world  '
    );
    expect(textOk).toEqual({ valid: true, normalized: 'hello world' });
    expect(
      serializeFieldAnswer({ fieldKey: 'bio', fieldType: 'SHORT_TEXT', label: 'Bio', isRequired: true }, 'hello world')
    ).toEqual({
      valueText: 'hello world',
      valueNumber: null,
      valueBool: null,
      valueDate: null,
      valueJson: null,
    });

    // Email
    expect(
      validateFieldAnswer({ fieldKey: 'email', fieldType: 'EMAIL', label: 'Email', isRequired: true }, 'not-an-email')
        .valid
    ).toBe(false);
    expect(
      validateFieldAnswer({ fieldKey: 'email', fieldType: 'EMAIL', label: 'Email', isRequired: true }, 'USER@EXAMPLE.COM')
    ).toEqual({ valid: true, normalized: 'user@example.com' });

    // Website
    expect(
      validateFieldAnswer({ fieldKey: 'site', fieldType: 'WEBSITE', label: 'Website', isRequired: true }, 'ftp://bad.com')
        .valid
    ).toBe(false);
    expect(
      validateFieldAnswer({ fieldKey: 'site', fieldType: 'WEBSITE', label: 'Website', isRequired: true }, 'https://aiscripto.io')
    ).toEqual({ valid: true, normalized: 'https://aiscripto.io' });

    // Currency / Number
    expect(
      validateFieldAnswer(
        { fieldKey: 'budget', fieldType: 'CURRENCY', label: 'Budget', isRequired: true, validation: { min: 100 } },
        50
      ).valid
    ).toBe(false);
    const numOk = validateFieldAnswer(
      { fieldKey: 'budget', fieldType: 'CURRENCY', label: 'Budget', isRequired: true, validation: { min: 100, max: 500 } },
      '250.5'
    );
    expect(numOk).toEqual({ valid: true, normalized: 250.5 });
    expect(
      serializeFieldAnswer({ fieldKey: 'budget', fieldType: 'CURRENCY', label: 'Budget', isRequired: true }, 250.5)
    ).toEqual({
      valueText: '250.5',
      valueNumber: 250.5,
      valueBool: null,
      valueDate: null,
      valueJson: null,
    });

    // Boolean
    expect(
      validateFieldAnswer({ fieldKey: 'agree', fieldType: 'YES_NO', label: 'Agree', isRequired: true }, 'yes')
    ).toEqual({ valid: true, normalized: true });
    expect(
      serializeFieldAnswer({ fieldKey: 'agree', fieldType: 'YES_NO', label: 'Agree', isRequired: true }, true)
    ).toEqual({
      valueText: 'true',
      valueNumber: null,
      valueBool: true,
      valueDate: null,
      valueJson: null,
    });

    // Multi-select
    expect(
      validateFieldAnswer(
        { fieldKey: 'topics', fieldType: 'MULTI_SELECT', label: 'Topics', isRequired: true, validation: { minSelect: 2 } },
        ['ai']
      ).valid
    ).toBe(false);
    const msOk = validateFieldAnswer(
      { fieldKey: 'topics', fieldType: 'MULTI_SELECT', label: 'Topics', isRequired: true, validation: { minSelect: 1, maxSelect: 2 } },
      ['ai', 'events']
    );
    expect(msOk).toEqual({ valid: true, normalized: ['ai', 'events'] });
    expect(
      serializeFieldAnswer(
        { fieldKey: 'topics', fieldType: 'MULTI_SELECT', label: 'Topics', isRequired: true },
        ['ai', 'events']
      ).valueJson
    ).toEqual(['ai', 'events']);

    // Date
    const dateOk = validateFieldAnswer(
      { fieldKey: 'start_date', fieldType: 'DATE', label: 'Start Date', isRequired: true },
      '2027-05-01T00:00:00.000Z'
    );
    expect(dateOk.valid).toBe(true);
    const serializedDate = serializeFieldAnswer(
      { fieldKey: 'start_date', fieldType: 'DATE', label: 'Start Date', isRequired: true },
      '2027-05-01T00:00:00.000Z'
    );
    expect(serializedDate.valueDate).toBeInstanceOf(Date);

    // Matrix
    const matrixSerialized = serializeFieldAnswer(
      { fieldKey: 'ratings', fieldType: 'MATRIX', label: 'Ratings', isRequired: false },
      { Quality: 'Excellent' }
    );
    expect(matrixSerialized.valueJson).toEqual({ Quality: 'Excellent' });

    // Layout element (ignored)
    expect(
      validateFieldAnswer({ fieldKey: 'spacer_1', fieldType: 'SPACER', label: 'Spacer', isRequired: true }, null)
    ).toEqual({ valid: true, normalized: null });
  });
});
