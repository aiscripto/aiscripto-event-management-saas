# PROMPT 004 — Competitor Feature Comparison Matrix

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-004-COMPETITOR-FEATURE-MATRIX` |
| **Prompt Number** | `PROMPT 004` |
| **Prompt Title** | Competitor Feature Comparison Matrix |
| **Phase** | Phase 01 — Product Discovery (Batch 01: Prompts 001–010) |
| **Research Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 001` (`docs/product/01_PRODUCT_VISION.md`), `PROMPT 002` (`docs/research/02_JOTFORM_BENCHMARK.md`), `PROMPT 003` (`docs/research/03_COMPETITOR_INTELLIGENCE.md`) |
| **Downstream Consumers** | `PROMPT 005` (Product Positioning), `PROMPT 006–009` (PRD, Functional Requirements, User Stories, Acceptance Criteria), Phases 07–33 |
| **Matrix Scope** | **28 Feature Categories × 21 Researched Competitors = 588 Evaluated Feature Cells** |
| **Status** | Completed — Awaiting User Approval |

---

## 0. Methodology, Strict Classification Taxonomy & 28-Category Evaluation Rubric

### 0.1 Strict Classification Taxonomy (Exclusive 6-Token Standard)
Every cell in the Master Comparison Matrix and supporting summaries strictly uses **only** one of the six mandated classifications. No unsupported classifications or inferred features are permitted:

| Classification | Strict Operational Definition |
| :--- | :--- |
| **`AVAILABLE`** | Verified via official documentation (`2026-12-30`) as natively available starting on baseline/free or standard entry plans (usage quotas/caps may still apply). |
| **`PARTIALLY AVAILABLE`** | Verified as existing only in a limited, narrow, indirect, widget-workaround, or companion-product form rather than a full native domain engine. |
| **`NOT AVAILABLE`** | Verified via official documentation as absent natively in the evaluated product (requires external third-party tools or separate standalone products). |
| **`ENTERPRISE ONLY`** | Explicitly verified as gated solely to custom-quoted Enterprise contracts (or top-tier dedicated enterprise SKUs). |
| **`PLAN RESTRICTED`** | Verified as natively available only on paid self-serve plans, higher non-enterprise tiers (e.g., Pro, Team, Business, Premium), paid add-ons, or paid-only platforms with no free production tier. |
| **`UNVERIFIED`** | Official public documentation on `2026-12-30` did not conclusively disclose or confirm the capability. *Missing evidence is NEVER treated as proof of availability or non-existence.* |

### 0.2 Complete 28-Category Feature Inventory & Evaluation Rubric (Task 1)

| Cat ID | Feature Category | Authoritative Evaluation Scope (Aligned with `DOC-001` Pillars) |
| :---: | :--- | :--- |
| **01** | **Authentication** | Native user account authentication (email/password, OAuth/social login, 2FA/MFA, and SSO availability). |
| **02** | **Organizations** | Multi-user organization accounts, member seats, centralized org administration, and role delegation. |
| **03** | **Workspaces** | Logical isolation of assets/teams/clients/departments via multi-workspace or sub-account structures. |
| **04** | **Event management** | Native event lifecycle management (events, agendas/sessions, speakers, tracks, capacities, templates). |
| **05** | **Event websites** | Native drag-and-drop public event website/microsite builder with branding, SEO, and embedded registration. |
| **06** | **Form builder** | Dedicated general-purpose drag-and-drop or block-based form authoring studio with rich field libraries. |
| **07** | **Conditional logic** | Dynamic rule engine supporting field visibility, skip/page branching, calculations, or routing logic. |
| **08** | **Surveys** | Dedicated survey creation, rating/Likert/NPS/matrix questions, distribution collectors, and response analysis. |
| **09** | **Quizzes** | Automated quiz scoring, answer keys, weighted point rubrics, and graded feedback/pass-fail results. |
| **10** | **Registration** | Attendee/participant event registration flows, capacity enforcement, confirmations, and waitlists. |
| **11** | **Ticketing** | Multi-tier paid/free ticket types, inventory controls, promo/discount codes, issuance, and transfers. |
| **12** | **Attendee management** | Unified attendee profiles/database, segmentation, badge generation, and session-level attendance tracking. |
| **13** | **QR check-in** | Cryptographic/unique QR pass generation paired with mobile/kiosk scanning and on-site check-in validation. |
| **14** | **Workflow automation** | Multi-step automated trigger-condition-action orchestration (visual canvas, event triggers, retries/delays). |
| **15** | **Approval management** | Human-in-the-loop single, sequential, or group approval routing with comments, outcomes, and sign-off audit trails. |
| **16** | **AI assistants** | Native generative AI creation, conversational AI agents, RAG knowledge bases, AI analysis/matchmaking, or MCP interoperability. |
| **17** | **Payments** | Native payment processing checkout (cards/wallets/ACH), gateway integrations, coupons, taxes, and invoicing. |
| **18** | **Documents** | Dynamic PDF/Word document template engine merging structured form/event/payment data into branded outputs. |
| **19** | **E-signatures** | Legally binding electronic signature capture, signer routing, tamper-evident audit trails (ESIGN/UETA/eIDAS). |
| **20** | **CRM** | Native Contact & Company lifecycle database, segmentation, interaction history, and consent governance. |
| **21** | **Email and SMS** | Native email and SMS/messaging notifications, templates, collectors, or omnichannel campaign delivery. |
| **22** | **Analytics** | Built-in reporting dashboards, funnel/drop-off metrics, cross-entity exports, and BI/insights capabilities. |
| **23** | **Integrations** | Native pre-built third-party SaaS connectors (CRM, storage, marketing, productivity) and iPaaS support. |
| **24** | **APIs** | Public programmatic REST/GraphQL APIs and real-time webhooks for external system synchronization. |
| **25** | **Subscription management** | Customer-facing recurring subscription/membership billing collection or tenant subscription lifecycle management. |
| **26** | **White-labeling** | Vendor branding removal, custom domain/CNAME hosting with SSL, and white-label portals/emails. |
| **27** | **Enterprise security** | Compliance certifications (SOC 2, ISO 27001, HIPAA, PCI L1, GDPR), SAML SSO, SCIM, RBAC, audit logs, and data residency. |
| **28** | **Developer tools** | Dedicated developer portal, OpenAPI specifications, official SDKs, CLI, sandboxes, or custom app/node tooling. |

---

# Deliverable 1: Master Comparison Matrix (All 28 Categories × All 21 Competitors)

*Research Date for all 588 evaluated cells: **`2026-12-30`**. All 21 competitors from `PROMPT 002` and `PROMPT 003` are included across Part A (10 Form/Survey & Primary Benchmark platforms) and Part B (11 Event Management, Workflow Automation & Document/Signature platforms). Every cell strictly uses one of the 6 allowed classifications and maps to its verified Evidence Source IDs in Deliverable 6.*

## 1.1 Part A — Primary Benchmark & Form / Survey Competitors (10 Competitors)

| # | Feature Category | Jotform *(Benchmark)* | Typeform | Formstack | Paperform | Fillout | Cognito Forms | SurveyMonkey | Tally | Zoho Forms | Microsoft Forms |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **01** | **Authentication** | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` |
| **02** | **Organizations** | `ENTERPRISE ONLY` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **03** | **Workspaces** | `ENTERPRISE ONLY` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **04** | **Event management** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **05** | **Event websites** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **06** | **Form builder** | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` |
| **07** | **Conditional logic** | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` |
| **08** | **Surveys** | `AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` |
| **09** | **Quizzes** | `AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `AVAILABLE` |
| **10** | **Registration** | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` |
| **11** | **Ticketing** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **12** | **Attendee management** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **13** | **QR check-in** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **14** | **Workflow automation** | `AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `PLAN RESTRICTED` | `NOT AVAILABLE` |
| **15** | **Approval management** | `AVAILABLE` | `NOT AVAILABLE` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `UNVERIFIED` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PLAN RESTRICTED` | `NOT AVAILABLE` |
| **16** | **AI assistants** | `AVAILABLE` | `PLAN RESTRICTED` | `UNVERIFIED` | `AVAILABLE` | `AVAILABLE` | `UNVERIFIED` | `AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` |
| **17** | **Payments** | `AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `NOT AVAILABLE` |
| **18** | **Documents** | `AVAILABLE` | `NOT AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` |
| **19** | **E-signatures** | `AVAILABLE` | `NOT AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` |
| **20** | **CRM** | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` |
| **21** | **Email and SMS** | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` |
| **22** | **Analytics** | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `PARTIALLY AVAILABLE` |
| **23** | **Integrations** | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` |
| **24** | **APIs** | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` | `PARTIALLY AVAILABLE` | `UNVERIFIED` |
| **25** | **Subscription management** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` |
| **26** | **White-labeling** | `ENTERPRISE ONLY` | `ENTERPRISE ONLY` | `ENTERPRISE ONLY` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `ENTERPRISE ONLY` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `NOT AVAILABLE` |
| **27** | **Enterprise security** | `ENTERPRISE ONLY` | `ENTERPRISE ONLY` | `ENTERPRISE ONLY` | `ENTERPRISE ONLY` | `UNVERIFIED` | `ENTERPRISE ONLY` | `ENTERPRISE ONLY` | `UNVERIFIED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **28** | **Developer tools** | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` |

