# ADR-011: Automated Multi-Tenant Custom Domain Routing & Managed Edge ACME TLS

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-011` |
| **Status** | Accepted (Aligned with `DOC-010` `TDR-13` & `AR-10`) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `SITE-FR-003`, `BR-030`, `BR-032`, `AC-055`, `NEG-043`, `URR-011` |
| **Scope** | Custom Domains, DNS Verification, TLS 1.3 Certificates, Edge Routing |

---

## Decision
Terminate and automate TLS 1.3 certificates for **10,000+ tenant custom domains** (e.g., `summit.acme.com`) using a **managed Edge Custom Hostnames / On-Demand ACME service** (`Cloudflare for SaaS` primary reference, with Caddy on-demand TLS as portable self-hosted fallback), backed by **mandatory DNS TXT ownership verification**, a **global unique PostgreSQL constraint**, and a **sub-millisecond Redis `dom:{hostname} → tenant_id` routing map**.

## Context
Event organizers, marketing agencies, and enterprises demand white-label branded microsites and embedded registration forms on their own domains (`MG-05`, `SITE-FR-003`). Naive manual cert uploads do not scale past a handful of customers, and raw self-managed Let's Encrypt issuance hits ACME weekly rate limits and creates hijack vulnerabilities if domains are not verified before claiming.

## Alternatives
1. **Manual Customer SSL Certificate Upload**:
   * *Rejected*: High support toil, customer outages on expired certs, private key handling risk.
2. **Self-Managed Cert-Manager / Ingress Controller per Domain (K8s)**:
   * *Rejected for cloud-first launch*: Kubernetes Ingress object bloat past ~2,000 domains, fragile ACME rate-limit debugging, lacks integrated global CDN/WAF/DDoS protection.
3. **Subdomain-Only (`acme.events.ourplatform.com`)**:
   * *Rejected*: Violates mandatory `SITE-FR-003` commercial white-label requirement.

## Selected Approach
1. **Claim & Ownership Proof**:
   * Tenant with custom-domain entitlement (`402 ERR-047` if unentitled) claims `summit.acme.com`.
   * Platform generates random DNS TXT token (`_verify.summit.acme.com`) + CNAME target (`cname.events.<platform>`).
   * Global PostgreSQL `UNIQUE (hostname)` index on verified active domains rejects duplicate claims across tenants immediately (`409 ERR-044`, `BR-030`).
2. **Automated Edge TLS Provisioning**:
   * Verification worker checks TXT + CNAME resolution; upon pass, registers Custom Hostname via provider API (`Cloudflare for SaaS` / Caddy fallback).
   * Automated TLS 1.3 issuance, HTTP→HTTPS redirect, HSTS, WAF, bot protection, and auto-renewal require zero manual intervention.
3. **Fast Request Routing & Fail-Closed Security**:
   * Edge forwards normalized `Host` header + edge verification header to `web-public` / `api-core`.
   * `dom:{hostname}` lookup in Redis (`<1ms`) resolves `{tenantId, siteId, status: PUBLISHED}`. Unverified/unknown/spoofed hosts fail closed with `404` (`NEG-043`)—never leaking drafts or Tenant B assets.
4. **White-Label Branding Gate**:
   * Removal of "Powered by" footer is checked server-side against tenant entitlements (`BR-032`).

## Advantages
* Seamless scaling to 10,000+ custom domains with zero ACME rate-limit friction.
* Built-in global CDN caching (`PERF-01` `TTFB ≤200ms`), DDoS mitigation, and WAF protection in front of every customer event microsite.
* Zero private customer TLS keys managed inside application containers.

## Disadvantages
* Introduces modest per-hostname monthly edge cost beyond free tier (typically ~$0.10/custom hostname/mo on Cloudflare for SaaS).
* Dependent on customer DNS propagation timing (typically minutes to 24h) and external edge API credentials (`URR-011`).

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Subdomain takeover if customer removes DNS record | Background health job re-checks CNAME/TXT periodically and suspends stale hostname bindings after grace window (`alert` sent first). |
| Domain hijack attempt by competing tenant | Strict pre-claim DNS TXT proof + `UNIQUE` DB constraint + audit event on transfer/release. |
| SSL expiring unnoticed | Synthetic monitoring alerts ops & tenant owner if `days_to_expiry < 14`. |

## Future Migration Considerations
Behind `DomainTlsPort`, the platform can swap cleanly between Cloudflare for SaaS, AWS CloudFront + ACM multi-tenant distributions, or self-hosted Caddy on-demand TLS if a future BYOC/air-gapped Enterprise SKU (`OPT-07`) is offered.
