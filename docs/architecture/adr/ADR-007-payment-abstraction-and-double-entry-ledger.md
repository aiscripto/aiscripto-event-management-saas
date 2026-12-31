# ADR-007: Pluggable Payment Abstraction, Idempotent Webhooks & Double-Entry Ledger

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-007` |
| **Status** | Accepted (Aligned with `DOC-010` §9 & `DOC-007` Domains S/T/AE) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `R-04`, `SEC-07`, `CON-04`, `PAYMENT-FR-001..004`, `LEDGER-FR-001..004`, `NEG-054..058` |
| **Scope** | Payment Processing, Webhook Safety, Tax/Invoicing, Double-Entry Accounting, SaaS Billing |

---

## Decision
Implement a **pluggable `PaymentProviderPort` abstraction** with **Stripe / Stripe Connect** as primary adapter (extensible to PayPal/Adyen), **zero raw cardholder data (PCI SAQ-A)**, **cryptographically verified idempotent webhook processing**, and an **immutable, append-only double-entry financial ledger** using strictly integer minor units (`BIGINT` cents + ISO-4217 currency).

## Context
The platform processes two distinct money flows:
1. **Tenant Commerce (`Ph 20`)**: Ticket sales, paid form submissions, and order refunds flowing to event organizers (with **0% platform ticket surcharge on paid SaaS plans**, `CON-04`).
2. **SaaS Subscription Billing (`Ph 26`)**: Tenant subscription fees, seat changes, prorations, and metered overages paid to the platform operator.

Naive single-column balance updates or trusting client-supplied checkout totals causes oversells, double charges, silent reconciliation drift, and massive PCI-DSS audit scope.

## Alternatives
1. **Direct Stripe SDK Calls Inside Ticketing/Checkout**:
   * *Rejected*: Tightly couples domain logic to one gateway; blocks regional/PayPal support (`PAYMENT-FR-001`) and complicates testing.
2. **Single-Entry `orders.paid_amount` Only (No Double-Entry Ledger)**:
   * *Rejected*: Cannot accurately reconcile partial refunds, chargebacks, gateway fees, tax liabilities, platform fees, and delayed payouts (`MG-09`, `LEDGER-FR-002`).
3. **Self-Hosted Card Tokenization Vault**:
   * *Rejected*: Triggers full PCI-DSS Level 1 audit burden with zero product advantage.

## Selected Approach
* **Zero Raw PAN/CVV (`SEC-07`)**: Checkout uses provider-hosted Elements/iframes exclusively. Global API middleware rejects and scrubs any request payload matching PAN/CVV patterns (`NEG-054`).
* **Server-Authoritative Checkout & Atomic Holds**: Prices, promo codes, discounts, and tax (`TaxProviderPort`: Stripe Tax / Avalara) are always computed server-side in integer minor units. Zero floating-point math allowed (`@repo/pricing-math`).
* **Merchant Flow Separation**: Tenant ticket revenues route via **Stripe Connect** (or tenant-connected keys); SaaS billing charges route to the platform's own merchant account.
* **Webhook Safety Pipeline (`/hooks/v1/:provider`)**:
  1. Preserve raw byte body for HMAC-SHA256 / provider signature & timestamp replay verification (`401 ERR-064` on mismatch).
  2. Atomically insert `payment_webhook_events` with `UNIQUE (provider, provider_event_id)` — duplicate replays immediately return `200 OK` without reprocessing.
  3. Queue durable processing on `q:critical` within `≤500ms` so providers never time out.
* **Double-Entry Financial Ledger (`modules/ledger`)**:
  * Every financial event (capture, tax liability, processor fee, refund, payout, chargeback, adjustment) writes balanced `journal_lines` enforcing **`SUM(debit_minor) == SUM(credit_minor)`** per currency inside a single ACID transaction (`422 ERR-068` on imbalance).
  * Posted entries and issued sequential gapless invoices are strictly **append-only** (DB trigger blocks `UPDATE`/`DELETE`, `NEG-058`). Corrections write explicit reversal journals.
  * Nightly reconciliation worker diffs provider settlement CSV/API reports against ledger totals and alerts ops on discrepancies.

## Advantages
* Minimal PCI-DSS compliance scope (SAQ-A).
* Zero lost, double-posted, or out-of-balance financial transactions under flash sales and webhook storms.
* Audit-ready financial reporting (trial balance, tax liability, payout reconciliation) acceptable to enterprise finance teams.
* Clean extensibility to PayPal, Adyen, Razorpay, or regional gateways without changing ticketing or ledger code.

## Disadvantages
* Higher initial domain modeling discipline (double-entry chart of accounts, reversal flows, integer math) than simple order tables.
* Asynchronous webhook finality requires clean UI states (`PENDING_CONFIRMATION → CONFIRMED`) during checkout.
* Stripe Connect onboarding/KYC introduces external operational dependencies (`URR-005`).

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Webhook arrives before checkout HTTP response completes | Persist payment intent + order reference **prior** to confirming payment; webhook looks up by intent ID inside short retry/lock loop. |
| Partial refund exceeds captured net amount (`NEG-057`) | Lock order payment record `FOR UPDATE` and assert `refunded_total + requested <= captured_amount` (`422 ERR-066`). |
| Multi-currency rounding drift | Store ISO-4217 currency + exponent explicitly; reject mixed-currency single journal entries (`NEG-058`). |

## Future Migration Considerations
Additional regional payment rails (Adyen, Razorpay, SEPA Direct Debit, ACH) plug straight into `PaymentProviderPort`. For very large enterprise payout volumes, an optional ERP export connector (NetSuite/QuickBooks/Xero via `modules/integrations`) streams immutable ledger journals cleanly.
