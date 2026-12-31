import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildAppConfig } from '../../server/config/config.ts';
import { validateEnv } from '../../server/config/env.ts';
import {
  BadRequestError,
  ConflictError,
  DatabaseError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
} from '../../server/errors/app-error.ts';
import { createPrismaClientManager } from '../../server/database/prisma.ts';
import { mapPrismaError, normalizePageLimit } from '../../server/database/repository.ts';
import {
  assertConsistentTenantOwnership,
  assertTenantOwnership,
  TENANT_GUC_KEYS,
  validateTenantContext,
  withTenantContext,
} from '../../server/database/tenant-context.ts';
import {
  generateUuidV7,
  isUuid,
  isValidEntityUuid,
  ZERO_UUID,
} from '../../server/database/uuid.ts';
import { createLoggerFromConfig } from '../../server/logging/logger.ts';
import { seedTier2DevDemoData } from '../../database/seeds/tier2_dev_demo_data.ts';
import { seedTier3TestFixtures } from '../../database/seeds/tier3_test_fixtures.ts';
import type { PrismaClient } from '../../server/database/generated/prisma/client.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function makeSilentConfig(extra: Record<string, string> = {}) {
  const parsed = validateEnv({ NODE_ENV: 'test', LOG_LEVEL: 'error', ...extra });
  if (!parsed.success || !parsed.data) {
    throw new Error('Test env failed validation');
  }
  return buildAppConfig(parsed.data);
}

describe('Database foundation — UUIDv7 & validation', () => {
  it('generates valid RFC 9562 time-ordered UUIDv7 values', () => {
    const t1 = generateUuidV7(1_700_000_000_000);
    const t2 = generateUuidV7(1_700_000_005_000);

    expect(isUuid(t1)).toBe(true);
    expect(isValidEntityUuid(t1)).toBe(true);
    expect(t1[14]).toBe('7');
    expect(['8', '9', 'a', 'b']).toContain(t1[19]?.toLowerCase());
    expect(t2 > t1).toBe(true);
  });

  it('rejects sentinel ZERO_UUID and malformed identifiers', () => {
    expect(isValidEntityUuid(ZERO_UUID)).toBe(false);
    expect(isValidEntityUuid('not-a-uuid')).toBe(false);
    expect(isValidEntityUuid('')).toBe(false);
    expect(isValidEntityUuid(null)).toBe(false);
  });
});

describe('Database foundation — Prisma client lifecycle & error mapping', () => {
  it('reports unconfigured cleanly without eager startup connection', async () => {
    const config = makeSilentConfig();
    const logger = createLoggerFromConfig(config);
    const db = createPrismaClientManager(config, logger);

    expect(db.configured).toBe(false);
    expect(() => db.getClient()).toThrow(ServiceUnavailableError);
    await expect(db.ping()).resolves.toEqual({ connected: false, error: 'not_configured' });
    await expect(db.close()).resolves.toBeUndefined();
  });

  it('maps Prisma error codes to safe RFC 7807 AppErrors without leaking internals', () => {
    expect(mapPrismaError({ code: 'P2002', message: 'secret table users' })).toBeInstanceOf(
      ConflictError
    );
    expect(mapPrismaError({ code: 'P2003', message: 'fk_orders_event_id' })).toBeInstanceOf(
      ConflictError
    );
    expect(mapPrismaError({ code: 'P2025' })).toBeInstanceOf(NotFoundError);
    expect(mapPrismaError({ code: 'P2011' })).toBeInstanceOf(BadRequestError);
    expect(mapPrismaError({ code: 'P2024' })).toBeInstanceOf(DatabaseError);
    expect(mapPrismaError({ code: 'P1001' })).toBeInstanceOf(ServiceUnavailableError);
  });

  it('bounds pagination limits defensively', () => {
    expect(normalizePageLimit(undefined)).toBe(25);
    expect(normalizePageLimit(0)).toBe(1);
    expect(normalizePageLimit(-5)).toBe(1);
    expect(normalizePageLimit(500)).toBe(100);
    expect(normalizePageLimit(42)).toBe(42);
  });
});

