import type { PrismaClient } from '../../server/database/generated/prisma/client.ts';
import { generateUuidV7 } from '../../server/database/uuid.ts';

export interface SeedSummary {
  tier: 'system';
  counts: Record<string, number>;
}

const SYSTEM_PERMISSIONS: ReadonlyArray<{
  key: string;
  domain: string;
  description: string;
  isSensitive?: boolean;
  isPiiUnmask?: boolean;
}> = [
  { key: 'org.read', domain: 'org', description: 'View organization profile and settings' },
  { key: 'org.manage', domain: 'org', description: 'Update organization settings and domains', isSensitive: true },
  { key: 'members.read', domain: 'org', description: 'List organization members and roles' },
  { key: 'members.invite', domain: 'org', description: 'Invite and manage team memberships' },
  { key: 'roles.manage', domain: 'rbac', description: 'Create and edit custom roles', isSensitive: true },
  { key: 'events.read', domain: 'events', description: 'View events, tracks, and sessions' },
  { key: 'events.write', domain: 'events', description: 'Create and update events' },
  { key: 'events.publish', domain: 'events', description: 'Publish or cancel live events', isSensitive: true },
  { key: 'forms.read', domain: 'forms', description: 'View forms and versions' },
  { key: 'forms.write', domain: 'forms', description: 'Edit and publish forms' },
  { key: 'submissions.read', domain: 'forms', description: 'View masked form submissions' },
  { key: 'submissions.unmask_pii', domain: 'forms', description: 'View unmasked PII in submissions', isSensitive: true, isPiiUnmask: true },
  { key: 'submissions.export', domain: 'forms', description: 'Export submission data', isSensitive: true },
  { key: 'tickets.manage', domain: 'ticketing', description: 'Manage ticket tiers, capacity, and promos' },
  { key: 'orders.read', domain: 'payments', description: 'View orders and invoices' },
  { key: 'orders.refund', domain: 'payments', description: 'Issue refunds and cancellations', isSensitive: true },
  { key: 'attendees.checkin', domain: 'attendees', description: 'Scan QR codes and check in attendees' },
  { key: 'workflows.manage', domain: 'workflows', description: 'Design and activate workflow automations' },
  { key: 'ai.use', domain: 'ai', description: 'Invoke tenant-enabled AI assistants' },
  { key: 'ai.admin', domain: 'ai', description: 'Configure AI models, prompts, and budgets', isSensitive: true },
  { key: 'crm.read', domain: 'crm', description: 'View CRM contacts and companies' },
  { key: 'crm.write', domain: 'crm', description: 'Manage CRM contacts, segments, and campaigns' },
  { key: 'docs.manage', domain: 'documents', description: 'Manage document templates and e-sign envelopes' },
  { key: 'integrations.manage', domain: 'integrations', description: 'Configure integrations, webhooks, and API keys', isSensitive: true },
  { key: 'analytics.read', domain: 'analytics', description: 'View dashboards and custom reports' },
  { key: 'billing.manage', domain: 'billing', description: 'Manage SaaS subscription and payment methods', isSensitive: true },
  { key: 'audit.read', domain: 'security', description: 'Read tenant audit and activity logs', isSensitive: true },
];

const SYSTEM_ROLES: ReadonlyArray<{
  code: string;
  name: string;
  scope: string;
  maskPiiDefault: boolean;
  description: string;
  permissions: readonly string[];
}> = [
  {
    code: 'ORG_OWNER',
    name: 'Organization Owner',
    scope: 'TENANT',
    maskPiiDefault: false,
    description: 'Full administrative control including billing and security settings.',
    permissions: SYSTEM_PERMISSIONS.map((p) => p.key),
  },
  {
    code: 'ORG_ADMIN',
    name: 'Organization Admin',
    scope: 'TENANT',
    maskPiiDefault: false,
    description: 'Administrative control over workspaces, members, events, and integrations.',
    permissions: SYSTEM_PERMISSIONS.filter((p) => p.key !== 'billing.manage').map((p) => p.key),
  },
  {
    code: 'EVENT_MANAGER',
    name: 'Event Manager',
    scope: 'WORKSPACE',
    maskPiiDefault: true,
    description: 'Creates and operates events, forms, tickets, workflows, and attendee check-in.',
    permissions: [
      'events.read',
      'events.write',
      'events.publish',
      'forms.read',
      'forms.write',
      'submissions.read',
      'tickets.manage',
      'orders.read',
      'attendees.checkin',
      'workflows.manage',
      'ai.use',
      'crm.read',
      'analytics.read',
    ],
  },
  {
    code: 'CHECKIN_STAFF',
    name: 'On-Site Check-In Staff',
    scope: 'EVENT',
    maskPiiDefault: true,
    description: 'Restricted door operations role for QR validation and badge check-in.',
    permissions: ['events.read', 'attendees.checkin'],
  },
  {
    code: 'VIEWER',
    name: 'Read-Only Viewer',
    scope: 'WORKSPACE',
    maskPiiDefault: true,
    description: 'Read-only access to dashboards, events, and masked submissions.',
    permissions: ['events.read', 'forms.read', 'submissions.read', 'orders.read', 'analytics.read'],
  },
];

