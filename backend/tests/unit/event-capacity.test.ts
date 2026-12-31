import { describe, expect, it } from 'vitest';
import { computeAvailabilityStatus } from '../../src/events/capacity-service.ts';

describe('computeAvailabilityStatus (PROMPT 047)', () => {
  const baseNow = new Date('2026-06-01T12:00:00Z');

  it('returns CLOSED for CANCELLED, ARCHIVED, or COMPLETED events', () => {
    for (const eventStatus of ['CANCELLED', 'ARCHIVED', 'COMPLETED']) {
      expect(
        computeAvailabilityStatus({
          eventStatus,
          registrationStatus: 'OPEN',
          totalCapacity: 100,
          committedCapacity: 10,
          allowWaitlist: true,
          regOpenAt: null,
          regCloseAt: null,
          now: baseNow,
        })
      ).toBe('CLOSED');
    }
  });

  it('returns CLOSED when registrationStatus is CLOSED or PAUSED', () => {
    for (const registrationStatus of ['CLOSED', 'PAUSED']) {
      expect(
        computeAvailabilityStatus({
          eventStatus: 'PUBLISHED',
          registrationStatus,
          totalCapacity: 100,
          committedCapacity: 10,
          allowWaitlist: true,
          regOpenAt: null,
          regCloseAt: null,
          now: baseNow,
        })
      ).toBe('CLOSED');
    }
  });

  it('returns NOT_YET_OPEN for DRAFT/SCHEDULED events, NOT_OPEN status, or future regOpenAt', () => {
    expect(
      computeAvailabilityStatus({
        eventStatus: 'DRAFT',
        registrationStatus: 'OPEN',
        totalCapacity: 100,
        committedCapacity: 0,
        allowWaitlist: false,
        regOpenAt: null,
        regCloseAt: null,
        now: baseNow,
      })
    ).toBe('NOT_YET_OPEN');

    expect(
      computeAvailabilityStatus({
        eventStatus: 'PUBLISHED',
        registrationStatus: 'OPEN',
        totalCapacity: 100,
        committedCapacity: 0,
        allowWaitlist: false,
        regOpenAt: new Date('2026-06-02T00:00:00Z'),
        regCloseAt: null,
        now: baseNow,
      })
    ).toBe('NOT_YET_OPEN');
  });

  it('returns CLOSED when regCloseAt is in the past', () => {
    expect(
      computeAvailabilityStatus({
        eventStatus: 'PUBLISHED',
        registrationStatus: 'OPEN',
        totalCapacity: 100,
        committedCapacity: 10,
        allowWaitlist: true,
        regOpenAt: null,
        regCloseAt: new Date('2026-05-31T23:59:59Z'),
        now: baseNow,
      })
    ).toBe('CLOSED');
  });

  it('returns AVAILABLE for unlimited capacity (totalCapacity === null)', () => {
    expect(
      computeAvailabilityStatus({
        eventStatus: 'PUBLISHED',
        registrationStatus: 'OPEN',
        totalCapacity: null,
        committedCapacity: 500,
        allowWaitlist: false,
        regOpenAt: null,
        regCloseAt: null,
        now: baseNow,
      })
    ).toBe('AVAILABLE');
  });

  it('returns LIMITED_AVAILABILITY when remaining <= 15% of totalCapacity', () => {
    expect(
      computeAvailabilityStatus({
        eventStatus: 'PUBLISHED',
        registrationStatus: 'OPEN',
        totalCapacity: 100,
        committedCapacity: 85,
        allowWaitlist: false,
        regOpenAt: null,
        regCloseAt: null,
        now: baseNow,
      })
    ).toBe('LIMITED_AVAILABILITY');

    expect(
      computeAvailabilityStatus({
        eventStatus: 'PUBLISHED',
        registrationStatus: 'OPEN',
        totalCapacity: 100,
        committedCapacity: 84,
        allowWaitlist: false,
        regOpenAt: null,
        regCloseAt: null,
        now: baseNow,
      })
    ).toBe('AVAILABLE');
  });

  it('returns FULL when remaining <= 0 and allowWaitlist is false', () => {
    expect(
      computeAvailabilityStatus({
        eventStatus: 'PUBLISHED',
        registrationStatus: 'OPEN',
        totalCapacity: 50,
        committedCapacity: 50,
        allowWaitlist: false,
        regOpenAt: null,
        regCloseAt: null,
        now: baseNow,
      })
    ).toBe('FULL');
  });

  it('returns WAITLIST_AVAILABLE when remaining <= 0 and allowWaitlist is true', () => {
    expect(
      computeAvailabilityStatus({
        eventStatus: 'PUBLISHED',
        registrationStatus: 'OPEN',
        totalCapacity: 50,
        committedCapacity: 50,
        allowWaitlist: true,
        regOpenAt: null,
        regCloseAt: null,
        now: baseNow,
      })
    ).toBe('WAITLIST_AVAILABLE');
  });
});
