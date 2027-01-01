import { z } from 'zod';
import {
  FORM_ACCESS_MODES,
  FORM_COLLABORATOR_ROLES,
  FORM_FIELD_TYPES,
  FORM_KINDS,
  FORM_PII_CLASSIFICATIONS,
  FORM_SECTION_TYPES,
  FORM_STATUSES,
  FORM_VISIBILITIES,
} from './constants.ts';

const safeHttpsUrl = z
  .string()
  .trim()
  .url()
  .max(512)
  .refine((u) => /^https?:\/\//i.test(u), 'URL must start with http:// or https://');

export const formSettingsSchema = z
  .object({
    confirmationTitle: z.string().trim().max(160).optional(),
    confirmationMessage: z.string().trim().max(2000).optional(),
    redirectUrl: safeHttpsUrl.nullable().optional(),
    closedMessage: z.string().trim().max(1000).optional(),
    notifyEmails: z.array(z.string().trim().email().max(255)).max(10).optional(),
    allowMultipleSubmissions: z.boolean().optional(),
    showProgressBar: z.boolean().optional(),
    // Prompt 055: Layout & multi-page navigation configuration
    layoutMode: z.enum(['SINGLE_COLUMN', 'TWO_COLUMN']).optional(),
    sectionSpacing: z.enum(['COMPACT', 'NORMAL', 'RELAXED']).optional(),
    showPageNumbers: z.boolean().optional(),
    progressStyle: z.enum(['BAR', 'STEPS']).optional(),
    prevButtonLabel: z.string().trim().min(1).max(60).optional(),
    nextButtonLabel: z.string().trim().min(1).max(60).optional(),
    submitButtonLabel: z.string().trim().min(1).max(60).optional(),
  })
  .strict();

export const createFormBodySchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    slug: z.string().trim().min(2).max(63).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    formKind: z.enum(FORM_KINDS).default('CLASSIC'),
    visibility: z.enum(FORM_VISIBILITIES).default('PUBLIC'),
    eventId: z.string().uuid().nullable().optional(),
    themeId: z.string().uuid().nullable().optional(),
    templateId: z.string().uuid().nullable().optional(),
    submissionLimit: z.number().int().min(1).max(10_000_000).nullable().optional(),
    closesAt: z.string().datetime({ offset: true }).nullable().optional(),
    requiresCaptcha: z.boolean().optional(),
    allowSaveContinue: z.boolean().optional(),
    settings: formSettingsSchema.optional(),
  })
  .strict();

export const updateFormBodySchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    slug: z.string().trim().min(2).max(63).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    formKind: z.enum(FORM_KINDS).optional(),
    visibility: z.enum(FORM_VISIBILITIES).optional(),
    eventId: z.string().uuid().nullable().optional(),
    themeId: z.string().uuid().nullable().optional(),
    submissionLimit: z.number().int().min(1).max(10_000_000).nullable().optional(),
    closesAt: z.string().datetime({ offset: true }).nullable().optional(),
    requiresCaptcha: z.boolean().optional(),
    allowSaveContinue: z.boolean().optional(),
    settings: formSettingsSchema.optional(),
    lockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const formSectionLayoutSchema = z
  .object({
    columns: z.union([z.literal(1), z.literal(2)]).optional(),
    spacing: z.enum(['COMPACT', 'NORMAL', 'RELAXED']).optional(),
    collapsible: z.boolean().optional(),
    defaultCollapsed: z.boolean().optional(),
    showDivider: z.boolean().optional(),
    nextPageKey: z.string().trim().max(80).nullable().optional(),
  })
  .strict();

export const formSectionInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    sectionKey: z.string().trim().min(1).max(80),
    parentSectionKey: z.string().trim().min(1).max(80).nullable().optional(),
    title: z.string().trim().max(200).default(''),
    description: z.string().trim().max(1000).nullable().optional(),
    sectionType: z.enum(FORM_SECTION_TYPES).default('PAGE'),
    pageIndex: z.number().int().min(0).max(200).default(0),
    sortOrder: z.number().int().min(0).max(10_000).default(0),
    layout: formSectionLayoutSchema.optional(),
  })
  .strict();

export const formFieldOptionSchema = z
  .object({
    value: z.string().trim().min(1).max(160),
    label: z.string().trim().min(1).max(240),
    score: z.number().optional(),
    isOther: z.boolean().optional(),
  })
  .strict();

