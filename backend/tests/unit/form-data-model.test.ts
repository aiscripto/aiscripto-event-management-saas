import { describe, expect, it } from 'vitest';
import { normalizeFormSlug, RESERVED_FORM_SLUGS } from '../../src/forms/constants.ts';
import { createFormBodySchema, saveFormDraftBodySchema } from '../../src/forms/schemas.ts';

describe('Form Data Model Constants & Schemas (PROMPT 052)', () => {
  it('normalizes form slugs and flags reserved slugs', () => {
    expect(normalizeFormSlug('  Annual Summit 2027!  ')).toBe('annual-summit-2027');
    expect(RESERVED_FORM_SLUGS.has('templates')).toBe(true);
    expect(RESERVED_FORM_SLUGS.has('submissions')).toBe(true);
  });

  it('validates standalone form creation without eventId and rejects unknown properties', () => {
    const valid = createFormBodySchema.safeParse({
      title: 'Standalone Feedback Form',
      formKind: 'SURVEY',
    });
    expect(valid.success).toBe(true);

    const massAssign = createFormBodySchema.safeParse({
      title: 'Bad Form',
      tenantId: '00000000-0000-0000-0000-000000000000',
    });
    expect(massAssign.success).toBe(false);
  });

  it('validates draft structure with pages, sections, and typed fields', () => {
    const draft = saveFormDraftBodySchema.safeParse({
      sections: [
        { sectionKey: 'page-1', title: 'Page 1', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 },
        { sectionKey: 'sec-1', parentSectionKey: 'page-1', title: 'Contact', sectionType: 'SECTION', pageIndex: 0, sortOrder: 1 },
      ],
      fields: [
        {
          fieldKey: 'full_name',
          sectionKey: 'sec-1',
          fieldType: 'SHORT_TEXT',
          label: 'Full Name',
          isRequired: true,
          piiClassification: 'PII',
          isIndexedForBi: true,
          sortOrder: 0,
        },
      ],
    });
    expect(draft.success).toBe(true);
  });
});
