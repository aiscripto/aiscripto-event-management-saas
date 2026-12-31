import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7 } from '../database/uuid.ts';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  ServiceUnavailableError,
  ValidationError,
} from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from './authorization.ts';
import { ORG_AUDIT_ACTIONS } from './constants.ts';
import { toDbTenantContext, type TrustedTenantContext } from './context.ts';
import {
  CATEGORY_SCHEMAS,
  DEFAULT_ORGANIZATION_SETTINGS,
  FEATURE_ENTITLEMENT_KEY_MAP,
  mergeWithDefaultSettings,
  SETTINGS_CATEGORIES,
  updateAllSettingsBodySchema,
  type OrganizationSettingsPayload,
  type SettingsCategory,
} from './settings-schema.ts';

export interface OrganizationSettingsRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly settings: OrganizationSettingsPayload;
  readonly lockVersion: number;
  readonly updatedByUserId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface EffectiveOrganizationConfig extends OrganizationSettingsRecord {
  readonly effectiveFeatures: OrganizationSettingsPayload['features'];
  readonly entitlementOverrides: readonly {
    readonly featureToggle: string;
    readonly entitlementKey: string;
    readonly forcedValue: false;
    readonly reason: string;
  }[];
}

interface RawSettingsRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  general_jsonb: Record<string, unknown> | null;
  branding_jsonb: Record<string, unknown> | null;
  localization_jsonb: Record<string, unknown> | null;
  notifications_jsonb: Record<string, unknown> | null;
  security_jsonb: Record<string, unknown> | null;
  workspace_jsonb: Record<string, unknown> | null;
  features_jsonb: Record<string, unknown> | null;
  integrations_jsonb: Record<string, unknown> | null;
  enterprise_jsonb: Record<string, unknown> | null;
  lock_version: number;
  updated_by_user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

interface RawEntitlementRow {
  feature_key: string;
  is_enabled: boolean;
}

const CATEGORY_COLUMN_MAP: Readonly<Record<SettingsCategory, string>> = Object.freeze({
  general: 'general_jsonb',
  branding: 'branding_jsonb',
  localization: 'localization_jsonb',
  notifications: 'notifications_jsonb',
  security: 'security_jsonb',
  workspace: 'workspace_jsonb',
  features: 'features_jsonb',
  integrations: 'integrations_jsonb',
  enterprise: 'enterprise_jsonb',
});

export interface OrganizationSettingsService {
  getSettings(ctx: TrustedTenantContext): Promise<OrganizationSettingsRecord>;
  getEffectiveConfig(ctx: TrustedTenantContext): Promise<EffectiveOrganizationConfig>;
  validateSettingsPatch(
    ctx: TrustedTenantContext,
    rawPatch: unknown
  ): Promise<{ readonly valid: true; readonly categories: readonly SettingsCategory[] }>;
  updateSettings(
    ctx: TrustedTenantContext,
    rawPatch: unknown,
    meta: AuthRequestMeta
  ): Promise<OrganizationSettingsRecord>;
  updateCategory(
    ctx: TrustedTenantContext,
    category: SettingsCategory,
    rawValues: unknown,
    expectedLockVersion: number | undefined,
    meta: AuthRequestMeta
  ): Promise<OrganizationSettingsRecord>;
  resetCategory(
    ctx: TrustedTenantContext,
    category: SettingsCategory,
    expectedLockVersion: number | undefined,
    meta: AuthRequestMeta
  ): Promise<OrganizationSettingsRecord>;
}

export function isSettingsCategory(value: string): value is SettingsCategory {
  return (SETTINGS_CATEGORIES as readonly string[]).includes(value);
}

