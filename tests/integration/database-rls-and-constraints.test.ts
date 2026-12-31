import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildAppConfig } from '../../server/config/config.ts';
import { validateEnv } from '../../server/config/env.ts';
import { createPrismaClientManager, type PrismaDatabaseClient } from '../../server/database/prisma.ts';
import { withTenantContext } from '../../server/database/tenant-context.ts';
import { generateUuidV7 } from '../../server/database/uuid.ts';
import { createLoggerFromConfig } from '../../server/logging/logger.ts';
import { seedTier1SystemReference } from '../../database/seeds/tier1_system_reference.ts';
import { seedTier3TestFixtures, TEST_FIXTURES } from '../../database/seeds/tier3_test_fixtures.ts';

const testDbUrl = process.env.TEST_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim();
const hasLiveDb = Boolean(testDbUrl && /^postgres(ql)?:\/\//i.test(testDbUrl));

/**
 * Live PostgreSQL Integration Suite (CT-04 RLS, constraints, uniqueness, composite FKs,
 * transactions, and idempotent Tier 1 / Tier 3 seeds).
 *
 * Automatically skips honestly when no live PostgreSQL URL is provisioned in the runtime.
 * Set DATABASE_URL (or TEST_DATABASE_URL) in CI / local Docker Compose to execute live.
 */
describe.skipIf(!hasLiveDb)('Database live PostgreSQL integration tests', () => {
  let db: PrismaDatabaseClient;

  beforeAll(async () => {
    const parsed = validateEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'error',
      DATABASE_URL: testDbUrl,
    });
    if (!parsed.success || !parsed.data) {
      throw new Error('Failed to parse test database env');
    }
    const config = buildAppConfig(parsed.data);
    const logger = createLoggerFromConfig(config);
    db = createPrismaClientManager(config, logger);
  });

  afterAll(async () => {
    if (db) {
      await db.close();
    }
  });

  it('connects and passes ping health check', async () => {
    const ping = await db.ping();
    expect(ping.connected).toBe(true);
    expect(typeof ping.latencyMs).toBe('number');
  });

  it('executes Tier 1 and Tier 3 seeds idempotently', async () => {
    const prisma = db.getClient();
    const s1 = await seedTier1SystemReference(prisma);
    const s1Repeat = await seedTier1SystemReference(prisma);
    expect(s1.counts.permissions).toBe(s1Repeat.counts.permissions);

    const s3 = await seedTier3TestFixtures(prisma, 'test');
    expect(s3.tenantsPrepared).toBe(2);
  });

  it('enforces tenant isolation on composite FKs and blocks oversell CHECK constraints', async () => {
    const prisma = db.getClient();

    await expect(
      withTenantContext(
        prisma,
        { tenantId: TEST_FIXTURES.tenantA.id, actorType: 'SYSTEM' },
        async (tx) => {
          // Attempting to insert a TicketType pointing to Tenant B's event must fail composite FK
          await tx.ticketType.create({
            data: {
              id: generateUuidV7(),
              tenantId: TEST_FIXTURES.tenantA.id,
              workspaceId: TEST_FIXTURES.tenantA.workspaceId,
              eventId: TEST_FIXTURES.tenantB.eventId,
              code: 'CROSS_TENANT_BAD',
              name: 'Should Fail',
              priceMinor: 100n,
              capacity: 10,
            },
          });
        }
      )
    ).rejects.toThrow();

    await expect(
      withTenantContext(
        prisma,
        { tenantId: TEST_FIXTURES.tenantA.id, actorType: 'SYSTEM' },
        async (tx) => {
          await tx.ticketType.update({
            where: { id: TEST_FIXTURES.tenantA.ticketTypeId },
            data: { soldQty: 999 },
          });
        }
      )
    ).rejects.toThrow();
  });

  it('rolls back failed transactions atomically', async () => {
    const prisma = db.getClient();
    const tempCode = `TX_ROLLBACK_${Date.now()}`;

    await expect(
      withTenantContext(
        prisma,
        { tenantId: TEST_FIXTURES.tenantA.id, actorType: 'SYSTEM' },
        async (tx) => {
          await tx.ticketType.create({
            data: {
              id: generateUuidV7(),
              tenantId: TEST_FIXTURES.tenantA.id,
              workspaceId: TEST_FIXTURES.tenantA.workspaceId,
              eventId: TEST_FIXTURES.tenantA.eventId,
              code: tempCode,
              name: 'Rollback Me',
              priceMinor: 500n,
              capacity: 5,
            },
          });
          throw new Error('forced_rollback');
        }
      )
    ).rejects.toThrow();

    const found = await withTenantContext(
      prisma,
      { tenantId: TEST_FIXTURES.tenantA.id, actorType: 'SYSTEM' },
      async (tx) => tx.ticketType.findFirst({ where: { code: tempCode } })
    );
    expect(found).toBeNull();
  });
});
