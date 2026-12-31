# ADR-009: S3-Compatible 3-Bucket Storage, Quarantine Uploads & Isolated CDN

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-009` |
| **Status** | Accepted (Aligned with `DOC-010` `TDR-08` & §11) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `SUBM-FR-004`, `DOC-FR-003`, `ESIGN-FR-003`, `SEC-06`, `AC-035`, `NEG-032`, `AR-08` |
| **Scope** | File Uploads, Media Assets, Signed Documents, Exports, Malware Defense |

---

## Decision
Store all binary objects in **S3-compatible object storage** (AWS S3 or Cloudflare R2 in cloud; MinIO in local Docker) partitioned across **three isolated buckets** (`uploads-quarantine`, `tenant-assets-private`, `public-media-cdn`) with mandatory **`tenants/{tenant_id}/` prefixing**, **pre-signed direct uploads**, **magic-byte + ClamAV verification**, and downloads served strictly from an **isolated cookie-less domain (`files.<domain>`)**.

## Context
The platform ingests untrusted public form attachments (PDFs, images, resumes, videos), stores sensitive legal/financial artifacts (tax invoices, SHA-256 sealed e-signature contracts, GDPR DSR archives, 100K-row exports), and serves high-traffic event banners and speaker photos. Streaming files through API pods wastes bandwidth/memory, and serving user-uploaded HTML/SVG inline from the main `app.<domain>` origin creates critical stored-XSS risks.

## Alternatives
1. **Store Binary Blobs in PostgreSQL (`BYTEA`)**:
   * *Rejected*: Bloats DB backups/WAL, degrades cache hit ratios, drives huge RDS storage costs.
2. **Proxy All Uploads Through `api-core` Multipart Streams**:
   * *Rejected*: Saturates Node.js memory/sockets during large concurrent form uploads and exhausts API pods.
3. **Single Shared Public/Private Bucket**:
   * *Rejected*: Single IAM misconfiguration could expose private tax invoices or infected malware uploads to the public internet.

## Selected Approach
* **Three Isolated Buckets**:
  1. `uploads-quarantine` (*Private, 7-day auto-expiry lifecycle*): Target for short-lived (`≤5 min`) pre-signed `PUT` URLs enforcing strict `Content-Length-Range` and declared `Content-Type`. Zero public read access.
  2. `tenant-assets-private` (*Private, KMS AES-256, Versioning + Cross-Region Replication + optional WORM Object Lock*): Clean promoted form attachments, generated PDFs/invoices, sealed e-signature vaults + audit certificates, async CSV/XLSX exports, DSR packages. Key format: **`tenants/{tenant_id}/{module}/{year}/{uuid}`**.
  3. `public-media-cdn` (*CDN Origin, immutable content-hash keys*): Approved non-sensitive event cover art, logos, speaker avatars, website media served globally via CDN.
* **Verification Pipeline (`q:rendering`)**:
  1. Client uploads directly to `uploads-quarantine` via pre-signed URL.
  2. Client calls `POST /files/:id/finalize`; backend verifies size/metadata and enqueues scan job.
  3. Worker checks **true magic bytes** (blocks disguised `.exe` renamed `.pdf` — `415 ERR-028`), sanitizes SVGs/strips unsafe EXIF metadata, and scans via **ClamAV / managed AV service**.
  4. `CLEAN` objects copy server-side to `tenant-assets-private` and delete from quarantine; `INFECTED` objects stay blocked (`403` download) and trigger security audit alert.
* **Safe Download Origin**: Private files download exclusively via short-lived (`≤5 min`) signed `GET` URLs on **`files.<domain>`** (zero auth cookies) with mandatory **`Content-Disposition: attachment`** and `X-Content-Type-Options: nosniff`.

## Advantages
* Zero API bandwidth/RAM bottlenecks on large uploads (`50MB–500MB+`).
* Complete isolation between untrusted uploads, sensitive legal docs, and public CDN media.
* Stored-XSS neutralization via isolated cookie-less download domain and `attachment` headers.
* Cloud-agnostic S3 API works identically across AWS S3, Cloudflare R2 (zero egress fees), and local MinIO.

## Disadvantages
* Async AV scan adds slight delay (~0.5–3s) between upload completion and attachment preview readiness (`PENDING_SCAN → CLEAN` UI state).
* Requires S3 CORS configuration and lifecycle policies per environment.

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Orphaned abandoned files waste storage | S3 lifecycle policy auto-purges unfinalized `uploads-quarantine` objects after 7 days; quota counter reconciles active `CLEAN` objects. |
| Cross-tenant signed URL misuse | Signed URLs are strictly single-object, short TTL (`≤5m`), issued only after RBAC + RLS check inside `tenants/{tenant_id}/`. |
| ClamAV signature staleness | Automated container image refresh + `freshclam` daily updates monitored via metrics. |

## Future Migration Considerations
Because all modules interact exclusively via `StoragePort`, shifting between AWS S3, Cloudflare R2 (to eliminate egress charges on viral media), or regional data-residency buckets (EU-central vs US-east per Enterprise tenant) requires only bucket-routing config mapped per `tenant.storage_region`.