export function createOrganizationSettingsService(params: {
  prisma: PrismaDatabaseClient;
  logger: Logger;
}): OrganizationSettingsService {
  const { prisma, logger } = params;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError(
        'Organization settings service is unavailable because PostgreSQL is not configured.',
        30
      );
    }
  }

  function mapRow(
    row: RawSettingsRow,
    fallbackDisplayName: string
  ): OrganizationSettingsRecord {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      organizationId: row.organization_id,
      settings: mergeWithDefaultSettings(
        {
          general: row.general_jsonb ?? {},
          branding: row.branding_jsonb ?? {},
          localization: row.localization_jsonb ?? {},
          notifications: row.notifications_jsonb ?? {},
          security: row.security_jsonb ?? {},
          workspace: row.workspace_jsonb ?? {},
          features: row.features_jsonb ?? {},
          integrations: row.integrations_jsonb ?? {},
          enterprise: row.enterprise_jsonb ?? {},
        },
        fallbackDisplayName
      ),
      lockVersion: Number(row.lock_version),
      updatedByUserId: row.updated_by_user_id,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  async function ensureRowAndFetch(ctx: TrustedTenantContext): Promise<{
    record: OrganizationSettingsRecord;
    entitlements: Map<string, boolean>;
  }> {
    ensureConfigured();
    const client = prisma.getClient();
    return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
      let rows = await tx.$queryRaw<RawSettingsRow[]>`
        SELECT *
        FROM "organization_settings"
        WHERE "tenant_id" = ${ctx.tenantId}::uuid
          AND "organization_id" = ${ctx.organizationId}::uuid
        LIMIT 1
      `;

      if (rows.length === 0) {
        const id = generateUuidV7();
        const now = new Date();
        const initialGeneral = JSON.stringify({
          ...DEFAULT_ORGANIZATION_SETTINGS.general,
          displayName: ctx.organizationName,
        });
        await tx.$executeRaw`
          INSERT INTO "organization_settings" (
            "id", "tenant_id", "organization_id",
            "general_jsonb", "branding_jsonb", "localization_jsonb",
            "notifications_jsonb", "security_jsonb", "workspace_jsonb",
            "features_jsonb", "integrations_jsonb", "enterprise_jsonb",
            "lock_version", "updated_by_user_id", "created_at", "updated_at"
          ) VALUES (
            ${id}::uuid,
            ${ctx.tenantId}::uuid,
            ${ctx.organizationId}::uuid,
            ${initialGeneral}::jsonb,
            ${JSON.stringify(DEFAULT_ORGANIZATION_SETTINGS.branding)}::jsonb,
            ${JSON.stringify(DEFAULT_ORGANIZATION_SETTINGS.localization)}::jsonb,
            ${JSON.stringify(DEFAULT_ORGANIZATION_SETTINGS.notifications)}::jsonb,
            ${JSON.stringify(DEFAULT_ORGANIZATION_SETTINGS.security)}::jsonb,
            ${JSON.stringify(DEFAULT_ORGANIZATION_SETTINGS.workspace)}::jsonb,
            ${JSON.stringify(DEFAULT_ORGANIZATION_SETTINGS.features)}::jsonb,
            ${JSON.stringify(DEFAULT_ORGANIZATION_SETTINGS.integrations)}::jsonb,
            ${JSON.stringify(DEFAULT_ORGANIZATION_SETTINGS.enterprise)}::jsonb,
            1,
            ${ctx.userId}::uuid,
            ${now},
            ${now}
          )
          ON CONFLICT ("tenant_id", "organization_id") DO NOTHING
        `;
        rows = await tx.$queryRaw<RawSettingsRow[]>`
          SELECT *
          FROM "organization_settings"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "organization_id" = ${ctx.organizationId}::uuid
          LIMIT 1
        `;
      }

      const entRows = await tx.$queryRaw<RawEntitlementRow[]>`
        SELECT "feature_key", "is_enabled"
        FROM "tenant_entitlements"
        WHERE "tenant_id" = ${ctx.tenantId}::uuid
          AND ("expires_at" IS NULL OR "expires_at" > CURRENT_TIMESTAMP)
      `;
      const entitlements = new Map<string, boolean>();
      for (const e of entRows) {
        entitlements.set(e.feature_key, Boolean(e.is_enabled));
      }

      return {
        record: mapRow(rows[0]!, ctx.organizationName),
        entitlements,
      };
    });
  }

  function assertFeatureEntitlements(
    featuresPatch: Record<string, unknown> | undefined,
    entitlements: Map<string, boolean>
  ): void {
    if (!featuresPatch) return;
    for (const [toggleKey, value] of Object.entries(featuresPatch)) {
      if (value === true) {
        const entitlementKey = FEATURE_ENTITLEMENT_KEY_MAP[toggleKey];
        if (entitlementKey && entitlements.has(entitlementKey) && !entitlements.get(entitlementKey)) {
          throw new ForbiddenError(
            `Cannot enable ${toggleKey}: entitlement '${entitlementKey}' is not active for this organization's plan.`
          );
        }
      }
    }
  }

  async function persistMergedUpdate(params: {
    ctx: TrustedTenantContext;
    categoriesToUpdate: Partial<Record<SettingsCategory, Record<string, unknown>>>;
    expectedLockVersion?: number;
    auditAction: string;
    meta: AuthRequestMeta;
  }): Promise<OrganizationSettingsRecord> {
    const { ctx, categoriesToUpdate, expectedLockVersion, auditAction, meta } = params;
    ensureConfigured();

    // Ensure settings row exists and fetch current entitlements
    const { record: existing, entitlements } = await ensureRowAndFetch(ctx);

    // Enforce entitlement authorization before any feature toggle is enabled
    assertFeatureEntitlements(categoriesToUpdate.features, entitlements);

    if (expectedLockVersion !== undefined && existing.lockVersion !== expectedLockVersion) {
      throw new ConflictError(
        `Settings were modified by another administrator (expected version ${expectedLockVersion}, current version ${existing.lockVersion}). Reload and retry.`
      );
    }

    const nextSettings: OrganizationSettingsPayload = {
      general: { ...existing.settings.general, ...(categoriesToUpdate.general ?? {}) } as OrganizationSettingsPayload['general'],
      branding: { ...existing.settings.branding, ...(categoriesToUpdate.branding ?? {}) } as OrganizationSettingsPayload['branding'],
      localization: { ...existing.settings.localization, ...(categoriesToUpdate.localization ?? {}) } as OrganizationSettingsPayload['localization'],
      notifications: { ...existing.settings.notifications, ...(categoriesToUpdate.notifications ?? {}) } as OrganizationSettingsPayload['notifications'],
      security: { ...existing.settings.security, ...(categoriesToUpdate.security ?? {}) } as OrganizationSettingsPayload['security'],
      workspace: { ...existing.settings.workspace, ...(categoriesToUpdate.workspace ?? {}) } as OrganizationSettingsPayload['workspace'],
      features: { ...existing.settings.features, ...(categoriesToUpdate.features ?? {}) } as OrganizationSettingsPayload['features'],
      integrations: { ...existing.settings.integrations, ...(categoriesToUpdate.integrations ?? {}) } as OrganizationSettingsPayload['integrations'],
      enterprise: { ...existing.settings.enterprise, ...(categoriesToUpdate.enterprise ?? {}) } as OrganizationSettingsPayload['enterprise'],
    };

    const changedCategories = Object.keys(categoriesToUpdate) as SettingsCategory[];
    const now = new Date();
    const client = prisma.getClient();

    return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
      const targetLockVersion = expectedLockVersion ?? existing.lockVersion;
      const updatedRows = await tx.$queryRaw<RawSettingsRow[]>`
        UPDATE "organization_settings"
        SET
          "general_jsonb" = ${JSON.stringify(nextSettings.general)}::jsonb,
          "branding_jsonb" = ${JSON.stringify(nextSettings.branding)}::jsonb,
          "localization_jsonb" = ${JSON.stringify(nextSettings.localization)}::jsonb,
          "notifications_jsonb" = ${JSON.stringify(nextSettings.notifications)}::jsonb,
          "security_jsonb" = ${JSON.stringify(nextSettings.security)}::jsonb,
          "workspace_jsonb" = ${JSON.stringify(nextSettings.workspace)}::jsonb,
          "features_jsonb" = ${JSON.stringify(nextSettings.features)}::jsonb,
          "integrations_jsonb" = ${JSON.stringify(nextSettings.integrations)}::jsonb,
          "enterprise_jsonb" = ${JSON.stringify(nextSettings.enterprise)}::jsonb,
          "lock_version" = "lock_version" + 1,
          "updated_by_user_id" = ${ctx.userId}::uuid,
          "updated_at" = ${now}
        WHERE "tenant_id" = ${ctx.tenantId}::uuid
          AND "organization_id" = ${ctx.organizationId}::uuid
          AND "lock_version" = ${targetLockVersion}
        RETURNING *
      `;

      if (updatedRows.length === 0) {
        throw new ConflictError(
          'Concurrent settings update detected. Please reload the latest configuration and retry.'
        );
      }

      // Build safe before/after audit diff scoped strictly to changed categories (zero secrets)
      const beforeDiff: Record<string, unknown> = {};
      const afterDiff: Record<string, unknown> = {};
      for (const cat of changedCategories) {
        beforeDiff[cat] = existing.settings[cat];
        afterDiff[cat] = nextSettings[cat];
      }

      await tx.$executeRaw`
        INSERT INTO "org_audit_logs" (
          "id", "occurred_at", "tenant_id", "actor_user_id", "action",
          "target_type", "target_id", "before_jsonb", "after_jsonb",
          "ip_hash", "user_agent", "correlation_id"
        ) VALUES (
          ${generateUuidV7()}::uuid,
          ${now},
          ${ctx.tenantId}::uuid,
          ${ctx.userId}::uuid,
          ${auditAction},
          'ORGANIZATION_SETTINGS',
          ${existing.id}::uuid,
          ${JSON.stringify({ categories: changedCategories, values: beforeDiff })}::jsonb,
          ${JSON.stringify({ categories: changedCategories, values: afterDiff, lockVersion: targetLockVersion + 1 })}::jsonb,
          ${hashIdentifier(meta.ip)},
          ${meta.userAgent ? meta.userAgent.slice(0, 512) : null},
          ${meta.correlationId ?? null}
        )
      `;

      logger.info(
        {
          event: auditAction,
          tenantId: ctx.tenantId,
          organizationId: ctx.organizationId,
          categories: changedCategories,
          lockVersion: targetLockVersion + 1,
          userId: ctx.userId,
        },
        'Updated organization settings'
      );

      return mapRow(updatedRows[0]!, ctx.organizationName);
    });
  }

  return {
    async getSettings(ctx: TrustedTenantContext): Promise<OrganizationSettingsRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'read' }, logger);
      const { record } = await ensureRowAndFetch(ctx);
      return record;
    },

    async getEffectiveConfig(ctx: TrustedTenantContext): Promise<EffectiveOrganizationConfig> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'read' }, logger);
      const { record, entitlements } = await ensureRowAndFetch(ctx);

      const effectiveFeatures = { ...record.settings.features };
      const entitlementOverrides: Array<{
        readonly featureToggle: string;
        readonly entitlementKey: string;
        readonly forcedValue: false;
        readonly reason: string;
      }> = [];

      for (const [toggleKey, entitlementKey] of Object.entries(FEATURE_ENTITLEMENT_KEY_MAP)) {
        if (entitlements.has(entitlementKey) && !entitlements.get(entitlementKey)) {
          (effectiveFeatures as Record<string, boolean>)[toggleKey] = false;
          entitlementOverrides.push({
            featureToggle: toggleKey,
            entitlementKey,
            forcedValue: false,
            reason: `Disabled by subscription entitlement '${entitlementKey}'.`,
          });
        }
      }

      return {
        ...record,
        effectiveFeatures,
        entitlementOverrides,
      };
    },

    async validateSettingsPatch(
      ctx: TrustedTenantContext,
      rawPatch: unknown
    ): Promise<{ readonly valid: true; readonly categories: readonly SettingsCategory[] }> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'update' }, logger);
      const parsed = updateAllSettingsBodySchema.safeParse(rawPatch);
      if (!parsed.success) {
        throw ValidationError.fromZodError(parsed.error, 'Organization settings validation failed.');
      }
      const { entitlements } = await ensureRowAndFetch(ctx);
      assertFeatureEntitlements(parsed.data.features as Record<string, unknown> | undefined, entitlements);

      const categories = SETTINGS_CATEGORIES.filter((cat) => parsed.data[cat] !== undefined);
      return { valid: true, categories };
    },

    async updateSettings(
      ctx: TrustedTenantContext,
      rawPatch: unknown,
      meta: AuthRequestMeta
    ): Promise<OrganizationSettingsRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'update' }, logger);
      const parsed = updateAllSettingsBodySchema.safeParse(rawPatch);
      if (!parsed.success) {
        throw ValidationError.fromZodError(parsed.error, 'Organization settings validation failed.');
      }

      const { expectedLockVersion, ...categoryPatches } = parsed.data;
      const categoriesToUpdate: Partial<Record<SettingsCategory, Record<string, unknown>>> = {};
      for (const cat of SETTINGS_CATEGORIES) {
        if (categoryPatches[cat] !== undefined) {
          categoriesToUpdate[cat] = categoryPatches[cat] as Record<string, unknown>;
        }
      }
      if (Object.keys(categoriesToUpdate).length === 0) {
        throw new BadRequestError('At least one settings category must be provided.');
      }

      return persistMergedUpdate({
        ctx,
        categoriesToUpdate,
        expectedLockVersion,
        auditAction: ORG_AUDIT_ACTIONS.SETTINGS_UPDATED,
        meta,
      });
    },

    async updateCategory(
      ctx: TrustedTenantContext,
      category: SettingsCategory,
      rawValues: unknown,
      expectedLockVersion: number | undefined,
      meta: AuthRequestMeta
    ): Promise<OrganizationSettingsRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'update' }, logger);
      if (!CATEGORY_COLUMN_MAP[category]) {
        throw new BadRequestError(`Unsupported settings category: ${category}.`);
      }
      const schema = CATEGORY_SCHEMAS[category];
      const parsed = schema.safeParse(rawValues);
      if (!parsed.success) {
        throw ValidationError.fromZodError(
          parsed.error,
          `Validation failed for '${category}' settings.`
        );
      }

      return persistMergedUpdate({
        ctx,
        categoriesToUpdate: { [category]: parsed.data as Record<string, unknown> },
        expectedLockVersion,
        auditAction: ORG_AUDIT_ACTIONS.SETTINGS_UPDATED,
        meta,
      });
    },

    async resetCategory(
      ctx: TrustedTenantContext,
      category: SettingsCategory,
      expectedLockVersion: number | undefined,
      meta: AuthRequestMeta
    ): Promise<OrganizationSettingsRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'update' }, logger);
      if (!CATEGORY_COLUMN_MAP[category]) {
        throw new BadRequestError(`Unsupported settings category: ${category}.`);
      }
      const defaultCategoryValues =
        category === 'general'
          ? { ...DEFAULT_ORGANIZATION_SETTINGS.general, displayName: ctx.organizationName }
          : { ...DEFAULT_ORGANIZATION_SETTINGS[category] };

      return persistMergedUpdate({
        ctx,
        categoriesToUpdate: { [category]: defaultCategoryValues as Record<string, unknown> },
        expectedLockVersion,
        auditAction: ORG_AUDIT_ACTIONS.SETTINGS_RESET,
        meta,
      });
    },
  };
}
