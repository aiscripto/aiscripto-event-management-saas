# PROMPT 045 — Reusable Speaker Management

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management  
**Migration:** `20261231001500_event_tracks_speakers_and_agenda`  
**Date:** 2026-12-31

---

## 1. Organization-Scoped Reusable Speaker Profiles (`speaker_profiles`)

- **Why Reusable:** Organizations frequently invite recurring keynote speakers, executives, and trainers across multiple events. `speaker_profiles` stores canonical organization-level profiles under `FORCE RLS` (`full_name`, `title`, `organization`, `bio`, `website_url`, `photo_file_id`, `social_links_jsonb`, `expertise_tags`, `private_email`, `private_notes`, `status`).
- **Event Association (`event_speakers`):** Links an event to a `speaker_profile_id` via composite FK `(tenant_id, speaker_profile_id) -> speaker_profiles(tenant_id, id)` with partial unique index `uq_event_speakers_event_profile` (preventing duplicate reuse on the same event with `409 Conflict`, while allowing seamless reuse across different events in the same organization). Also supports inline event-only speakers.
- **Private Data Protection:** `private_email` and `private_notes` are strictly withheld from `PublicSpeakerProjection` and public agenda endpoints.
- **Session Speaker Assignment (`event_session_speakers`):** Assigns ordered speakers with roles (`KEYNOTE`, `SPEAKER`, `MODERATOR`, `PANELIST`, `HOST`) while enforcing that every `speakerId` belongs to `(tenant_id, event_id)` (`404` on cross-event or cross-tenant speaker UUIDs).
