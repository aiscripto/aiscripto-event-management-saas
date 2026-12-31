import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { mapPrismaError } from '../database/repository.ts';
import {
  assertTenantOwnership,
  type TenantExecutionContext,
  withTenantContext,
} from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import { ConflictError, ServiceUnavailableError } from '../errors/app-error.ts';
import { ORG_AUDIT_ACTIONS, type TenantStatus, type WorkspaceStatus } from './constants.ts';

export interface UserTenantSummary {
  readonly membershipId: string;
  readonly tenantId: string;
  readonly tenantSlug: string;
  readonly tenantName: string;
  readonly tenantStatus: TenantStatus;
  readonly organizationId: string;
  readonly organizationSlug: string;
  readonly organizationName: string;
  readonly roleId: string;
  readonly roleCode: string;
  readonly roleName: string;
  readonly membershipStatus: string;
  readonly joinedAt: Date;
}

export interface VerifiedTenantMembership {
  readonly membershipId: string;
  readonly tenantId: string;
  readonly tenantSlug: string;
  readonly tenantName: string;
  readonly tenantStatus: TenantStatus;
  readonly organizationId: string;
  readonly organizationSlug: string;
  readonly organizationName: string;
  readonly roleId: string;
  readonly roleCode: string;
  readonly roleName: string;
  readonly membershipStatus: string;
  readonly permissions: readonly string[];
}

export interface OrganizationRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly slug: string;
  readonly name: string;
  readonly legalName: string | null;
  readonly taxId: string | null;
  readonly organizationType: string | null;
  readonly industry: string | null;
  readonly organizationSize: string | null;
  readonly description: string | null;
  readonly websiteUrl: string | null;
  readonly contactEmail: string | null;
  readonly contactPhone: string | null;
  readonly logoUrl: string | null;
  readonly brandDefaultsJson: Record<string, unknown>;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface WorkspaceRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly slug: string;
  readonly name: string;
  readonly status: WorkspaceStatus;
  readonly currencyCode: string;
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ProvisionTenantInput {
  readonly creatorUserId: string;
  readonly name: string;
  readonly slug: string;
  readonly organizationType?: string | null;
  readonly industry?: string | null;
  readonly organizationSize?: string | null;
  readonly description?: string | null;
  readonly websiteUrl?: string | null;
  readonly contactEmail?: string | null;
  readonly contactPhone?: string | null;
  readonly dataRegion: string;
  readonly defaultCurrency: string;
  readonly defaultTimezone: string;
  readonly correlationId: string | null;
  readonly ipHash: string | null;
  readonly userAgent: string | null;
}

export interface ProvisionTenantResult {
  readonly tenantId: string;
  readonly tenantSlug: string;
  readonly tenantName: string;
  readonly tenantStatus: TenantStatus;
  readonly organization: OrganizationRecord;
  readonly defaultWorkspace: WorkspaceRecord;
  readonly membershipId: string;
  readonly roleCode: string;
}

export interface UpdateOrganizationPatch {
  readonly name?: string;
  readonly slug?: string;
  readonly legalName?: string | null;
  readonly organizationType?: string | null;
  readonly industry?: string | null;
  readonly organizationSize?: string | null;
  readonly description?: string | null;
  readonly websiteUrl?: string | null;
  readonly contactEmail?: string | null;
  readonly contactPhone?: string | null;
  readonly logoUrl?: string | null;
  readonly brandDefaultsJson?: Record<string, unknown>;
}

export interface CreateWorkspaceInput {
  readonly organizationId: string;
  readonly name: string;
  readonly slug: string;
  readonly currencyCode?: string;
}

export interface UpdateWorkspacePatch {
  readonly name?: string;
  readonly currencyCode?: string;
}

export interface SearchWorkspacesQuery {
  readonly escapedSearch: string | null;
  readonly cursorId: string | null;
  readonly limit: number;
  readonly includeArchived: boolean;
}

export interface WorkspaceSummaryReport {
  readonly tenantId: string;
  readonly totalCount: number;
  readonly activeCount: number;
  readonly archivedCount: number;
  readonly byCurrency: ReadonlyArray<{ readonly currencyCode: string; readonly count: number }>;
}

export interface OrganizationDashboardMetrics {
  readonly activeWorkspaces: number;
  readonly activeMembers: number;
  readonly activeTeams: number;
  readonly pendingInvitations: number;
  readonly customRoles: number;
  readonly recentActivity: ReadonlyArray<{
    readonly id: string;
    readonly action: string;
    readonly targetType: string;
    readonly occurredAt: Date;
  }>;
}

export interface TenantAuditMeta {
  readonly actorUserId: string;
  readonly correlationId: string | null;
  readonly ipHash: string | null;
  readonly userAgent: string | null;
}