const FEATURE_DEFINITIONS: ReadonlyArray<{
  key: string;
  name: string;
  valueType: string;
  unit?: string;
  description: string;
}> = [
  { key: 'events.max_active', name: 'Active Events Limit', valueType: 'INT', unit: 'events', description: 'Maximum concurrent published/live events.' },
  { key: 'forms.max_monthly_submissions', name: 'Monthly Submissions', valueType: 'INT', unit: 'submissions', description: 'Monthly form submissions allowance.' },
  { key: 'ai.monthly_tokens', name: 'Monthly AI Token Budget', valueType: 'INT', unit: 'tokens', description: 'Included AI gateway tokens per billing cycle.' },
  { key: 'domains.custom_enabled', name: 'Custom Domains', valueType: 'BOOL', description: 'Allow verified custom hostnames with TLS.' },
  { key: 'sso.saml_enabled', name: 'Enterprise SSO (SAML/OIDC)', valueType: 'BOOL', description: 'Enable SAML 2.0 and OIDC federation.' },
  { key: 'audit.siem_export', name: 'SIEM Audit Export', valueType: 'BOOL', description: 'Allow automated security audit log forwarding.' },
];

const SAAS_PLANS: ReadonlyArray<{
  code: string;
  name: string;
  monthlyPriceMinor: bigint;
  annualPriceMinor: bigint;
  sortOrder: number;
  entitlementsJson: Record<string, boolean | number>;
}> = [
  {
    code: 'STARTER',
    name: 'Starter',
    monthlyPriceMinor: 4900n,
    annualPriceMinor: 46800n,
    sortOrder: 1,
    entitlementsJson: {
      'events.max_active': 5,
      'forms.max_monthly_submissions': 5000,
      'ai.monthly_tokens': 250000,
      'domains.custom_enabled': false,
      'sso.saml_enabled': false,
      'audit.siem_export': false,
    },
  },
  {
    code: 'GROWTH',
    name: 'Growth',
    monthlyPriceMinor: 19900n,
    annualPriceMinor: 190800n,
    sortOrder: 2,
    entitlementsJson: {
      'events.max_active': 25,
      'forms.max_monthly_submissions': 50000,
      'ai.monthly_tokens': 2000000,
      'domains.custom_enabled': true,
      'sso.saml_enabled': false,
      'audit.siem_export': false,
    },
  },
  {
    code: 'ENTERPRISE',
    name: 'Enterprise',
    monthlyPriceMinor: 79900n,
    annualPriceMinor: 766800n,
    sortOrder: 3,
    entitlementsJson: {
      'events.max_active': 500,
      'forms.max_monthly_submissions': 1000000,
      'ai.monthly_tokens': 25000000,
      'domains.custom_enabled': true,
      'sso.saml_enabled': true,
      'audit.siem_export': true,
    },
  },
];

const INTEGRATION_DEFINITIONS: ReadonlyArray<{
  connectorKey: string;
  name: string;
  category: string;
  authType: string;
  capabilitiesJson: Record<string, boolean>;
}> = [
  { connectorKey: 'stripe', name: 'Stripe Payments', category: 'PAYMENTS', authType: 'API_KEY', capabilitiesJson: { charges: true, refunds: true, webhooks: true } },
  { connectorKey: 'google_calendar', name: 'Google Calendar', category: 'CALENDAR', authType: 'OAUTH2', capabilitiesJson: { eventsSync: true } },
  { connectorKey: 'slack', name: 'Slack Notifications', category: 'MESSAGING', authType: 'OAUTH2', capabilitiesJson: { alerts: true, approvals: true } },
  { connectorKey: 'salesforce', name: 'Salesforce CRM', category: 'CRM', authType: 'OAUTH2', capabilitiesJson: { contactsSync: true, leadsSync: true } },
  { connectorKey: 'generic_webhook', name: 'Outbound Webhooks', category: 'DEVELOPER', authType: 'WEBHOOK', capabilitiesJson: { hmacSigned: true, retries: true } },
];

const SYSTEM_SETTINGS: ReadonlyArray<{
  key: string;
  valueJson: Record<string, string | number | boolean>;
  description: string;
}> = [
  { key: 'security.mfa_required_for_platform_admins', valueJson: { enabled: true }, description: 'Enforce MFA for all platform super admins.' },
  { key: 'uploads.max_bytes_default', valueJson: { bytes: 26214400 }, description: 'Default 25 MB maximum upload size.' },
  { key: 'partitions.lookahead_months', valueJson: { months: 3 }, description: 'Pre-create monthly partitions this many months ahead.' },
];

const FEATURE_FLAGS: ReadonlyArray<{
  flagKey: string;
  description: string;
  defaultEnabled: boolean;
  rolloutPct: number;
}> = [
  { flagKey: 'ai.gateway.enabled', description: 'Master toggle for centralized AI gateway.', defaultEnabled: true, rolloutPct: 100 },
  { flagKey: 'workflows.visual_designer', description: 'Enable node-based visual workflow editor.', defaultEnabled: true, rolloutPct: 100 },
  { flagKey: 'checkin.offline_sync_v2', description: 'Enable CRDT-backed offline check-in sync.', defaultEnabled: false, rolloutPct: 0 },
];

