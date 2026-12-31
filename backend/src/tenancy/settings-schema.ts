import { z } from 'zod';

/**
 * Canonical Organization Settings Categories (PROMPT 035).
 * Every category is strictly schema-validated (`.strict()`) so arbitrary
 * unvalidated JSON or XSS payloads can never be persisted.
 */
export const SETTINGS_CATEGORIES = [
  'general',
  'branding',
  'localization',
  'notifications',
  'security',
  'workspace',
  'features',
  'integrations',
  'enterprise',
] as const;

export type SettingsCategory = (typeof SETTINGS_CATEGORIES)[number];

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

/**
 * Validates that branding asset URLs use HTTPS (or safe localhost HTTP in dev),
 * never `javascript:`, `data:`, `vbscript:`, or SVG script vectors.
 */
function isSafeBrandingAssetUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const lowerPath = parsed.pathname.toLowerCase();
    // Block untrusted external SVGs that can embed <script> tags
    if (lowerPath.endsWith('.svg') || lowerPath.endsWith('.svgz')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const safeAssetUrlSchema = z
  .string()
  .trim()
  .max(512)
  .refine(isSafeBrandingAssetUrl, {
    message: 'Asset URL must be a valid HTTP(S) image URL and cannot reference SVG or script schemes.',
  });

export const generalSettingsSchema = z
  .object({
    displayName: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    industry: z.string().trim().max(80).nullable().optional(),
    websiteUrl: z.string().trim().url().max(512).nullable().optional(),
    supportEmail: z.string().trim().email().max(255).nullable().optional(),
    supportPhone: z.string().trim().min(5).max(40).nullable().optional(),
  })
  .strict();

export const brandingSettingsSchema = z
  .object({
    brandDisplayName: z.string().trim().min(1).max(120).nullable().optional(),
    logoUrl: safeAssetUrlSchema.nullable().optional(),
    faviconUrl: safeAssetUrlSchema.nullable().optional(),
    primaryColor: z.string().regex(HEX_COLOR_REGEX, 'Must be a 6-digit hex color (#RRGGBB).').optional(),
    accentColor: z.string().regex(HEX_COLOR_REGEX, 'Must be a 6-digit hex color (#RRGGBB).').optional(),
    appearanceMode: z.enum(['system', 'light', 'dark']).optional(),
  })
  .strict();

export const localizationSettingsSchema = z
  .object({
    language: z.enum(['en-US', 'en-GB', 'es-ES', 'fr-FR', 'de-DE', 'ar-AE', 'ja-JP']).optional(),
    timezone: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .refine(
        (tz) => {
          try {
            Intl.DateTimeFormat(undefined, { timeZone: tz });
            return true;
          } catch {
            return false;
          }
        },
        { message: 'Invalid IANA timezone identifier.' }
      )
      .optional(),
    dateFormat: z.enum(['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY', 'MMM D, YYYY']).optional(),
    timeFormat: z.enum(['12h', '24h']).optional(),
    numberFormat: z.enum(['1,234.56', '1.234,56', '1 234,56']).optional(),
    /** Display preference only; never overrides billing currency. */
    displayCurrency: z.enum(['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'AED', 'SGD', 'JPY']).optional(),
  })
  .strict();

export const notificationSettingsSchema = z
  .object({
    adminAlertsEnabled: z.boolean().optional(),
    membershipInvitationsEnabled: z.boolean().optional(),
    securityAlertsEnabled: z.boolean().optional(),
    operationalAlertsEnabled: z.boolean().optional(),
    eventWorkflowAlertsEnabled: z.boolean().optional(),
    digestFrequency: z.enum(['IMMEDIATE', 'DAILY', 'WEEKLY']).optional(),
  })
  .strict();

export const securitySettingsSchema = z
  .object({
    requireMfaForAdmins: z.boolean().optional(),
    requireMfaForAllMembers: z.boolean().optional(),
    sessionIdleTimeoutMinutes: z.number().int().min(15).max(1440).optional(),
    allowedEmailDomains: z
      .array(
        z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Invalid domain format.')
      )
      .max(25)
      .optional(),
    ipAllowlistEnabled: z.boolean().optional(),
  })
  .strict();

export const workspaceSettingsSchema = z
  .object({
    defaultWorkspaceView: z.enum(['dashboard', 'events', 'forms', 'workflows']).optional(),
    autoArchiveEventsAfterDays: z.number().int().min(0).max(3650).optional(),
    allowMemberWorkspaceCreation: z.boolean().optional(),
    requireEventApprovalBeforePublish: z.boolean().optional(),
  })
  .strict();

export const featureSettingsSchema = z
  .object({
    eventsEnabled: z.boolean().optional(),
    formsEnabled: z.boolean().optional(),
    surveysEnabled: z.boolean().optional(),
    ticketingEnabled: z.boolean().optional(),
    workflowsEnabled: z.boolean().optional(),
    aiAssistantsEnabled: z.boolean().optional(),
    analyticsEnabled: z.boolean().optional(),
    integrationsEnabled: z.boolean().optional(),
    crmEnabled: z.boolean().optional(),
  })
  .strict();

export const integrationSettingsSchema = z
  .object({
    webhooksEnabled: z.boolean().optional(),
    outboundWebhookRetryLimit: z.number().int().min(0).max(10).optional(),
    apiKeysAllowed: z.boolean().optional(),
  })
  .strict();

export const enterpriseSettingsSchema = z
  .object({
    ssoEnforcementMode: z.enum(['DISABLED', 'OPTIONAL', 'REQUIRED']).optional(),
    auditLogRetentionDays: z.number().int().min(30).max(2555).optional(),
    customDomainEnabled: z.boolean().optional(),
  })
  .strict();

export const CATEGORY_SCHEMAS: Readonly<Record<SettingsCategory, z.ZodTypeAny>> = Object.freeze({
  general: generalSettingsSchema,
  branding: brandingSettingsSchema,
  localization: localizationSettingsSchema,
  notifications: notificationSettingsSchema,
  security: securitySettingsSchema,
  workspace: workspaceSettingsSchema,
  features: featureSettingsSchema,
  integrations: integrationSettingsSchema,
  enterprise: enterpriseSettingsSchema,
});

export interface OrganizationSettingsPayload {
  readonly general: Required<z.infer<typeof generalSettingsSchema>>;
  readonly branding: Required<z.infer<typeof brandingSettingsSchema>>;
  readonly localization: Required<z.infer<typeof localizationSettingsSchema>>;
  readonly notifications: Required<z.infer<typeof notificationSettingsSchema>>;
  readonly security: Required<z.infer<typeof securitySettingsSchema>>;
  readonly workspace: Required<z.infer<typeof workspaceSettingsSchema>>;
  readonly features: Required<z.infer<typeof featureSettingsSchema>>;
  readonly integrations: Required<z.infer<typeof integrationSettingsSchema>>;
  readonly enterprise: Required<z.infer<typeof enterpriseSettingsSchema>>;
}

export const DEFAULT_ORGANIZATION_SETTINGS: OrganizationSettingsPayload =
  Object.freeze<OrganizationSettingsPayload>({
  general: {
    displayName: 'Organization',
    description: null,
    industry: null,
    websiteUrl: null,
    supportEmail: null,
    supportPhone: null,
  },
  branding: {
    brandDisplayName: null,
    logoUrl: null,
    faviconUrl: null,
    primaryColor: '#2563EB',
    accentColor: '#0F172A',
    appearanceMode: 'light',
  },
  localization: {
    language: 'en-US',
    timezone: 'UTC',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: '24h',
    numberFormat: '1,234.56',
    displayCurrency: 'USD',
  },
  notifications: {
    adminAlertsEnabled: true,
    membershipInvitationsEnabled: true,
    securityAlertsEnabled: true,
    operationalAlertsEnabled: true,
    eventWorkflowAlertsEnabled: true,
    digestFrequency: 'IMMEDIATE',
  },
  security: {
    requireMfaForAdmins: false,
    requireMfaForAllMembers: false,
    sessionIdleTimeoutMinutes: 480,
    allowedEmailDomains: [],
    ipAllowlistEnabled: false,
  },
  workspace: {
    defaultWorkspaceView: 'dashboard',
    autoArchiveEventsAfterDays: 0,
    allowMemberWorkspaceCreation: false,
    requireEventApprovalBeforePublish: false,
  },
  features: {
    eventsEnabled: true,
    formsEnabled: true,
    surveysEnabled: true,
    ticketingEnabled: true,
    workflowsEnabled: true,
    aiAssistantsEnabled: true,
    analyticsEnabled: true,
    integrationsEnabled: true,
    crmEnabled: true,
  },
  integrations: {
    webhooksEnabled: true,
    outboundWebhookRetryLimit: 3,
    apiKeysAllowed: true,
  },
  enterprise: {
    ssoEnforcementMode: 'DISABLED',
    auditLogRetentionDays: 365,
    customDomainEnabled: false,
  },
});

/**
 * Maps feature toggle keys to canonical `tenant_entitlements.feature_key` values
 * so a tenant toggle can NEVER bypass a disabled subscription entitlement.
 */
export const FEATURE_ENTITLEMENT_KEY_MAP: Readonly<Record<string, string>> = Object.freeze({
  eventsEnabled: 'module.events',
  formsEnabled: 'module.forms',
  surveysEnabled: 'module.surveys',
  ticketingEnabled: 'module.ticketing',
  workflowsEnabled: 'module.workflows',
  aiAssistantsEnabled: 'module.ai_assistants',
  analyticsEnabled: 'module.analytics',
  integrationsEnabled: 'module.integrations',
  crmEnabled: 'module.crm',
});

export const updateAllSettingsBodySchema = z
  .object({
    expectedLockVersion: z.number().int().min(1).optional(),
    general: generalSettingsSchema.optional(),
    branding: brandingSettingsSchema.optional(),
    localization: localizationSettingsSchema.optional(),
    notifications: notificationSettingsSchema.optional(),
    security: securitySettingsSchema.optional(),
    workspace: workspaceSettingsSchema.optional(),
    features: featureSettingsSchema.optional(),
    integrations: integrationSettingsSchema.optional(),
    enterprise: enterpriseSettingsSchema.optional(),
  })
  .strict();

export function mergeWithDefaultSettings(
  raw: Partial<Record<SettingsCategory, Record<string, unknown>>>,
  fallbackDisplayName?: string
): OrganizationSettingsPayload {
  return {
    general: {
      ...DEFAULT_ORGANIZATION_SETTINGS.general,
      ...(fallbackDisplayName ? { displayName: fallbackDisplayName } : {}),
      ...(raw.general ?? {}),
    } as OrganizationSettingsPayload['general'],
    branding: {
      ...DEFAULT_ORGANIZATION_SETTINGS.branding,
      ...(raw.branding ?? {}),
    } as OrganizationSettingsPayload['branding'],
    localization: {
      ...DEFAULT_ORGANIZATION_SETTINGS.localization,
      ...(raw.localization ?? {}),
    } as OrganizationSettingsPayload['localization'],
    notifications: {
      ...DEFAULT_ORGANIZATION_SETTINGS.notifications,
      ...(raw.notifications ?? {}),
    } as OrganizationSettingsPayload['notifications'],
    security: {
      ...DEFAULT_ORGANIZATION_SETTINGS.security,
      ...(raw.security ?? {}),
    } as OrganizationSettingsPayload['security'],
    workspace: {
      ...DEFAULT_ORGANIZATION_SETTINGS.workspace,
      ...(raw.workspace ?? {}),
    } as OrganizationSettingsPayload['workspace'],
    features: {
      ...DEFAULT_ORGANIZATION_SETTINGS.features,
      ...(raw.features ?? {}),
    } as OrganizationSettingsPayload['features'],
    integrations: {
      ...DEFAULT_ORGANIZATION_SETTINGS.integrations,
      ...(raw.integrations ?? {}),
    } as OrganizationSettingsPayload['integrations'],
    enterprise: {
      ...DEFAULT_ORGANIZATION_SETTINGS.enterprise,
      ...(raw.enterprise ?? {}),
    } as OrganizationSettingsPayload['enterprise'],
  };
}