export interface TenantRepository {
  readonly configured: boolean;
  listUserTenants(userId: string): Promise<readonly UserTenantSummary[]>;
  verifyUserTenantMembership(
    userId: string,
    tenantId: string
  ): Promise<VerifiedTenantMembership | null>;
  getTenantStatus(tenantId: string): Promise<TenantStatus | null>;
  isSlugTaken(slug: string): Promise<boolean>;
  provisionTenant(input: ProvisionTenantInput): Promise<ProvisionTenantResult>;
  updateSessionActiveTenant(sessionId: string, tenantId: string): Promise<void>;
  getOrganization(ctx: TenantExecutionContext): Promise<OrganizationRecord | null>;
  updateOrganization(
    ctx: TenantExecutionContext,
    organizationId: string,
    patch: UpdateOrganizationPatch,
    auditMeta: TenantAuditMeta
  ): Promise<OrganizationRecord | null>;
  updateTenantStatus(params: {
    ctx: TenantExecutionContext;
    fromStatus: TenantStatus;
    toStatus: TenantStatus;
    reason: string;
    auditMeta: TenantAuditMeta;
  }): Promise<void>;
  listWorkspaces(ctx: TenantExecutionContext): Promise<readonly WorkspaceRecord[]>;
  searchWorkspaces(
    ctx: TenantExecutionContext,
    query: SearchWorkspacesQuery
  ): Promise<readonly WorkspaceRecord[]>;
  findWorkspaceById(
    ctx: TenantExecutionContext,
    workspaceId: string
  ): Promise<WorkspaceRecord | null>;
  createWorkspace(
    ctx: TenantExecutionContext,
    input: CreateWorkspaceInput,
    auditMeta: TenantAuditMeta
  ): Promise<WorkspaceRecord>;
  updateWorkspace(
    ctx: TenantExecutionContext,
    workspaceId: string,
    patch: UpdateWorkspacePatch,
    auditMeta: TenantAuditMeta
  ): Promise<WorkspaceRecord | null>;
  archiveWorkspace(
    ctx: TenantExecutionContext,
    workspaceId: string,
    auditMeta: TenantAuditMeta
  ): Promise<boolean>;
  bulkArchiveWorkspaces(
    ctx: TenantExecutionContext,
    workspaceIds: readonly string[],
    auditMeta: TenantAuditMeta
  ): Promise<readonly string[]>;
  getWorkspaceSummaryReport(ctx: TenantExecutionContext): Promise<WorkspaceSummaryReport>;
  getOrganizationDashboardMetrics(
    ctx: TenantExecutionContext,
    organizationId: string
  ): Promise<OrganizationDashboardMetrics>;
}

interface RawMembershipRow {
  membership_id: string;
  tenant_id: string;
  tenant_slug: string;
  tenant_name: string;
  tenant_status: string;
  organization_id: string;
  organization_slug: string;
  organization_name: string;
  role_id: string;
  role_code: string;
  role_name: string;
  membership_status: string;
  joined_at?: Date;
  permissions?: string[];
}

