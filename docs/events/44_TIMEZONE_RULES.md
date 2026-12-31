# PROMPT 044 — Timezone & Daylight Saving Time (DST) Rules

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management  
**Implementation:** `backend/src/events/timezone.ts`  
**Date:** 2026-12-31

---

## 1. Storage & Conversion Principles

1. **UTC Instant Persistence:** All event, setup/breakdown, registration, and session timestamps are persisted as PostgreSQL `TIMESTAMPTZ(3)` (UTC instants).
2. **Server-Timezone Independence:** All calendar day grouping (`getDateKeyInTimezone`), UTC offset inspection (`getTimezoneOffsetMinutes`), and display formatting (`formatInstantInTimezone`) explicitly pass the event's validated IANA timezone (`Intl.DateTimeFormat`) and never rely on host OS timezone.
3. **DST Transition Accuracy:** Spring-forward and fall-back transitions (e.g., `America/New_York` shifting from EST `-300` min to EDT `-240` min on `2027-03-14`) are computed per-instant so multi-day events spanning DST report exact per-day UTC offsets without shifting stored UTC instants.
4. **Midnight Boundaries:** Events or sessions crossing midnight in the event timezone (e.g., 23:00 → 02:00 local) are accurately represented across both calendar dates.
