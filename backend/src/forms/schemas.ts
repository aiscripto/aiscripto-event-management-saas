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
import { APPROVED_FONT_FAMILIES } from './theme-presets.ts';
import {
  LOGIC_ACTION_TYPES,
  LOGIC_OPERATORS,
  type LogicConditionGroup,
  type LogicLeafCondition,
} from './logic-engine.ts';

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code like #2563EB.');

const safeAssetOrHttpsUrl = z
  .string()
  .trim()
  .max(512)
  .refine(
    (u) => /^https?:\/\/\S+$/i.test(u) || /^\/api\/v1\/public\/forms\/assets\/[a-z0-9\-_/]+$/i.test(u),
    'URL must be an https:// URL or a validated platform asset path.'
  );

export const formThemeTokensSchema = z
  .object({
    colors: z
      .object({
        primary: hexColorSchema,
        secondary: hexColorSchema,
        background: hexColorSchema,
        surface: hexColorSchema,
        text: hexColorSchema,
        mutedText: hexColorSchema,
        border: hexColorSchema,
        buttonBg: hexColorSchema,
        buttonText: hexColorSchema,
        error: hexColorSchema,
        success: hexColorSchema,
      })
      .strict(),
    typography: z
      .object({
        fontFamily: z.enum(APPROVED_FONT_FAMILIES),
        headingSize: z.enum(['sm', 'md', 'lg', 'xl']),
        bodySize: z.enum(['sm', 'md', 'lg']),
        labelSize: z.enum(['xs', 'sm', 'md']),
        fontWeight: z.enum(['400', '500', '600', '700']),
        lineHeight: z.enum(['tight', 'normal', 'relaxed']),
      })
      .strict(),
    layout: z
      .object({
        formWidth: z.enum(['narrow', 'medium', 'wide']),
        fieldSpacing: z.enum(['compact', 'normal', 'relaxed']),
        sectionSpacing: z.enum(['compact', 'normal', 'relaxed']),
        borderRadius: z.enum(['none', 'sm', 'md', 'lg', 'xl']),
        borderThickness: z.enum(['0', '1', '2']),
        shadow: z.enum(['none', 'sm', 'md', 'lg']),
        inputHeight: z.enum(['sm', 'md', 'lg']),
        buttonShape: z.enum(['square', 'rounded', 'pill']),
        alignment: z.enum(['left', 'center']),
      })
      .strict(),
    background: z
      .object({
        type: z.enum(['solid', 'gradient', 'image']),
        gradientFrom: hexColorSchema.optional(),
        gradientTo: hexColorSchema.optional(),
        gradientAngle: z.number().int().min(0).max(360).optional(),
        imageUrl: safeAssetOrHttpsUrl.nullable().optional(),
      })
      .strict(),
    branding: z
      .object({
        logoUrl: safeAssetOrHttpsUrl.nullable().optional(),
        headerImageUrl: safeAssetOrHttpsUrl.nullable().optional(),
        footerText: z.string().trim().max(300).nullable().optional(),
        showTitle: z.boolean().optional(),
        showDescription: z.boolean().optional(),
        showPoweredBy: z.boolean().optional(),
        successTitle: z.string().trim().max(160).nullable().optional(),
        successMessage: z.string().trim().max(1000).nullable().optional(),
      })
      .strict(),
  })
  .strict();

export const createFormThemeBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: z.string().trim().min(2).max(63).optional(),
    tokens: formThemeTokensSchema,
  })
  .strict();

export const updateFormThemeBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    tokens: formThemeTokensSchema.optional(),
  })
  .strict();

export const uploadThemeAssetBodySchema = z
  .object({
    fileName: z.string().trim().min(1).max(160),
    mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
    base64Data: z.string().min(8).max(3_000_000),
  })
  .strict();

export const logicLeafConditionSchema = z
  .object({
    kind: z.literal('CONDITION'),
    fieldKey: z.string().trim().min(1).max(80),
    operator: z.enum(LOGIC_OPERATORS),
    value: z
      .union([
        z.string().max(500),
        z.number(),
        z.boolean(),
        z.array(z.string().max(160)).max(100),
        z.null(),
      ])
      .optional(),
  })
  .strict();

export const logicConditionGroupSchema: z.ZodType<LogicConditionGroup> = z.lazy(() =>
  z
    .object({
      kind: z.literal('GROUP'),
      combinator: z.enum(['AND', 'OR']),
      items: z
        .array(z.union([logicLeafConditionSchema as z.ZodType<LogicLeafCondition>, logicConditionGroupSchema]))
        .min(1)
        .max(25),
    })
    .strict()
);

