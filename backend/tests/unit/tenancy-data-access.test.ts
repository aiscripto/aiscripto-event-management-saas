import { describe, expect, it } from 'vitest';
import { generateUuidV7 } from '../../src/database/uuid.ts';
import {
  assertNestedTenantOwnership,
  authorizeResourceOrThrow,
  buildTenantPageResult,
  evaluateResourcePolicy,
  formatTenantCsvExport,
  MODULE_OWNERSHIP_CLASSIFICATIONS,
  normalizeBulkResourceIds,
  normalizeTenantPagination,
  requireOwnedTenantRecord,
  sanitizeTenantSearchQuery,
  type TrustedTenantContext,
} from '../../src/tenancy/index.ts';

function makeContext(
  tenantId: string,
  permissions: string[],
  workspaceId?: string
): TrustedTenantContext {
  return Object.freeze({
    tenantId,
    tenantSlug: 'alpha-org',
    tenantName: 'Alpha Org',
    tenantStatus: 'ACTIVE',
    organizationId: generateUuidV7(),
    organizationSlug: 'alpha-org',
    organizationName: 'Alpha Org',
    workspaceId,
    membershipId: generateUuidV7(),
    userId: generateUuidV7(),
    roleId: generateUuidV7(),
    roleCode: 'ORG_MEMBER',
    roleName: 'Organization Member',
    permissions: new Set(permissions),
    actorType: 'USER',
  });
}

