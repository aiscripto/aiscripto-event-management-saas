import { describe, expect, it } from 'vitest';
import {
  assertConsistentTenantOwnership,
  assertTenantOwnership,
} from '../../src/database/tenant-context.ts';
import { generateUuidV7 } from '../../src/database/uuid.ts';
import {
  buildTenantCacheKey,
  buildTenantRealtimeRoom,
  buildTenantStorageKey,
  createTenantJobEnvelope,
  isValidTenantSlug,
  normalizeTenantSlug,
} from '../../src/tenancy/index.ts';

describe('Multi-tenant context, key isolation, and ownership helpers (PROMPT 031)', () => {
  const tenantA = generateUuidV7();
  const tenantB = generateUuidV7();

  it('normalizes slugs and rejects reserved or malformed slugs', () => {
    expect(normalizeTenantSlug('  Acme Global Events!  ')).toBe('acme-global-events');
    expect(isValidTenantSlug('acme-global-events')).toBe(true);
    expect(isValidTenantSlug('admin')).toBe(false);
    expect(isValidTenantSlug('api')).toBe(false);
    expect(isValidTenantSlug('ab')).toBe(false);
  });

  it('builds strictly tenant-isolated cache keys, storage keys, realtime rooms, and background job envelopes', () => {
    const cacheA = buildTenantCacheKey(tenantA, 'events', 'summary-1');
    const cacheB = buildTenantCacheKey(tenantB, 'events', 'summary-1');
    expect(cacheA).toBe(`t:${tenantA}:events:summary-1`);
    expect(cacheA).not.toBe(cacheB);
    expect(() => buildTenantCacheKey('not-a-uuid', 'events', 'summary-1')).toThrow();

    const storageA = buildTenantStorageKey(tenantA, 'uploads', '../../etc/passwd');
    expect(storageA).toBe(`tenants/${tenantA}/uploads/passwd`);
    expect(storageA).not.toContain('..');

    const roomA = buildTenantRealtimeRoom(tenantA, 'event', 'evt-42');
    const roomB = buildTenantRealtimeRoom(tenantB, 'event', 'evt-42');
    expect(roomA).toBe(`t:${tenantA}:event:evt-42`);
    expect(roomA).not.toBe(roomB);

    const jobA = createTenantJobEnvelope({
      tenantId: tenantA,
      jobType: 'events.send_confirmation',
      payload: { eventId: 'evt-42' },
      correlationId: 'corr-abc-123',
    });
    expect(jobA.tenantId).toBe(tenantA);
    expect(jobA.correlationId).toBe('corr-abc-123');
    expect(() =>
      createTenantJobEnvelope({
        tenantId: '00000000-0000-0000-0000-000000000000',
        jobType: 'bad',
        payload: {},
      })
    ).toThrow();
  });

  it('enforces tenant ownership assertions on single and nested records', () => {
    const recA = { id: '1', tenantId: tenantA };
    const recB = { id: '2', tenantId: tenantB };

    expect(assertTenantOwnership(recA, tenantA)).toEqual(recA);
    expect(() => assertTenantOwnership(recB, tenantA)).toThrow(/active tenant context/i);
    expect(() => assertTenantOwnership(null, tenantA)).toThrow();

    expect(() =>
      assertConsistentTenantOwnership(tenantA, [
        { tenantId: tenantA, label: 'event' },
        { tenantId: tenantA, label: 'workspace' },
      ])
    ).not.toThrow();

    expect(() =>
      assertConsistentTenantOwnership(tenantA, [
        { tenantId: tenantA, label: 'event' },
        { tenantId: tenantB, label: 'foreign-workspace' },
      ])
    ).toThrow(/Cross-tenant reference blocked/);
  });
});