export const logicActionSchema = z
  .object({
    type: z.enum(LOGIC_ACTION_TYPES),
    targetFieldKey: z.string().trim().max(80).nullable().optional(),
    targetSectionKey: z.string().trim().max(80).nullable().optional(),
    targetPageKey: z.string().trim().max(80).nullable().optional(),
    contentText: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const formLogicRuleInputSchema = z
  .object({
    ruleKey: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/, 'ruleKey must be alphanumeric with underscores or hyphens.'),
    ruleType: z.string().trim().max(24).optional(),
    conditionAst: logicConditionGroupSchema,
    action: logicActionSchema,
    priority: z.number().int().min(0).max(10_000).default(0),
    isEnabled: z.boolean().default(true),
  })
  .strict();

export const saveFormLogicRulesBodySchema = z
  .object({
    rules: z.array(formLogicRuleInputSchema).max(100),
    lockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const validateSubmissionPreviewBodySchema = z
  .object({
    answers: z.record(z.string(), z.unknown()),
  })
  .strict();

const safeHttpsUrl = z
  .string()
  .trim()
  .max(512)
  .refine(
    (u) => /^https?:\/\/\S+$/i.test(u) || /^\/(?!\/)\S*$/.test(u),
    'Redirect URL must be an https:// URL or a safe relative path starting with /.'
  );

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
    // Prompt 056: Inline theme customization snapshot
    inlineTheme: formThemeTokensSchema.optional(),
    // Prompt 058: General, submission controls, confirmation, notifications & event settings
    internalDescription: z.string().trim().max(1000).nullable().optional(),
    publicTitle: z.string().trim().max(200).nullable().optional(),
    publicDescription: z.string().trim().max(2000).nullable().optional(),
    language: z.string().trim().min(2).max(16).optional(),
    timezone: z.string().trim().min(2).max(64).optional(),
    category: z.string().trim().max(64).nullable().optional(),
    acceptSubmissions: z.boolean().optional(),
    opensAt: z.string().datetime({ offset: true }).nullable().optional(),
    maxSubmissionsPerUser: z.number().int().min(1).max(1000).nullable().optional(),
    duplicatePolicy: z.enum(['ALLOW', 'BLOCK_BY_EMAIL', 'BLOCK_BY_USER']).optional(),
    oneTimeSubmission: z.boolean().optional(),
    allowSubmissionEdit: z.boolean().optional(),
    confirmationMode: z.enum(['MESSAGE', 'REDIRECT', 'CONFIRMATION_PAGE']).optional(),
    nextStepsText: z.string().trim().max(1000).nullable().optional(),
    notifications: z
      .object({
        notifyOwnerOnSubmit: z.boolean().optional(),
        sendConfirmationToRespondent: z.boolean().optional(),
        ownerEmails: z.array(z.string().trim().email().max(255)).max(10).optional(),
        replyToEmail: z.string().trim().email().max(255).nullable().optional(),
      })
      .strict()
      .optional(),
    eventIntegration: z
      .object({
        respectEventRegistrationWindow: z.boolean().optional(),
        registrationCategoryId: z.string().uuid().nullable().optional(),
        checkEventCapacity: z.boolean().optional(),
      })
      .strict()
      .optional(),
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
    // Custom error message (Prompt 057)
    customErrorMessage: z.string().trim().max(240).optional(),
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
    clearPassword: z.boolean().optional(),
    allowedDomains: z.array(z.string().trim().min(3).max(120)).max(50).optional(),
    requireEmailVerification: z.boolean().optional(),
    maxSubmissionsPerEmail: z.number().int().min(1).max(1000).nullable().optional(),
  })
  .strict();

export const verifyFormPasswordBodySchema = z
  .object({
    password: z.string().min(1).max(128),
  })
  .strict();

export const submitPublicFormBodySchema = z
  .object({
    answers: z.record(z.string(), z.unknown()),
    respondentEmail: z.string().trim().email().max(255).optional(),
    idempotencyKey: z.string().trim().min(1).max(128).optional(),
    formAccessToken: z.string().trim().min(10).max(512).optional(),
  })
  .strict();

export const createTemplateFromFormBodySchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    category: z.string().trim().min(2).max(64),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();

export const createFormFromTemplateBodySchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    eventId: z.string().uuid().nullable().optional(),
  })
  .strict();

export const duplicateFormBodySchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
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