---

## 1.2 Part B — Event Management, Workflow Automation & Documents/Signatures Competitors (11 Competitors)

| # | Feature Category | Cvent | Eventbrite | Bizzabo | Whova | Swoogo | Zapier | Make | n8n | Process Street | PandaDoc | DocuSign |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **01** | **Authentication** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` |
| **02** | **Organizations** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **03** | **Workspaces** | `ENTERPRISE ONLY` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `ENTERPRISE ONLY` |
| **04** | **Event management** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **05** | **Event websites** | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **06** | **Form builder** | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **07** | **Conditional logic** | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `UNVERIFIED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **08** | **Surveys** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **09** | **Quizzes** | `UNVERIFIED` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **10** | **Registration** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **11** | **Ticketing** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **12** | **Attendee management** | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **13** | **QR check-in** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **14** | **Workflow automation** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **15** | **Approval management** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `UNVERIFIED` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `ENTERPRISE ONLY` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **16** | **AI assistants** | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` |
| **17** | **Payments** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **18** | **Documents** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` |
| **19** | **E-signatures** | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` |
| **20** | **CRM** | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` |
| **21** | **Email and SMS** | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` |
| **22** | **Analytics** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` |
| **23** | **Integrations** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **24** | **APIs** | `ENTERPRISE ONLY` | `AVAILABLE` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `PLAN RESTRICTED` |
| **25** | **Subscription management** | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` |
| **26** | **White-labeling** | `ENTERPRISE ONLY` | `NOT AVAILABLE` | `PLAN RESTRICTED` | `PARTIALLY AVAILABLE` | `PLAN RESTRICTED` | `ENTERPRISE ONLY` | `UNVERIFIED` | `PARTIALLY AVAILABLE` | `UNVERIFIED` | `PLAN RESTRICTED` | `ENTERPRISE ONLY` |
| **27** | **Enterprise security** | `ENTERPRISE ONLY` | `UNVERIFIED` | `PLAN RESTRICTED` | `UNVERIFIED` | `PLAN RESTRICTED` | `ENTERPRISE ONLY` | `ENTERPRISE ONLY` | `PLAN RESTRICTED` | `ENTERPRISE ONLY` | `ENTERPRISE ONLY` | `ENTERPRISE ONLY` |
| **28** | **Developer tools** | `PLAN RESTRICTED` | `AVAILABLE` | `PLAN RESTRICTED` | `NOT AVAILABLE` | `PLAN RESTRICTED` | `AVAILABLE` | `AVAILABLE` | `AVAILABLE` | `PLAN RESTRICTED` | `PLAN RESTRICTED` | `AVAILABLE` |

---

# Deliverable 2: Feature Coverage Summary

## 2.1 Quantitative Distribution Across All 588 Evaluated Cells

| Classification | Total Cells | Share of 588 Cells | Analytical Interpretation |
| :--- | :---: | :---: | :--- |
| **`AVAILABLE`** | **111** | **18.9%** | Baseline self-serve capabilities (primarily Auth, Forms, Logic, Integrations, Dev Tools). |
| **`PLAN RESTRICTED`** | **160** | **27.2%** | Largest native bucket — reflects widespread paywalling of Workspaces, Events, Workflows, Analytics, and APIs behind paid tiers or contract-only platforms. |
| **`ENTERPRISE ONLY`** | **25** | **4.3%** | Concentrated heavily in Enterprise Security (12), White-Labeling (7), Workspaces (3), Organizations (1), APIs (1), and Approvals (1). |
| **`PARTIALLY AVAILABLE`** | **119** | **20.2%** | High prevalence of workarounds, widgets, companion tools, and shallow sub-features (especially Email/SMS, Registration, Forms inside Event/Workflow tools, CRM, and Subscription Billing). |
| **`NOT AVAILABLE`** | **160** | **27.2%** | Confirms severe horizontal fragmentation — zero vendors cover both Event Operations and Form/Document/Workflow/CRM depth natively. |
| **`UNVERIFIED`** | **13** | **2.2%** | Publicly undisclosed capabilities logged transparently in Deliverable 6 without speculation. |
| **TOTAL** | **588** | **100.0%** | **28 Feature Categories × 21 Competitors (100% accounted for).** |

---

## 2.2 Competitor-by-Competitor Coverage Summary (All 21 Competitors)

*Full Native Breadth = `AVAILABLE` + `PLAN RESTRICTED` + `ENTERPRISE ONLY` (out of 28 categories).*

| Competitor | Group | `AVAILABLE` | `PLAN RESTRICTED` | `ENTERPRISE ONLY` | **Total Native (/28)** | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | `UNVERIFIED` | Key Architectural Coverage Takeaway |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Jotform** *(Benchmark)* | Benchmark | 15 | 0 | 4 | **19** | 8 | 1 | 0 | Broadest horizontal native footprint (19/28); relies on widgets for Events (`8 PA`) and locks Teams/White-Label/Security behind Enterprise (`4 EO`). |
| **Swoogo** | Event Mgmt | 0 | 18 | 0 | **18** | 7 | 3 | 0 | Deepest paid Event + API + Registration coverage; lacks general standalone Forms, Docs/Sign, Quizzes, and Subscription Management. |
| **Cvent** | Event Mgmt | 0 | 15 | 4 | **19** | 6 | 2 | 1 | Broadest Enterprise Event footprint (19/28), but 100% contract-gated with Workspaces, API scale, White-Label, and Security locked to Enterprise. |
| **Bizzabo** | Event Mgmt | 0 | 18 | 0 | **18** | 5 | 4 | 1 | Strong B2B Event OS + Analytics + AI matchmaking on annual contracts; zero general Forms, Docs, E-Sign, or Quizzes. |
| **DocuSign** | Docs & Sign | 1 | 14 | 3 | **18** | 0 | 10 | 0 | Deep Agreement/IAM/Security/API stack (18/28), but completely absent (`10 NA`) across all Event, Survey, Quiz, and CRM domains. |
| **PandaDoc** | Docs & Sign | 5 | 11 | 1 | **17** | 2 | 9 | 0 | Strong Docs/E-Sign/Payments/Approvals/Workspaces; completely absent across Events, Surveys, Quizzes, and native CRM. |
| **Formstack** | Form/Survey | 0 | 14 | 2 | **16** | 5 | 6 | 1 | Solid paid enterprise intake → doc → e-sign Suite (16/28); zero free tier, zero native Events/Ticketing/CRM. |
| **Fillout** | Form/Survey | 13 | 2 | 0 | **15** | 6 | 5 | 2 | Highest free/self-serve accessibility (`13 AV`, unlimited seats), but depends on external databases/CRMs and lacks Event/Ticketing engines. |
| **SurveyMonkey** | Form/Survey | 6 | 7 | 2 | **15** | 3 | 10 | 0 | Research/Survey/Analytics powerhouse (`15/28`), absent across Events, Approvals, Docs, E-Sign, and CRM. |
| **Typeform** | Form/Survey | 9 | 4 | 2 | **15** | 3 | 10 | 0 | Best-in-class conversational UX and quizzes; absent across Events, Approvals, Docs, E-Sign, and CRM. |
| **Zoho Forms** | Form/Survey | 8 | 6 | 0 | **14** | 9 | 5 | 0 | Strong low-cost forms, quizzes, approvals, SMS, and HIPAA; splits Events (Backstage), CRM, Docs, and E-Sign into separate apps (`9 PA`). |
| **Cognito Forms** | Form/Survey | 6 | 7 | 1 | **14** | 8 | 5 | 1 | Strong repeating fields, approvals, docs, e-sign, and transparent Enterprise HIPAA ($149); lacks Events, Websites, CRM, and AI. |
| **Paperform** | Form/Survey | 7 | 5 | 1 | **13** | 11 | 4 | 0 | Versatile doc-style forms/payments/AI; splits E-Sign (`Papersign`) and Workflows (`Stepper`) into companion tools (`11 PA`). |
| **Zapier** | Workflow | 6 | 3 | 3 | **12** | 4 | 12 | 0 | Unrivaled 10K+ integration & AI agent layer (`12/28`); lacks native Events, Surveys, Payments, Docs, and E-Sign (`12 NA`). |
| **Process Street** | Workflow | 0 | 11 | 1 | **12** | 6 | 9 | 1 | Strong compliance SOP approvals & security (`12/28`); quote-only and absent across public Events, Surveys, Payments, and Ticketing. |
| **Eventbrite** | Event Mgmt | 11 | 0 | 0 | **11** | 8 | 8 | 1 | Most accessible free-entry Event/Ticketing/QR app (`11 AV`), but lacks Surveys, Workflows, Approvals, Docs, E-Sign, and White-Labeling. |
| **Whova** | Event Mgmt | 0 | 11 | 0 | **11** | 10 | 5 | 2 | Strong conference engagement, check-in, and surveys; closed developer ecosystem (`NA` for APIs & Dev Tools) and unverified SOC 2/SSO. |
| **Tally** | Form/Survey | 7 | 4 | 0 | **11** | 7 | 9 | 1 | Generous free forms, Stripe, API, and MCP (`7 AV`); deliberately omits Workflows, Approvals, Events, Docs, and CRM (`9 NA`). |
| **Make** | Workflow | 6 | 3 | 1 | **10** | 1 | 16 | 1 | Pure visual node workflow/AI middleware (`16 NA` — highest non-availability of business domain modules). |
| **n8n** | Workflow | 7 | 3 | 0 | **10** | 4 | 14 | 0 | Premier developer/LangChain AI workflow engine (`14 NA` across turnkey business apps). |
| **Microsoft Forms** | Form/Survey | 4 | 4 | 0 | **8** | 6 | 13 | 1 | Ubiquitous internal M365 survey/quiz utility (`13 NA` — zero payments, events, workflows, docs, e-sign, or white-labeling). |

