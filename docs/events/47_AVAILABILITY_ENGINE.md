# 47 — Availability Engine

**Prompt**: 047 — Event Capacity, Availability and Waitlists  
**Service**: `backend/src/events/capacity-service.ts` (`computeAvailabilityStatus`, `getAvailability`)  
**Endpoint**: `GET /api/v1/tenants/current/events/:eventId/availability`

---

## 1. Deterministic Availability Statuses

`computeAvailabilityStatus()` evaluates persisted event state, registration configuration, registration window timestamps, committed allocations, and waitlist eligibility in deterministic precedence order:

1. **`CLOSED`** — `eventStatus` is `CANCELLED`, `ARCHIVED`, or `COMPLETED`; OR `registrationStatus` is `CLOSED` or `PAUSED`; OR `regCloseAt` is in the past.
2. **`NOT_YET_OPEN`** — `eventStatus` is `DRAFT` or `SCHEDULED`; OR `registrationStatus` is `NOT_OPEN`; OR `regOpenAt` is in the future.
3. **`WAITLIST_AVAILABLE`** — `registrationStatus === 'WAITLIST_ONLY'`, OR remaining capacity (`totalCapacity - committedCapacity`) is `<= 0` while `allowWaitlist === true`.
4. **`FULL`** — Remaining capacity is `<= 0` and `allowWaitlist === false`.
5. **`LIMITED_AVAILABILITY`** — Fixed capacity (`totalCapacity > 0`) where `remaining / totalCapacity <= 0.15` (15% or fewer seats remaining).
6. **`AVAILABLE`** — Unlimited capacity (`totalCapacity === null`) or fixed capacity with `> 15%` remaining.

## 2. Privacy-Safe Projection

`getAvailability()` returns `PublicAvailabilityProjection`:
- `eventId`, `availabilityStatus`, `isUnlimited`, `remainingCapacity`, `allowWaitlist`, `regOpenAt`, `regCloseAt`.
- Internal attendee PII, waitlist entries, and organizer notes are never included in availability projections.
