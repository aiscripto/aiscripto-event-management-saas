import type { PrismaClient } from '../../server/database/generated/prisma/client.ts';
import { withTenantContext } from '../../server/database/tenant-context.ts';
import { generateUuidV7 } from '../../server/database/uuid.ts';

export interface DemoSeedSummary {
  tier: 'demo';
  tenantsCreatedOrVerified: number;
  eventsCreatedOrVerified: number;
}

const DEMO_TENANTS = [
  {
    id: '01940000-0000-7000-8000-000000000101',
    slug: 'acme-events-demo',
    name: 'Acme Events (Synthetic Demo)',
    orgId: '01940000-0000-7000-8000-000000000102',
    orgSlug: 'acme-events-org',
    workspaceId: '01940000-0000-7000-8000-000000000103',
    workspaceSlug: 'flagship-conferences',
    eventId: '01940000-0000-7000-8000-000000000104',
    eventSlug: 'annual-tech-summit-demo',
    eventTitle: 'Annual Tech Summit (Demo)',
  },
  {
    id: '01940000-0000-7000-8000-000000000201',
    slug: 'summit-corp-demo',
    name: 'Summit Corp (Synthetic Demo)',
    orgId: '01940000-0000-7000-8000-000000000202',
    orgSlug: 'summit-corp-org',
    workspaceId: '01940000-0000-7000-8000-000000000203',
    workspaceSlug: 'regional-workshops',
    eventId: '01940000-0000-7000-8000-000000000204',
    eventSlug: 'product-leadership-forum-demo',
    eventTitle: 'Product Leadership Forum (Demo)',
  },
] as const;

/**
 * Tier 2 — Local Development / Preview Synthetic Demo Data.
 * HARD-BLOCKED in staging and production environments so real customer data
 * can never be polluted or overwritten.
 */
export async function seedTier2DevDemoData(
  prisma: PrismaClient,
  nodeEnv: string = process.env.NODE_ENV ?? 'development'
): Promise<DemoSeedSummary> {
  if (nodeEnv === 'production' || nodeEnv === 'staging') {
    throw new Error(
      `BLOCKED: Tier 2 demo seed is strictly forbidden when NODE_ENV=${nodeEnv}.`
    );
  }

  let tenantsCount = 0;
  let eventsCount = 0;

  for (const demo of DEMO_TENANTS) {
    // Upsert tenant root (citext slug handled via parameterized SQL)
    await prisma.$executeRaw`
      INSERT INTO "tenants" ("id", "slug", "name", "status", "data_region", "default_currency", "default_timezone")
      VALUES (${demo.id}::uuid, ${demo.slug}::citext, ${demo.name}, 'ACTIVE', 'us-east-1', 'USD', 'UTC')
      ON CONFLICT ("id") DO NOTHING
    `;
    tenantsCount++;

    await withTenantContext(
      prisma,
      { tenantId: demo.id, actorType: 'SYSTEM' },
      async (tx) => {
        await tx.$executeRaw`
          INSERT INTO "organizations" ("id", "tenant_id", "slug", "name", "legal_name")
          VALUES (${demo.orgId}::uuid, ${demo.id}::uuid, ${demo.orgSlug}::citext, ${demo.name}, ${demo.name})
          ON CONFLICT ("id") DO NOTHING
        `;

        await tx.$executeRaw`
          INSERT INTO "workspaces" ("id", "tenant_id", "organization_id", "slug", "name", "status", "currency_code")
          VALUES (${demo.workspaceId}::uuid, ${demo.id}::uuid, ${demo.orgId}::uuid, ${demo.workspaceSlug}::citext, 'Primary Workspace', 'ACTIVE', 'USD')
          ON CONFLICT ("id") DO NOTHING
        `;

        const startAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        const endAt = new Date(startAt.getTime() + 2 * 24 * 60 * 60 * 1000);

        await tx.$executeRaw`
          INSERT INTO "events" ("id", "tenant_id", "workspace_id", "slug", "title", "status", "visibility", "start_at", "end_at", "timezone", "capacity")
          VALUES (${demo.eventId}::uuid, ${demo.id}::uuid, ${demo.workspaceId}::uuid, ${demo.eventSlug}::citext, ${demo.eventTitle}, 'DRAFT', 'PUBLIC', ${startAt}, ${endAt}, 'UTC', 500)
          ON CONFLICT ("id") DO NOTHING
        `;

        await tx.ticketType.upsert({
          where: { eventId_code: { eventId: demo.eventId, code: 'GENERAL' } },
          update: {},
          create: {
            id: generateUuidV7(),
            tenantId: demo.id,
            workspaceId: demo.workspaceId,
            eventId: demo.eventId,
            code: 'GENERAL',
            name: 'General Admission (Demo)',
            priceMinor: 9900n,
            currencyCode: 'USD',
            isFree: false,
            capacity: 400,
            soldQty: 0,
            heldQty: 0,
          },
        });
        eventsCount++;
      }
    );
  }

  return {
    tier: 'demo',
    tenantsCreatedOrVerified: tenantsCount,
    eventsCreatedOrVerified: eventsCount,
  };
}
