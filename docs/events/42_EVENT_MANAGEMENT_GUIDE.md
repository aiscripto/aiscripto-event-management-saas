# PROMPT 042 — Event Management User & Operations Guide

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management  
**Date:** 2026-12-31

---

## 1. Creating an Event (7-Step Wizard)

1. Navigate to `/workspace` → **Events** → **Create Event** (`/events/new`).
2. **Step 1 — Basic Info:** Enter title, optional custom slug (use **Check Slug** to verify availability), summary, full description (HTML automatically sanitized server-side), and comma-separated tags.
3. **Step 2 — Type & Format:** Select one of 15 event types and choose **In-Person**, **Virtual**, or **Hybrid**.
4. **Step 3 — Date & Timezone:** Set start/end timestamps (stored as UTC `TIMESTAMPTZ(3)`) and a valid IANA timezone (e.g., `America/New_York`, `UTC`).
5. **Step 4 — Location:** Configure physical venue/address/room details (In-Person/Hybrid) and/or virtual platform, join URL, and instructions (Virtual/Hybrid).
6. **Step 5 — Registration:** Choose visibility (`PUBLIC`, `UNLISTED`, `PRIVATE`), initial registration status, capacity, and optional registration open/close windows.
7. **Step 6 — Branding & Media:** Upload PNG/JPEG/WebP cover banner and event logo (validated via magic bytes and stored in tenant-isolated object storage), plus organizer contact info.
8. **Step 7 — Review & Save:** Verify details and click **Save Event Draft**. Progress is preserved automatically per organization in browser `sessionStorage` while navigating between steps.

---

## 2. Managing, Archiving, and Deleting Events

- **Search & Filter (`/events`):** Filter by status, format, search query (title/summary/slug), and toggle **Show Archived**.
- **Editing (`/events/[eventId]`):** Optimistic locking (`lock_version`) protects against overwriting concurrent team edits (`409 Conflict` prompts refresh).
- **Archiving & Restoring:** Archiving transitions an event to `ARCHIVED`, closes registration (`CLOSED`), and records immutable history in `event_status_history`. Archived events can be restored to `DRAFT`.
- **Deletion Policy:** Only `DRAFT` or `ARCHIVED` events can be soft-deleted (`deleted_at = NOW()`). Active/published events must be archived or cancelled first.
