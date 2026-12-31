# ADR-013: Isolated Headless Chromium PDF/Badge Worker Pool & Streaming Exports

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-013` |
| **Status** | Accepted (Aligned with `DOC-010` `TDR-09` & `AR-11`) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `DOC-FR-002`, `ATTEND-FR-005`, `SUBM-FR-005`, `ANALYTICS-FR-003`, `PERF-08`, `NEG-047` |
| **Scope** | PDF Generation, Event Badges, Tax Invoices, Bulk CSV/XLSX Exports |

---

## Decision
Run **all dynamic HTML/CSS → PDF & Event Badge rendering** inside a **dedicated, memory-capped, network-egress-restricted `worker-rendering` pool** (using Headless Chromium / Playwright, plus lightweight PDFKit for simple high-volume receipts), and stream **all large exports (>10,000 rows)** asynchronously from **PostgreSQL Read Replicas** directly to S3 inside `worker-batch`. Never render PDFs or build large exports inside `api-core`.

## Context
The platform produces rich visual documents matching exact user-designed templates: custom branded event badges (300 DPI mm/inch presets with Unicode names & scannable QR codes), contracts/waivers for e-signatures, tax invoices/receipts, executive analytics PDFs, and 100K+ row CSV/XLSX submission exports. Running Headless Chromium inside `api-core` quickly triggers OOM crashes, event-loop starvation, and catastrophic SSRF exposure if malicious template HTML loads internal cloud URLs (`http://169.254.169.254`).

## Alternatives
1. **External Paid PDF SaaS API (DocRaptor / Puppeteer Cloud)**:
   * *Rejected as primary*: High per-document variable fees destroy margins on free/starter tiers and high-volume badge batches (e.g., 20,000 attendee badges), plus external PII transfer compliance review.
2. **Synchronous PDF Generation Inside HTTP `api-core` Handler**:
   * *Rejected*: Violates `AR-11` — blocks Node.js worker threads, causes frequent HTTP 504 timeouts and pod OOM kills under concurrent requests.
3. **Pure Low-Level PDF Library Only (PDFKit/pdf-lib for everything)**:
   * *Rejected for visual templates*: Cannot cleanly replicate modern HTML/CSS Flexbox/Grid, RTL/Unicode typography, and custom web fonts designed in the visual Document/Badge Template Builder (`P106`). *(Used selectively for ultra-fast deterministic receipts).*

## Selected Approach
* **Dual Rendering Engine inside `worker-rendering`**:
  * **High-Volume Simple Receipts/Tickets**: Lightweight in-memory `PDFKit` + vector QR generator (~15–40ms, <20MB RAM).
  * **Rich Visual Templates (Badges, Contracts, Waivers, Branded Invoices, Executive Reports)**: Pooled **Headless Chromium (Playwright)** contexts recycled every `N` renders to prevent memory leaks.
* **Strict Sandboxing & SSRF Defense (`NEG-047`)**:
  * Container runs with **no access to cloud metadata endpoints (`169.254.169.254`)**, blocks private RFC1918 egress via network policy + Playwright request interception (`page.route`), disables arbitrary JavaScript execution in untrusted HTML templates, and strips unsafe tags via DOMPurify before rendering.
  * Assets (logos, fonts) fetched strictly from allowlisted platform CDN/signed asset URLs or inlined safely as bounded data URIs.
* **Streaming Async Exports (`worker-batch`)**:
  * Exports >10,000 rows stream via cursor pagination from **PostgreSQL Read Replicas** through streaming CSV/XLSX writers directly into `tenant-assets-private` S3 (`tenants/{tenant_id}/exports/...`).
  * Enforce caller's exact RBAC PII-masking rule (`pii:read_unmasked`, `NEG-033`) inside the export job snapshot!
  * Upon completion, notify user via email/in-app push with short-lived signed `files.<domain>` download URL (auto-expires after 24–72h).

## Advantages
* Pixel-accurate fidelity matching live Document & Badge Studio previews including international Unicode/CJK/RTL fonts.
* Zero per-PDF external SaaS vendor charges.
* Complete CPU/RAM crash isolation protecting live API and checkout availability.
* Hardened SSRF & XSS sandbox neutralizing malicious user-authored HTML templates.

## Disadvantages
* Larger container image size (~400–600MB) and higher per-pod RAM footprint (1–2GB per Chromium worker pod) for `worker-rendering`.
* Slight async UX latency (1–5s) for first badge/contract generation (masked cleanly with progress states & instant email/download notification).

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Chromium zombie processes or gradual memory leak | Hard `page.close()` + context recycling every 50 renders + Kubernetes memory limits + liveness restart probes. |
| Malicious HTML/CSS bomb (infinite table/image loop) | Hard `15s` render timeout, max PDF page cap, image pixel dimension ceiling, disabled JS. |
| Mass batch badge export starves single attendee receipt | Simple ticket receipts execute on `q:critical` (PDFKit); heavy visual batch jobs run on `q:rendering` / `q:batch` with per-tenant concurrency caps. |

## Future Migration Considerations
If extreme burst PDF rendering demand spikes (e.g., 50,000 simultaneous conference badge PDFs on opening morning), `worker-rendering` scales horizontally on KEDA queue depth or delegates seamlessly behind `PdfRendererPort` to a serverless container burst pool (e.g., AWS Lambda Chromium / Cloud Run Jobs).
