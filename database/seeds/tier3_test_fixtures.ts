import type { PrismaClient } from '../../server/database/generated/prisma/client.ts';
import { withTenantContext } from '../../server/database/tenant-context.ts';

/**
 * Deterministic RFC 9562 UUIDv7-shaped fixture identifiers for automated
 * cross-tenant isolation tests (CT-01–CT-14), flash-sale concurrency tests,
 * and double-entry ledger balance tests.
 */
export const TEST_FIXTURES = {
  tenantA: {
    id: '01950000-0000-7000-8000-00000000a001',
    slug: 'tenant-a-isolation-test',
    orgId: '01950000-0000-7000-8000-00000000a002',
    workspaceId: '01950000-0000-7000-8000-00000000a003',
    eventId: '01950000-0000-7000-8000-00000000a004',
    ticketTypeId: '01950000-0000-7000-8000-00000000a005',
    userId: '01950000-0000-7000-8000-00000000a006',
  },
  tenantB: {
    id: '01950000-0000-7000-8000-00000000b001',
    slug: 'tenant-b-isolation-test',
    orgId: '01950000-0000-7000-8000-00000000b002',
    workspaceId: '01950000-0000-7000-8000-00000000b003',
    eventId: '01950000-0000-7000-8000-00000000b004',
    ticketTypeId: '01950000-0000-7000-8000-00000000b005',
    userId: '01950000-0000-7000-8000-00000000b006',
  },
} as const;

export interface TestFixtureSummary {
  tier: 'test';
  tenantsPrepared: number;
}

/**
 * Tier 3 — Deterministic Automated Test Fixtures.
 * HARD-BLOCKED unless NODE_ENV === 'test'.
 */
export async function seedTier3TestFixtures(
  prisma: PrismaClient,
  nodeEnv: string = process.env.NODE_ENV ?? 'development'
): Promise<TestFixtureSummary> {
  if (nodeEnv !== 'test') {
    throw new Error(
      `BLOCKED: Tier 3 test fixtures may only run with NODE_ENV=test (received NODE_ENV=${nodeEnv}).`
    );
  }

  const pairs = [
    { ...TEST_FIXTURES.tenantA, name: 'Tenant A (Test Fixture)', email: 'tenant-a@test.invalid' },
    { ...TEST_FIXTURES.tenantB, name: 'Tenant B (Test Fixture)', email: 'tenant-b@test.invalid' },
  ];

  for (const pair of pairs) {
    await prisma.$executeRaw`
      INSERT INTO "users" ("id", "email_normalized", "status")
      VALUES (${pair.userId}::uuid, ${pair.email}::citext, 'ACTIVE')
      ON CONFLICT ("id") DO NOTHING
    `;

    await prisma.$executeRaw`
      INSERT INTO "tenants" ("id", "slug", "name", "status", "data_region", "default_currency", "default_timezone")
      VALUES (${pair.id}::uuid, ${pair.slug}::citext, ${pair.name}, 'ACTIVE', 'us-east-1', 'USD', 'UTC')
      ON CONFLICT ("id") DO NOTHING
    `;

    await withTenantContext(
      prisma,
      { tenantId: pair.id, userId: pair.userId, actorType: 'SYSTEM' },
      async (tx) => {
        await tx.$executeRaw`
          INSERT INTO "organizations" ("id", "tenant_id", "slug", "name")
          VALUES (${pair.orgId}::uuid, ${pair.id}::uuid, ${(pair.slug + '-org')}::citext, ${pair.name})
          ON CONFLICT ("id") DO NOTHING
        `;

        await tx.$executeRaw`
          INSERT INTO "workspaces" ("id", "tenant_id", "organization_id", "slug", "name", "status", "currency_code")
          VALUES (${pair.workspaceId}::uuid, ${pair.id}::uuid, ${pair.orgId}::uuid, 'test-workspace'::citext, 'Test Workspace', 'ACTIVE', 'USD')
          ON CONFLICT ("id") DO NOTHING
        `;

        const startAt = new Date('2027-06-01T09:00:00.000Z');
        const endAt = new Date('2027-06-01T17:00:00.000Z');
        await tx.$executeRaw`
          INSERT INTO "events" ("id", "tenant_id", "workspace_id", "slug", "title", "status", "visibility", "start_at", "end_at", "timezone", "capacity")
          VALUES (${pair.eventId}::uuid, ${pair.id}::uuid, ${pair.workspaceId}::uuid, 'isolation-event'::citext, ${pair.name + ' Event'}, 'DRAFT', 'PRIVATE', ${startAt}, ${endAt}, 'UTC', 10)
          ON CONFLICT ("id") DO NOTHING
        `;

        await tx.ticketType.upsert({
          where: { id: pair.ticketTypeId },
          update: {},
          create: {
            id: pair.ticketTypeId,
            tenantId: pair.id,
            workspaceId: pair.workspaceId,
            eventId: pair.eventId,
            code: 'FLASH_TEST',
            name: 'Flash Sale Fixture Tier',
            priceMinor: 2500n,
            currencyCode: 'USD',
            isFree: false,
            capacity: 5,
            soldQty: 0,
            heldQty: 0,
          },
        });
      }
    );
  }

  return {
    tier: 'test',
    tenantsPrepared: pairs.length,
  };
}