/**
 * Tier 1 — System Reference Data Seed.
 * Safe and strictly idempotent in ALL environments (development, test, staging, production).
 * Contains ZERO PII, ZERO secrets, and ZERO customer/demo records.
 */
export async function seedTier1SystemReference(prisma: PrismaClient): Promise<SeedSummary> {
  // 1. Permissions catalog
  for (const perm of SYSTEM_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: perm.key },
      update: {
        domain: perm.domain,
        description: perm.description,
        isSensitive: perm.isSensitive ?? false,
        isPiiUnmask: perm.isPiiUnmask ?? false,
      },
      create: {
        key: perm.key,
        domain: perm.domain,
        description: perm.description,
        isSensitive: perm.isSensitive ?? false,
        isPiiUnmask: perm.isPiiUnmask ?? false,
      },
    });
  }

  // 2. System Roles (tenant_id IS NULL) + RolePermission bindings
  for (const role of SYSTEM_ROLES) {
    const existing = await prisma.role.findFirst({
      where: { tenantId: null, code: role.code },
      select: { id: true },
    });

    const roleId =
      existing?.id ??
      (
        await prisma.role.create({
          data: {
            id: generateUuidV7(),
            tenantId: null,
            code: role.code,
            name: role.name,
            scope: role.scope,
            isSystem: true,
            maskPiiDefault: role.maskPiiDefault,
            description: role.description,
          },
          select: { id: true },
        })
      ).id;

    for (const permissionKey of role.permissions) {
      await prisma.$executeRaw`
        INSERT INTO "role_permissions" ("id", "tenant_id", "role_id", "permission_key")
        SELECT ${generateUuidV7()}::uuid, NULL, ${roleId}::uuid, ${permissionKey}
        WHERE NOT EXISTS (
          SELECT 1 FROM "role_permissions"
          WHERE "tenant_id" IS NULL AND "role_id" = ${roleId}::uuid AND "permission_key" = ${permissionKey}
        )
      `;
    }
  }

  // 3. Feature definitions
  for (const feat of FEATURE_DEFINITIONS) {
    await prisma.featureDefinition.upsert({
      where: { key: feat.key },
      update: { name: feat.name, valueType: feat.valueType, unit: feat.unit, description: feat.description },
      create: { key: feat.key, name: feat.name, valueType: feat.valueType, unit: feat.unit, description: feat.description },
    });
  }

  // 4. SaaS pricing plans
  for (const plan of SAAS_PLANS) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        monthlyPriceMinor: plan.monthlyPriceMinor,
        annualPriceMinor: plan.annualPriceMinor,
        entitlementsJson: plan.entitlementsJson,
        sortOrder: plan.sortOrder,
        isPublic: true,
        isActive: true,
      },
      create: {
        id: generateUuidV7(),
        code: plan.code,
        name: plan.name,
        monthlyPriceMinor: plan.monthlyPriceMinor,
        annualPriceMinor: plan.annualPriceMinor,
        currencyCode: 'USD',
        entitlementsJson: plan.entitlementsJson,
        sortOrder: plan.sortOrder,
        isPublic: true,
        isActive: true,
      },
    });
  }

  // 5. Integration marketplace definitions (non-secret metadata only)
  for (const def of INTEGRATION_DEFINITIONS) {
    await prisma.integrationDefinition.upsert({
      where: { connectorKey: def.connectorKey },
      update: {
        name: def.name,
        category: def.category,
        authType: def.authType,
        capabilitiesJson: def.capabilitiesJson,
        isActive: true,
      },
      create: {
        id: generateUuidV7(),
        connectorKey: def.connectorKey,
        name: def.name,
        category: def.category,
        authType: def.authType,
        capabilitiesJson: def.capabilitiesJson,
        isActive: true,
      },
    });
  }

  // 6. System settings & baseline feature flags
  for (const setting of SYSTEM_SETTINGS) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: { description: setting.description },
      create: {
        key: setting.key,
        valueJson: setting.valueJson,
        isSecretRef: false,
        description: setting.description,
      },
    });
  }

  for (const flag of FEATURE_FLAGS) {
    await prisma.featureFlag.upsert({
      where: { flagKey: flag.flagKey },
      update: { description: flag.description },
      create: {
        id: generateUuidV7(),
        flagKey: flag.flagKey,
        description: flag.description,
        defaultEnabled: flag.defaultEnabled,
        rolloutPct: flag.rolloutPct,
        tenantOverridesJson: {},
      },
    });
  }

  return {
    tier: 'system',
    counts: {
      permissions: SYSTEM_PERMISSIONS.length,
      systemRoles: SYSTEM_ROLES.length,
      featureDefinitions: FEATURE_DEFINITIONS.length,
      plans: SAAS_PLANS.length,
      integrationDefinitions: INTEGRATION_DEFINITIONS.length,
      systemSettings: SYSTEM_SETTINGS.length,
      featureFlags: FEATURE_FLAGS.length,
    },
  };
}