export const formFieldConfigSchema = z
  .object({
    helpText: z.string().trim().max(500).optional(),
    placeholder: z.string().trim().max(200).optional(),
    defaultValue: z.union([z.string().max(500), z.number(), z.boolean(), z.array(z.string().max(160))]).optional(),
    disabled: z.boolean().optional(),
    readOnly: z.boolean().optional(),
    width: z.enum(['full', 'half', 'third']).optional(),
    logicRef: z.string().trim().max(80).optional(),
    // Text & URL
    minLength: z.number().int().min(0).max(50_000).optional(),
    maxLength: z.number().int().min(1).max(50_000).optional(),
    pattern: z.string().max(256).optional(),
    // Numeric & Currency
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().positive().optional(),
    currencyCode: z.string().trim().length(3).toUpperCase().optional(),
    // Rating & Scale
    scaleMin: z.number().int().min(0).max(10).optional(),
    scaleMax: z.number().int().min(2).max(20).optional(),
    scaleMinLabel: z.string().trim().max(60).optional(),
    scaleMaxLabel: z.string().trim().max(60).optional(),
    // Date & Time
    minDate: z.string().trim().max(32).optional(),
    maxDate: z.string().trim().max(32).optional(),
    disablePast: z.boolean().optional(),
    // Choice
    allowOther: z.boolean().optional(),
    randomizeOptions: z.boolean().optional(),
    minSelect: z.number().int().min(0).max(100).optional(),
    maxSelect: z.number().int().min(1).max(100).optional(),
    // Uploads
    allowedMimes: z.array(z.string().trim().max(120)).max(20).optional(),
    maxFileSizeMb: z.number().min(0.1).max(100).optional(),
    maxFiles: z.number().int().min(1).max(20).optional(),
    allowMultiple: z.boolean().optional(),
    // Matrix
    matrixRows: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
    matrixColumns: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
    matrixInputType: z.enum(['RADIO', 'CHECKBOX']).optional(),
    // Calculation
    formulaExpression: z.string().trim().max(500).optional(),
    decimalPlaces: z.number().int().min(0).max(6).optional(),
    // Spacer
    spacerHeightPx: z.number().int().min(8).max(200).optional(),
  })
  .strict()
  .superRefine((cfg, ctx) => {
    if (cfg.minLength !== undefined && cfg.maxLength !== undefined && cfg.minLength > cfg.maxLength) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxLength'],
        message: 'maxLength must be >= minLength.',
      });
    }
    if (cfg.min !== undefined && cfg.max !== undefined && cfg.min > cfg.max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['max'],
        message: 'max must be >= min.',
      });
    }
    if (cfg.scaleMin !== undefined && cfg.scaleMax !== undefined && cfg.scaleMin >= cfg.scaleMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['scaleMax'],
        message: 'scaleMax must be > scaleMin.',
      });
    }
    if (cfg.minSelect !== undefined && cfg.maxSelect !== undefined && cfg.minSelect > cfg.maxSelect) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxSelect'],
        message: 'maxSelect must be >= minSelect.',
      });
    }
  });

export const formFieldInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    fieldKey: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-z][a-z0-9_]*$/, 'fieldKey must be lowercase snake_case starting with a letter.'),
    sectionKey: z.string().trim().min(1).max(80).nullable().optional(),
    fieldType: z.enum(FORM_FIELD_TYPES),
    label: z.string().trim().min(1).max(300),
    isRequired: z.boolean().default(false),
    isHiddenDefault: z.boolean().default(false),
    piiClassification: z.enum(FORM_PII_CLASSIFICATIONS).default('NONE'),
    isIndexedForBi: z.boolean().default(false),
    validation: formFieldConfigSchema.optional(),
    options: z.array(formFieldOptionSchema).max(500).nullable().optional(),
    sortOrder: z.number().int().min(0).max(10_000).default(0),
  })
  .strict();

export const saveFormDraftBodySchema = z
  .object({
    sections: z.array(formSectionInputSchema).max(200),
    fields: z.array(formFieldInputSchema).max(500),
    lockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const publishFormBodySchema = z
  .object({
    changeSummary: z.string().trim().max(300).optional(),
  })
  .strict();

export const transitionFormStatusBodySchema = z
  .object({
    targetStatus: z.enum(FORM_STATUSES),
    reason: z.string().trim().max(512).optional(),
  })
  .strict();

export const upsertFormAccessRuleBodySchema = z
  .object({
    accessMode: z.enum(FORM_ACCESS_MODES),
    password: z.string().min(6).max(128).optional(),
    allowedDomains: z.array(z.string().trim().min(3).max(120)).max(50).optional(),
    requireEmailVerification: z.boolean().optional(),
    maxSubmissionsPerEmail: z.number().int().min(1).max(1000).nullable().optional(),
  })
  .strict();

export const upsertFormCollaboratorBodySchema = z
  .object({
    userId: z.string().uuid(),
    collaboratorRole: z.enum(FORM_COLLABORATOR_ROLES),
  })
  .strict();

export type CreateFormInput = z.infer<typeof createFormBodySchema>;
export type UpdateFormInput = z.infer<typeof updateFormBodySchema>;
export type SaveFormDraftInput = z.infer<typeof saveFormDraftBodySchema>;
export type UpsertFormAccessRuleInput = z.infer<typeof upsertFormAccessRuleBodySchema>;
export type UpsertFormCollaboratorInput = z.infer<typeof upsertFormCollaboratorBodySchema>;
