import { describe, expect, it } from 'vitest';
import {
  VALID_EVENT_STATUS_TRANSITIONS,
  VALID_REGISTRATION_STATUS_BY_EVENT_STATUS,
} from '../../src/events/constants.ts';
import { evaluatePublishChecklistForRow } from '../../src/events/lifecycle-service.ts';

function makeRow(overrides: Record<string, unknown> = {}) {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    tenant_id: '00000000-0000-4000-8000-000000000002',
    workspace_id: '00000000-0000-4000-8000-000000000003',
    venue_id: null,
    slug: 'summit-2027',
    title: 'Global Summit 2027',
    subtitle: null,
    event_type: 'CONFERENCE',
    summary: 'Enterprise multi-day conference.',
    description_html: '<p>Full agenda</p>',
    event_format: 'IN_PERSON',
    status: 'DRAFT',
    registration_status: 'NOT_OPEN',
    visibility: 'PUBLIC',
    start_at: new Date('2027-07-01T09:00:00.000Z'),
    end_at: new Date('2027-07-02T17:00:00.000Z'),
    timezone: 'UTC',
    capacity: 250,
    reg_open_at: null,
    reg_close_at: null,
    virtual_join_url: null,
    banner_file_id: null,
    branding_jsonb: {},
    organizer_meta_jsonb: {},
    location_details_jsonb: { venueName: 'Grand Hall', city: 'Boston' },
    published_at: null,
    scheduled_publish_at: null,
    cancelled_at: null,
    cancel_reason: null,
    unpublished_at: null,
    last_lifecycle_job_key: null,
    archived_at: null,
    lock_version: 1,
    ...overrides,
  };
}

describe('Event Lifecycle State Machine & Checklist Unit Tests (PROMPT 043)', () => {
  it('enforces separated event lifecycle and registration status matrices', () => {
    expect(VALID_EVENT_STATUS_TRANSITIONS.DRAFT).toContain('SCHEDULED');
    expect(VALID_EVENT_STATUS_TRANSITIONS.DRAFT).toContain('PUBLISHED');
    expect(VALID_EVENT_STATUS_TRANSITIONS.DRAFT).not.toContain('COMPLETED');
    expect(VALID_EVENT_STATUS_TRANSITIONS.CANCELLED).toEqual(['ARCHIVED']);
    expect(VALID_REGISTRATION_STATUS_BY_EVENT_STATUS.DRAFT).toEqual(['NOT_OPEN']);
    expect(VALID_REGISTRATION_STATUS_BY_EVENT_STATUS.PUBLISHED).toContain('OPEN');
    expect(VALID_REGISTRATION_STATUS_BY_EVENT_STATUS.CANCELLED).toEqual(['CLOSED']);
  });

  it('passes publish checklist when all required fields for IN_PERSON are present', () => {
    const report = evaluatePublishChecklistForRow(makeRow());
    expect(report.ready).toBe(true);
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it('fails LOCATION_COMPLETE when IN_PERSON lacks venue or HYBRID lacks virtual URL/platform', () => {
    const missingPhysical = evaluatePublishChecklistForRow(
      makeRow({ event_format: 'IN_PERSON', location_details_jsonb: {} })
    );
    expect(missingPhysical.ready).toBe(false);
    expect(missingPhysical.checks.find((c) => c.code === 'LOCATION_COMPLETE')?.passed).toBe(false);

    const missingVirtual = evaluatePublishChecklistForRow(
      makeRow({ event_format: 'HYBRID', virtual_join_url: null })
    );
    expect(missingVirtual.ready).toBe(false);
    expect(missingVirtual.checks.find((c) => c.code === 'LOCATION_COMPLETE')?.passed).toBe(false);
  });
});
