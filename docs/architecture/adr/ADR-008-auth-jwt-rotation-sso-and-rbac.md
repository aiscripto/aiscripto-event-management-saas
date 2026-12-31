# ADR-008: Rotating JWT/Cookie Auth, MFA, SAML/OIDC SSO & Default-Deny RBAC + ACL

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-008` |
| **Status** | Accepted (Aligned with `DOC-007` Domains A & C, `DOC-010` §5) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `AUTH-FR-001..007`, `ORG-FR-004..005`, `BR-001..004`, `AC-001..006`, `NEG-001..009`, `NEG-018..019` |
| **Scope** | Identity, Sessions, Federation, API Keys, Authorization Engine |

---

## Decision
Use **short-lived stateless RS256/EdDSA JWT access tokens (`≤15 min`)** paired with **rotating `HttpOnly; Secure; SameSite=Lax` refresh tokens** stored strictly as SHA-256 hashes in PostgreSQL with **token-family replay detection**, enterprise **MFA (TOTP + WebAuthn) & SAML 2.0 / OIDC SSO**, and a **default-deny RBAC + Custom Role + Resource-Level ACL engine**.

## Context
The platform serves five actor types with sharply different security envelopes: public attendees, verified organizers across multiple orgs/workspaces, external single-resource collaborators, offline venue check-in devices, developer integrations, and privileged SaaS Super Admins. Long-lived JWTs cannot be revoked cleanly; browser `localStorage` tokens risk XSS theft; simplistic role checks (`admin`/`user`) cannot model enterprise Org → Department → Workspace hierarchies or single-event collaborator sharing.

## Alternatives
1. **Stateful Server-Side Session Cookies Only (No JWT)**:
   * *Rejected as sole auth*: Adds DB/Redis hop on every public/WS/microservice boundary and complicates external mobile PWA / SDK bearer auth. *(Refresh token family still gives full instant revocability).*
2. **Long-Lived JWTs in `localStorage` (No Rotation)**:
   * *Rejected*: Vulnerable to XSS exfiltration and impossible to revoke immediately on compromised account, password reset, or employee offboarding.
3. **Outsourced External Auth SaaS (Auth0 / Clerk) Exclusively**:
   * *Rejected as hard dependency*: High MAU pricing explodes with B2B2C attendee volume (hundreds of thousands of attendees/mo), weaker coupling with PostgreSQL RLS/Org/Department hierarchies and custom resource ACLs.

## Selected Approach
* **Credential Storage**: Argon2id hashing (`m=64MiB, t=3, p=1` tuned baseline); mandatory email verification (`24h` hashed single-use token); breached-password screening (`VAL-002`).
* **Token Lifecycle**:
  * Access JWT (`≤15 min`, signed `EdDSA`/`RS256` with rotating JWKS keys): carries `sub`, `jti`, `active_tenant_id`, `session_id`, `amr` (MFA claim), `token_type`.
  * Refresh Token: opaque 256-bit random string in `HttpOnly; Secure; SameSite=Lax` cookie; SHA-256 hash stored in `auth_sessions` with `family_id`. Rotated on every refresh; replay outside a `5s` multi-tab grace window immediately revokes the entire `family_id` (`401 ERR-004`).
* **MFA & Passkeys**: RFC 6238 TOTP (KMS envelope-encrypted secret), WebAuthn/FIDO2 passkeys, 10 hashed single-use backup codes. Mandatory for all Super Admins (`BR-004`) and configurable per Enterprise Org.
* **Federation (OAuth2/OIDC/SAML 2.0)**: Google OAuth2 (PKCE + CSRF `state`, verified email required before linking) and Enterprise SAML 2.0 / OIDC SSO (`@node-saml/node-saml`, `openid-client`) with DNS TXT domain verification, dual X.509 cert rollover, JIT provisioning, and group-to-role mapping.
* **Non-Human & Device Auth**: Prefix-routed scoped API keys (`sk_live_*` / `sk_test_*`, SHA-256 hashed in PG) and event-pinned Staff Check-In PWA tokens.
* **Default-Deny RBAC + Resource ACL**:
  * Canonical permissions: `<domain>:<resource>:<action>` (e.g., `ticket:catalog:manage`, `pii:read_unmasked`).
  * Evaluation order: `Platform Admin (explicit audited bypass)` → `System/Custom Role Union` → `Workspace Scope` → `Time-Bounded resource_acls` → `Default DENY`.
  * Anti-escalation invariant (`BR-009`): Custom role creators cannot grant permissions they do not possess (`403 ERR-013`).
  * Permission sets cached in Redis (`t:{tenantId}:rbac:{userId}`) and explicitly invalidated (`≤1s` convergence) via Pub/Sub on role/ACL mutation.

## Advantages
* Full instant revocation of compromised sessions and stolen refresh tokens while keeping API verification fast.
* Zero external per-MAU attendee auth tax at high event scale.
* Native compatibility with Org → Department → Workspace hierarchies, external collaborators, and Enterprise IT security reviews.
* Clean protection against XSS token theft and CSRF (`SameSite=Lax` + Origin check).

## Disadvantages
* Higher engineering responsibility for password hashing, WebAuthn, SAML XML signature verification, and token rotation than turnkey auth SaaS.
* Requires careful clock-skew handling (±1 TOTP step, SAML `NotBefore`/`NotOnOrAfter`).

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Concurrent multi-tab refresh triggers false replay lockout | Implement `5s` idempotent grace window returning cached rotated pair strictly for matching parent token hash (`DOC-007` Edge Case). |
| Account takeover via unverified social login merge | Require ownership proof before linking Google/OAuth identity to an unverified local password account (`EC-004`). |
| SAML XML Signature Wrapping (XSW) | Use battle-tested `@node-saml/node-saml` with strict schema verification, disabled external entities (XXE), and mandatory pen-test (`P139`). |

## Future Migration Considerations
JWKS signing and standard OIDC claim structures allow cleanly exposing our own **OAuth 2.0 Authorization Server** for third-party Marketplace Apps (`P117`, `P141`) or federating seamlessly with future SCIM 2.0 automated user provisioning/deprovisioning directory syncs.
