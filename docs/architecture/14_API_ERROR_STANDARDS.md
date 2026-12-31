# PROMPT 014 — API Error Standards and Canonical Error Catalog

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-014-API-ERROR-STANDARDS` |
| **Prompt Number** | `PROMPT 014` *(Companion Deliverable to `14_API_ARCHITECTURE.md`)* |
| **Phase** | Phase 03 — Architecture (Batch 02: Prompts 011–020) |
| **Date** | `2026-12-30` |
| **Standard** | **RFC 9457 / RFC 7807 Problem Details** (`Content-Type: application/problem+json; charset=utf-8`) |
| **Source Alignment** | Canonical `ERR-001`–`ERR-118` mapped 1:1 from [`docs/requirements/07_FUNCTIONAL_REQUIREMENTS.md`](../requirements/07_FUNCTIONAL_REQUIREMENTS.md) |
| **Implementation Status** | **ERROR CONTRACT SPECIFICATION ONLY — Zero code modified** |

---

## 1. Canonical Error Response Envelope (RFC 7807 / RFC 9457)

Every non-2xx HTTP response across `/api/v1/*`, `/public/v1/*`, `/ext/v1/*`, `/hooks/v1/*`, and `/admin/v1/*` returns `Content-Type: application/problem+json; charset=utf-8` with this deterministic schema:

```json
{
  "type": "https://errors.<domain>/ERR-025",
  "title": "Submission Validation Failed",
  "status": 422,
  "errId": "ERR-025",
  "code": "SUBMISSION_VALIDATION_FAILED",
  "detail": "One or more submitted fields failed validation. Please review fieldErrors.",
  "instance": "/public/v1/forms/speaker-cfp-2027/submissions",
  "correlationId": "0194f1a2-8811-7a02-9102-aa99bb88cc77",
  "timestamp": "2026-12-30T23:05:10.000Z",
  "retryable": false,
  "fieldErrors": [
    {
      "field": "answers.email",
      "rule": "EMAIL_INVALID",
      "message": "Enter a valid email address."
    },
    {
      "field": "answers.sessions",
      "rule": "MAX_ITEMS",
      "message": "Select at most 3 preferred sessions.",
      "params": { "max": 3 }
    }
  ]
}
```

### Field Reference
| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| **`type`** | `string` (URI) | Yes | Stable documentation URI resolving to human/developer remediation guidance. |
| **`title`** | `string` | Yes | Short, localized summary matching the error code (does not change per instance). |
| **`status`** | `integer` | Yes | Exact HTTP status code matching the response line. |
| **`errId`** | `string` | Yes | Canonical catalog ID (`ERR-001`–`ERR-118`, or `ERR-000` for scrubbed unknown 500s). |
| **`code`** | `string` | Yes | Stable `UPPER_SNAKE_CASE` machine-readable identifier for SDKs/UI branching. |
| **`detail`** | `string` | Yes | Actionable, safe, PII-free explanation tailored to this request. |
| **`instance`** | `string` | Yes | Request path template or sanitized URI path (never includes query secrets/tokens). |
| **`correlationId`** | `string` | Yes | Matches `X-Correlation-Id` response header for support & trace lookup. |
| **`timestamp`** | `string` | Yes | ISO-8601 UTC timestamp. |
| **`retryable`** | `boolean` | Yes | `true` only when retrying the identical request may succeed (with backoff/idempotency key). |
| **`retryAfterSeconds`** | `integer` | Conditional | Present on `429` and `503` (mirrors `Retry-After` HTTP header). |
| **`fieldErrors`** | `array` | Conditional | Populated for `400` / `422` validation errors (`field` uses dot/bracket path matching JSON body). |
| **`meta`** | `object` | Optional | Safe structured context (e.g., `{ "upgradeUrl": "/billing", "remaining": 0 }`; **never** internal SQL/stack data). |

---

## 2. Error Security, Scrubbing & Anti-Enumeration Rules

1. **Zero Internal Leakage**: Stack traces, SQL queries, Prisma error codes (`P2002` etc.), table/column names, internal hostnames, KMS key ARNs, and raw third-party API secrets **never** appear in `detail`, `title`, or `meta`.
2. **Cross-Tenant Concealment**: Querying a resource ID belonging to another tenant or restricted workspace returns **`404 NOT_FOUND`** (never `403`), preventing UUID probing or existence oracle attacks.
3. **Auth Anti-Enumeration**: Invalid email vs. invalid password both return identical **`401 ERR-001 AUTH_INVALID_CREDENTIALS`** in constant-time-padded latency; forgot-password always returns `202 Accepted`.
4. **Panic / Unhandled Exceptions**: Logged privately with full stack trace to Sentry + Loki keyed by `correlationId`; client receives scrubbed `500 INTERNAL_SERVER_ERROR` with `errId: "ERR-000"` and `correlationId`.
5. **PAN/CVV Rejection**: Raw credit card / CVV keys submitted to any endpoint return `422` with sanitized field notice — **raw values are never echoed or logged**.

---

## 3. Non-REST Transport Error Shapes

### 3.1 Socket.IO Acknowledgement & Error Event
```json
{
  "ok": false,
  "error": {
    "errId": "ERR-006",
    "code": "RBAC_FORBIDDEN",
    "message": "Not authorized to join this channel.",
    "correlationId": "0194f1a2-..."
  }
}
```
Forced disconnects (expired/revoked session, suspended tenant, removed check-in staff) emit `system:disconnect` carrying `{ errId: "ERR-098" | "ERR-008" | "ERR-004", action: "WIPE_LOCAL_AND_REAUTH" | "REAUTH" }` before closing the socket.

### 3.2 HTTP/2 SSE Streaming Error Frame (AI & Log Tails)
If an error occurs **before** headers flush → standard RFC 7807 HTTP response (`402 ERR-055`, `429 ERR-061`).
If an error occurs **mid-stream** → emit terminal SSE error event and finalize partial token billing:
```text
event: error
data: {"errId":"ERR-058","code":"AI_ALL_PROVIDERS_UNAVAILABLE","detail":"AI service temporarily unavailable.","retryable":true,"correlationId":"0194f1a2-..."}
```

---

## 4. Logging & Alerting Severity Matrix

| Category | Example Status / Codes | Log Level | Alerting Behavior |
| :--- | :--- | :---: | :--- |
| **Expected Client Errors** | `400`, `401`, `402`, `403`, `404`, `409`, `410`, `422`, `423` | `info` / `debug` | **No page**; aggregate anomaly metrics only (e.g., spike in `ERR-001` / `ERR-004` triggers security SIEM alert). |
| **Throttling & Backpressure** | `429` (`ERR-029`, `ERR-050`, `ERR-061`, `ERR-094`) | `warn` | Dashboard spike alert if sustained >5% of legitimate tenant traffic. |
| **Security & Integrity Violations** | `ERR-004`, `ERR-007` (spoofed header), `ERR-049` (SSRF), `ERR-057` (injection), `ERR-064` (bad webhook HMAC), `ERR-104` | `warn` + **`security_audit_logs`** | SIEM rule / P1/P2 SecOps alert on repeated pattern or spoofed tenant header. |
| **Upstream Dependency Failures** | `502`, `503`, `504` (`ERR-051`, `ERR-058`, `ERR-063`, `ERR-067`, `ERR-091`) | `error` | Circuit-breaker metric + SLO burn-rate alert (P2). |
| **Critical Platform / Isolation Faults** | **`ERR-011` (`RLS_CONTEXT_NOT_BOUND`)**, **`ERR-068` (`LEDGER_UNBALANCED`)**, **`ERR-106` (`KMS_FAILURE`)**, unhandled `500` | `fatal` / `error` | **Immediate P0 PagerDuty page** + automated canary rollback trigger (`ERR-118`). |

---

## 5. Complete Canonical Error Catalog (`ERR-001` – `ERR-118`)

> All codes match `docs/requirements/07_FUNCTIONAL_REQUIREMENTS.md` verbatim. `Retryable? = Yes` indicates safe retry with exponential backoff (and `Idempotency-Key` for mutations).

### Auth & Tenancy (`ERR-001` – `ERR-016`)
| `errId` | HTTP | Code | Retryable | Domain / Meaning |
| :--- | :---: | :--- | :---: | :--- |
| `ERR-001` | `401` | `AUTH_INVALID_CREDENTIALS` | No | Invalid email/password (generic anti-enumeration message). |
| `ERR-002` | `423` | `AUTH_ACCOUNT_LOCKED` | No | Account locked after 5 failed logins / 15 min window. |
| `ERR-003` | `403` | `AUTH_MFA_REQUIRED` | No | Valid password; complete TOTP/WebAuthn MFA challenge. |
| `ERR-004` | `401` | `AUTH_TOKEN_REUSE_DETECTED` | No | Rotated refresh token reused outside 5s grace; family revoked. |
| `ERR-005` | `403` | `AUTH_SSO_REQUIRED` | No | Domain enforces Enterprise SAML/OIDC SSO login. |
| `ERR-006` | `403` | `RBAC_FORBIDDEN` | No | Authenticated actor lacks required `<domain>:<resource>:<action>` permission. |
| `ERR-007` | `403` | `TENANT_CONTEXT_MISSING` | No | Missing or spoofed/mismatched tenant context rejected & audited. |
| `ERR-008` | `403` | `TENANT_SUSPENDED` | No | Tenant suspended; mutations blocked. |
| `ERR-009` | `409` | `TENANT_SLUG_TAKEN` | No | Requested tenant slug already exists. |
| `ERR-010` | `402` | `QUOTA_HARD_LIMIT_EXCEEDED` | No | Hard plan quota ceiling hit (upgrade required). |
| `ERR-011` | `500` | `RLS_CONTEXT_NOT_BOUND` | No | **P0 Guard**: DB transaction attempted without `SET LOCAL` tenant context. |
| `ERR-012` | `409` | `LAST_OWNER_CANNOT_BE_REMOVED` | No | Org must retain at least 1 active Owner. |
| `ERR-013` | `403` | `PRIVILEGE_ESCALATION_DENIED` | No | Caller tried granting permissions exceeding own ceiling (`BR-009`). |
| `ERR-014` | `410` | `INVITATION_EXPIRED_OR_REVOKED` | No | Team invite token expired (>7d) or revoked. |
| `ERR-015` | `409` | `SEAT_QUOTA_EXCEEDED` | No | Org seat allocation exhausted. |
| `ERR-016` | `400` | `HIERARCHY_CYCLE_DETECTED` | No | Department reparenting creates a cycle or exceeds depth 3. |

### Events, Forms, Submissions & Surveys (`ERR-017` – `ERR-033`)
| `errId` | HTTP | Code | Retryable | Domain / Meaning |
| :--- | :---: | :--- | :---: | :--- |
| `ERR-017` | `400` | `EVENT_INVALID_DATE_RANGE` | No | `endsAt` must be strictly after `startsAt`. |
| `ERR-018` | `422` | `EVENT_PUBLISH_PRECONDITION_FAILED` | No | Publish checklist incomplete (missing dates/venue/form/tickets). |
| `ERR-019` | `409` | `EVENT_CANNOT_DELETE_WITH_ORDERS` | No | Archive instead of deleting event with paid orders (`BR-012`). |
| `ERR-020` | `409` | `EVENT_SLUG_CONFLICT` | No | Event slug already used in workspace. |
| `ERR-021` | `422` | `FORM_CIRCULAR_DEPENDENCY` | No | Kahn DAG detected cycle in conditional logic/formulas. |
| `ERR-022` | `409` | `FORM_OPTIMISTIC_LOCK_CONFLICT` | No | Stale `If-Match` ETag; reload latest draft before saving. |
| `ERR-023` | `422` | `FORM_INVALID_FORMULA_SYNTAX` | No | Disallowed token or syntax error in non-`eval` formula AST. |
| `ERR-024` | `422` | `FORM_DUPLICATE_FIELD_KEY` | No | Two fields share identical `fieldKey`. |
| `ERR-025` | `422` | `SUBMISSION_VALIDATION_FAILED` | No | Zod/AST validation failure (includes `fieldErrors` map). |
| `ERR-026` | `410` | `FORM_CLOSED_OR_LIMIT_REACHED` | No | Past close date or hard submission limit hit. |
| `ERR-027` | `409` | `SUBMISSION_DUPLICATE_DETECTED` | No | Duplicate submission rejected by unique/idempotency rule. |
| `ERR-028` | `415` | `FILE_TYPE_OR_SIZE_REJECTED` | No | Upload rejected by MIME, magic-byte, size, or ClamAV scan. |
| `ERR-029` | `429` | `SUBMISSION_RATE_LIMITED` | **Yes** | Public form submission burst rate limit hit (`Retry-After`). |
| `ERR-030` | `409` | `POLL_ALREADY_VOTED` | No | Duplicate vote on single-vote live poll. |
| `ERR-031` | `410` | `POLL_CLOSED` | No | Live poll no longer accepting votes. |
| `ERR-032` | `403` | `QUIZ_MAX_ATTEMPTS_EXCEEDED` | No | Respondent exhausted permitted quiz attempts. |
| `ERR-033` | `410` | `QUIZ_TIMER_EXPIRED` | No | Server-authoritative quiz attempt deadline passed. |

### Ticketing, Check-In & Event Websites (`ERR-034` – `ERR-047`)
| `errId` | HTTP | Code | Retryable | Domain / Meaning |
| :--- | :---: | :--- | :---: | :--- |
| `ERR-034` | `409` | `TICKET_INVENTORY_EXHAUSTED` | No | Remaining ticket capacity insufficient (`0` oversell). |
| `ERR-035` | `410` | `CHECKOUT_HOLD_EXPIRED` | No | 15m inventory reservation hold expired; re-reserve. |
| `ERR-036` | `422` | `PROMO_CODE_INVALID_OR_EXHAUSTED` | No | Promo inactive, ineligible, expired, or max uses reached. |
| `ERR-037` | `409` | `TICKET_ALREADY_CHECKED_IN_CANNOT_TRANSFER` | No | Checked-in ticket cannot be transferred. |
| `ERR-038` | `422` | `CANCELLATION_WINDOW_CLOSED` | No | Past organizer's allowed self-serve cancellation window. |
| `ERR-039` | `400` | `QR_SIGNATURE_INVALID` | No | Tampered, malformed, or wrong-event QR payload. |
| `ERR-040` | `409` | `TICKET_ALREADY_CHECKED_IN` | No | Single-entry ticket already scanned in. |
| `ERR-041` | `403` | `TICKET_REVOKED_OR_TRANSFERRED` | No | Ticket cancelled, refunded, or old `token_version`. |
| `ERR-042` | `403` | `SESSION_ACCESS_DENIED` | No | Ticket tier lacks entitlement for breakout session. |
| `ERR-043` | `409` | `SESSION_CAPACITY_FULL` | No | Session room capacity reached. |
| `ERR-044` | `409` | `CUSTOM_DOMAIN_ALREADY_CLAIMED` | No | Hostname already verified by another tenant. |
| `ERR-045` | `422` | `DNS_VERIFICATION_PENDING_OR_FAILED` | **Yes** | DNS TXT/CNAME record not yet propagated or invalid. |
| `ERR-046` | `422` | `SITE_UNSAFE_HTML_REJECTED` | No | Disallowed script/event-handler markup blocked. |
| `ERR-047` | `402` | `CUSTOM_DOMAIN_ENTITLEMENT_REQUIRED` | No | Plan does not include custom domains. |

### Workflows, Approvals & AI (`ERR-048` – `ERR-063`)
| `errId` | HTTP | Code | Retryable | Domain / Meaning |
| :--- | :---: | :--- | :---: | :--- |
| `ERR-048` | `422` | `WORKFLOW_CYCLE_DETECTED` | No | Workflow DAG contains circular edge. |
| `ERR-049` | `422` | `WORKFLOW_SSRF_URL_BLOCKED` | No | Egress guard blocked private/loopback/metadata IP (`NEG-047`). |
| `ERR-050` | `429` | `WORKFLOW_DEPTH_OR_QUOTA_EXCEEDED` | No | Infinite-loop breaker (`hopDepth > 5`) or monthly run cap. |
| `ERR-051` | `502` | `WORKFLOW_ACTION_EXTERNAL_FAILURE` | **Yes** | External HTTP/connector step failed (routed to retry/DLQ). |
| `ERR-052` | `403` | `APPROVAL_NOT_ASSIGNED_OR_SELF_BLOCKED` | No | Caller not assigned approver or blocked by `blockSelfApproval`. |
| `ERR-053` | `409` | `APPROVAL_ALREADY_RESOLVED` | No | Quorum already finalized by another approver. |
| `ERR-054` | `422` | `APPROVAL_COMMENT_REQUIRED` | No | Reject/request-changes requires written rationale. |
| `ERR-055` | `402` | `AI_BUDGET_OR_TOKEN_QUOTA_EXCEEDED` | No | Monthly tenant AI USD/token cap reached (FAQ fallback active). |
| `ERR-056` | `403` | `AI_ASSISTANT_DISABLED_BY_POLICY` | No | Workspace/tenant policy disabled this AI assistant. |
| `ERR-057` | `422` | `AI_GUARDRAIL_VIOLATION_BLOCKED` | No | Prompt injection, unsafe content, or banned PII pattern blocked. |
| `ERR-058` | `503` | `AI_ALL_PROVIDERS_UNAVAILABLE` | **Yes** | Primary and all failover LLM providers unavailable. |
| `ERR-059` | `422` | `AI_STRUCTURED_OUTPUT_VALIDATION_FAILED` | **Yes** | LLM output failed Zod schema validation after auto-retry. |
| `ERR-060` | `422` | `INSUFFICIENT_ANALYTICS_DATA_FOR_OPTIMIZATION` | No | Minimum `≥30` form starts required for optimizer insights. |
| `ERR-061` | `429` | `CHAT_RATE_LIMITED` | **Yes** | Public attendee AI chat limit (`20 msgs/min`) hit. |
| `ERR-062` | `403` | `ANALYTICS_SCOPE_DENIED` | No | Caller lacks workspace analytics/PII permission scope. |
| `ERR-063` | `504` | `ANALYTICS_QUERY_TIMEOUT` | **Yes** | Read Replica query exceeded 15s (suggest async export). |

### Payments, Ledger, Docs, E-Sign & CRM (`ERR-064` – `ERR-080`)
| `errId` | HTTP | Code | Retryable | Domain / Meaning |
| :--- | :---: | :--- | :---: | :--- |
| `ERR-064` | `400` | `PAYMENT_WEBHOOK_SIGNATURE_INVALID` | No | Raw-body HMAC signature verification failed. |
| `ERR-065` | `402` | `PAYMENT_DECLINED_BY_GATEWAY` | No | Customer card/payment method declined (hold preserved). |
| `ERR-066` | `409` | `REFUND_EXCEEDS_CAPTURED_AMOUNT` | No | Requested refund exceeds remaining refundable balance. |
| `ERR-067` | `502` | `PAYMENT_PROVIDER_UNAVAILABLE` | **Yes** | Payment processor unreachable or timed out. |
| `ERR-068` | `500` | `LEDGER_UNBALANCED_JOURNAL_REJECTED` | No | **P0 Guard**: `SUM(debit) != SUM(credit)` rejected atomically. |
| `ERR-069` | `409` | `INVOICE_IMMUTABLE_USE_CREDIT_NOTE` | No | Issued invoice cannot be mutated; issue Credit Note instead. |
| `ERR-070` | `422` | `TAX_CONFIGURATION_INVALID` | No | Tax bps outside `0–5000` or invalid jurisdiction rule. |
| `ERR-071` | `422` | `DOC_MISSING_REQUIRED_MERGE_FIELD` | No | Template references undefined/missing required merge token. |
| `ERR-072` | `504` | `DOC_RENDER_TIMEOUT` | **Yes** | Sandboxed Chromium PDF render timed out. |
| `ERR-073` | `422` | `DOC_UNSAFE_ASSET_URL_BLOCKED` | No | Document image/asset URL blocked by SSRF policy. |
| `ERR-074` | `410` | `ESIGN_ENVELOPE_EXPIRED_OR_VOIDED` | No | E-sign envelope expired, completed, or voided. |
| `ERR-075` | `422` | `ESIGN_CONSENT_REQUIRED` | No | Explicit ESIGN/electronic consent checkbox unchecked. |
| `ERR-076` | `422` | `ESIGN_REQUIRED_FIELDS_INCOMPLETE` | No | Signer left mandatory signature/date/initial fields empty. |
| `ERR-077` | `403` | `ESIGN_SIGNER_TURN_NOT_ACTIVE` | No | Sequential signing order awaits prior signer. |
| `ERR-078` | `409` | `CONTACT_EMAIL_DUPLICATE` | No | CRM contact with normalized email already exists. |
| `ERR-079` | `422` | `CRM_INVALID_SEGMENT_OPERATOR` | No | Unsupported operator or segment nesting `> 5`. |
| `ERR-080` | `422` | `CSV_IMPORT_SCHEMA_ERROR` | No | Missing required columns or invalid CSV encoding. |

### Communications, Integrations, Webhooks & Analytics (`ERR-081` – `ERR-095`)
| `errId` | HTTP | Code | Retryable | Domain / Meaning |
| :--- | :---: | :--- | :---: | :--- |
| `ERR-081` | `422` | `EMAIL_SENDER_DOMAIN_UNVERIFIED` | No | DKIM/SPF/DMARC verification required before sending. |
| `ERR-082` | `403` | `EMAIL_MARKETING_PAUSED_REPUTATION_THRESHOLD` | No | Marketing paused (`>5%` bounce / `>0.1%` complaint); transactional unaffected. |
| `ERR-083` | `422` | `EMAIL_UNSUBSCRIBE_TOKEN_MISSING` | No | Marketing email lacks RFC 8058 one-click unsubscribe header/link. |
| `ERR-084` | `402` | `EMAIL_MONTHLY_QUOTA_EXCEEDED` | No | Monthly email send allowance exhausted. |
| `ERR-085` | `403` | `RECIPIENT_OPTED_OUT_CHANNEL` | No | Contact unsubscribed/STOPped on target channel. |
| `ERR-086` | `402` | `MESSAGING_CREDITS_EXHAUSTED` | No | Tenant SMS/WhatsApp credit balance insufficient. |
| `ERR-087` | `422` | `WHATSAPP_TEMPLATE_NOT_APPROVED` | No | Outside 24h window requires Meta-approved template. |
| `ERR-088` | `422` | `INVALID_E164_PHONE` | No | Phone number not valid E.164 format. |
| `ERR-089` | `400` | `OAUTH_STATE_INVALID_OR_EXPIRED` | No | CSRF `state` mismatch or expired PKCE transaction. |
| `ERR-090` | `401` | `CONNECTOR_REAUTH_REQUIRED` | No | External OAuth token revoked (`NEEDS_REAUTH`). |
| `ERR-091` | `502` | `EXTERNAL_CONNECTOR_RATE_LIMITED` | **Yes** | Third-party SaaS returned `429 Retry-After`. |
| `ERR-092` | `401` | `API_KEY_INVALID_EXPIRED_OR_REVOKED` | No | Missing, unknown, expired, or revoked API key. |
| `ERR-093` | `403` | `API_KEY_IP_NOT_ALLOWED` | No | Caller source IP not inside API key CIDR allowlist. |
| `ERR-094` | `429` | `API_RATE_LIMIT_EXCEEDED` | **Yes** | Sliding-window rate limit hit (`Retry-After` attached). |
| `ERR-095` | `422` | `REPORT_INVALID_DIMENSION_COMBINATION` | No | Disallowed join/dimension combination in semantic report. |

### Mobile, Billing, Security, Privacy, Dev Platform, Admin & Ops (`ERR-096` – `ERR-118`)
| `errId` | HTTP | Code | Retryable | Domain / Meaning |
| :--- | :---: | :--- | :---: | :--- |
| `ERR-096` | `410` | `PUSH_SUBSCRIPTION_EXPIRED` | No | Stale VAPID endpoint auto-pruned cleanly. |
| `ERR-097` | `503` | `OFFLINE_MUTATION_QUEUED_OR_UNAVAILABLE` | **Yes** | Action requires live connection (payment/transfer). |
| `ERR-098` | `403` | `STAFF_EVENT_ASSIGNMENT_REVOKED` | No | Remote revoke — Check-In PWA must wipe IndexedDB immediately. |
| `ERR-099` | `409` | `SYNC_CONFLICT_DUPLICATE_SCAN` | No | Multi-gate offline duplicate reconciled & flagged to supervisor. |
| `ERR-100` | `422` | `DEVICE_CLOCK_SKEW_EXCESSIVE` | No | Check-in device clock drifted `> 300s` from server UTC. |
| `ERR-101` | `402` | `SUBSCRIPTION_PAYMENT_FAILED` | No | SaaS renewal failed; enters `PAST_DUE_GRACE` (live events online). |
| `ERR-102` | `409` | `DOWNGRADE_EXCEEDS_TARGET_LIMITS` | No | Active seats/domains/resources exceed downgrade tier cap. |
| `ERR-103` | `403` | `BILLING_PORTAL_ACCESS_DENIED` | No | Caller lacks Owner/Finance Admin billing role. |
| `ERR-104` | `403` | `AUDIT_LOG_IMMUTABLE` | No | `UPDATE`/`DELETE` forbidden on append-only audit logs. |
| `ERR-105` | `409` | `RECORD_UNDER_LEGAL_HOLD` | No | Deletion/erasure blocked by active Legal Hold. |
| `ERR-106` | `500` | `KMS_DECRYPTION_FAILURE` | No | **P0 Guard**: KMS envelope decrypt failed; alerts ops. |
| `ERR-107` | `403` | `DSR_IDENTITY_VERIFICATION_FAILED` | No | Privacy request OTP/verification failed. |
| `ERR-108` | `410` | `DSR_EXPORT_EXPIRED` | No | 7-day DSR export link expired. |
| `ERR-109` | `409` | `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH` | No | Reused `Idempotency-Key` with different request body SHA-256. |
| `ERR-110` | `400` | `API_VERSION_DEPRECATED` | No | Requested API version reached sunset date. |
| `ERR-111` | `403` | `SUPER_ADMIN_MFA_OR_IP_REQUIRED` | No | Admin API requires hardware WebAuthn MFA / VPN allowlist. |
| `ERR-112` | `422` | `IMPERSONATION_REASON_REQUIRED` | No | Support ticket reference (`≥15` chars) + reason mandatory. |
| `ERR-113` | `451` | `RESOURCE_SUSPENDED_POLICY_VIOLATION` | No | Resource/site taken down for phishing/abuse policy violation. |
| `ERR-114` | `503` | `SERVICE_OVERLOADED_RETRY_AFTER` | **Yes** | Load shedding active; retry after `Retry-After`. |
| `ERR-115` | `—` | `CACHE_MISS_FALLBACK` | — | Internal telemetry only — transparently falls back to PG (never HTTP error). |
| `ERR-116` | `—` | `CI_GATE_BLOCKED` | — | Internal CI/QA gate (leak, oversell, unbalanced ledger, SLO regression). |
| `ERR-117` | `—` | `MIGRATION_RLS_LINTER_FAILED` | — | Internal deploy gate halting migration lacking `FORCE RLS`. |
| `ERR-118` | `—` | `CANARY_SLO_BREACH` | — | Internal deploy gate triggering automated canary rollback. |

*(Note: `ERR-115`–`ERR-118` are internal operational/CI event identifiers preserved from `DOC-007` so numbering stays 100% contiguous with zero re-indexing across the 168-prompt roadmap.)*