describe('Database foundation — Tenant context & ownership guards', () => {
  const tenantA = generateUuidV7();
  const tenantB = generateUuidV7();
  const workspaceA = generateUuidV7();
  const userA = generateUuidV7();

  it('rejects missing, malformed, or zero tenant IDs before opening a transaction', () => {
    expect(() => validateTenantContext({ tenantId: '', actorType: 'USER' })).toThrow(
      BadRequestError
    );
    expect(() => validateTenantContext({ tenantId: ZERO_UUID, actorType: 'USER' })).toThrow(
      BadRequestError
    );
    expect(() =>
      validateTenantContext({ tenantId: tenantA, workspaceId: 'bad', actorType: 'USER' })
    ).toThrow(BadRequestError);
  });

  it('binds transaction-local PostgreSQL RLS GUCs inside withTenantContext()', async () => {
    const executeRaw = vi.fn().mockResolvedValue(1);
    const tx = { $executeRaw: executeRaw };
    const fakePrisma = {
      $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
    } as unknown as PrismaClient;

    const result = await withTenantContext(
      fakePrisma,
      { tenantId: tenantA, workspaceId: workspaceA, userId: userA, actorType: 'USER' },
      async () => 'ok'
    );

    expect(result).toBe('ok');
    expect(executeRaw).toHaveBeenCalledTimes(1);
    const firstCall = executeRaw.mock.calls[0];
    expect(firstCall).toBeDefined();
    expect(firstCall?.slice(1)).toEqual([
      TENANT_GUC_KEYS.tenantId,
      tenantA,
      TENANT_GUC_KEYS.workspaceId,
      workspaceA,
      TENANT_GUC_KEYS.userId,
      userA,
      TENANT_GUC_KEYS.actorType,
      'USER',
    ]);
  });

  it('blocks cross-tenant record ownership assertions', () => {
    expect(() => assertTenantOwnership({ tenantId: tenantB }, tenantA)).toThrow(ForbiddenError);
    expect(() => assertTenantOwnership(null, tenantA)).toThrow(ForbiddenError);
    expect(assertTenantOwnership({ tenantId: tenantA }, tenantA).tenantId).toBe(tenantA);

    expect(() =>
      assertConsistentTenantOwnership(tenantA, [
        { tenantId: tenantA, label: 'event' },
        { tenantId: tenantB, label: 'order' },
      ])
    ).toThrow(ForbiddenError);
  });
});

describe('Database foundation — Seed environment safety guards', () => {
  const unusedPrisma = {} as PrismaClient;

  it('hard-blocks Tier 2 demo seeds in staging and production', async () => {
    await expect(seedTier2DevDemoData(unusedPrisma, 'production')).rejects.toThrow(/BLOCKED/);
    await expect(seedTier2DevDemoData(unusedPrisma, 'staging')).rejects.toThrow(/BLOCKED/);
  });

  it('hard-blocks Tier 3 test fixtures outside NODE_ENV=test', async () => {
    await expect(seedTier3TestFixtures(unusedPrisma, 'development')).rejects.toThrow(/BLOCKED/);
    await expect(seedTier3TestFixtures(unusedPrisma, 'production')).rejects.toThrow(/BLOCKED/);
  });
});

describe('Database foundation — Static schema & migration integrity', () => {
  it('contains all 186 approved Prisma models across 13 domain files', () => {
    const schemaDir = path.join(ROOT, 'database', 'prisma', 'schema');
    const files = fs.readdirSync(schemaDir).filter((f) => f.endsWith('.prisma')).sort();
    expect(files.length).toBe(14);

    let totalModels = 0;
    for (const file of files) {
      const content = fs.readFileSync(path.join(schemaDir, file), 'utf8');
      totalModels += (content.match(/^model\s+\w+\s*\{/gm) ?? []).length;
    }
    expect(totalModels).toBe(186);
  });

  it('enforces PG15+ column-specific ON DELETE SET NULL on composite tenant FKs', () => {
    const mig2 = fs.readFileSync(
      path.join(
        ROOT,
        'database',
        'migrations',
        '20261231000200_baseline_schema_186_tables',
        'migration.sql'
      ),
      'utf8'
    );
    const bareCompositeSetNull = mig2.match(
      /FOREIGN KEY \("tenant_id", "[^"]+"\) REFERENCES "[^"]+"\("tenant_id", "id"\) ON DELETE SET NULL(?! \()/g
    );
    expect(bareCompositeSetNull).toBeNull();
    expect((mig2.match(/PARTITION BY RANGE/g) ?? []).length).toBe(12);
    expect((mig2.match(/^CREATE TABLE /gm) ?? []).length).toBe(186);
  });

  it('uses one consistent app.current_tenant_id GUC across all FORCE RLS policies', () => {
    const rlsSql = fs.readFileSync(
      path.join(ROOT, 'database', 'rls', 'tenant_rls_policies.sql'),
      'utf8'
    );
    expect(rlsSql).not.toContain("current_setting('app.tenant_id'");
    expect(rlsSql).toContain(`current_setting('${TENANT_GUC_KEYS.tenantId}', true)`);
    const forceCount = (rlsSql.match(/FORCE ROW LEVEL SECURITY;/g) ?? []).length;
    expect(forceCount).toBeGreaterThanOrEqual(163);
  });

  it('includes CHECK constraints, append-only triggers, and SECURITY DEFINER helpers', () => {
    const mig3 = fs.readFileSync(
      path.join(
        ROOT,
        'database',
        'migrations',
        '20261231000300_checks_triggers_rls_and_grants',
        'migration.sql'
      ),
      'utf8'
    );
    expect(mig3).toContain('chk_ticket_types_no_oversell');
    expect(mig3).toContain('chk_ledger_postings_xor_dr_cr');
    expect(mig3).toContain('trg_ledger_postings_balanced');
    expect(mig3).toContain('fn_resolve_tenant_by_host');
    expect(mig3).toContain('REVOKE UPDATE, DELETE ON');
  });
});