describe('Tenant-aware data access, authorization policies, search, bulk & exports (PROMPT 033)', () => {
  const tenantA = generateUuidV7();
  const tenantB = generateUuidV7();
  const wsA = generateUuidV7();
  const wsB = generateUuidV7();

  it('classifies all 13 schema modules across canonical ownership tiers', () => {
    expect(MODULE_OWNERSHIP_CLASSIFICATIONS.length).toBeGreaterThanOrEqual(13);
    const modules = MODULE_OWNERSHIP_CLASSIFICATIONS.map((m) => m.module);
    expect(modules).toContain('Events & Venues');
    expect(modules).toContain('Forms, Submissions & Files');
    expect(modules).toContain('Workflow Automation Engine');
    expect(modules).toContain('Payments, Invoices & SaaS Billing');
  });

  it('evaluates resource policies across actions, cross-tenant IDs (404), workspace scope (404), and permissions (403)', () => {
    const readerCtx = makeContext(tenantA, ['events.read', 'submissions.read'], wsA);

    // Allowed own-tenant read
    expect(
      evaluateResourcePolicy(readerCtx, {
        domain: 'event',
        action: 'read',
        resourceTenantId: tenantA,
        resourceWorkspaceId: wsA,
      })
    ).toEqual({ allowed: true, requiredPermission: 'events.read' });

    // Missing permission -> 403
    const deniedWrite = evaluateResourcePolicy(readerCtx, {
      domain: 'event',
      action: 'publish',
      resourceTenantId: tenantA,
    });
    expect(deniedWrite.allowed).toBe(false);
    expect(deniedWrite.httpStatus).toBe(403);
    expect(() =>
      authorizeResourceOrThrow(readerCtx, { domain: 'event', action: 'publish' })
    ).toThrow(/permission/i);

    // Cross-tenant resource -> 404 (non-disclosing)
    const crossTenant = evaluateResourcePolicy(readerCtx, {
      domain: 'event',
      action: 'read',
      resourceTenantId: tenantB,
    });
    expect(crossTenant.allowed).toBe(false);
    expect(crossTenant.httpStatus).toBe(404);
    expect(() =>
      authorizeResourceOrThrow(readerCtx, {
        domain: 'event',
        action: 'read',
        resourceTenantId: tenantB,
      })
    ).toThrow(/not found/i);

    // Cross-workspace resource -> 404
    const crossWs = evaluateResourcePolicy(readerCtx, {
      domain: 'event',
      action: 'read',
      resourceTenantId: tenantA,
      resourceWorkspaceId: wsB,
    });
    expect(crossWs.allowed).toBe(false);
    expect(crossWs.httpStatus).toBe(404);
  });

  it('sanitizes search wildcards, normalizes keyset pagination, and rejects cross-tenant page rows', () => {
    expect(sanitizeTenantSearchQuery('  50%_off\\deal  ')).toBe('50\\%\\_off\\\\deal');
    expect(sanitizeTenantSearchQuery('   ')).toBeNull();

    const page = normalizeTenantPagination({ limit: 250, cursorId: wsA });
    expect(page.limit).toBe(100);
    expect(page.cursorId).toBe(wsA);
    expect(() => normalizeTenantPagination({ cursorId: 'not-a-uuid' })).toThrow(/UUID/i);

    const ctx = makeContext(tenantA, ['org.read']);
    const id1 = generateUuidV7();
    const id2 = generateUuidV7();
    const id3 = generateUuidV7();

    const paginated = buildTenantPageResult(
      ctx,
      [
        { id: id1, tenantId: tenantA },
        { id: id2, tenantId: tenantA },
        { id: id3, tenantId: tenantA },
      ],
      2
    );
    expect(paginated.items).toHaveLength(2);
    expect(paginated.pageInfo).toEqual({ limit: 2, hasMore: true, nextCursor: id2 });

    expect(() =>
      buildTenantPageResult(ctx, [{ id: id1, tenantId: tenantB }], 10)
    ).toThrow(/mismatch/i);
  });

  it('enforces single-record ownership, nested parent-child ownership, and bulk ID validation', () => {
    const ctx = makeContext(tenantA, ['org.manage']);
    expect(requireOwnedTenantRecord(ctx, { id: '1', tenantId: tenantA }, 'Workspace').id).toBe('1');
    expect(() => requireOwnedTenantRecord(ctx, { id: '2', tenantId: tenantB }, 'Workspace')).toThrow(
      /not found/i
    );

    expect(() =>
      assertNestedTenantOwnership(
        ctx,
        { tenantId: tenantA, label: 'organization' },
        { tenantId: tenantA, label: 'workspace' }
      )
    ).not.toThrow();

    expect(() =>
      assertNestedTenantOwnership(ctx, { tenantId: tenantB, label: 'organization' })
    ).toThrow(/does not belong/i);

    expect(() =>
      assertNestedTenantOwnership(
        ctx,
        { tenantId: tenantA, label: 'organization' },
        { tenantId: tenantB, label: 'workspace' }
      )
    ).toThrow(/Cross-tenant reference blocked/i);

    const ids = normalizeBulkResourceIds([wsA, wsA, wsB]);
    expect(ids).toEqual([wsA, wsB]);
    expect(() => normalizeBulkResourceIds([])).toThrow(/At least one/i);
    expect(() => normalizeBulkResourceIds(['bad-uuid'])).toThrow(/valid UUIDs/i);
  });

  it('formats tenant-scoped CSV exports with formula-injection neutralization and blocks cross-tenant rows', () => {
    const ctx = makeContext(tenantA, ['org.read']);
    const csv = formatTenantCsvExport(
      ctx,
      [
        { header: 'slug', accessor: (r) => r.slug },
        { header: 'name', accessor: (r) => r.name },
      ],
      [
        { tenantId: tenantA, slug: 'ws-1', name: '=CMD("calc")' },
        { tenantId: tenantA, slug: 'ws-2', name: 'Normal, "Quoted" Name' },
      ]
    );
    expect(csv).toContain("'=CMD");
    expect(csv).toContain('"Normal, ""Quoted"" Name"');

    expect(() =>
      formatTenantCsvExport(
        ctx,
        [{ header: 'slug', accessor: (r) => r.slug }],
        [{ tenantId: tenantB, slug: 'leak' }]
      )
    ).toThrow(/cross-tenant row detected/i);
  });
});