---

## 2.3 Feature Category Coverage Summary (All 28 Categories Across 21 Competitors)

| # | Feature Category | `AV` | `PR` | `EO` | **Total Native (/21)** | `PA` | `NA` | `UV` | Category Market Maturity & Gap Classification |
| :-: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **01** | **Authentication** | 14 | 7 | 0 | **21** | 0 | 0 | 0 | **Universal Baseline** (100% native; SSO/MFA gated higher). |
| **23** | **Integrations** | 12 | 8 | 0 | **20** | 1 | 0 | 0 | **High Overlap** (95% native; quality varies from 10K apps to closed connectors). |
| **02** | **Organizations** | 2 | 17 | 1 | **20** | 1 | 0 | 0 | **Heavily Paywalled** (86% require paid/Enterprise plans). |
| **03** | **Workspaces** | 2 | 14 | 3 | **19** | 2 | 0 | 0 | **Heavily Paywalled** (81% require paid/Enterprise plans). |
| **07** | **Conditional logic** | 9 | 9 | 0 | **18** | 2 | 0 | 1 | **High Overlap** (86% native across forms, events, and workflows). |
| **28** | **Developer tools** | 10 | 8 | 0 | **18** | 2 | 1 | 0 | **Mature** (86% native; Whova only `NA`). |
| **24** | **APIs** | 7 | 10 | 1 | **18** | 1 | 1 | 1 | **Mature but Tier-Gated** (52% paid/Enterprise; rate limits & scopes vary widely). |
| **27** | **Enterprise security** | 0 | 5 | 12 | **17** | 0 | 0 | 4 | **Most Enterprise-Locked** (57% strictly `ENTERPRISE ONLY`; 4 vendors `UNVERIFIED`). |
| **22** | **Analytics** | 6 | 10 | 0 | **16** | 5 | 0 | 0 | **Siloed Overlap** (76% native, but almost always scoped to a single domain—never Event + Form + Payment + CRM). |
| **17** | **Payments** | 7 | 8 | 0 | **15** | 1 | 5 | 0 | **Polarized** (71% native, but lacks unified double-entry financial ledgers & refund reconciliation). |
| **16** | **AI assistants** | 8 | 6 | 0 | **14** | 5 | 0 | 2 | **Rapidly Converging** (67% native, yet fragmented into point generators/widgets—zero unified multi-provider governed AI gateways with 8 domain assistants). |
| **26** | **White-labeling** | 0 | 7 | 7 | **14** | 3 | 2 | 2 | **Second Most Enterprise-Locked** (0% `AVAILABLE` free; 67% paid/Enterprise). |
| **06** | **Form builder** | 8 | 3 | 0 | **11** | 9 | 1 | 0 | **Split Depth** (Form tools excel; Event/Workflow tools only offer `PARTIALLY AVAILABLE` basic forms). |
| **14** | **Workflow automation** | 5 | 6 | 0 | **11** | 7 | 3 | 0 | **Bifurcated** (iPaaS tools lack domain data; Event/Form tools lack platform-wide event buses). |
| **15** | **Approval management** | 1 | 7 | 1 | **9** | 3 | 7 | 2 | **Underserved in Events & Self-Serve** (Only 1 `AVAILABLE` baseline — Jotform). |
| **08** | **Surveys** | 5 | 1 | 0 | **6** | 8 | 7 | 0 | **Moderately Underserved** outside pure survey/form tools. |
| **09** | **Quizzes** | 5 | 1 | 0 | **6** | 4 | 10 | 1 | **Underserved** (48% `NA`; completely absent in Event, Workflow, and Document tools). |
| **04** | **Event management** | 1 | 4 | 0 | **5** | 4 | 12 | 0 | **Severely Underserved** (57% `NA`; 4 of 5 native solutions require $2.8K–$30K+ contracts). |
| **10** | **Registration** | 1 | 4 | 0 | **5** | 10 | 6 | 0 | **High Partiality Gap** (10 vendors offer bare RSVP forms without capacity/waitlist engines). |
| **11** | **Ticketing** | 1 | 4 | 0 | **5** | 3 | 13 | 0 | **Severely Underserved** (62% `NA`; trapped between Eventbrite's ~6.6%+$1.79 tax & enterprise contracts). |
| **13** | **QR check-in** | 1 | 4 | 0 | **5** | 1 | 15 | 0 | **Severely Underserved** (71% `NA`; Jotform relies on separate form workaround). |
| **18** | **Documents** | 3 | 2 | 0 | **5** | 7 | 9 | 0 | **Underserved** (only 24% full native; absent in all major Event & Workflow tools). |
| **19** | **E-signatures** | 2 | 3 | 0 | **5** | 5 | 11 | 0 | **Underserved** (52% `NA`; zero Event platforms offer native legally audited e-signatures for waivers/contracts). |
| **21** | **Email and SMS** | 1 | 4 | 0 | **5** | 14 | 2 | 0 | **Highest Partiality Rate** (67% `PA` — basic email notifications exist, but unified native Email + SMS/WhatsApp campaign engines are almost nonexistent). |
| **05** | **Event websites** | 0 | 4 | 0 | **4** | 3 | 14 | 0 | **Severely Underserved** (0% `AV`; 67% `NA`; all 4 full native builders require high-cost event contracts). |
| **12** | **Attendee management** | 0 | 4 | 0 | **4** | 2 | 15 | 0 | **Severely Underserved** (0% `AV`; 71% `NA`). |
| **20** | **CRM** | 0 | 0 | 0 | **0** | 8 | 13 | 0 | **#1 Most Underserved Category** (0% full native across all 21 researched competitors!). |
| **25** | **Subscription management** | 0 | 0 | 0 | **0** | 8 | 13 | 0 | **Tied #1 Most Underserved Category** (0% full native billing/entitlement/dunning engines; 8 vendors only pass recurring charges to Stripe/PayPal). |

---

## 2.4 Strategic Findings (Tasks 6, 7, 8, 9 & 10)

### Features Requiring Paid Plans (`PLAN RESTRICTED` — Task 6)
Across 160 `PLAN RESTRICTED` cells (27.2% of the matrix), five recurring monetization paywalls dominate the SaaS landscape:
1. **Multi-User Organizations & Workspaces** (31 cells combined across `C02`–`C03`): Only **Fillout** and **Eventbrite** include true multi-user orgs on Free; Typeform, Paperform, Cognito, SurveyMonkey, Tally, Zoho, Zapier, Make, n8n, PandaDoc, and DocuSign require paid upgrades, while Jotform locks multi-user teams strictly to Enterprise.
2. **Event Management, Ticketing, Websites & Check-In** (`C04`, `C05`, `C10`–`C13`): Except for Eventbrite (which extracts **~6.6% + $1.79/ticket** on paid tickets), every full native event suite (**Cvent, Bizzabo, Whova, Swoogo**) has zero free tier and starts at **$2,800/event to $18,000+/year**.
3. **Conversion Analytics & Partial Submissions** (`C22`): Typeform (Business $91–$129/mo), Fillout (Pro/Business), and Tally (Pro/Business) withhold drop-off analytics and partial submissions behind mid/upper tiers.
4. **APIs, Webhooks & Integrations** (`C23`–`C24`): Paperform (Pro+), Cognito Forms (Business+), Make (Core+), PandaDoc (API credits), DocuSign ($50+/mo API), Formstack (paid only), and SurveyMonkey (developer/Enterprise) gate programmatic access.
5. **Workflow Approvals & E-Signatures** (`C14`–`C15`, `C19`): Cognito Forms (Pro e-sign / Team approvals), Zoho Forms (Standard approvals), PandaDoc (Business Web Forms/approvals), and DocuSign (IAM Maestro 3–10 workflow caps).

### Enterprise-Only Capabilities (`ENTERPRISE ONLY` — Task 7)
The 25 `ENTERPRISE ONLY` cells cluster tightly into **four high-friction enterprise paywalls**:
1. **Enterprise Security & Compliance** (12 of 21 competitors): SAML 2.0/OIDC SSO, SCIM provisioning, centralized audit logs, IP allowlists, HIPAA BAA, SOC 2 dedicated environments, and regional data residency are systematically withheld until custom Enterprise quotes.
2. **White-Labeling & Custom Domains** (7 of 21 competitors): Jotform, Typeform, Formstack, SurveyMonkey, Cvent, Zapier, and DocuSign reserve full branding removal and custom domains for Enterprise contracts.
3. **Multi-Account / Departmental Workspaces** (3 of 21 competitors): Jotform (`Jotform Teams`), Cvent (multi-account hierarchies), and DocuSign (enterprise Rooms/account partitioning).
4. **API Throughput & Governance** (2 of 21 competitors): Cvent gates production API volume/webhooks to Enterprise, and Zapier gates publishing approvals/app-action governance to Enterprise.

### Overlapping Functionality (Task 8)
Commoditized "table-stakes" features with >75% native overlap across competitors include:
* **Authentication (`21/21`)**, **Integrations (`20/21`)**, **Organizations (`20/21`)**, **Workspaces (`19/21`)**, **Conditional Logic (`18/21`)**, **APIs (`18/21`)**, **Developer Tools (`18/21`)**, and **Siloed Analytics (`16/21`)**.
* *Strategic Takeaway*: Competing solely on basic form building, Zapier connectors, or single-domain charts yields zero defensible differentiation.

### Underserved Product Categories (Task 9)
The matrix empirically exposes **eight severely underserved categories** (≤25% native coverage across the 21 competitors):
1. **Native Unified CRM (`0/21` native; 13 `NA`, 8 `PA`)** — Every single researched competitor forces customers to maintain an external CRM (Salesforce/HubSpot) or settle for form-siloed tables.
2. **Subscription & Recurring Billing Management (`0/21` native; 13 `NA`, 8 `PA`)** — No vendor unifies recurring subscriptions, usage metering, dunning, invoices, and customer billing portals with forms/events.
3. **Event Websites (`4/21` native; 0 `AV`, 14 `NA`)** — Zero self-serve SMB/agency-friendly drag-and-drop custom-domain event website builders exist outside $12K–$30K/yr event contracts.
4. **Attendee Management (`4/21` native; 0 `AV`, 15 `NA`)** — Session attendance, unified attendee profiles, segmentation, and badge workflows are completely absent from all 16 non-event tools.
5. **Event Management, Ticketing & QR Check-In (`5/21` native; 12–15 `NA`)** — Completely isolated inside high-fee or high-contract event silos.
6. **Documents & E-Signatures (`5/21` native each)** — Zero event management or workflow automation platforms provide native legally audited document generation and e-signatures (waivers, sponsor contracts, certificates).
7. **Unified Email & SMS / Omnichannel Campaigns (`5/21` native; 14 `PA`)** — Most platforms stop at basic transactional email receipts; true native Email + SMS + WhatsApp campaigns tied to CRM consent are rare.
8. **Quizzes & Approval Management (`6/21` and `9/21` native)** — Absent across nearly all event platforms and modern lightweight form builders (Tally, Typeform approvals).

### Potential Differentiation Opportunities (Task 10 — Mapped to `DOC-001` 33-Phase Roadmap)
1. **True Event + Form + Workflow + Document + CRM Convergence** *(Phases 10–22)*: Capture the exact intersection where `0/21` competitors exist—unifying Jotform-grade conditional forms, Swoogo/Cvent-grade ticketing & custom-domain event websites, Make/n8n-grade event-bus workflows, DocuSign/PandaDoc-grade dynamic PDF/e-signatures, and a native Contact/Company CRM with Email/SMS/WhatsApp campaigns in one PostgreSQL database.
2. **Democratized Multi-Tenancy, Workspaces & White-Labeling Below Enterprise** *(Phases 08–09, 16, 26)*: Undercut Jotform's 1-user Starter–Gold ceiling and Swoogo/Cvent's $12K–$30K floors by embedding PostgreSQL RLS multi-tenancy, Organizations, Workspaces, custom RBAC, and Custom Domains into transparent mid-tier Team/Agency/Business plans.
3. **Zero-Surcharge Transparent Event Commerce & Financial Ledger** *(Phases 14, 20, 26)*: Eliminate Eventbrite's ~6.6%+$1.79 ticket tax and Cvent's per-registrant fees while adding an auditable double-entry Financial Ledger, automated tax invoicing, and native refund reconciliation.
4. **Offline-First Staff & Attendee PWAs** *(Phases 15, 25)*: Deliver cryptographic QR scanning, badge printing, session check-in, and offline conflict-aware sync without forcing expensive per-event hardware/kiosk add-ons (Cvent OnArrival / Bizzabo Klik / Swoogo Go Onsite Pro).
5. **Centralized, Governed Multi-Provider AI Operating Layer** *(Phases 18–19, 24)*: Leapfrog isolated AI widgets and unmanaged AI credit multipliers by offering a single tenant-metered Multi-Provider AI Gateway (RAG, prompt versioning, guardrails, tool registry) driving **8 specialized assistants** across the entire business lifecycle.

---

# Deliverable 3: Enterprise Feature Comparison

*Compares all 21 competitors across enterprise procurement gates verified on `2026-12-30`.*

| Competitor | SSO (SAML / OIDC) & SCIM | Multi-Tenant Org / Workspace Governance | Custom RBAC | White-Label & Custom Domains | Verified Security & Compliance Certifications | Data Residency | Centralized Audit Logs | Commercial Gate |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Jotform** | SAML 2.0, Multi-SSO, SCIM/JIT (`ENTERPRISE ONLY`) | Dedicated single-tenant instance + `Jotform Teams` (`ENTERPRISE ONLY`) | `ENTERPRISE ONLY` | Custom domains, SSL, SMTP (`ENTERPRISE ONLY`) | PCI DSS L1, GDPR, CCPA (All); HIPAA+BAA (`Gold+`); SOC 2 Type II dedicated (`Ent`) | Local dedicated centers US/EU/AU (`ENTERPRISE ONLY`) | Admin Console audit logs (`ENTERPRISE ONLY`) | Custom Quote *(5-user floor hist.)* |
| **Typeform** | SSO (`ENTERPRISE ONLY`) | Workspaces (`AV`); org seats (`PR`) | `ENTERPRISE ONLY` | Custom domains & full white-label (`ENTERPRISE ONLY`) | GDPR (All); HIPAA options (`ENTERPRISE ONLY`) | US / EU (`ENTERPRISE ONLY`) | `UNVERIFIED` | Custom Quote |
| **Formstack** | SSO (`ENTERPRISE ONLY`) | Workspaces/Suites (`PR`); multi-org (`Ent`) | `PLAN RESTRICTED` | Subdomains (`PR`); full white-label (`ENTERPRISE ONLY`) | HIPAA Healthcare/Ent, PCI-aligned, encryption; SOC 2/ISO scope `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` | Custom Quote *(Suite $250/mo)* |
| **Paperform** | `UNVERIFIED` | Client Workspaces & admin roles (`Business+`) | `PLAN RESTRICTED` | Custom domains & white-label (`Pro/Business+`) | GDPR, encrypted storage, SOC 2 alignment (`Higher/Ent`); HIPAA `UNVERIFIED` | Custom AU/EU hosting (`ENTERPRISE ONLY`) | `UNVERIFIED` | Custom Quote *(Bus $99–$124/mo)* |
| **Fillout** | Custom (`ENTERPRISE ONLY`) | Unlimited seats all plans (`AV`) | `ENTERPRISE ONLY` | Branding removal (`Pro`); Custom domains (`Business`) | Zero-training AI stance; SOC 2 Type II / ISO 27001 / HIPAA `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` | Custom Quote *(Bus $75/mo)* |
| **Cognito Forms** | SSO (`ENTERPRISE ONLY` — $149/mo) | Team/Bus/Ent orgs (5–20 users + guests) | `PLAN RESTRICTED` | Branding removal (`Pro+`); no custom domains (`PA`) | Encryption, 2FA; HIPAA + BAA (`ENTERPRISE ONLY` $149/mo) | `UNVERIFIED` | 1-yr audit logs (`Business+`) | **$149/mo annual** *(transparent)* |
| **SurveyMonkey** | SSO (`ENTERPRISE ONLY`) | Team workspaces (`3u min`); Ent (`5u min`) | `PLAN RESTRICTED` | Premier branding removal; full white-label/domains (`ENTERPRISE ONLY`) | Encryption, HIPAA options (`ENTERPRISE ONLY`) | US, Canada, EU (`ENTERPRISE ONLY`) | `ENTERPRISE ONLY` | Custom Quote *(5-user min)* |
| **Tally** | `UNVERIFIED` | Workspaces & unlimited team (`Pro+`) | `PARTIALLY AVAILABLE` | Full branding removal & custom domains (`Pro`) | EU-hosted (Belgium), GDPR, cookie-free, Data Retention (`Bus`); SOC 2/HIPAA `UNVERIFIED` | EU (Belgium default) | `UNVERIFIED` | Business $74/mo *(Ent `UNVERIFIED`)* |
| **Zoho Forms** | SAML SSO via Zoho Directory/One (`PR`) | Multi-user orgs (10–100 users) (`PR`) | `PLAN RESTRICTED` | Custom domains via CNAME (`PR`) | GDPR, CCPA, ISO cloud alignment; HIPAA + field encryption (`Premium $90/mo`) | Regional Zoho data centers (`PR`) | `PLAN RESTRICTED` | Premium $90/mo / Zoho One |
| **Microsoft Forms** | Microsoft Entra ID SSO & MFA (`M365`) | M365 Tenant, Groups & Teams (`M365`) | `PLAN RESTRICTED` | `NOT AVAILABLE` | Full M365 stack: GDPR, HIPAA, ISO 27001, SOC (`M365`) | M365 Tenant Geo (`M365`) | M365 Purview/Admin (`M365`) | Bundled in M365 E3/E5 |
| **Cvent** | SAML & OIDC SSO (`ENTERPRISE ONLY`) | Pro ≤15u; Ent unlimited & multi-account (`EO`) | `PLAN RESTRICTED` | Private domains & White Label RFP (`ENTERPRISE ONLY`) | **ISO 27001, ISO 27701, SOC 1 & 2 Type II, PCI L1, CSA STAR, TX-RAMP**, GDPR, CCPA | Regional options (`Ent`) | `ENTERPRISE ONLY` | Custom Annual + Per-Registrant |
| **Eventbrite** | `UNVERIFIED` | Organizer profiles & sub-accounts (`AV`) | `PARTIALLY AVAILABLE` | `NOT AVAILABLE` | **PCI DSS L1** (Coalfire), **SOC 2 & SOC 3**, GDPR, pentesting; SSO/RLS `UNVERIFIED` | AWS EC2 | `UNVERIFIED` | Per-Ticket Fees / Custom Vol |
| **Bizzabo** | Organizer & Attendee SSO (`PR`) | Multi-organizational permissions (`PR`) | `PLAN RESTRICTED` | Custom domains, branded sites & white-label app (`PR`) | **SOC 2 Type II, ISO 27001** alignment, GDPR (SCCs), CCPA, **PCI DSS SAQ D v4** | AWS & GCP | `PLAN RESTRICTED` | Annual ~$18K+/yr + Add-ons |
| **Whova** | `UNVERIFIED` | Project/event-level separation (`PA`) | `PARTIALLY AVAILABLE` | Limited / App-centric (`PA`) | GDPR, 2FA, pentesting, no raw card storage; SOC 2/ISO/HIPAA `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` | Per-Event $2.8K–$30K |
| **Swoogo** | SAML & OAuth SSO (`Paid Add-on / Ent`) | Multi-user + paid Sub-accounts (`PR`) | `PLAN RESTRICTED` | White-label sites & custom domains (`PR`) | **SOC 2, ISO 27001, PCI DSS L1**, MFA, 99.9% SLA (`Ent`) | `UNVERIFIED` | `PLAN RESTRICTED` | ~$11.8K–$38.4K+/yr + Add-ons |
| **Zapier** | SAML SSO (`Team+`), SCIM (`Ent`) | Organizations & Workspaces, domain capture (`Ent`) | `ENTERPRISE ONLY` | Zapier White Label / Embedded (`ENTERPRISE ONLY`) | **SOC 2 Type II, SOC 3, GDPR, CCPA**; HIPAA `UNVERIFIED` | `UNVERIFIED` | Audit logs & app governance (`Ent`) | Custom Quote *(Team $69/mo)* |
| **Make** | Enterprise SSO (`ENTERPRISE ONLY`) | Teams & Organizations (`Teams/Ent`) | `PLAN RESTRICTED` | `UNVERIFIED` | **SOC 2 Type II, SOC 3, GDPR**, AWS private VPC; HIPAA/ISO `UNVERIFIED` | Regional AWS zones (`Ent`) | Enterprise audit logs (`Ent`) | Custom Quote |
| **n8n** | SAML, OIDC, LDAP SSO (`Business+` €667/mo) | Projects, environments, Git (`Bus/Ent`) | `PLAN RESTRICTED` | Self-hosted UI customization / embed license (`PA`) | Self-hosted sovereignty, Vault/AWS Secrets, SIEM (`Bus/Ent`); Cloud SOC 2 `UNVERIFIED` | Full self-hosted sovereignty | SIEM log streaming (`Ent`) | €667/mo Bus / Custom Ent |
| **Process Street** | SAML SSO & SCIM (`ENTERPRISE ONLY`) | Org accounts & folder governance (`PR`) | `PLAN RESTRICTED` | `UNVERIFIED` | **SOC 2 Type II, ISO 27001, HIPAA-readiness**, encryption | `UNVERIFIED` | Task & approval audit trails (`PR`) | Custom Quote Only |
| **PandaDoc** | SAML SSO (`ENTERPRISE ONLY`) | Team Workspaces (`Bus/Ent`) | `ENTERPRISE ONLY` | Custom branding (`Bus`); full white-label (`Ent`) | **SOC 2 Type II, HIPAA, GDPR**, e-sign audit trails | `UNVERIFIED` | Document & e-sign audit trails (`AV`) | Custom Quote *(Bus $49/seat)* |
| **DocuSign** | Corporate SSO Okta/Entra + Signer IDV (`Ent`) | Multi-unit Org Admin & Rooms (`EO`) | `PLAN RESTRICTED` | Custom signing domains & branding (`ENTERPRISE ONLY`) | **SOC 2, HIPAA, GDPR**, eIDAS/ESIGN/UETA, MFA, Certificate of Completion | Flexible regional residency (`Ent`) | Comprehensive Monitor/Audit (`Ent`) | IAM Ent Custom *(IAM $45–$75/u)* |
| **OUR SAAS** *(Target — DOC-001)* | **SAML/OIDC SSO, MFA, Google/OAuth** *(Ph 07)* | **Native Multi-Tenant PostgreSQL RLS + Org/Dept/Workspace Hierarchy** *(Ph 08–09)* | **Custom RBAC + Resource Sharing** *(Ph 09)* | **Custom Domains, Themes & Branded Portals** *(Ph 16)* | **Encryption, Retention, DSR (GDPR/CCPA), PCI Delegation, Compliance Evidence** *(Ph 20, 27)* | **Configurable Regional Infra** *(Ph 32)* | **Immutable Org, Workflow, Sign & Security Audit Trails** *(Ph 09, 17, 21, 27)* | **Transparent Tiered SaaS + Enterprise** *(Ph 26)* |

---

# Deliverable 4: AI Capability Comparison

*Evaluates AI capabilities across all 21 competitors as of `2026-12-30`, benchmarked against our Phase 18 Centralized Multi-Provider AI Gateway and Phase 19 Eight Specialized AI Assistants.*

| Competitor | Matrix Status | Generative Creation (Forms / Events / Docs) | Conversational AI Agents & Support | RAG / Knowledge Base Grounding | AI Analytics / Sentiment / Matchmaking | Workflow / MCP / Agentic Interoperability | Multi-Provider / BYOK & Privacy Controls | Plan Gating & Metering Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Jotform** | `AVAILABLE` | AI Form Generator (prompt/doc/URL) | **Jotform AI Agents** (Web, Voice, SMS, WhatsApp, Email, Social) | Native Knowledge Base (PDFs, URLs, Q&A) | Basic conversation transcripts | Agent actions trigger forms & workflows | Zero-training stance; HIPAA via Gemini/Vertex AI BAA | 5–100 agents by tier; exact voice/SMS sub-quotas `UNVERIFIED` |
| **Typeform** | `PLAN RESTRICTED` | Typeform AI form generation (`Basic+`) | Clarifying follow-up questions (`Growth+`) | `NOT AVAILABLE` | Sentiment & topic analysis on open text (`Growth+`) | External via API/webhooks | Standard privacy | Basic ($28/mo) for gen; Growth ($119–$379+) for analysis |
| **Formstack** | `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` | `LLMs.txt` for Forms V2025 API dev docs | `UNVERIFIED` | Native in-app generative AI unverified (`2026-12-30`) |
| **Paperform** | `AVAILABLE` | AI Form Gen + AI Logic & Calculations | `NOT AVAILABLE` | `NOT AVAILABLE` | **AI Insights** (batch text summarization) | Official **MCP Server** | Standard privacy | Included across plans; MCP via API tiers |
| **Fillout** | `AVAILABLE` | Prompt-based AI form + logic generation | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | **Zite** AI app/workflow tools | Explicitly states zero third-party model training | Available starting on Free tier |
| **Cognito Forms** | `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` | Deterministic rules only | `UNVERIFIED` | No primary public generative AI pillar (`2026-12-30`) |
| **SurveyMonkey** | `AVAILABLE` | **"Build with AI"** survey generator | `NOT AVAILABLE` | `NOT AVAILABLE` | **AI Analysis Suite** (Thematic & Sentiment Analysis) | External BI connectors | Enterprise governance | Build with AI broad; Thematic Analysis gated higher |
| **Tally** | `PARTIALLY AVAILABLE` | Prompt-based AI form creation | `NOT AVAILABLE` | `NOT AVAILABLE` | `NOT AVAILABLE` | Official **Tally MCP Server** (Claude/Cursor) | EU GDPR privacy | Free tier includes AI gen & MCP |
| **Zoho Forms** | `PARTIALLY AVAILABLE` | Prompt AI Form Builder + PDF/Image-to-Form | `NOT AVAILABLE` | `NOT AVAILABLE` | Via separate Zoho Analytics/Zia | Zoho Flow ecosystem | Zoho privacy controls | Included in Zoho Forms plans |
| **Microsoft Forms** | `PLAN RESTRICTED` | Copilot form/quiz drafting | Via M365 Copilot chat | Grounded in M365 tenant files via Copilot | Copilot analysis in synced Excel | Power Automate AI Builder (separate) | Strict M365 zero-training enterprise boundary | Requires **$32/user/mo M365 Copilot** add-on |
| **Cvent** | `PLAN RESTRICTED` | **CventIQ** agenda & content repurposing | Virtual engagement assistance | Event-scoped data | Personalized attendee recs; **Reposite** AI venue sourcing | Event platform internal | Enterprise trust center | Bundled into Cvent paid contracts |
| **Eventbrite** | `PARTIALLY AVAILABLE` | AI event titles, descriptions & page copy | `NOT AVAILABLE` | `NOT AVAILABLE` | **Smart Audiences** marketplace recommendations | `NOT AVAILABLE` | Standard privacy | Available on organizer listings |
| **Bizzabo** | `PLAN RESTRICTED` | Agenda optimization & campaign targeting | `NOT AVAILABLE` | Event/CRM data | **ICP AI Matchmaking**, attendance forecasting, engagement scoring | CRM/Martech sync | Enterprise security | Included in annual Event OS contracts |
| **Whova** | `PARTIALLY AVAILABLE` | `UNVERIFIED` | `NOT AVAILABLE` | `NOT AVAILABLE` | AI attendee networking & matchmaking | `NOT AVAILABLE` | Standard privacy | Included in per-event packages |
| **Swoogo** | `PARTIALLY AVAILABLE` | `UNVERIFIED` | `UNVERIFIED` | External via MCP | `UNVERIFIED` | Official **Swoogo MCP Server** | Strict "never sell attendee data" policy | MCP available on paid plans; native AI unverified |
| **Zapier** | `AVAILABLE` | AI Zap/workflow creation | **Zapier Chatbots** & **AI Agents** | Knowledge sources in Chatbots/Agents | AI step enrichment | **Zapier MCP** (10,000+ app actions) | **BYOK** supported + managed models | AI steps incur task multipliers (or BYOK) |
| **Make** | `AVAILABLE` | Visual AI agent workflows | **Make AI Agents App** | Custom scenario RAG via Data Stores/HTTP | Custom LLM step transforms | Tool-calling agents (Web Search, Extractor) | **BYOK** (OpenAI, Claude, Gemini) | Dynamic AI credit billing |
| **n8n** | `AVAILABLE` | In-editor AI workflow assistant | Custom LangChain AI Agents | Native **Vector Store & RAG Nodes** | Custom LLM analytics pipelines | Industry-leading LangChain tool-calling agents | **Multi-Provider BYOK + Local Ollama** | Execution-based pricing (unlimited steps/exec) |
| **Process Street** | `PLAN RESTRICTED` | **Process AI** SOP workflow drafting | Compliance AI Agent (*Cora*) | SOP `Pages` knowledge base | Run summarization & compliance monitoring | Official **MCP Support** | SOC 2 / ISO 27001 / HIPAA readiness | Quote-based plans |
| **PandaDoc** | `AVAILABLE` | AI document/proposal drafting & summarization | `NOT AVAILABLE` | Contract/Content Library | Contract data extraction | Official **MCP Integrations** (ChatGPT/Claude) | SOC 2 / HIPAA | Available across plans |
| **DocuSign** | `PLAN RESTRICTED` | Agreement templates & Maestro automation | `NOT AVAILABLE` | **Agreement Manager AI** contract repository | Renewal dates, obligations & risk extraction | Maestro workflows | SOC 2 / HIPAA / GDPR | Gated to IAM tiers (~500 docs/user/yr allowance) |
| **OUR SAAS** *(Target — Ph 18–19, 24)* | **Full Native** | **AI Event Planning, Form Gen, Workflow Gen & Marketing/Docs Assistants** | **AI Registration Assistant & RAG Attendee Support Agent** | **Tenant-Isolated Vector Knowledge Base & RAG** *(Ph 90)* | **AI Form Optimization + AI Business Analytics & Anomaly Insights** *(Ph 94, 98, 125)* | **Tool Registry, Evaluation Harnesses & Guardrails** *(Ph 91)* | **Centralized Multi-Provider Gateway, Prompt Versioning & Token Metering** *(Ph 86–89)* | **Per-tenant token/cost metering & quota enforcement** *(Ph 89, 132)* |

---

# Deliverable 5: Integration Comparison

*Compares connectivity, APIs, webhooks, and developer extensibility across all 21 competitors as of `2026-12-30`.*

| Competitor | Native Connector Breadth | CRM Sync Depth | Payment Gateway Breadth | iPaaS Ecosystem | Webhooks | Public REST API & Auth Model | Rate / Volume Constraints | Developer Portal, SDKs & MCP |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Jotform** | **100+ native** (CRM, Storage, Marketing, PM, Zoom) | Salesforce, HubSpot, Pipedrive, Zoho + CRM Prefill | **40+ gateways** (Stripe, PayPal, Square, Auth.Net, Braintree, Mollie, GoCardless) | Zapier, Make, n8n, Power Automate | Outbound HTTP POST (HMAC signing `UNVERIFIED`) | REST API v1 (`api`, `eu-api`, `hipaa-api`, Ent `/API`); static `APIKEY` (Read/Full) | **1K–100K calls/day** (reset midnight EST); Ent Unlimited | API docs, **6 SDKs** (PHP, Python, Node, Java, C#, Ruby) |
| **Typeform** | ~100+ native (HubSpot, Sheets, Slack, Notion, Airtable) | HubSpot, Pipedrive; Salesforce gated higher | Stripe only (1 gateway) | Zapier, Make | Outbound webhooks (`Basic+`) | REST API (Create, Responses, Webhooks); OAuth2 / Personal Token | Enterprise burst limits `UNVERIFIED` | `developer.typeform.com`, Embed SDK |
| **Formstack** | Native enterprise connectors (M365, Google, Box, Dropbox) | **Deepest native Salesforce Force.com** + HubSpot | 5 gateways (Stripe, PayPal, Auth.Net, Chargify, Cybersource) | Zapier, Make | Outbound webhooks (`Paid`) | Modern **Forms V2025 REST API** (OpenAPI); Admin-managed PATs | Paid plans only | `developers.formstack.com`, OpenAPI, **`LLMs.txt`** |
| **Paperform** | Direct Sheets, Notion, Slack, Mailchimp, HubSpot, Calendar | HubSpot, Pipedrive, Salesforce (via connectors/Stepper) | 4 gateways (Stripe, PayPal, Braintree, Square; 0% fee) | Stepper, Zapier, Make | Outbound webhooks (`Pro+`) | Tiered REST API (`Standard` Pro+ / `Business` Bus+) | Tier-gated endpoints | REST API docs + **Official MCP Server** |
| **Fillout** | High-depth database/SaaS connectors | **Deep bidirectional Airtable, Notion, HubSpot, Salesforce** | Stripe (`Free+`) | Zapier, Make | Outbound webhooks (`Free+`) | Public REST API (`Free+`) | Exact rate limits `UNVERIFIED` | REST API docs, webhooks, embed options |
| **Cognito Forms** | Smaller native library (Twilio, TextMagic, GA) | External via Zapier/Make/Power Automate | 4 gateways (Stripe, Square, PayPal, Cognito Pay) | Zapier, Make, Power Automate | JSON Webhooks (`Business+`) | REST API (`Business+`) | **50,000 API calls/mo** (`Business`); custom `Ent` | REST API & JSON webhook docs (`Business+`) |
| **SurveyMonkey** | **200+ native** (Teams, Slack, Tableau, Power BI, Mailchimp) | Salesforce, HubSpot, Marketo, Zendesk | Stripe (`Team+`) | Zapier, Make | Webhooks (`API plans`) | Mature REST API v3; OAuth2 | High-volume API gated to developer/Enterprise | `developer.surveymonkey.com`, OAuth app portal |
| **Tally** | Notion, Airtable, Sheets, Slack, Coda, HubSpot (`Free`) | External sync (HubSpot, Notion, Airtable) | Stripe (`Free`, 0% fee) | Zapier, Make | Outbound webhooks (`Free`) | Public REST API (`api.tally.so`); Bearer auth (`Free`) | **100 req/min** (Free+) | `developers.tally.so` + **Official MCP Server** |
| **Zoho Forms** | Deep **45+ app Zoho Suite** + Sheets, Mailchimp | Deepest native **Zoho CRM** (post-approval push) + Salesforce | 5 gateways (Stripe, PayPal, Razorpay, Square, Zoho Checkout) | Zoho Flow, Zapier | Native outbound webhooks | Webhooks + Zoho Flow/Creator extensions | Standalone Forms REST rate limits `UNVERIFIED` | Zoho developer ecosystem extensions |
| **Microsoft Forms** | Tight native **M365** (Teams, Excel, SharePoint, OneDrive) | Dynamics 365 via Power Automate | None | Power Automate, Zapier | Via Power Automate | Direct standalone CRUD Forms API `UNVERIFIED` (uses Graph/Power Platform) | M365 tenant limits | Power Platform / Graph connectors |
| **Cvent** | Enterprise Martech & hospitality connectors (Zoom, Webex, Concur) | Deep Salesforce, HubSpot, Marketo, Eloqua | Integrated merchant processors (PCI L1) | Enterprise iPaaS | Webhooks (`Enterprise`) | Comprehensive REST API (events, attendees, sessions, surveys) | Pro restricted (**~1K/day**); Ent **15K+/day** | Cvent Developer Hub, widget APIs |
| **Eventbrite** | Mailchimp, Meta/IG Ads, Zoom, WordPress, GA | Salesforce, HubSpot via connectors/Zapier | Eventbrite Payment Processing (Cards, PayPal, Apple Pay) | Zapier, Make | Native outbound webhooks | Public **REST API v3** (JSON) | Standard public API limits | Eventbrite Platform docs, embedded checkout |
| **Bizzabo** | Enterprise Martech & streaming connectors | Deep Salesforce/MCAE, HubSpot, Marketo, Eloqua | Integrated ticketing payments (PCI SAQ D v4) | Zapier, webhooks | Native webhooks | **OpenAPI 3.0.1 REST API** | Annual contract gated | `developers.bizzabo.com` (Stoplight), CSS/JS |
| **Whova** | Pre-built connectors (Zoom, Eventbrite, select AMS) | HubSpot, Mailchimp, AMS connectors | Stripe | Zapier | Limited/closed | **No broad open public REST API** (custom Ent `UNVERIFIED`) | Closed ecosystem | `NOT AVAILABLE` |
| **Swoogo** | **30+ free native integrations** included on all plans | Bidirectional Salesforce, HubSpot, Marketo | Multi-gateway PCI L1 | Zapier, webhooks | Enterprise webhooks | Public **REST API v1 (~140 endpoints)** via **OAuth2 client-credentials** | Plan-tier gated | `developer.swoogo.com` + **Official MCP Server** |
| **Zapier** | **10,000+ SaaS apps (90,000+ actions)** — #1 in market | Every major CRM globally | Connects to Stripe, PayPal, QuickBooks, etc. | Is an iPaaS | Webhooks by Zapier (`Prof+`) | Developer Platform APIs & API by Zapier | Per-task billing (750–2K+ tasks) | `platform.zapier.com`, CLI, SDK, **Zapier MCP** |
| **Make** | **2,000+ app modules** + arbitrary HTTP/GraphQL/SOAP | Every major CRM globally | Connects to Stripe, PayPal, Xero, QuickBooks | Is an iPaaS | Native custom webhooks | **Make REST API** (`Paid`, scoped user tokens) | Credit-based (1K Free / 10K Core) | `developers.make.com`, Custom Apps SDK, CLI |
| **n8n** | Hundreds of built-in + community + raw DB/HTTP/Redis nodes | Any CRM via built-in or HTTP nodes | Connects to Stripe/PayPal APIs | Is an iPaaS/Orchestrator | Native trigger & outbound webhooks | Public REST API (workflows, credentials, executions) | Execution-based (Free self-host / 2.5K–40K+) | `docs.n8n.io`, Custom Node & Workflow SDKs, Git |
| **Process Street** | Native Slack, Teams, Salesforce + iPaaS | Salesforce + Zapier/Tray | None (external via iPaaS) | Zapier, Make, Power Automate, Tray.io | Webhooks (`Paid`) | Public REST API (workflows, runs, data sets) | Exact rate limits `UNVERIFIED` | REST API docs + **Official MCP Support** |
| **PandaDoc** | Google Workspace, Slack, Zapier, Make | Deep bidirectional Salesforce, HubSpot, Pipedrive, Zoho (`Bus+`) | 4 gateways (Stripe, PayPal, Square, QuickBooks) | Zapier, Make | Status webhooks (`Paid`) | Developer REST API & embedded signing | Usage credits / Enterprise dev plans | `developers.pandadoc.com`, Embedded Signing SDK |
| **DocuSign** | **1,000+ pre-built enterprise integrations** (M365, Google, Workday, SAP, ServiceNow) | Deep Salesforce, Dynamics 365, SAP | 5 gateways (Stripe, Braintree, Auth.Net, CyberSource, Zuora) | Zapier, Make, Power Automate | Connect webhooks | eSignature, Rooms, Click, Monitor, Maestro REST/SOAP APIs | Production API from **$50/mo**; **100 auto-sends/u/yr** cap | `developers.docusign.com`, Free Sandbox, **5+ SDKs** (Node, C#, Java, Python, PHP) |
| **OUR SAAS** *(Target — Ph 23, 28)* | **Curated Integration Marketplace + Encrypted OAuth Vault** *(Ph 116–117)* | **Native Unified CRM + External CRM Connectors** *(Ph 22–23)* | **Pluggable Payment Provider Abstraction + Financial Ledger** *(Ph 20)* | **Inbound/Outbound Signed Webhooks + Zapier/Make/n8n** *(Ph 118)* | **Inbound & Outbound HMAC-Signed Webhooks + Retry Logs** *(Ph 118, 143)* | **OpenAPI REST API, Scoped API Keys & OAuth2** *(Ph 119, 142)* | **Transparent Tiered Rate Limits & Quota Telemetry** *(Ph 132, 142)* | **Developer Portal, Interactive Sandbox, Webhook Debugger & SDKs** *(Ph 141–144)* |

---

# Deliverable 6: Evidence and Confidence Register

## 6.1 Primary Official Evidence URL Register (All 21 Competitors — Research Date: `2026-12-30`)

| Evidence ID | Competitor | Official Evidence URLs | Research Date | Overall Confidence | Upstream Reference |
| :---: | :--- | :--- | :---: | :---: | :--- |
| `EV-01` | **Jotform** | `https://www.jotform.com/`, `https://www.jotform.com/pricing/`, `https://www.jotform.com/features/`, `https://www.jotform.com/products/workflows/`, `https://www.jotform.com/products/sign/`, `https://www.jotform.com/products/pdf-editor/`, `https://www.jotform.com/ai/agents/`, `https://www.jotform.com/security/`, `https://www.jotform.com/enterprise/`, `https://api.jotform.com/docs/` | `2026-12-30` | `HIGH` | `DOC-002` §8.1 (`SRC-01`–`SRC-20`) |
| `EV-02` | **Typeform** | `https://www.typeform.com/`, `https://www.typeform.com/pricing/`, `https://developer.typeform.com/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-001` + `2026-12-30` verification |
| `EV-03` | **Formstack** | `https://www.formstack.com/`, `https://www.formstack.com/pricing`, `https://developers.formstack.com/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-002` + `2026-12-30` verification |
| `EV-04` | **Paperform** | `https://paperform.co/`, `https://paperform.co/pricing/`, `https://papersign.com/`, `https://stepper.io/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-003` + `2026-12-30` verification |
| `EV-05` | **Fillout** | `https://www.fillout.com/`, `https://www.fillout.com/pricing`, `https://www.fillout.com/help/fillout-rest-api` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-004` + `2026-12-30` verification |
| `EV-06` | **Cognito Forms** | `https://www.cognitoforms.com/`, `https://www.cognitoforms.com/pricing`, `https://www.cognitoforms.com/features/hipaa-compliance` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-005` + `2026-12-30` verification |
| `EV-07` | **SurveyMonkey** | `https://www.surveymonkey.com/`, `https://www.surveymonkey.com/pricing/`, `https://developer.surveymonkey.com/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-006` + `2026-12-30` verification |
| `EV-08` | **Tally** | `https://tally.so/`, `https://tally.so/pricing`, `https://developers.tally.so/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-007` + `2026-12-30` verification |
| `EV-09` | **Zoho Forms** | `https://www.zoho.com/forms/`, `https://www.zoho.com/forms/pricing.html` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-008` + `2026-12-30` verification |
| `EV-10` | **Microsoft Forms** | `https://www.microsoft.com/en-us/microsoft-365/online-surveys-polls-quizzes`, `https://www.microsoft.com/en-us/microsoft-365/copilot`, `https://learn.microsoft.com/en-us/forms-pro/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-009` + `2026-12-30` verification |
| `EV-11` | **Cvent** | `https://www.cvent.com/`, `https://www.cvent.com/en/event-management-software`, `https://www.cvent.com/en/trust-center` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-010` + `2026-12-30` verification |
| `EV-12` | **Eventbrite** | `https://www.eventbrite.com/`, `https://www.eventbrite.com/organizer/pricing/`, `https://www.eventbrite.com/security/`, `https://www.eventbrite.com/platform/api` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-011` + `2026-12-30` verification |
| `EV-13` | **Bizzabo** | `https://www.bizzabo.com/`, `https://www.bizzabo.com/security`, `https://developers.bizzabo.com/` | `2026-12-30` | `MEDIUM`–`HIGH` | `DOC-003` `SRC-012` + `2026-12-30` verification |
| `EV-14` | **Whova** | `https://whova.com/`, `https://whova.com/pricing/`, `https://whova.com/features/event-check-in/` | `2026-12-30` | `MEDIUM`–`HIGH` | `DOC-003` `SRC-013` + `2026-12-30` verification |
| `EV-15` | **Swoogo** | `https://swoogo.events/`, `https://swoogo.events/pricing/`, `https://developer.swoogo.com/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-014` + `2026-12-30` verification |
| `EV-16` | **Zapier** | `https://zapier.com/`, `https://zapier.com/pricing`, `https://zapier.com/security`, `https://platform.zapier.com/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-015` + `2026-12-30` verification |
| `EV-17` | **Make** | `https://www.make.com/`, `https://www.make.com/en/pricing`, `https://www.make.com/en/security`, `https://developers.make.com/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-016` + `2026-12-30` verification |
| `EV-18` | **n8n** | `https://n8n.io/`, `https://n8n.io/pricing/`, `https://docs.n8n.io/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-017` + `2026-12-30` verification |
| `EV-19` | **Process Street** | `https://www.process.st/`, `https://www.process.st/pricing/`, `https://www.process.st/security/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-018` + `2026-12-30` verification |
| `EV-20` | **PandaDoc** | `https://www.pandadoc.com/`, `https://www.pandadoc.com/pricing/`, `https://developers.pandadoc.com/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-019` + `2026-12-30` verification |
| `EV-21` | **DocuSign** | `https://www.docusign.com/`, `https://www.docusign.com/products-and-pricing`, `https://developers.docusign.com/` | `2026-12-30` | `HIGH` | `DOC-003` `SRC-020` + `2026-12-30` verification |

---

## 6.2 Missing Evidence Audit & Explicit `UNVERIFIED` Cell Register (Task 5 — All 13 Matrix Cells)

Per strict governance rules (*"No unsupported feature classifications; all unavailable evidence must be marked UNVERIFIED"*), every single one of the **13 `UNVERIFIED` cells** in Deliverable 1 is explicitly itemized below alongside sub-feature missing evidence carried from Prompts 002–003:

| ID | Matrix Cell `(Category × Competitor)` | Research Date | Missing Evidence & Reason for `UNVERIFIED` Classification | Required Verification Action (If Needed Later) |
| :---: | :--- | :---: | :--- | :--- |
| `UV-M01` | **16. AI assistants × Formstack** | `2026-12-30` | Official docs confirm `LLMs.txt` on Forms V2025 API, but native in-app generative AI assistants in core self-serve plans were not publicly confirmed. | Verify inside an active Formstack Suite trial or sales demo. |
| `UV-M02` | **15. Approval management × Fillout** | `2026-12-30` | Fillout Workflows handles post-submission routing/DB updates, but a dedicated multi-step human approval inbox/quorum engine was not publicly verified. | Inspect Fillout Workflows node catalog in live account. |
| `UV-M03` | **27. Enterprise security × Fillout** | `2026-12-30` | Data protection & zero-training AI stance are documented and custom Enterprise audits offered, but public SOC 2 Type II, ISO 27001, and HIPAA BAA attestations were unavailable. | Request Fillout security trust packet / Enterprise compliance disclosure. |
| `UV-M04` | **16. AI assistants × Cognito Forms** | `2026-12-30` | Public documentation emphasizes deterministic calculations, repeating tables, and portals; no native generative AI assistant pillar was publicly verified. | Monitor Cognito Forms product release notes. |
| `UV-M05` | **27. Enterprise security × Tally** | `2026-12-30` | EU hosting, GDPR, cookie-free forms, and Business data retention are verified, but SAML SSO, SCIM, SOC 2 Type II, and HIPAA BAA availability were not publicly confirmed. | Confirm Enterprise security roadmap directly with Tally. |
| `UV-M06` | **24. APIs × Microsoft Forms** | `2026-12-30` | Automation relies on Power Automate connectors, Excel sync, and Microsoft Graph; a direct standalone full-CRUD public REST API for Microsoft Forms remains unverified. | Audit current Microsoft Graph beta/v1.0 endpoints for Forms CRUD. |
| `UV-M07` | **09. Quizzes × Cvent** | `2026-12-30` | Live polls, Q&A, and post-event surveys are verified in Attendee Hub, but a dedicated auto-graded quiz/assessment rubric engine was not publicly verified. | Confirm with Cvent Attendee Hub module documentation. |
| `UV-M08` | **27. Enterprise security × Eventbrite** | `2026-12-30` | PCI DSS Level 1, SOC 2/3, GDPR, and pentesting are verified, but enterprise SAML SSO, SCIM provisioning, and multi-department RBAC/RLS governance were not publicly verified. | Confirm custom high-volume Eventbrite enterprise security controls. |
| `UV-M09` | **15. Approval management × Bizzabo** | `2026-12-30` | Conditional registration routing and campaign workflows are verified, but a dedicated multi-step human approval management workflow was not publicly confirmed. | Verify inside Bizzabo Event Experience OS admin docs. |
| `UV-M10` | **07. Conditional logic × Whova** | `2026-12-30` | Registration and abstract submission forms are verified, but the depth of multi-rule conditional logic/branching inside forms was not conclusively documented publicly. | Inspect Whova Registration Form builder live. |
| `UV-M11` | **27. Enterprise security × Whova** | `2026-12-30` | GDPR alignment, 2FA, penetration testing, and no raw card storage are verified, but formal SOC 2 Type II, ISO 27001, HIPAA, and SAML/SCIM SSO were unverified. | Request Whova formal security & compliance attestation package. |
| `UV-M12` | **26. White-labeling × Make** | `2026-12-30` | Make focuses on direct SaaS workflow usage; availability of a full white-label or embedded custom-domain reseller program was not verified in public pages. | Verify with Make Enterprise / Partner team. |
| `UV-M13` | **26. White-labeling × Process Street** | `2026-12-30` | External guest forms/tasks are verified, but full custom-domain white-labeling and branding removal were not publicly verified on quote-only pages. | Confirm during Process Street Enterprise pricing inquiry. |

### Additional Sub-Feature Evidence Gaps Carried Forward (`DOC-002` & `DOC-003`)
* **Enterprise Exact Pricing & SLAs**: Custom quote-only Enterprise floors and contractual SLA credit schedules remain `UNVERIFIED` for Jotform, Typeform, Formstack, SurveyMonkey, Cvent, Bizzabo, Whova, Process Street, PandaDoc, and DocuSign IAM Enterprise.
* **Granular Sub-Quotas & Rate Limits**: Exact Jotform AI Agent voice/SMS quotas (`UV-03`), Jotform/Typeform/Fillout/Zoho/Process Street exact per-second API burst rate limits and HMAC webhook signing headers, and HIPAA BAA status for Zapier/Make/Paperform plus n8n Cloud SOC 2 Type II certification scope remain `UNVERIFIED`.

---

## Acceptance Criteria Verification (`PROMPT 004`)

* [x] **No unsupported feature classifications**: Every one of the 588 cells (28 categories × 21 competitors) uses strictly the 6 mandated classifications (`AVAILABLE`, `PARTIALLY AVAILABLE`, `NOT AVAILABLE`, `ENTERPRISE ONLY`, `PLAN RESTRICTED`, `UNVERIFIED`) backed by official evidence from Prompts 002, 003, and `2026-12-30` verification.
* [x] **All competitor names included**: All 21 researched competitors (**Jotform, Typeform, Formstack, Paperform, Fillout, Cognito Forms, SurveyMonkey, Tally, Zoho Forms, Microsoft Forms, Cvent, Eventbrite, Bizzabo, Whova, Swoogo, Zapier, Make, n8n, Process Street, PandaDoc, DocuSign**) are included across every deliverable.
* [x] **All 28 feature categories covered**: Authentication through Developer tools (Categories `01`–`28`) evaluated with explicit rubrics and exact verified counts.
* [x] **All unavailable evidence marked `UNVERIFIED`**: All 13 unverified cells (`UV-M01`–`UV-M13`) plus secondary sub-feature gaps are logged transparently in Deliverable 6.
* [x] **All 6 required deliverables produced**: Master Comparison Matrix, Feature Coverage Summary, Enterprise Feature Comparison, AI Capability Comparison, Integration Comparison, and Evidence & Confidence Register.
* [x] **Output path & code governance**: Saved to `docs/research/04_COMPETITOR_FEATURE_MATRIX.md`. Zero application code modified. Awaiting user approval before proceeding to `PROMPT 005`.