interface RawOrgRow {
  id: string;
  tenant_id: string;
  slug: string;
  name: string;
  legal_name: string | null;
  tax_id: string | null;
  organization_type: string | null;
  industry: string | null;
  organization_size: string | null;
  description: string | null;
  website_url: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  logo_url: string | null;
  brand_defaults_jsonb: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface RawWorkspaceRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  slug: string;
  name: string;
  status: string;
  currency_code: string;
  archived_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapOrgRow(row: RawOrgRow): OrganizationRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    slug: String(row.slug),
    name: row.name,
    legalName: row.legal_name,
    taxId: row.tax_id,
    organizationType: row.organization_type,
    industry: row.industry,
    organizationSize: row.organization_size,
    description: row.description,
    websiteUrl: row.website_url,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    logoUrl: row.logo_url,
    brandDefaultsJson: row.brand_defaults_jsonb ?? {},
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function mapWorkspaceRow(row: RawWorkspaceRow): WorkspaceRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
    slug: String(row.slug),
    name: row.name,
    status: row.status as WorkspaceStatus,
    currencyCode: row.currency_code,
    archivedAt: row.archived_at ? new Date(row.archived_at) : null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

/**
 * Production PostgreSQL / Prisma 7 tenant repository enforcing transaction-local
 * `withTenantContext()` (`set_config('app.current_tenant_id', ..., true)`) on every
 * tenant-owned read and write, plus `SECURITY DEFINER` membership resolution helpers.
 */
export function createPrismaTenantRepository(
  prismaManager: PrismaDatabaseClient
): TenantRepository {
  function ensureConfigured(): void {
    if (!prismaManager.configured) {
      throw new ServiceUnavailableError(
        'Tenant service is unavailable because the PostgreSQL database is not configured.',
        30
      );
    }
  }

  return {
    get configured(): boolean {
      return prismaManager.configured;
    },

    async listUserTenants(userId: string): Promise<readonly UserTenantSummary[]> {
      ensureConfigured();
      if (!isValidEntityUuid(userId)) return [];
      try {
        const client = prismaManager.getClient();
        const rows = await client.$queryRaw<RawMembershipRow[]>`
          SELECT * FROM public.fn_list_user_tenant_memberships(${userId}::uuid)
        `;
        return rows.map((row) => ({
          membershipId: row.membership_id,
          tenantId: row.tenant_id,
          tenantSlug: String(row.tenant_slug),
          tenantName: row.tenant_name,
          tenantStatus: row.tenant_status as TenantStatus,
          organizationId: row.organization_id,
          organizationSlug: String(row.organization_slug),
          organizationName: row.organization_name,
          roleId: row.role_id,
          roleCode: row.role_code,
          roleName: row.role_name,
          membershipStatus: row.membership_status,
          joinedAt: row.joined_at ? new Date(row.joined_at) : new Date(),
        }));
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async verifyUserTenantMembership(
      userId: string,
      tenantId: string
    ): Promise<VerifiedTenantMembership | null> {
      ensureConfigured();
      if (!isValidEntityUuid(userId) || !isValidEntityUuid(tenantId)) return null;
      try {
        const client = prismaManager.getClient();
        const rows = await client.$queryRaw<RawMembershipRow[]>`
          SELECT * FROM public.fn_verify_user_tenant_membership(${userId}::uuid, ${tenantId}::uuid)
        `;
        const row = rows[0];
        if (!row) return null;
        return {
          membershipId: row.membership_id,
          tenantId: row.tenant_id,
          tenantSlug: String(row.tenant_slug),
          tenantName: row.tenant_name,
          tenantStatus: row.tenant_status as TenantStatus,
          organizationId: row.organization_id,
          organizationSlug: String(row.organization_slug),
          organizationName: row.organization_name,
          roleId: row.role_id,
          roleCode: row.role_code,
          roleName: row.role_name,
          membershipStatus: row.membership_status,
          permissions: Array.isArray(row.permissions) ? row.permissions : [],
        };
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async getTenantStatus(tenantId: string): Promise<TenantStatus | null> {
      ensureConfigured();
      if (!isValidEntityUuid(tenantId)) return null;
      const client = prismaManager.getClient();
      return withTenantContext(
        client,
        { tenantId, actorType: 'SYSTEM' },
        async (tx) => {
          const rows = await tx.$queryRaw<Array<{ status: string }>>`
            SELECT "status"
            FROM "tenants"
            WHERE "id" = ${tenantId}::uuid
              AND "purged_at" IS NULL
            LIMIT 1
          `;
          return rows[0] ? (rows[0].status as TenantStatus) : null;
        }
      );
    },

    async isSlugTaken(slug: string): Promise<boolean> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        const rows = await client.$queryRaw<Array<{ tenant_id: string }>>`
          SELECT tenant_id FROM public.fn_resolve_tenant_by_slug(${slug}::citext)
        `;
        return rows.length > 0;
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async provisionTenant(input: ProvisionTenantInput): Promise<ProvisionTenantResult> {
      ensureConfigured();
      const client = prismaManager.getClient();
      const tenantId = generateUuidV7();
      const organizationId = generateUuidV7();
      const workspaceId = generateUuidV7();
      const orgMembershipId = generateUuidV7();
      const wsMembershipId = generateUuidV7();
      const now = new Date();

      return withTenantContext(
        client,
        { tenantId, userId: input.creatorUserId, actorType: 'USER' },
        async (tx) => {
          // Resolve system ORG_OWNER role (readable via pol_roles_hybrid_select where tenant_id IS NULL)
          const ownerRoles = await tx.$queryRaw<Array<{ id: string; code: string }>>`
            SELECT "id", "code"
            FROM "roles"
            WHERE "tenant_id" IS NULL AND "code" = 'ORG_OWNER'
            LIMIT 1
          `;
          let ownerRoleId = ownerRoles[0]?.id;

          if (!ownerRoleId) {
            // Fallback: create tenant-scoped ORG_OWNER role if system seed hasn't run
            ownerRoleId = generateUuidV7();
            await tx.$executeRaw`
              INSERT INTO "roles" ("id", "tenant_id", "code", "name", "scope", "is_system", "mask_pii_default")
              VALUES (${ownerRoleId}::uuid, ${tenantId}::uuid, 'ORG_OWNER', 'Organization Owner', 'TENANT', true, false)
            `;
          }

          await tx.$executeRaw`
            INSERT INTO "tenants" (
              "id", "slug", "name", "status", "data_region", "default_currency", "default_timezone", "created_at", "updated_at"
            ) VALUES (
              ${tenantId}::uuid,
              ${input.slug}::citext,
              ${input.name},
              'ACTIVE',
              ${input.dataRegion},
              ${input.defaultCurrency},
              ${input.defaultTimezone},
              ${now},
              ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "organizations" (
              "id", "tenant_id", "slug", "name",
              "organization_type", "industry", "organization_size", "description",
              "website_url", "contact_email", "contact_phone",
              "created_at", "updated_at"
            ) VALUES (
              ${organizationId}::uuid,
              ${tenantId}::uuid,
              ${input.slug}::citext,
              ${input.name},
              ${input.organizationType ?? null},
              ${input.industry ?? null},
              ${input.organizationSize ?? null},
              ${input.description ?? null},
              ${input.websiteUrl ?? null},
              ${input.contactEmail ?? null},
              ${input.contactPhone ?? null},
              ${now},
              ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "workspaces" (
              "id", "tenant_id", "organization_id", "slug", "name", "status", "currency_code", "created_at", "updated_at"
            ) VALUES (
              ${workspaceId}::uuid,
              ${tenantId}::uuid,
              ${organizationId}::uuid,
              'default'::citext,
              'Primary Workspace',
              'ACTIVE',
              ${input.defaultCurrency},
              ${now},
              ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "org_memberships" (
              "id", "tenant_id", "organization_id", "user_id", "role_id", "status", "joined_at", "updated_at"
            ) VALUES (
              ${orgMembershipId}::uuid,
              ${tenantId}::uuid,
              ${organizationId}::uuid,
              ${input.creatorUserId}::uuid,
              ${ownerRoleId}::uuid,
              'ACTIVE',
              ${now},
              ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "workspace_memberships" (
              "id", "tenant_id", "workspace_id", "user_id", "role_id", "created_at", "updated_at"
            ) VALUES (
              ${wsMembershipId}::uuid,
              ${tenantId}::uuid,
              ${workspaceId}::uuid,
              ${input.creatorUserId}::uuid,
              ${ownerRoleId}::uuid,
              ${now},
              ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "tenant_lifecycle_events" (
              "id", "tenant_id", "actor_user_id", "from_state", "to_state", "reason", "occurred_at"
            ) VALUES (
              ${generateUuidV7()}::uuid,
              ${tenantId}::uuid,
              ${input.creatorUserId}::uuid,
              'PROVISIONING',
              'ACTIVE',
              'Initial tenant and organization provisioning',
              ${now}
            )
          `;

          const afterJson = JSON.stringify({
            tenantId,
            organizationId,
            workspaceId,
            slug: input.slug,
            name: input.name,
          });
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid,
              ${now},
              ${tenantId}::uuid,
              ${input.creatorUserId}::uuid,
              ${ORG_AUDIT_ACTIONS.TENANT_CREATED},
              'TENANT',
              ${tenantId}::uuid,
              ${afterJson}::jsonb,
              ${input.ipHash},
              ${input.userAgent},
              ${input.correlationId}
            )
          `;

          return {
            tenantId,
            tenantSlug: input.slug,
            tenantName: input.name,
            tenantStatus: 'ACTIVE',
            organization: {
              id: organizationId,
              tenantId,
              slug: input.slug,
              name: input.name,
              legalName: null,
              taxId: null,
              organizationType: input.organizationType ?? null,
              industry: input.industry ?? null,
              organizationSize: input.organizationSize ?? null,
              description: input.description ?? null,
              websiteUrl: input.websiteUrl ?? null,
              contactEmail: input.contactEmail ?? null,
              contactPhone: input.contactPhone ?? null,
              logoUrl: null,
              brandDefaultsJson: {},
              createdAt: now,
              updatedAt: now,
            },
            defaultWorkspace: {
              id: workspaceId,
              tenantId,
              organizationId,
              slug: 'default',
              name: 'Primary Workspace',
              status: 'ACTIVE',
              currencyCode: input.defaultCurrency,
              archivedAt: null,
              createdAt: now,
              updatedAt: now,
            },
            membershipId: orgMembershipId,
            roleCode: 'ORG_OWNER',
          };
        }
      );
    },

    async updateSessionActiveTenant(sessionId: string, tenantId: string): Promise<void> {
      ensureConfigured();
      if (!isValidEntityUuid(sessionId) || !isValidEntityUuid(tenantId)) return;
      try {
        const client = prismaManager.getClient();
        await client.authSession.updateMany({
          where: { id: sessionId, revokedAt: null },
          data: { activeTenantId: tenantId },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async getOrganization(ctx: TenantExecutionContext): Promise<OrganizationRecord | null> {
      ensureConfigured();
      const client = prismaManager.getClient();
      return withTenantContext(client, ctx, async (tx) => {
        const rows = await tx.$queryRaw<RawOrgRow[]>`
          SELECT
            "id", "tenant_id", "slug"::text AS "slug", "name", "legal_name", "tax_id",
            "organization_type", "industry", "organization_size", "description",
            "website_url", "contact_email", "contact_phone", "logo_url",
            "brand_defaults_jsonb", "created_at", "updated_at"
          FROM "organizations"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
          ORDER BY "created_at" ASC
          LIMIT 1
        `;
        const row = rows[0];
        if (!row) return null;
        return assertTenantOwnership(mapOrgRow(row), ctx.tenantId);
      });
    },

    async updateOrganization(
      ctx: TenantExecutionContext,
      organizationId: string,
      patch: UpdateOrganizationPatch,
      auditMeta: TenantAuditMeta
    ): Promise<OrganizationRecord | null> {
      ensureConfigured();
      if (!isValidEntityUuid(organizationId)) return null;
      const client = prismaManager.getClient();

      return withTenantContext(client, ctx, async (tx) => {
        const existingRows = await tx.$queryRaw<RawOrgRow[]>`
          SELECT
            "id", "tenant_id", "slug"::text AS "slug", "name", "legal_name", "tax_id",
            "organization_type", "industry", "organization_size", "description",
            "website_url", "contact_email", "contact_phone", "logo_url",
            "brand_defaults_jsonb", "created_at", "updated_at"
          FROM "organizations"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${organizationId}::uuid
          LIMIT 1
        `;
        const existing = existingRows[0];
        if (!existing) return null;

        const nextName = patch.name ?? existing.name;
        const nextSlug = patch.slug ?? String(existing.slug);
        const nextLegalName =
          patch.legalName !== undefined ? patch.legalName : existing.legal_name;
        const nextOrgType =
          patch.organizationType !== undefined
            ? patch.organizationType
            : existing.organization_type;
        const nextIndustry =
          patch.industry !== undefined ? patch.industry : existing.industry;
        const nextOrgSize =
          patch.organizationSize !== undefined
            ? patch.organizationSize
            : existing.organization_size;
        const nextDescription =
          patch.description !== undefined ? patch.description : existing.description;
        const nextWebsite =
          patch.websiteUrl !== undefined ? patch.websiteUrl : existing.website_url;
        const nextContactEmail =
          patch.contactEmail !== undefined ? patch.contactEmail : existing.contact_email;
        const nextContactPhone =
          patch.contactPhone !== undefined ? patch.contactPhone : existing.contact_phone;
        const nextLogoUrl =
          patch.logoUrl !== undefined ? patch.logoUrl : existing.logo_url;
        const nextBrand =
          patch.brandDefaultsJson !== undefined
            ? patch.brandDefaultsJson
            : (existing.brand_defaults_jsonb ?? {});
        const now = new Date();

        await tx.$executeRaw`
          UPDATE "organizations"
          SET
            "name" = ${nextName},
            "slug" = ${nextSlug}::citext,
            "legal_name" = ${nextLegalName},
            "organization_type" = ${nextOrgType},
            "industry" = ${nextIndustry},
            "organization_size" = ${nextOrgSize},
            "description" = ${nextDescription},
            "website_url" = ${nextWebsite},
            "contact_email" = ${nextContactEmail},
            "contact_phone" = ${nextContactPhone},
            "logo_url" = ${nextLogoUrl},
            "brand_defaults_jsonb" = ${JSON.stringify(nextBrand)}::jsonb,
            "lock_version" = "lock_version" + 1,
            "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${organizationId}::uuid
        `;

        if (patch.name || patch.slug) {
          await tx.$executeRaw`
            UPDATE "tenants"
            SET "name" = ${nextName}, "slug" = ${nextSlug}::citext, "updated_at" = ${now}
            WHERE "id" = ${ctx.tenantId}::uuid
          `;
        }

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${ctx.tenantId}::uuid,
            ${auditMeta.actorUserId}::uuid,
            ${ORG_AUDIT_ACTIONS.ORGANIZATION_UPDATED},
            'ORGANIZATION',
            ${organizationId}::uuid,
            ${JSON.stringify({ name: existing.name, slug: String(existing.slug), legalName: existing.legal_name })}::jsonb,
            ${JSON.stringify({ name: nextName, slug: nextSlug, legalName: nextLegalName })}::jsonb,
            ${auditMeta.ipHash},
            ${auditMeta.userAgent},
            ${auditMeta.correlationId}
          )
        `;

        return assertTenantOwnership(
          {
            ...mapOrgRow(existing),
            name: nextName,
            slug: nextSlug,
            legalName: nextLegalName,
            organizationType: nextOrgType,
            industry: nextIndustry,
            organizationSize: nextOrgSize,
            description: nextDescription,
            websiteUrl: nextWebsite,
            contactEmail: nextContactEmail,
            contactPhone: nextContactPhone,
            logoUrl: nextLogoUrl,
            brandDefaultsJson: nextBrand,
            updatedAt: now,
          },
          ctx.tenantId
        );
      });
    },

    async updateTenantStatus(params): Promise<void> {
      ensureConfigured();
      const client = prismaManager.getClient();
      const now = new Date();
      const deletionScheduledAt =
        params.toStatus === 'PENDING_DELETION'
          ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
          : null;

      await withTenantContext(client, params.ctx, async (tx) => {
        await tx.$executeRaw`
          UPDATE "tenants"
          SET
            "status" = ${params.toStatus},
            "deletion_scheduled_at" = ${deletionScheduledAt},
            "lock_version" = "lock_version" + 1,
            "updated_at" = ${now}
          WHERE "id" = ${params.ctx.tenantId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "tenant_lifecycle_events" (
            "id", "tenant_id", "actor_user_id", "from_state", "to_state", "reason", "occurred_at"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${params.ctx.tenantId}::uuid,
            ${params.auditMeta.actorUserId}::uuid,
            ${params.fromStatus},
            ${params.toStatus},
            ${params.reason},
            ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${params.ctx.tenantId}::uuid,
            ${params.auditMeta.actorUserId}::uuid,
            ${ORG_AUDIT_ACTIONS.TENANT_STATUS_CHANGED},
            'TENANT',
            ${params.ctx.tenantId}::uuid,
            ${JSON.stringify({ status: params.fromStatus })}::jsonb,
            ${JSON.stringify({ status: params.toStatus, reason: params.reason })}::jsonb,
            ${params.auditMeta.ipHash},
            ${params.auditMeta.userAgent},
            ${params.auditMeta.correlationId}
          )
        `;
      });
    },

    async listWorkspaces(ctx: TenantExecutionContext): Promise<readonly WorkspaceRecord[]> {
      ensureConfigured();
      const client = prismaManager.getClient();
      return withTenantContext(client, ctx, async (tx) => {
        const rows = await tx.$queryRaw<RawWorkspaceRow[]>`
          SELECT
            "id", "tenant_id", "organization_id", "slug"::text AS "slug", "name",
            "status", "currency_code", "archived_at", "created_at", "updated_at"
          FROM "workspaces"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "status" != 'ARCHIVED'
          ORDER BY "created_at" ASC
        `;
        return rows.map((r) => assertTenantOwnership(mapWorkspaceRow(r), ctx.tenantId));
      });
    },

    async searchWorkspaces(
      ctx: TenantExecutionContext,
      query: SearchWorkspacesQuery
    ): Promise<readonly WorkspaceRecord[]> {
      ensureConfigured();
      const client = prismaManager.getClient();
      const fetchLimit = query.limit + 1;
      const likePattern = query.escapedSearch ? `%${query.escapedSearch}%` : null;

      return withTenantContext(client, ctx, async (tx) => {
        const rows = await tx.$queryRaw<RawWorkspaceRow[]>`
          SELECT
            "id", "tenant_id", "organization_id", "slug"::text AS "slug", "name",
            "status", "currency_code", "archived_at", "created_at", "updated_at"
          FROM "workspaces"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND (${query.includeArchived}::boolean = true OR "status" != 'ARCHIVED')
            AND (${query.cursorId}::uuid IS NULL OR "id" > ${query.cursorId}::uuid)
            AND (
              ${likePattern}::text IS NULL
              OR "name" ILIKE ${likePattern} ESCAPE '\'
              OR "slug"::text ILIKE ${likePattern} ESCAPE '\'
            )
          ORDER BY "id" ASC
          LIMIT ${fetchLimit}
        `;
        return rows.map((r) => assertTenantOwnership(mapWorkspaceRow(r), ctx.tenantId));
      });
    },

    async findWorkspaceById(
      ctx: TenantExecutionContext,
      workspaceId: string
    ): Promise<WorkspaceRecord | null> {
      ensureConfigured();
      if (!isValidEntityUuid(workspaceId)) return null;
      const client = prismaManager.getClient();
      return withTenantContext(client, ctx, async (tx) => {
        const rows = await tx.$queryRaw<RawWorkspaceRow[]>`
          SELECT
            "id", "tenant_id", "organization_id", "slug"::text AS "slug", "name",
            "status", "currency_code", "archived_at", "created_at", "updated_at"
          FROM "workspaces"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "id" = ${workspaceId}::uuid
          LIMIT 1
        `;
        const row = rows[0];
        if (!row) return null;
        return assertTenantOwnership(mapWorkspaceRow(row), ctx.tenantId);
      });
    },

    async createWorkspace(
      ctx: TenantExecutionContext,
      input: CreateWorkspaceInput,
      auditMeta: TenantAuditMeta
    ): Promise<WorkspaceRecord> {
      ensureConfigured();
      const client = prismaManager.getClient();
      const workspaceId = generateUuidV7();
      const now = new Date();
      const currencyCode = (input.currencyCode ?? 'USD').toUpperCase().slice(0, 3);

      return withTenantContext(client, ctx, async (tx) => {
        // Verify nested parent organization belongs to this exact tenant
        const orgCheck = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "organizations"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${input.organizationId}::uuid
          LIMIT 1
        `;
        if (orgCheck.length === 0) {
          throw new ConflictError('Target organization does not belong to the active tenant.');
        }

        await tx.$executeRaw`
          INSERT INTO "workspaces" (
            "id", "tenant_id", "organization_id", "slug", "name", "status", "currency_code", "created_at", "updated_at"
          ) VALUES (
            ${workspaceId}::uuid,
            ${ctx.tenantId}::uuid,
            ${input.organizationId}::uuid,
            ${input.slug}::citext,
            ${input.name},
            'ACTIVE',
            ${currencyCode},
            ${now},
            ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${ctx.tenantId}::uuid,
            ${auditMeta.actorUserId}::uuid,
            ${ORG_AUDIT_ACTIONS.WORKSPACE_CREATED},
            'WORKSPACE',
            ${workspaceId}::uuid,
            ${JSON.stringify({ id: workspaceId, slug: input.slug, name: input.name })}::jsonb,
            ${auditMeta.ipHash},
            ${auditMeta.userAgent},
            ${auditMeta.correlationId}
          )
        `;

        return {
          id: workspaceId,
          tenantId: ctx.tenantId,
          organizationId: input.organizationId,
          slug: input.slug,
          name: input.name,
          status: 'ACTIVE',
          currencyCode,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        };
      });
    },

    async updateWorkspace(
      ctx: TenantExecutionContext,
      workspaceId: string,
      patch: UpdateWorkspacePatch,
      auditMeta: TenantAuditMeta
    ): Promise<WorkspaceRecord | null> {
      ensureConfigured();
      if (!isValidEntityUuid(workspaceId)) return null;
      const client = prismaManager.getClient();

      return withTenantContext(client, ctx, async (tx) => {
        const rows = await tx.$queryRaw<RawWorkspaceRow[]>`
          SELECT
            "id", "tenant_id", "organization_id", "slug"::text AS "slug", "name",
            "status", "currency_code", "archived_at", "created_at", "updated_at"
          FROM "workspaces"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "id" = ${workspaceId}::uuid
            AND "status" != 'ARCHIVED'
          LIMIT 1
        `;
        const existing = rows[0];
        if (!existing) return null;

        const nextName = patch.name ?? existing.name;
        const nextCurrency = patch.currencyCode
          ? patch.currencyCode.toUpperCase().slice(0, 3)
          : existing.currency_code;
        const now = new Date();

        await tx.$executeRaw`
          UPDATE "workspaces"
          SET
            "name" = ${nextName},
            "currency_code" = ${nextCurrency},
            "lock_version" = "lock_version" + 1,
            "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${workspaceId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${ctx.tenantId}::uuid,
            ${auditMeta.actorUserId}::uuid,
            ${ORG_AUDIT_ACTIONS.WORKSPACE_UPDATED},
            'WORKSPACE',
            ${workspaceId}::uuid,
            ${JSON.stringify({ name: existing.name, currencyCode: existing.currency_code })}::jsonb,
            ${JSON.stringify({ name: nextName, currencyCode: nextCurrency })}::jsonb,
            ${auditMeta.ipHash},
            ${auditMeta.userAgent},
            ${auditMeta.correlationId}
          )
        `;

        return assertTenantOwnership(
          {
            ...mapWorkspaceRow(existing),
            name: nextName,
            currencyCode: nextCurrency,
            updatedAt: now,
          },
          ctx.tenantId
        );
      });
    },

    async archiveWorkspace(
      ctx: TenantExecutionContext,
      workspaceId: string,
      auditMeta: TenantAuditMeta
    ): Promise<boolean> {
      ensureConfigured();
      if (!isValidEntityUuid(workspaceId)) return false;
      const client = prismaManager.getClient();

      return withTenantContext(client, ctx, async (tx) => {
        const now = new Date();
        const updated = await tx.$executeRaw`
          UPDATE "workspaces"
          SET
            "status" = 'ARCHIVED',
            "archived_at" = ${now},
            "lock_version" = "lock_version" + 1,
            "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "id" = ${workspaceId}::uuid
            AND "status" != 'ARCHIVED'
        `;
        if (updated === 0) return false;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${ctx.tenantId}::uuid,
            ${auditMeta.actorUserId}::uuid,
            ${ORG_AUDIT_ACTIONS.WORKSPACE_ARCHIVED},
            'WORKSPACE',
            ${workspaceId}::uuid,
            ${JSON.stringify({ status: 'ARCHIVED' })}::jsonb,
            ${auditMeta.ipHash},
            ${auditMeta.userAgent},
            ${auditMeta.correlationId}
          )
        `;
        return true;
      });
    },

    async bulkArchiveWorkspaces(
      ctx: TenantExecutionContext,
      workspaceIds: readonly string[],
      auditMeta: TenantAuditMeta
    ): Promise<readonly string[]> {
      ensureConfigured();
      if (workspaceIds.length === 0) return [];
      const client = prismaManager.getClient();

      return withTenantContext(client, ctx, async (tx) => {
        const now = new Date();
        const rows = await tx.$queryRaw<Array<{ id: string }>>`
          UPDATE "workspaces"
          SET
            "status" = 'ARCHIVED',
            "archived_at" = ${now},
            "lock_version" = "lock_version" + 1,
            "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "id" = ANY(${workspaceIds}::uuid[])
            AND "status" != 'ARCHIVED'
          RETURNING "id"
        `;

        const archivedIds = rows.map((r) => r.id);
        if (archivedIds.length > 0) {
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid,
              ${now},
              ${ctx.tenantId}::uuid,
              ${auditMeta.actorUserId}::uuid,
              ${ORG_AUDIT_ACTIONS.WORKSPACE_ARCHIVED},
              'WORKSPACE_BULK',
              ${ctx.tenantId}::uuid,
              ${JSON.stringify({ archivedIds, count: archivedIds.length })}::jsonb,
              ${auditMeta.ipHash},
              ${auditMeta.userAgent},
              ${auditMeta.correlationId}
            )
          `;
        }
        return archivedIds;
      });
    },

    async getWorkspaceSummaryReport(ctx: TenantExecutionContext): Promise<WorkspaceSummaryReport> {
      ensureConfigured();
      const client = prismaManager.getClient();

      return withTenantContext(client, ctx, async (tx) => {
        const statusRows = await tx.$queryRaw<
          Array<{ status: string; cnt: bigint | number }>
        >`
          SELECT "status", COUNT(*)::int AS "cnt"
          FROM "workspaces"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
          GROUP BY "status"
        `;

        const currencyRows = await tx.$queryRaw<
          Array<{ currency_code: string; cnt: bigint | number }>
        >`
          SELECT "currency_code", COUNT(*)::int AS "cnt"
          FROM "workspaces"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "status" != 'ARCHIVED'
          GROUP BY "currency_code"
          ORDER BY "currency_code" ASC
        `;

        let activeCount = 0;
        let archivedCount = 0;
        for (const row of statusRows) {
          const n = Number(row.cnt);
          if (row.status === 'ACTIVE') activeCount += n;
          else if (row.status === 'ARCHIVED') archivedCount += n;
        }

        return {
          tenantId: ctx.tenantId,
          totalCount: activeCount + archivedCount,
          activeCount,
          archivedCount,
          byCurrency: currencyRows.map((r) => ({
            currencyCode: r.currency_code,
            count: Number(r.cnt),
          })),
        };
      });
    },

    async getOrganizationDashboardMetrics(
      ctx: TenantExecutionContext,
      organizationId: string
    ): Promise<OrganizationDashboardMetrics> {
      ensureConfigured();
      const client = prismaManager.getClient();
      return withTenantContext(client, ctx, async (tx) => {
        const countRows = await tx.$queryRaw<
          Array<{
            active_workspaces: number;
            active_members: number;
            active_teams: number;
            pending_invitations: number;
            custom_roles: number;
          }>
        >`
          SELECT
            (SELECT COUNT(*)::int FROM "workspaces" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "organization_id" = ${organizationId}::uuid AND "status" = 'ACTIVE') AS "active_workspaces",
            (SELECT COUNT(*)::int FROM "org_memberships" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "organization_id" = ${organizationId}::uuid AND "status" = 'ACTIVE') AS "active_members",
            (SELECT COUNT(*)::int FROM "teams" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "organization_id" = ${organizationId}::uuid AND "status" = 'ACTIVE') AS "active_teams",
            (SELECT COUNT(*)::int FROM "invitations" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "organization_id" = ${organizationId}::uuid AND "status" = 'PENDING' AND "expires_at" > CURRENT_TIMESTAMP) AS "pending_invitations",
            (SELECT COUNT(*)::int FROM "roles" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "is_system" = false AND "archived_at" IS NULL) AS "custom_roles"
        `;

        const activityRows = await tx.$queryRaw<
          Array<{ id: string; action: string; target_type: string; occurred_at: Date }>
        >`
          SELECT "id", "action", "target_type", "occurred_at"
          FROM "org_audit_logs"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
          ORDER BY "occurred_at" DESC
          LIMIT 8
        `;

        const counts = countRows[0];
        return {
          activeWorkspaces: Number(counts?.active_workspaces ?? 0),
          activeMembers: Number(counts?.active_members ?? 0),
          activeTeams: Number(counts?.active_teams ?? 0),
          pendingInvitations: Number(counts?.pending_invitations ?? 0),
          customRoles: Number(counts?.custom_roles ?? 0),
          recentActivity: activityRows.map((a) => ({
            id: a.id,
            action: a.action,
            targetType: a.target_type,
            occurredAt: new Date(a.occurred_at),
          })),
        };
      });
    },
  };
}
