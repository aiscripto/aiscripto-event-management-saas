# PROMPT 002 — Jotform Functional Benchmark Research

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-002-JOTFORM-BENCHMARK` |
| **Prompt Number** | `PROMPT 002` |
| **Prompt Title** | Jotform Functional Benchmark Research |
| **Phase** | Phase 01 — Product Discovery (Batch 01: Prompts 001–010) |
| **Research Date** | `2026-12-30` |
| **Primary Reference** | `https://www.jotform.com/` (Official Product Pages, Help Center, Pricing, Security, Enterprise & API Documentation) |
| **Upstream Dependency** | `DOC-001-PRODUCT-VISION` (`docs/product/01_PRODUCT_VISION.md` — Benchmark Principle §2.3 & Hypothesis `A-02`) |
| **Downstream Consumers** | `PROMPT 003` (Competitor Research), `PROMPT 004` (Market Opportunities), `PROMPT 005` (Product Positioning), `PROMPT 006–009` (PRD & Functional Requirements), Phases 10–28 |
| **Research Scope** | Functional competitive intelligence only — no proprietary code, branding, or UI copying; zero application code written |
| **Status** | Completed — Awaiting User Approval |

---

## Methodology, Classification Taxonomy & Epistemic Rules

This benchmark evaluates Jotform's publicly documented functional capabilities across **23 required research areas** using official Jotform documentation, product pages, help center guides, security disclosures, pricing pages, and developer API documentation as of **`2026-12-30`**.

### Availability Status Taxonomy
Every evaluated capability is assigned one of six mandatory classifications:
* **`AVAILABLE`**: Documented as generally available across standard Jotform accounts (including Starter/Free), though subject to plan usage quotas.
* **`PARTIALLY AVAILABLE`**: Core capability exists natively or via widgets/workarounds, but lacks full end-to-end native depth (e.g., requires combining separate forms/widgets rather than a dedicated domain engine).
* **`NOT AVAILABLE`**: Explicitly documented by Jotform as unsupported or absent in the referenced scope.
* **`ENTERPRISE ONLY`**: Explicitly restricted to **Jotform Enterprise** contracts (unavailable on Starter, Bronze, Silver, or Gold plans).
* **`PLAN RESTRICTED`**: Available only on specific paid tiers (e.g., Bronze+, Gold+, or scaled by plan caps such as HIPAA on Gold/Enterprise or branding removal on Bronze+).
* **`UNVERIFIED`**: Not conclusively confirmed in official public Jotform documentation on the research date. *Per governance rules, missing documentation is NEVER treated as proof that a feature does not exist.*

### Confidence Level Definitions
* **`HIGH`**: Directly verified across official Jotform product documentation, Help Center guides, or API reference pages on `2026-12-30`.
* **`MEDIUM`**: Verified via official summary pages or cross-referenced secondary documentation where exact sub-tier numerical limits or edge behaviors require confirmation in an active account or sales call.
* **`LOW / UNVERIFIED`**: Publicly undisclosed (e.g., custom Enterprise pricing, unpublished rate limits, or contract-negotiated parameters).

---

## Deliverable 1: Jotform Product Overview

### 1.1 Platform Identity & Architectural Positioning
Jotform (`https://www.jotform.com/`) is a horizontal, no-code online form builder and data-collection suite that has expanded from standalone web forms into a multi-product workspace ecosystem (`My Workspace`). Its architecture centers on **the Form as the primary atomic entity**, around which adjacent modules attach:

| Jotform Ecosystem Product | Primary Functional Role | Primary Official Source |
| :--- | :--- | :--- |
| **Jotform Form Builder** | No-code drag-and-drop web form creator (Classic & Card layouts, 20,000+ templates, conditional logic, calculations, widgets) | `https://www.jotform.com/features/` |
| **Jotform Tables** | Spreadsheet-database hybrid workspace for storing, filtering, editing, and viewing submissions (Table, Card, Calendar, Uploads views) | `https://www.jotform.com/products/tables/` |
| **Jotform Inbox** | Email-style submission review, commenting, tagging, and approval response hub | `https://www.jotform.com/help/` |
| **Jotform Workflows** *(evolved from Jotform Approvals)* | Visual drag-and-drop workflow and multi-step approval automation triggered by form submissions | `https://www.jotform.com/products/workflows/` |
| **Jotform PDF Editor & Smart PDF Forms** | Dynamic PDF generation from submissions and conversion of static fillable PDFs into online HTML forms | `https://www.jotform.com/products/pdf-editor/` |
| **Jotform Sign** | Dedicated e-signature document builder, signer routing, and legally binding audit trails (ESIGN, UETA, eIDAS) | `https://www.jotform.com/products/sign/` |
| **Jotform Report Builder & Form Analytics** | Visual presentation-style report generator from submission data and form traffic/conversion analytics | `https://www.jotform.com/products/report-builder/` |
| **Jotform Apps** | No-code mobile-friendly web app container bundling multiple forms, links, and content pages | `https://www.jotform.com/products/apps/` |
| **Jotform Mobile Forms** | Native iOS/Android app supporting form creation, push alerts, Offline Mode, Kiosk Mode, QR/barcode scanning, and geolocation | `https://www.jotform.com/products/mobile-forms/` |
| **Jotform AI Agents & AI Form Generator** | Prompt-based form creation and trainable multi-channel conversational AI agents connected to forms, workflows, and knowledge bases | `https://www.jotform.com/ai/agents/` |
| **Jotform Teams** *(Enterprise)* | Shared multi-user workspaces with role-based permissions and departmental asset ownership | `https://www.jotform.com/enterprise/` |
| **Jotform Enterprise** | Dedicated-instance deployment with SAML 2.0 SSO, SCIM/JIT, white-labeling, custom domains, local data residency, audit logs, and unlimited quotas | `https://www.jotform.com/enterprise/` |

### 1.2 Core Architectural Characteristic (Benchmark Relevance to `DOC-001`)
Jotform exemplifies a **form-centric horizontal platform**: nearly every workflow, payment, document, event registration, and AI conversation originates from or maps back to a form submission. While this gives Jotform exceptional breadth and fast time-to-value for general data capture, **domain-specific event management** (multi-tier ticketing engines, native automated waitlists, ticket transfers/refunds reconciliation, session attendance tracking, badge management, custom SEO event websites, native CRM contact graphs, and multi-channel email/SMS marketing campaigns) is either assembled via third-party widgets/separate forms (`PARTIALLY AVAILABLE`) or absent as a native unified domain. This empirical observation directly informs **Hypothesis `A-02`** from `docs/product/01_PRODUCT_VISION.md`.

---

## Deliverable 2: Complete Functional Inventory

*Research Date for all entries: `2026-12-30`.*

| # | Research Area | Core Sub-Capabilities Evaluated | Availability Status | Plan / Tier Gating | Confidence | Primary Official Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **01** | Account & Workspace Management | Personal `My Workspace`, folders, asset hub, usage dashboard; multi-user workspaces (`Jotform Teams`) | `AVAILABLE` (single-user) / `ENTERPRISE ONLY` (multi-user Teams) | Starter–Gold: 1 user only; Enterprise: multi-user Admin Console | `HIGH` | `https://www.jotform.com/pricing/` |
| **02** | Form Builder | Classic multi-field forms, Card (one-question-per-page) forms, Smart PDF conversion, AI-assisted creation | `AVAILABLE` | Active form caps (5 / 25 / 50 / 100 / Unlimited) & fields-per-form caps (100–1,000+) | `HIGH` | `https://www.jotform.com/features/` |
| **03** | Drag-and-Drop Editor | Visual canvas, Form Designer, themes, custom CSS injection (Classic), multi-page breaks, live preview | `AVAILABLE` | Branding removal `PLAN RESTRICTED` (Bronze+); CSS injection applies to Classic layout | `HIGH` | `https://www.jotform.com/features/` |
| **04** | Form Field Library | Basic fields (text, email, address, phone, date, appointment, file upload, signature, input table), Payments, hundreds of Widgets | `AVAILABLE` | Upload storage & fields-per-form `PLAN RESTRICTED`; some widgets require third-party keys | `HIGH` | `https://www.jotform.com/widgets/` |
| **05** | Conditional Logic | Show/Hide Field, Update/Calculate Field, Enable/Require/Mask Field, Skip/Hide Page, Change Thank You Page, Change Email Recipient | `AVAILABLE` | All plans | `HIGH` | `https://www.jotform.com/features/conditional-logic/` |
| **06** | Calculations | Form Calculation widget (arithmetic, math functions), Calculation Values on options, conditional math, passing totals to Payment gateways | `AVAILABLE` | All plans (payment processing gated by monthly payment caps) | `HIGH` | `https://www.jotform.com/help/` |
| **07** | Form Templates | 20,000+ pre-built form templates across industries + templates for Cards, PDFs, Sign, Tables, Workflows, Apps, AI Agents | `AVAILABLE` | All plans (templates with payments/HIPAA/Sign subject to plan caps) | `HIGH` | `https://www.jotform.com/form-templates/` |
| **08** | Form Publishing | Direct URL, QR code, Embed (iFrame, JS, Lightbox, Popup, Source), Assign Forms, Prefill (Manual/Form/Tables/CRM), Save & Continue Later, Custom Domains | `AVAILABLE` (standard) / `ENTERPRISE ONLY` (full custom domain hosting) | Custom domain white-labeling primarily `ENTERPRISE ONLY` | `HIGH` | `https://www.jotform.com/products/prefill/` |
| **09** | Submission Management | Jotform Tables (Spreadsheet/Card/Calendar/Upload views), Jotform Inbox, search/filter, inline edit, CSV/Excel/PDF export, incomplete drafts | `AVAILABLE` | Monthly submission caps (100–10,000+) & Total Submission Storage caps (500–100,000+) `PLAN RESTRICTED` | `HIGH` | `https://www.jotform.com/products/tables/` |
| **10** | Surveys & Quizzes | Survey Maker, Star/Scale/Matrix ratings, conditional branching, Quiz Form app/tool with scoring & results, polls | `AVAILABLE` | Standard submission & form view caps apply | `HIGH` | `https://www.jotform.com/products/survey-maker/` |
| **11** | Payments | 40+ gateways (Stripe, PayPal, Square, Authorize.Net, Braintree, Mollie, GoCardless), Product List, Subscriptions, Donations, Coupons, Tax, Shipping, 0% Jotform fee | `AVAILABLE` | Monthly Payment Submissions `PLAN RESTRICTED` (10 / 100 / 250 / 1,000 / Unlimited) | `HIGH` | `https://www.jotform.com/integrations/category/payment-processing` |
| **12** | Event Registration | Registration templates, Product List tickets, Ticket Purchases & Inventory widgets, Appointment slots, QR code widget + Check-in form workaround | `PARTIALLY AVAILABLE` | Payment/submission limits apply; lacks native unified ticketing/waitlist/transfer/session-tracking engine | `HIGH` | `https://www.jotform.com/form-templates/category/event-registration` |
| **13** | Workflow Automation | Jotform Workflows visual canvas: form triggers, If/Else, Conditional Branch, Split/Merge parallel branches, Wait/Delay, Tasks, Emails, PDF/Sign actions | `AVAILABLE` | Subject to account form/submission/Sign limits; enterprise multi-user routing scales in Enterprise | `HIGH` | `https://www.jotform.com/products/workflows/` |
| **14** | Approval Processes | Single & Group Approvals, Approve/Deny/Comment actions, multi-step routing, Inbox/Mobile approval tracking, approval audit trail | `AVAILABLE` | All plans (advanced multi-user RBAC & org directory integration `ENTERPRISE ONLY`) | `HIGH` | `https://www.jotform.com/products/workflows/` |
| **15** | Document Generation | Jotform PDF Editor (branded submission PDFs, auto-email attach, cloud sync) & Smart PDF Forms (map HTML form back onto original static PDF) | `AVAILABLE` | Upload storage & submission limits apply | `HIGH` | `https://www.jotform.com/products/pdf-editor/` |
| **16** | E-Signatures | Jotform Sign builder, field auto-detection, signer order, Sign Inbox, legally binding Audit Trail (IP, timestamp, signer metadata), ESIGN/UETA/eIDAS | `AVAILABLE` | Monthly Signed Documents `PLAN RESTRICTED` (10 / 100 / 250 / 1,000 / Unlimited) | `HIGH` | `https://www.jotform.com/products/sign/` |
| **17** | Integrations | 100+ native integrations (Salesforce, HubSpot, Google Sheets, Airtable, Slack, Mailchimp, Drive, Dropbox, Zoom, etc.), Zapier/Make, Webhooks | `AVAILABLE` | API-backed integrations subject to daily API call limits (`PLAN RESTRICTED`) | `HIGH` | `https://www.jotform.com/integrations/` |
| **18** | AI Functionality | AI Form Generator, Jotform AI Agents (web, phone/voice, SMS, WhatsApp, Messenger, Instagram, email), Knowledge Base training, form/workflow triggers, HIPAA via Gemini/Vertex AI | `AVAILABLE` | AI Agent counts (5 / 25 / 50 / 100 / Custom) & monthly conversations `PLAN RESTRICTED`; exact voice/SMS sub-quotas `UNVERIFIED` | `MEDIUM` | `https://www.jotform.com/ai/agents/` |
| **19** | Reporting & Analytics | Jotform Report Builder (auto-visual charts, branded decks, PDF/embed/live links), Form Analytics (views, submissions, conversion, drop-offs) | `AVAILABLE` | Monthly Form Views `PLAN RESTRICTED` (10K / 100K / 1M / 10M / Unlimited) | `HIGH` | `https://www.jotform.com/products/report-builder/` |
| **20** | Enterprise Security | 256-bit SSL, PCI DSS Level 1, GDPR/CCPA, Encrypted Forms 2.0 (end-to-end), HIPAA + BAA (`Gold` & `Enterprise`), SOC 2 Type II, SAML 2.0 SSO/Multi-SSO/SCIM, IP restrictions, Data Residency, Audit Logs | `PLAN RESTRICTED` / `ENTERPRISE ONLY` | SSL/PCI/GDPR: All; HIPAA: `Gold+`; SOC 2 dedicated env, SSO/SCIM, IP rules, Audit Logs, Local Residency: `ENTERPRISE ONLY` | `HIGH` | `https://www.jotform.com/security/` |
| **21** | Team Collaboration | Form Collaboration temporary links, Assign Forms, Table/Inbox sharing (`AVAILABLE`); Jotform Teams shared workspaces, sub-users, RBAC (`ENTERPRISE ONLY`) | `PARTIALLY AVAILABLE` (Standard) / `ENTERPRISE ONLY` (Multi-user Teams) | Standard plans strictly 1 user login; true multi-user Teams & sub-user RBAC `ENTERPRISE ONLY` | `HIGH` | `https://www.jotform.com/enterprise/` |
| **22** | APIs & Developer Tools | REST API v1 (`api.jotform.com`, `eu-api`, `hipaa-api`, Enterprise `/API`), Read/Full API keys, Webhooks API, SDKs (PHP, Python, Node.js, Java, C#, Ruby) | `AVAILABLE` | Daily API calls `PLAN RESTRICTED` (1K / 10K / 50K / 100K / Unlimited), reset midnight EST | `HIGH` | `https://api.jotform.com/docs/` |
| **23** | Subscription Plans & Restrictions | Starter ($0), Bronze ($39/mo or $34/mo yr), Silver ($49/mo or $39/mo yr), Gold ($129/mo or $99/mo yr), Enterprise (Custom); 50% Edu/Nonprofit standard discount; hard-cap enforcement | `AVAILABLE` | Multi-dimensional caps (monthly resetting vs non-resetting total storage); 30-day money-back guarantee | `HIGH` | `https://www.jotform.com/pricing/` |

---

## Deliverable 3: Feature-by-Feature Research (All 23 Research Areas)

---

### Area 01: Jotform Account and Workspace Management
* **Availability Status**: `AVAILABLE` (Personal Workspace) / `ENTERPRISE ONLY` (Multi-User Organization & Team Workspaces)
* **Purpose**: Provide a centralized dashboard (`My Workspace`) where users create, organize, filter, archive, and monitor all assets—forms, tables, sign documents, workflows, apps, reports, and AI agents—and monitor account consumption against plan limits.
* **User Workflow**:
  1. User signs up (email/password, Google, or Microsoft; or Enterprise SAML SSO).
  2. Lands in `My Workspace`, organizing assets into folders, favorites, shared items, and archive/trash.
  3. Opens the Account Usage panel (via avatar menu) to track monthly submissions, form views, payment submissions, signed documents, upload storage, and reset dates.
  4. In Enterprise, IT administrators manage organization-wide workspaces, departments (`Jotform Teams`), user provisioning (SCIM/JIT), and asset ownership transfers via the Admin Console.
* **Inputs**: Account credentials/SSO assertions, folder taxonomy, asset filters, archiving/purge actions, team membership assignments (Enterprise).
* **Outputs**: Organized asset directory, real-time quota telemetry, soft-deleted/purged storage reclamation, and role-scoped workspace views (Enterprise).
* **Dependencies**: Identity provider (for Enterprise SSO/SCIM), subscription tier quota engine, object storage accounting.
* **Source URL(s)**: `https://www.jotform.com/pricing/`, `https://www.jotform.com/help/408-understanding-your-account-usage-and-limits/`, `https://www.jotform.com/enterprise/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Jotform gates multi-user workspaces strictly behind Enterprise. Our platform (Phases 08–09) embeds native multi-tenant Organizations, Workspaces, Departments, and RBAC across SMB, Agency, Education, and Enterprise tiers from day one.

---

### Area 02: Form Builder
* **Availability Status**: `AVAILABLE` (`PLAN RESTRICTED` by active form count and fields-per-form caps)
* **Purpose**: Enable non-technical and advanced users to author responsive web forms across multiple UX paradigms without writing code.
* **User Workflow**:
  1. User selects creation mode: Start from Scratch, Use Template, Import Form (URL/clone/Smart PDF), or Generate with AI.
  2. Selects layout mode: **Classic Form** (all/multiple questions per page with optional page breaks) or **Card Form** (conversational single-question-per-card wizard).
  3. Configures form settings (title, status enabled/disabled/expiration date/submission limit, emails, conditions, thank-you page, integrations, encryption, accessibility warnings).
  4. Previews across Desktop, Tablet, and Mobile viewports before publishing.
* **Inputs**: Form metadata, layout selection, field schema, validation rules, autoresponder/notification templates, form status/expiration rules.
* **Outputs**: Hosted interactive HTML/JS web form, versioned internal form definition, embeddable asset, and linked Jotform Table.
* **Dependencies**: Field library, conditional logic engine, publishing/hosting CDN, submission storage.
* **Source URL(s)**: `https://www.jotform.com/features/`, `https://www.jotform.com/products/card-forms/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Supporting both multi-field Classic and conversational single-question/multi-step modes plus explicit draft/version/publishing lifecycles (Phase 11, Prompt 052) ensures full parity and superior governance.

---

### Area 03: Drag-and-Drop Editor
* **Availability Status**: `AVAILABLE` (Branding removal `PLAN RESTRICTED` to Bronze+)
* **Purpose**: Provide an interactive WYSIWYG authoring canvas for assembling form structure, layout, visual styling, and branding rapidly.
* **User Workflow**:
  1. Opens left-hand `Add Element` drawer (Basic, Payments, Widgets) and drags fields directly onto the form canvas.
  2. Reorders elements via drag-and-drop, toggles field shrinking (multi-column horizontal alignment), adds page breaks/section collapses, and clicks inline labels to edit copy directly.
  3. Opens right-hand `Properties` panel for element-specific settings (General, Options, Surveying, Advanced) and `Form Designer` panel for colors, fonts, themes, and custom CSS injection (Classic Forms).
* **Inputs**: Drag/drop layout operations, field property edits, theme selections, logo uploads, custom CSS rules (Classic layout).
* **Outputs**: Real-time rendered form canvas, responsive stylesheet configuration, instant multi-device preview.
* **Dependencies**: Browser DOM/WYSIWYG editor framework, theme engine, asset storage for logos/backgrounds.
* **Source URL(s)**: `https://www.jotform.com/features/`, `https://www.jotform.com/help/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Phase 11 (Prompts 046–049) must deliver deterministic JSON schema serialization behind a fast, accessible drag-and-drop studio with multi-column grid layout, design tokens, and strict CSS sanitization.

---

### Area 04: Form Field Library
* **Availability Status**: `AVAILABLE` (Fields per form `PLAN RESTRICTED`: 100 Starter / 250 Bronze / 500 Silver / 1,000 Gold / Unlimited Enterprise)
* **Purpose**: Supply a comprehensive catalog of standard input controls, specialized widgets, and commerce elements to cover diverse data collection scenarios.
* **User Workflow**:
  1. Author opens the `Add Element` panel categorized into **Basic** (Heading, Full Name, Email, Address, Phone, Date Picker, Appointment, Signature, Fill in the Blank, Short/Long Text, Paragraph, Dropdown, Single/Multiple Choice, Number, Image, File Upload, Time, Captcha, Spinner, Star/Scale Rating, Input Table, Divider, Section Collapse, Page Break), **Payments** (40+ gateways + Product List), and **Widgets** (hundreds of extensions including Form Calculation, Configurable List, Terms & Conditions, Dynamic Dropdowns, Geolocation/GPS, Image Picker, Inventory, Ticket Purchases, Spreadsheet to Form, QR Code, QR Code Reader, Voice Recorder).
  2. Drops element onto canvas and configures validation (required, character limits, input masking, file type/size caps, sub-labels, default values, unique field names).
* **Inputs**: Field type selection, option lists, validation constraints, widget-specific API keys (e.g., Google Maps for geolocation), file upload extensions/size bounds.
* **Outputs**: Validated form controls rendered at runtime, structured field keys mapped to Table columns and API payloads.
* **Dependencies**: Client/server validation runtime, file upload object storage, third-party widget iframes/APIs.
* **Source URL(s)**: `https://www.jotform.com/widgets/`, `https://www.jotform.com/features/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Rather than relying on fragile third-party widget iframes for core business logic (like ticketing inventory or QR scanning), our Phase 11 Field Library + Phase 14/15 native Event/Ticketing primitives make inventory, QR validation, and repeatable groups first-class, transactional citizens.

---

### Area 05: Conditional Logic
* **Availability Status**: `AVAILABLE`
* **Purpose**: Dynamically adapt form questions, requirements, calculations, page navigation, notifications, and completion screens based on respondent inputs.
* **User Workflow**:
  1. Author navigates to `Settings > Conditions` and chooses from six documented rule types:
     * **Show / Hide Field**: Toggle single or multiple fields based on `IF` rules (`ALL` or `ANY` match).
     * **Update / Calculate Field**: Copy values, concatenate text, or compute numeric/formula outputs into target fields.
     * **Enable / Require / Mask Field**: Dynamically enforce requiredness, read-only/disable states, or conditional input masks.
     * **Skip to / Hide a Page**: Branch multi-page forms to skip irrelevant sections.
     * **Change Thank You Page**: Display dynamic confirmation copy or redirect to conditional external URLs upon submission.
     * **Change Email Recipient**: Route notification/autoresponder emails dynamically (e.g., by department, region, or ticket tier).
  2. Defines trigger field, comparison operator (`Is Equal To`, `Contains`, `Greater Than`, `Is Filled`, etc.), value, and target action(s).
  3. Tests logic interactively in Preview mode.
* **Inputs**: Rule graph (IF predicates, boolean combinators `ALL`/`ANY`, THEN actions), live respondent form state.
* **Outputs**: Mutated DOM visibility/required states, dynamic page flow, computed field values, conditional redirects, and routed emails.
* **Dependencies**: Form schema field IDs, client-side reactive evaluation engine, server-side email routing engine.
* **Source URL(s)**: `https://www.jotform.com/features/conditional-logic/`, `https://www.jotform.com/help/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Phase 11 (Prompt 050) and Phase 12 (Prompt 054) must execute conditional logic deterministically on **both** client (instant UX) and server (tamper-proof validation and price/routing integrity), with cycle detection.

---

### Area 06: Calculations
* **Availability Status**: `AVAILABLE`
* **Purpose**: Perform real-time numeric, algebraic, pricing, scoring, and text/date calculations inside a form without manual entry or external spreadsheets.
* **User Workflow**:
  1. Author assigns numeric **Calculation Values** to options inside Single Choice, Multiple Choice, Dropdown, or Input Table fields.
  2. Adds either a **Form Calculation Widget** or an **Update/Calculate Field** condition.
  3. Builds expressions combining form fields, arithmetic operators (`+`, `-`, `*`, `/`), parentheses, and built-in math functions (e.g., `abs()`, `sqrt()`, `round()`, `floor()`, `ceil()`, `pow()`, `min()`, `max()`, trigonometric/date functions).
  4. Optionally links the calculated field directly to a Payment Gateway set to *User-Defined Amount* to collect dynamically calculated totals.
* **Inputs**: Field numeric values, option calculation weights, mathematical expressions, formula precision/decimal settings.
* **Outputs**: Live computed values displayed or hidden on the form, persisted in submission records, and optionally forwarded to payment checkout or PDFs.
* **Dependencies**: Form Calculation widget, conditional logic engine, payment gateway *User-Defined Amount* binding.
* **Source URL(s)**: `https://www.jotform.com/help/`, `https://www.jotform.com/widgets/calculation`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Phase 11 (Prompt 051) and Phase 20 (Payments) must enforce server-side recalculation for all monetary totals so client-side DOM manipulation can never alter checkout charges.

---

### Area 07: Form Templates
* **Availability Status**: `AVAILABLE`
* **Purpose**: Accelerate time-to-publish by providing ready-made, industry-categorized starting blueprints across forms, tables, PDFs, sign documents, workflows, apps, and AI agents.
* **User Workflow**:
  1. User browses the public Template Gallery (**20,000+ form templates** categorized by type—Order, Registration, Event Registration, Application, Booking, Survey, Consent—and industry—Healthcare, Education, Nonprofit, Business, HR, Real Estate).
  2. Previews a template live, clicks `Use Template`, clones it into `My Workspace`, and customizes fields, branding, and integrations.
  3. Users can also share custom templates publicly to the community gallery or privately within Enterprise `Jotform Teams`.
* **Inputs**: Search query, category/industry filters, template ID selection.
* **Outputs**: Cloned editable form/workflow/PDF/table instance in the user's workspace.
* **Dependencies**: Form Builder, PDF Editor, Sign Builder, Workflow Builder, Template Repository.
* **Source URL(s)**: `https://www.jotform.com/form-templates/`, `https://www.jotform.com/features/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Combine curated enterprise Event/Form/Document/Workflow template libraries (Phases 10, 11, 21) with AI-generated tailored templates (Phase 19) and multi-workspace agency template sharing (Phase 09).

---

### Area 08: Form Publishing
* **Availability Status**: `AVAILABLE` (Standard links/embeds/Prefill/Save & Continue) / `ENTERPRISE ONLY` (Full white-label Custom Domains with managed SSL)
* **Purpose**: Distribute forms across web, mobile, email, QR, and internal team channels while maximizing respondent conversion and pre-population accuracy.
* **User Workflow**:
  1. Author opens the `Publish` tab in Form Builder.
  2. Chooses distribution channel:
     * **Quick Share**: Copy direct URL, adjust access settings (Public, Private, Company Access), or send direct email invites.
     * **Embed**: Copy JavaScript embed, iFrame, Source Code, Feedback Button, Pop-up, or Lightbox snippets, plus CMS-specific instructions (WordPress, Wix, Squarespace, Shopify).
     * **QR Code**: Download/embed auto-generated QR code linking directly to the form.
     * **Assign Forms**: Assign to specific users/email lists with role permissions (Submit Only, Submit & View Later, Submit & Edit Later) and reminder schedules.
     * **Prefill**: Pre-populate respondent fields via Manual Prefill, Form Prefill, Tables Prefill, Smart PDF Prefill, or CRM Prefill (Salesforce, HubSpot, Airtable, Pipedrive, Monday.com).
     * **Save & Continue Later**: Enable draft saving via session link emailed to respondent or incomplete submission draft in Tables.
     * **Custom Domain** *(Enterprise)*: Serve forms on `forms.yourcompany.com` with managed SSL.
* **Inputs**: Access policy, embed format, prefill field mappings, assignee emails/CSV, custom domain CNAME (Enterprise).
* **Outputs**: Live hosted URL, embed snippet, downloadable QR code, individualized prefilled URLs, saved draft tokens.
* **Dependencies**: Hosting/CDN, TLS/SSL provisioning, email delivery service, CRM/Tables data sources, auth layer (for Private/Company Access).
* **Source URL(s)**: `https://www.jotform.com/products/prefill/`, `https://www.jotform.com/help/`, `https://www.jotform.com/enterprise/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Supporting custom domains not only for Enterprise but also for Agencies and Professional Event Organizers (Phase 16, Prompt 075) is a high-leverage commercial differentiator.

---

### Area 09: Submission Management
* **Availability Status**: `AVAILABLE` (`PLAN RESTRICTED` by Monthly Submissions and non-resetting Total Submission Storage caps)
* **Purpose**: Store, organize, search, collaborate on, edit, and export collected form entries in structured database and inbox interfaces.
* **User Workflow**:
  1. Every published form automatically provisions a connected **Jotform Table** and **Jotform Inbox**.
  2. In **Jotform Tables**, users view rows in Spreadsheet, Card, Calendar, or Uploads layouts; search, filter, sort, group, add formula/lookup/tag/action-button columns (e.g., Send Prefill, Send PDF, Send Email), edit entries inline, view incomplete Save-and-Continue drafts, import CSV/Excel data, and export to CSV, Excel, or PDF (including batch ZIP of submission PDFs).
  3. In **Jotform Inbox**, users review individual submissions sequentially in an email-like layout, reply to respondents, add internal comments, tag/star/archive entries, and process approval actions.
  4. When Total Submission Storage approaches plan limits, users must export and permanently purge trashed entries—otherwise lower tiers automatically delete oldest entries to accommodate new ones.
* **Inputs**: Submitted form payloads, file attachments, filter/search queries, inline edits, collaborator comments, bulk export commands, deletion/purge actions.
* **Outputs**: Filtered data views, exported CSV/XLSX/PDF files, updated records, triggered action-button emails/PDFs.
* **Dependencies**: Form schema, file storage, PDF Editor, email infrastructure, plan quota enforcement engine.
* **Source URL(s)**: `https://www.jotform.com/products/tables/`, `https://www.jotform.com/help/408-understanding-your-account-usage-and-limits/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Phase 12 (Prompt 057) delivers searchable, filterable, exportable submission management backed by PostgreSQL + Search Indexing without destructive auto-deletion surprises; Phase 27 adds explicit configurable retention policies.

---

### Area 10: Surveys and Quizzes
* **Availability Status**: `AVAILABLE`
* **Purpose**: Collect structured customer/employee/attendee feedback, conduct interactive polls, and administer auto-scored quizzes and assessments.
* **User Workflow**:
  1. Author creates a survey (often using Card layout or Survey Maker templates) incorporating Star Rating, Scale Rating, Emoji/Opinion Scales, Input Table (matrix), Single/Multiple Choice, and Conditional Logic skip-branching.
  2. For quizzes, author either configures the **Quiz Form App** (`quizform.jotform.io` / Jotform Quiz Maker) by selecting correct answers and custom results pages/emails, or uses Calculation Values + Form Calculation widgets for weighted rubrics and tiered pass/fail messaging.
  3. Distributes via link/embed/QR/email and visualizes aggregate distributions in Jotform Report Builder or Tables.
* **Inputs**: Survey/quiz questions, rating scales, answer keys or scoring weights, branching rules, respondent answers.
* **Outputs**: Individual scored submissions, pass/fail or graded feedback emails/screens, aggregate charts and cross-tab visual reports.
* **Dependencies**: Form Builder, Conditional Logic, Calculations, Quiz Form tool, Report Builder.
* **Source URL(s)**: `https://www.jotform.com/products/survey-maker/`, `https://www.jotform.com/quiz-maker/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Jotform's quiz scoring historically relies on a separate Quiz Form tool or manual calculation widgets. Our Phase 13 (Prompts 058–061) builds **Surveys, Live Interactive Polls, Native Quiz Scoring/Rubrics, and Dedicated Survey/Quiz Analytics** natively inside the core platform.

---

### Area 11: Payments
* **Availability Status**: `AVAILABLE` (`PLAN RESTRICTED` by Monthly Payment Submissions: 10 Starter / 100 Bronze / 250 Silver / 1,000 Gold / Unlimited Enterprise)
* **Purpose**: Accept one-time product sales, recurring subscriptions, donations, and dynamically calculated payments directly inside forms with **0% additional platform transaction fees** from Jotform (standard processor fees apply).
* **User Workflow**:
  1. Author drags one of **40+ supported payment gateways** (e.g., Stripe, Stripe Checkout, PayPal Checkout/Venmo/Pay Later, Square, Authorize.Net, Braintree, Mollie, GoCardless, Afterpay) into the form.
  2. Authenticates merchant gateway account via OAuth/API credentials and chooses payment mode: *Sell Products*, *Sell Subscriptions*, *User-Defined Amount*, or *Collect Donations*.
  3. Configures the **Product List** (item names, images, descriptions, sub-options like size/tier, per-item stock control, categories), **Coupons** (flat or percentage discounts, expiration, usage limits), **Taxes**, **Shipping**, and optional **Invoice** PDF auto-generation.
  4. Respondent submits form and completes checkout via PCI DSS Level 1 compliant flow; transaction metadata and receipt attach to the submission record.
* **Inputs**: Gateway OAuth/API credentials, product catalog/pricing, subscription intervals, coupon rules, tax/shipping configs, respondent payment credentials (tokenized by gateway).
* **Outputs**: Gateway charge/subscription confirmation, payment transaction ID stored on submission, auto-generated receipt/invoice PDF, confirmation email.
* **Dependencies**: External payment gateway account, PCI DSS Level 1 compliance infrastructure, Form Calculation (for user-defined amounts), PDF Editor (for invoices).
* **Source URL(s)**: `https://www.jotform.com/integrations/category/payment-processing`, `https://www.jotform.com/features/payment-forms/`, `https://www.jotform.com/security/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Jotform caps payment submissions strictly on lower plans (e.g., 10/mo Free, 100/mo Bronze) and delegates refund reconciliation and financial ledgers externally to the gateway dashboard. Our Phase 20 (Prompts 100–105) provides Pluggable Payment Abstraction, Idempotent Webhooks, Automated Tax Invoices, Native Refund Reconciliation, and an Auditable Financial Ledger directly in-platform.

---

### Area 12: Event Registration
* **Availability Status**: `PARTIALLY AVAILABLE` *(assembled from generic forms, widgets, and Jotform Apps rather than a dedicated native event management engine)*
* **Purpose**: Capture attendee registrations, sell tiered tickets, track seat capacity, issue QR confirmations, and run basic on-site check-in.
* **User Workflow**:
  1. Organizer starts from an Event Registration template, adds attendee fields, and attaches either a **Product List** (with stock caps) or **Ticket Purchases / Inventory Widgets** to limit available seats per tier.
  2. Connects a payment gateway for paid tickets and adds a **Dynamic QR Code Widget** encoding the Submission ID into the confirmation Autoresponder email.
  3. For waitlists, organizer manually creates a secondary Waitlist form and links it inside a **Jotform App** or conditional redirect when capacity runs out, manually or semi-automatically notifying waitlisted users upon cancellations.
  4. For on-site check-in, organizer builds a separate password-protected internal form containing the **QR Code Reader Widget** (optionally paired with *Spreadsheet to Form* lookup) for staff to scan tickets via mobile browser or Jotform Mobile Forms.
* **Inputs**: Event details, ticket tiers/quantities, attendee form data, payment checkout, staff QR scan payloads.
* **Outputs**: Attendee submission rows in Tables, emailed QR ticket/receipt, separate check-in log submissions.
* **Dependencies**: Form Builder, Ticket Purchases / Inventory widgets, Payment Gateway, Dynamic QR Code & QR Reader widgets, Jotform Apps, Jotform Mobile Forms.
* **Source URL(s)**: `https://www.jotform.com/form-templates/category/event-registration`, `https://www.jotform.com/widgets/ticket-purchases`, `https://www.jotform.com/widgets/inventory`, `https://www.jotform.com/widgets/qr-code-reader`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: **This is our single largest strategic white space.** Jotform lacks native multi-session event lifecycles, atomic ticket holds/waitlist auto-promotion, self-serve ticket transfers/cancellations tied to refunds, unified attendee profiles, badge printing, session attendance tracking, offline-synced dedicated check-in validation (against live ticket revocation state), and SEO-optimized custom Event Websites. Phases 10, 14, 15, 16, and 25 solve all of these natively.

---

### Area 13: Workflow Automation
* **Availability Status**: `AVAILABLE`
* **Purpose**: Automate multi-step business processes—routing, notifications, task assignments, conditional branching, parallel execution, waiting/delays, PDF/document generation, and e-signature requests—without code via **Jotform Workflows**.
* **User Workflow**:
  1. Author opens **Jotform Workflows** (either standalone or from Form `Settings > Workflows`).
  2. Starts from a trigger (primarily a Jotform form submission; multi-form inputs can be appended mid-flow).
  3. Drags visual nodes onto a canvas and connects edges:
     * **Logic Nodes**: `If/Else Condition` (binary branch), `Conditional Branch` (multi-path routing), `Split Branches` (parallel execution), `Merge Branches` (join parallel paths waiting for `all` or `any`).
     * **Timing Nodes**: `Wait` / `Pause` until a specific date/time, a date field from the form, or a relative duration (minutes to months).
     * **Action Nodes**: `Email`, `Task`, `Form` (assign another form mid-flow), `PDF` (generate/send), `Sign Document`, `Approval`, `Group Approval`, `End`.
  4. Monitors live execution status, bottlenecks, and completion states inside Jotform Inbox, Tables, and Mobile Forms.
* **Inputs**: Triggering form submission data, node configuration parameters, branch predicates, assignee/recipient emails, timing rules.
* **Outputs**: Executed workflow run state, routed emails/tasks/forms/PDFs/signatures, updated status columns in Jotform Tables, workflow audit trail.
* **Dependencies**: Triggering form(s), Jotform Sign, PDF Editor, Email delivery, Jotform Tables/Inbox.
* **Source URL(s)**: `https://www.jotform.com/products/workflows/`, `https://www.jotform.com/help/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Jotform Workflows is primarily form-submission-triggered. Our Phase 17 Workflow Engine is **platform-wide and event-bus-driven**, reacting to any domain event (ticket purchased, waitlist promoted, QR scanned, payment refunded, document signed, CRM tag updated, inbound webhook, cron schedule) with background retry queues, dead-letter recovery, and external HTTP/integration actions.

---

### Area 14: Approval Processes
* **Availability Status**: `AVAILABLE` (Org-wide RBAC & directory-backed multi-user approvals scale with `ENTERPRISE ONLY`)
* **Purpose**: Enable structured human-in-the-loop sign-off chains (single, sequential, parallel, or group consensus approvals) with full accountability.
* **User Workflow**:
  1. Workflow author places an **Approval** or **Group Approval** node into a Jotform Workflow and assigns approver(s) by email (or dynamically from a form field).
  2. Configures outcomes (default `Approve`/`Deny` plus custom outcomes), completion rules for Group Approvals (e.g., majority, unanimous, or first-response), reminder emails, escalation/expiration rules, and optional comment/signature requirements.
  3. Approver receives notification via email, Jotform Inbox, or Mobile Forms app and clicks Approve/Deny with comments.
  4. Workflow resumes along the matched outcome edge and logs timestamped actor/decision metadata to the audit trail.
* **Inputs**: Submission summary payload, approver identity/email, custom outcome labels, group quorum rules, approver decision & comments.
* **Outputs**: Approval status update (`Approved`, `Denied`, `In Progress`, custom), routed downstream workflow path, immutable step-by-step approval log in Inbox/Tables.
* **Dependencies**: Jotform Workflows, Email notifications, Jotform Inbox / Mobile Forms.
* **Source URL(s)**: `https://www.jotform.com/products/workflows/`, `https://www.jotform.com/products/approvals/` *(redirects/maps to Workflows)*
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Phase 17 (Prompt 084) incorporates single/group approvals, SLA timers, escalations, delegation, and full integration with our multi-tenant RBAC/Department hierarchy (Phases 08–09) and immutable compliance audit trails (Phase 27).

---

### Area 15: Document Generation
* **Availability Status**: `AVAILABLE`
* **Purpose**: Automatically generate branded, structured PDF documents from form submissions (**Jotform PDF Editor**) and map online form responses back onto existing legacy PDF layouts (**Smart PDF Forms**).
* **User Workflow**:
  1. **PDF Editor**: Author opens PDF Editor for a form; Jotform auto-generates a default PDF layout containing all form fields. Author drags/resizes fields, headers, logos, tables, page breaks, and conditional empty-field hiding; saves multiple PDF templates per form (e.g., internal summary vs customer invoice/certificate).
  2. Configures Autoresponder/Notification emails or Workflows to attach generated PDFs automatically, or syncs generated PDFs to Google Drive/Dropbox/OneDrive/Box.
  3. **Smart PDF Forms**: Author uploads an existing static PDF; Jotform detects fillable fields, creates a responsive HTML web form, and visually maps each web field onto exact coordinates of the original PDF. Submissions populate the original PDF verbatim.
* **Inputs**: Form submission values, uploaded images/signatures, custom PDF layout template or uploaded static PDF file.
* **Outputs**: Rendered branded PDF document per submission, email attachments, cloud-synced archive files, bulk ZIP PDF downloads.
* **Dependencies**: Form schema, submission data, file storage, email/cloud storage integrations.
* **Source URL(s)**: `https://www.jotform.com/products/pdf-editor/`, `https://www.jotform.com/products/smart-pdf-forms/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Phase 21 (Prompts 106–107) builds a unified Document Template Engine capable of merging data from **Events, Tickets, Payments/Taxes, Forms, and CRM Contacts** (not just form submissions) to produce invoices, contracts, waivers, badges, and certificates.

---

### Area 16: E-Signatures
* **Availability Status**: `AVAILABLE` (`PLAN RESTRICTED` by Monthly Signed Documents: 10 Starter / 100 Bronze / 250 Silver / 1,000 Gold / Unlimited Enterprise)
* **Purpose**: Collect legally binding electronic signatures on standalone agreements or form-generated documents with verifiable tamper-evident audit trails.
* **User Workflow**:
  1. Author uploads a PDF/Word document into **Jotform Sign** (or enables **Jotform Sign Automation** on a standard Form's Signature field).
  2. Uses automatic field detection or manual drag-and-drop to place Signature, Initials, Date, Name, Email, and Text fields, assigning each field to specific Signer Roles.
  3. Configures signing order (sequential or simultaneous), access codes, expiration dates, reminder emails, and optional embedding/public signing link.
  4. Signers review, consent electronically, and sign via browser/mobile; Jotform generates a finalized non-editable PDF plus a timestamped **Audit Trail** capturing signer names, emails, IP addresses, open/view/delegate/sign timestamps, and completion hash/status compliant with **ESIGN, UETA, and eIDAS** frameworks.
  5. Completed packages are tracked and downloaded via **Sign Inbox** and **Jotform Tables**.
* **Inputs**: Source document (PDF/DOCX) or Form schema, signer roles/emails, signing order, signer consent and signature strokes/typed marks.
* **Outputs**: Finalized signed PDF, legally binding Audit Trail certificate, Sign Inbox completion records, workflow triggers.
* **Dependencies**: Jotform Sign engine, PDF renderer, email notifications, plan Monthly Signed Documents quota.
* **Source URL(s)**: `https://www.jotform.com/products/sign/`, `https://www.jotform.com/help/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Phase 21 (Prompts 108–109) integrates electronic signatures natively with Event Registration waivers, vendor/sponsor contracts, and immutable encrypted document vault storage.

---

### Area 17: Integrations
* **Availability Status**: `AVAILABLE` (API-dependent syncs subject to daily API call limits — `PLAN RESTRICTED`)
* **Purpose**: Synchronize form submissions, attachments, payments, and workflow events with external SaaS tools across CRM, marketing, storage, productivity, and iPaaS ecosystems.
* **User Workflow**:
  1. Author opens `Settings > Integrations` inside a form, searches 100+ native connectors, and authenticates the external app via OAuth or API key.
  2. Maps Jotform fields to external object fields (e.g., Salesforce Lead/Contact/Account, HubSpot Contact/Deal, Google Sheets rows, Airtable records, Mailchimp audiences/tags, Slack channels, Google Drive/Dropbox/Box folders, Trello/Asana/Monday.com/Jira items, Zoom meetings/webinars).
  3. For unsupported endpoints, author attaches **Webhooks** (real-time HTTP POST on submission) or connects via **Zapier**, **Make**, or **n8n**.
* **Inputs**: Third-party OAuth tokens/API keys, field-mapping definitions, trigger events (new submission, edited submission, payment completed).
* **Outputs**: Created/updated external SaaS records, uploaded cloud files, Slack/Teams alerts, real-time webhook HTTP POST payloads.
* **Dependencies**: External vendor APIs, OAuth token lifecycle, Jotform webhook dispatcher, daily API quota (where applicable).
* **Source URL(s)**: `https://www.jotform.com/integrations/`, `https://www.jotform.com/integrations/category/crm`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Phase 23 (Integration Marketplace) adds an encrypted OAuth Credential Vault, both **Inbound and Outbound** signed webhooks with retry logs, and sandbox testing tools—closing the gap where Jotform's form-level integrations lack centralized tenant credential governance and observability.

---

### Area 18: AI Functionality
* **Availability Status**: `AVAILABLE` (`PLAN RESTRICTED` by active AI Agents: 5 Starter / 25 Bronze / 50 Silver / 100 Gold / Custom Enterprise, plus monthly conversation quotas; HIPAA AI requires `Gold` or `Enterprise` with BAA)
* **Purpose**: Accelerate form/quiz creation via natural language (**AI Form Generator**) and deploy autonomous conversational **Jotform AI Agents** across web, messaging, and voice channels to answer questions, guide users, fill forms, and trigger workflows.
* **User Workflow**:
  1. **AI Form Generator**: User enters a text prompt (or uploads a document/URL); Jotform generates a structured editable form with fields and labels.
  2. **AI Agents**: User creates an agent from scratch, from an existing form, or from templates; configures persona/tone, trains it on a **Knowledge Base** (uploaded PDFs/documents, URLs, Q&A pairs, text), and binds **Actions/Tools** (triggering form fill, workflow execution, appointment booking, API/lookup actions).
  3. Deploys agent across **Web Chat Widget, Standalone Link, Mobile App, Phone/Voice, SMS, Email, WhatsApp, Facebook Messenger, and Instagram**.
  4. Conversations automatically map collected answers into structured Jotform submissions in Tables/Inbox.
  5. **Privacy & HIPAA**: Jotform states user-collected data and form inputs are not used to train public AI models; HIPAA-enabled AI Agents route via Google Gemini on Vertex AI under a signed BAA.
* **Inputs**: Natural-language creation prompts, knowledge base documents/URLs/FAQs, agent persona rules, linked forms/workflows, end-user chat/voice/SMS messages.
* **Outputs**: Generated forms, multi-channel conversational responses, structured form submissions, triggered workflows, conversation transcripts.
* **Dependencies**: Underlying LLM providers (including Google Gemini via Vertex AI for HIPAA), RAG/Knowledge Base indexer, telephony/messaging channels (SMS/Voice/WhatsApp), Form & Workflow engines, plan AI quotas.
* **Source URL(s)**: `https://www.jotform.com/ai/agents/`, `https://www.jotform.com/ai/form-generator/`, `https://www.jotform.com/ai/`
* **Research Date**: `2026-12-30` | **Confidence**: `MEDIUM` *(Core capabilities and agent count tiers verified `HIGH`; exact monthly conversation, voice-minute, and SMS quotas across all Silver/Gold/Enterprise tiers are `UNVERIFIED` in public pages retrieved on `2026-12-30` and flagged in Deliverable 8.)*
* **Benchmark Implication for Our SaaS**: Jotform's 2025/2026 expansion into **Jotform AI Agents** validates our Phase 18–19 AI strategy! Crucially, our platform goes further with a **Centralized Multi-Provider AI Gateway** (token/cost metering, prompt version control, RAG, tool registry, evaluation harnesses, and guardrails) powering **8 domain-specialized assistants** across Event Planning, Form Generation, Form Conversion Optimization, Workflow Generation, Attendee Registration, RAG Attendee Support, Business Analytics, and Reports/Marketing.

---

### Area 19: Reporting and Analytics
* **Availability Status**: `AVAILABLE` (Form traffic tracking bounded by Monthly Form Views — `PLAN RESTRICTED`)
* **Purpose**: Visualize aggregate submission results into shareable executive reports (**Report Builder**) and measure form traffic, device breakdown, and conversion funnel performance (**Form Analytics**).
* **User Workflow**:
  1. **Report Builder**: User opens a form's Report Builder; Jotform automatically generates visual slides with bar/pie/donut/grid charts for every compatible field. User customizes branding, layouts, filters, and chart types; shares via secure link, embeds live-updating reports, or downloads as PDF. Additional legacy/tabular report formats include Excel, CSV, Grid Listing, HTML Table, RSS, and Calendar reports.
  2. **Form Analytics**: User opens Form Analytics to inspect views, responses, conversion rate, average completion time, geographic location, device/platform breakdown, and traffic sources over selectable date windows. Also supports Google Analytics widget/tracking integration.
* **Inputs**: Aggregated submission records, date/field filters, visual styling choices, runtime page-view/submission telemetry events.
* **Outputs**: Visual presentation decks (live URL/embed/PDF), structured tabular exports, conversion/traffic dashboards.
* **Dependencies**: Submission database, Form Views telemetry collector, PDF renderer.
* **Source URL(s)**: `https://www.jotform.com/products/report-builder/`, `https://www.jotform.com/form-analytics/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Jotform analytics are primarily **per-form**. Our Phase 24 Analytics Engine provides **cross-event, cross-form, revenue-to-attendance funnel dashboards**, scheduled executive reports, custom multi-entity report builder, and AI-Powered Business Insights (anomaly detection & natural-language BI).

---

### Area 20: Enterprise Security
* **Availability Status**: `PLAN RESTRICTED` (HIPAA on Gold/Enterprise) & `ENTERPRISE ONLY` (SOC 2 Type II dedicated environment, SAML 2.0 SSO/Multi-SSO, SCIM/JIT, IP Restrictions, Session Timeouts, Dedicated Local Data Residency, Centralized Audit Logs)
* **Purpose**: Protect sensitive respondent, payment, healthcare, and corporate data to satisfy enterprise IT security reviews and global regulatory mandates.
* **User Workflow**:
  1. **Baseline Security (All Plans)**: All forms run over 256-bit SSL (SHA-256) on PCI DSS Service Provider Level 1 certified payment architecture, with GDPR/CCPA controls and optional **Encrypted Forms 2.0** (end-to-end client-side encryption using user-held access code/private key, decrypted locally in Tables/Inbox).
  2. **Healthcare Compliance (`Gold` & `Enterprise`)**: Admin enables HIPAA mode, executes a Business Associate Agreement (BAA), marks specific form fields as PHI, and routes data to HIPAA-compliant endpoints (`hipaa-api.jotform.com`).
  3. **Enterprise Governance (`Enterprise Only`)**: IT Admin configures dedicated instance hosting in chosen region (US, EU, Australia, etc.), enables SAML 2.0 SSO / Multi-SSO (Okta, Microsoft Entra ID, Google Workspace, OneLogin, Duo) with SCIM/JIT provisioning, enforces MFA/2FA, sets org-wide session timeouts and IP allowlists/restrictions, and audits all user/admin activity in the Admin Console.
* **Inputs**: TLS certificates, encryption access keys, IdP SAML metadata/SCIM tokens, IP allowlists, HIPAA PHI field tags, BAA acceptance.
* **Outputs**: Encrypted data at rest and in transit, authenticated SSO sessions, signed BAA, immutable Admin Console audit logs, compliance posture (SOC 2 Type II, PCI DSS Level 1, HIPAA, GDPR, CCPA; GCP/AWS underlying infrastructure ISO 27001/27017/27018 certified).
* **Dependencies**: Cloud infrastructure (GCP/AWS), Identity Providers (SAML/SCIM), cryptographic key management, dedicated Enterprise server provisioning.
* **Source URL(s)**: `https://www.jotform.com/security/`, `https://www.jotform.com/enterprise/`, `https://www.jotform.com/hipaa/`, `https://www.jotform.com/help/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Our architecture bakes PostgreSQL Row-Level Security (RLS), tenant isolation middleware, RBAC, MFA/OAuth/SSO, encryption, retention policies, GDPR/CCPA DSR workflows, and immutable audit logs directly into the core multi-tenant spine (Phases 07, 08, 09, 27) rather than requiring a completely separate single-tenant deployment to achieve tenant isolation.

---

### Area 21: Team Collaboration
* **Availability Status**: `PARTIALLY AVAILABLE` (Standard Plans: temporary collaboration links, Assign Forms, Table/Inbox sharing) / `ENTERPRISE ONLY` (True Multi-User Accounts, Sub-Users, `Jotform Teams` Shared Workspaces & Granular RBAC)
* **Purpose**: Enable multiple stakeholders to co-author forms, review submissions, share templates, and execute workflows without credential sharing.
* **User Workflow**:
  1. **Standard Plans (Single-User Login)**: Account owner generates temporary **Form Collaboration** links for real-time co-editing, shares read/collaborator links to **Jotform Tables** and **Inbox**, or uses **Assign Forms** to distribute data collection tasks to field staff/assignees. However, all assets remain owned by a single user seat.
  2. **Enterprise (`Jotform Teams`)**: Organizations provision named team members/sub-users under one tenant, create departmental shared workspaces (`Teams`), pool forms/tables/sign docs/workflows/apps/AI agents under team ownership (preventing orphaned assets when an employee leaves), and assign granular roles (e.g., Team Admin, Creator, Data Collaborator, Data Viewer).
* **Inputs**: Collaborator emails, share/access link policies, assignee lists, Enterprise team role assignments.
* **Outputs**: Co-edited forms, shared table/inbox views, tracked assignee submission boxes, RBAC-governed departmental workspaces (Enterprise).
* **Dependencies**: Auth/user management, real-time editor sync, RBAC permission engine (Enterprise).
* **Source URL(s)**: `https://www.jotform.com/enterprise/`, `https://www.jotform.com/products/teams/`, `https://www.jotform.com/help/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Jotform's single-user restriction across Starter, Bronze, Silver, and Gold is a well-documented adoption barrier for SMBs, agencies, and event teams. Supporting multi-user team collaboration, invitations, custom roles, and resource-level sharing across paid non-enterprise plans (Phases 09 & 26) is a major competitive advantage.

---

### Area 22: APIs and Developer Tools
* **Availability Status**: `AVAILABLE` (Daily call quotas `PLAN RESTRICTED`: 1K Starter / 10K Bronze / 50K Silver / 100K Gold / Unlimited Enterprise)
* **Purpose**: Allow engineering teams and integration partners to programmatically manage forms, retrieve/create submissions, inspect usage, register webhooks, and build custom widgets/apps.
* **User Workflow**:
  1. Developer generates an API Key under `My Account > API`, choosing **Read Access** or **Full Access** scope.
  2. Targets regional/compliance REST v1 base URL (`https://api.jotform.com`, `https://eu-api.jotform.com`, `https://hipaa-api.jotform.com`, or Enterprise `https://<custom-domain>/API`), passing `APIKEY` header.
  3. Consumes documented REST resources (`/user`, `/user/usage`, `/forms`, `/form/{id}/questions`, `/form/{id}/submissions` with `offset`/`limit` up to 1,000, `/form/{id}/webhooks`, `/reports`, `/folders`, `/labels`, `/system`).
  4. Tracks remaining daily quota via the `limit-left` response field (resets daily at midnight EST; exceeding returns HTTP `429` / `API-Limit exceeded`).
  5. Uses official/community SDK wrappers (PHP, Python, Node.js, Java, C#, Ruby) and registers webhooks to avoid polling rate-limit exhaustion.
* **Inputs**: Scoped API keys, REST HTTP requests, pagination/filter parameters, webhook target URLs.
* **Outputs**: JSON API responses with `limit-left` metadata, real-time webhook HTTP POST payloads, SDK client abstractions.
* **Dependencies**: API Gateway, regional routing, daily quota limiter, webhook delivery engine.
* **Source URL(s)**: `https://api.jotform.com/docs/`, `https://www.jotform.com/help/406-daily-api-call-limits/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`
* **Benchmark Implication for Our SaaS**: Jotform's API keys have coarse scopes (`Read` vs `Full`) and lack modern interactive Developer Portal sandboxes with fine-grained OAuth2/per-resource scopes, webhook HMAC signature verification logs, and idempotency keys. Phase 23 (Prompts 118–120) and Phase 28 (Prompts 141–144) address all of these enterprise developer expectations.

---

### Area 23: Subscription Plans and Restrictions
* **Availability Status**: `AVAILABLE` (Self-serve Starter–Gold) / `ENTERPRISE ONLY` (Custom quote)
* **Purpose**: Monetize horizontal usage through predictable tiered SaaS subscriptions combining monthly resetting allowances, non-resetting storage caps, compliance gating, and Enterprise seat-based contracts.
* **User Workflow**:
  1. User starts on **Starter (Free)** ($0) to evaluate all core builder/workflow/table/AI capabilities under tight caps (5 forms, 100 submissions/mo, 10 payments/mo, 10 signed docs/mo, 100 MB storage, 500 total stored submissions, Jotform branding).
  2. Upgrades to **Bronze**, **Silver**, or **Gold** (monthly or discounted annual billing; up to 50% discount for verified Education/Nonprofit organizations; 30-day money-back guarantee on initial payment) as form count, submissions, payments, upload storage, or HIPAA needs grow.
  3. Because Jotform does **not** run pay-as-you-go overages on standard plans, hitting a monthly submission cap triggers warning emails and temporarily disables forms until monthly reset (1st of billing cycle/month) or upgrade; hitting Total Submission Storage causes oldest entries to auto-delete unless manually purged.
  4. Multi-user organizations or teams requiring SSO, custom domains, dedicated servers, or unlimited limits engage sales for **Jotform Enterprise** (historically with a 5-user minimum baseline, custom-quoted; 30% Education/Nonprofit discount documented).
* **Inputs**: Plan selection, monthly/annual billing cadence, payment method, Edu/Nonprofit verification, Enterprise sales contract.
* **Outputs**: Provisioned quota entitlements, branding removal (Bronze+), HIPAA activation (Gold+), Enterprise dedicated tenant provisioning.
* **Dependencies**: Billing/subscription processor, real-time usage metering counters, automated form-disable/alert enforcement engine.
* **Source URL(s)**: `https://www.jotform.com/pricing/`, `https://www.jotform.com/help/408-understanding-your-account-usage-and-limits/`, `https://www.jotform.com/enterprise/`
* **Research Date**: `2026-12-30` | **Confidence**: `HIGH`

---

## Deliverable 4: User Workflow Analysis

To understand how Jotform operates in practice—and where structural friction emerges for our target personas (`DOC-001` §7)—below is an analysis of seven critical end-to-end user journeys in Jotform.

### 4.1 Journey 1: Building & Publishing a Dynamic Payment Registration Form
* **Jotform Flow**: `My Workspace` → `Create Form` (Template / Scratch / AI) → Drag Basic fields + `Product List` or `Ticket Purchases` widget → Connect Stripe/PayPal → Add Conditional Logic (`Show/Hide`, `Update/Calculate`) → Configure PDF Editor receipt + Autoresponder email (with Dynamic QR Code widget) → `Publish` (Direct Link / Embed / QR Code / Prefill).
* **Strengths**: Exceptionally fast zero-code assembly; 0% Jotform transaction fee; instant linked Jotform Table and PDF receipt generation.
* **Observed Friction & Gaps**:
  * Complex event ticketing (early-bird date windows + promo codes + group discounts + seat inventory + waitlist auto-promotion + ticket transfers) cannot be unified inside one native Product List—organizers must stitch together multiple widgets (`Ticket Purchases` + `Form Calculation` + `User-Defined Amount` payment mode + separate Waitlist form).
  * Exceeding the Bronze (100) or Silver (250) monthly payment submission cap disables the live registration form mid-campaign unless upgraded immediately.

### 4.2 Journey 2: Multi-Step Approval & Document Signing Automation
* **Jotform Flow**: Respondent submits Form → `Jotform Workflows` triggers → `If/Else` or `Conditional Branch` evaluates budget/category → Routes to `Approval` / `Group Approval` node → Approver acts via Email/Inbox/Mobile → On Approve, `Split Branches` simultaneously triggers `PDF` generation, `Jotform Sign` e-signature request, and `Task` assignment → `Merge Branches` sends final confirmation email → Full audit log viewable in Inbox/Tables.
* **Strengths**: Best-in-class no-code visual clarity for form-triggered human approvals and e-signatures.
* **Observed Friction & Gaps**:
  * Triggers are anchored primarily to form submissions rather than external system webhooks, scheduled batch jobs, CRM lifecycle changes, or payment refund/check-in events.
  * Multi-user departmental routing and centralized permission management require upgrading from standard single-user plans to Enterprise.

### 4.3 Journey 3: On-Site Event Check-In & Field Data Collection
* **Jotform Flow**: Staff installs `Jotform Mobile Forms` → Downloads forms for **Offline Mode** or locks tablet into **Kiosk Mode** → For check-in, staff opens a separate internal check-in form containing the `QR Code Reader` widget → Scans attendee's emailed QR code → Submits check-in form (auto-syncing when online).
* **Strengths**: Offline Mode and Kiosk Mode in Mobile Forms are mature, battle-tested field collection tools.
* **Observed Friction & Gaps**:
  * Check-in is implemented as a **separate form submission** rather than a real-time transactional state transition on a ticket/attendee entity. Preventing duplicate scans, handling revoked/refunded/transferred tickets, tracking multi-session capacity, or printing on-site badges requires brittle external lookup workarounds (`Spreadsheet to Form` / Zapier).

### 4.4 Journey 4: Conversational AI Engagement & Form Completion
* **Jotform Flow**: Owner opens `Jotform AI Agents` → Connects an existing Form + uploads Knowledge Base PDFs/URLs → Configures tone/actions → Deploys across Web Chat, WhatsApp, SMS, or Phone → End-user converses naturally → Agent answers FAQ from Knowledge Base and collects structured answers → Automatically writes a standard submission into Jotform Tables and triggers linked Workflows.
* **Strengths**: Seamless bridge between unstructured conversational AI and structured form/workflow execution across omnichannel touchpoints (including voice/WhatsApp).
* **Observed Friction & Gaps**:
  * Primarily scoped to individual agent-to-form capture and support; lacks specialized internal operator assistants (e.g., AI Event Planning Assistant, AI Form Conversion Optimization Assistant, AI Workflow Generation Assistant, and Cross-Domain Business Analytics Assistant) unified under an enterprise multi-provider AI gateway with granular token cost dashboards.

### 4.5 Journey 5: Post-Submission Collaboration & Reporting
* **Jotform Flow**: Submissions land in `Jotform Tables` & `Jotform Inbox` → Owner filters/tags/edits rows or triggers Table Action Buttons (Send Prefill / Send PDF) → Opens `Report Builder` to auto-generate branded chart slides → Shares live report link or exports PDF/CSV/Excel.
* **Strengths**: Zero-setup visual reports and flexible Table views (Spreadsheet/Card/Calendar) cover 80% of lightweight operational reporting.
* **Observed Friction & Gaps**:
  * Data lives in **form-siloed tables** rather than a normalized, deduplicated Contact & Company CRM graph with unified consent/opt-in ledgers and omnichannel Email/SMS/WhatsApp campaign orchestration.

---

## Deliverable 5: Integration Analysis

Jotform's integration strategy operates across five layers:

### 5.1 Native SaaS Integration Ecosystem (100+ Connectors)
| Category | Documented Native Integrations (Examples) | Primary Data Flow Pattern | Source |
| :--- | :--- | :--- | :--- |
| **Payment Gateways (40+)** | Stripe, Stripe Checkout, PayPal (Checkout/Venmo/Pay Later), Square, Authorize.Net, Braintree, Mollie, GoCardless, Afterpay | Synchronous checkout at form submission; zero Jotform fee | `https://www.jotform.com/integrations/category/payment-processing` |
| **CRM & Sales** | Salesforce, HubSpot, Pipedrive, Zoho CRM, Keap, ActiveCampaign | Create/update Lead, Contact, Account, Deal; CRM Prefill supported for major CRMs | `https://www.jotform.com/integrations/category/crm` |
| **Spreadsheets & Databases** | Google Sheets, Airtable, Microsoft Excel (via Power Automate/Zapier) | Real-time row/record append & sync | `https://www.jotform.com/integrations/` |
| **Email Marketing** | Mailchimp, Constant Contact, Klaviyo, Brevo, GetResponse, MailerLite | Add/update subscribers, apply audience tags | `https://www.jotform.com/integrations/` |
| **Cloud Storage** | Google Drive, Dropbox, Box, OneDrive, Egnyte | Auto-archive uploaded files and generated submission PDFs into dynamic folders | `https://www.jotform.com/integrations/` |
| **Communication & Scheduling** | Slack, Microsoft Teams, Zoom, Google Calendar, Calendly | Channel alerts, meeting/webinar registration, calendar event creation | `https://www.jotform.com/integrations/` |
| **Project Management** | Asana, Trello, Monday.com, Jira, ClickUp, Notion | Create tasks/cards/issues mapped from submission fields | `https://www.jotform.com/integrations/` |

### 5.2 Automation Platforms (iPaaS) & Custom Webhooks
* **iPaaS Connectors**: Official connectors for **Zapier**, **Make**, **n8n**, and **Microsoft Power Automate** extend Jotform to thousands of external apps.
* **Webhooks**: Real-time HTTP `POST` delivery of raw form submission payloads to custom developer endpoints; manageable both via Form Settings and programmatically via `POST /form/{formID}/webhooks`.
* **Integration Caveat**: Polling-heavy third-party scripts or poorly designed iPaaS automations can exhaust daily API call limits (`HTTP 429`), so Jotform explicitly recommends Webhooks for event-driven pipelines.

### 5.3 REST API v1 & Developer Tooling Analysis
* **Architecture**: RESTful JSON API v1 (`GET`, `POST`, `PUT`, `DELETE`).
* **Regional & Compliance Endpoints**:
  * Standard US/Global: `https://api.jotform.com`
  * EU Data Residency: `https://eu-api.jotform.com`
  * HIPAA Accounts: `https://hipaa-api.jotform.com`
  * Enterprise Dedicated Instances: `https://<custom-domain>/API`
* **Authentication**: Static `APIKEY` header (or query parameter) generated in Account Settings with two permission scopes: `Read Access` or `Full Access`.
* **Core Resource Surface**: `/user`, `/user/usage`, `/user/forms`, `/user/submissions`, `/form/{id}`, `/form/{id}/questions`, `/form/{id}/submissions` (paginated via `offset` & `limit`, max `1,000` per page), `/form/{id}/webhooks`, `/form/{id}/reports`, `/folder/{id}`, `/system/plan/{planName}`.
* **Rate Limiting**: Hard daily call quotas reset at **midnight EST** (1,000 Starter → 100,000 Gold → Unlimited Enterprise), surfaced via `limit-left` in every response.
* **Client SDKs**: Official and community wrappers available for **PHP, Python, Node.js, Java, C#, and Ruby**.
* **Unverified Developer Aspects**: Exact per-second burst throttling thresholds, webhook retry backoff schedules/signature verification headers, and Enterprise OAuth2 app registration specifications are **`UNVERIFIED`** in public documentation reviewed on `2026-12-30`.

---

## Deliverable 6: Pricing and Plan Restrictions

*Source URLs: `https://www.jotform.com/pricing/`, `https://www.jotform.com/help/408-understanding-your-account-usage-and-limits/`, `https://www.jotform.com/help/406-daily-api-call-limits/`, `https://www.jotform.com/enterprise/`. Research Date: `2026-12-30`.*

### 6.1 Complete Plan Comparison Matrix

| Dimension | Starter (Free) | Bronze | Silver | Gold | Enterprise |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Monthly Price (Billed Monthly)** | **$0** | **$39 / mo** | **$49 / mo** | **$129 / mo** | **Custom Quote** |
| **Monthly Price (Billed Annually)** | **$0** | **$34 / mo** ($408/yr) | **$39 / mo** ($468/yr) | **$99 / mo** ($1,188/yr) | **Custom Annual Contract** |
| **Named User Seats** | 1 user | 1 user | 1 user | 1 user | Multi-user *(historically 5-user min baseline — `MEDIUM` / sales-confirmed)* |
| **Active Forms Limit** *(Total Cap)* | 5 | 25 | 50 | 100 | Unlimited |
| **Fields per Form** *(Structural Cap)* | 100 | 250 | 500 | 1,000 | Unlimited |
| **Monthly Submissions** *(Resets Monthly)* | 100 | 1,000 | 2,500 | 10,000 | Unlimited |
| **Total Submission Storage** *(Non-Resetting)* | 500 | 10,000 | 25,000 | 100,000 | Unlimited |
| **Upload Space / Storage** *(Non-Resetting)* | 100 MB | 1 GB | 10 GB | 100 GB | Unlimited / Custom |
| **Monthly Form Views** *(Resets Monthly)* | 10,000 | 100,000 | 1,000,000 | 10,000,000 | Unlimited |
| **Monthly Payment Submissions** *(Resets Monthly)* | 10 | 100 | 250 | 1,000 | Unlimited |
| **Monthly Signed Documents** *(Resets Monthly)* | 10 | 100 | 250 | 1,000 | Unlimited |
| **AI Agents Included** | 5 | 25 | 50 | 100 | Custom / Expanded |
| **AI Monthly Conversations / Voice / SMS** | `UNVERIFIED` *(exact free cap)* | 1,000 conversations *(reported — `MEDIUM`)* | `UNVERIFIED` | `UNVERIFIED` | Custom |
| **Daily API Call Limit** *(Resets Midnight EST)* | 1,000 / day | 10,000 / day | 50,000 / day | 100,000 / day | Unlimited |
| **Jotform Branding Removal** | No (Branding shown) | **Yes** | **Yes** | **Yes** | **Full White-Label + Custom Domain** |
| **HIPAA Compliance + BAA** | No | No | No | **Yes** | **Yes** |
| **Multi-User Teams, SSO, Audit Logs, Local Residency** | No | No | No | No | **Yes (`ENTERPRISE ONLY`)** |

### 6.2 Enforcement Mechanics, Billing Rules & Discounts
1. **Monthly Resetting Limits vs. Non-Resetting Total Caps**:
   * *Monthly Resetting*: Monthly Submissions, Monthly Payment Submissions, Monthly Signed Documents, and Monthly Form Views reset automatically on the 1st of the monthly billing cycle.
   * *Daily Resetting*: Daily API Call Limits reset daily at midnight EST.
   * *Non-Resetting Total Caps*: Active Forms, Total Submission Storage, and Upload Space persist until the user archives/deletes forms or permanently purges submissions from Trash.
2. **Hard-Cap Enforcement (No Pay-As-You-Go Overage)**:
   * Jotform does not automatically bill overage fees on standard plans. Reaching monthly submission or view limits triggers alert notifications and **temporarily disables active forms** until reset or plan upgrade.
   * Exceeding Total Submission Storage on lower tiers causes the **oldest stored submissions to be automatically deleted** to make room for incoming entries.
3. **Payment Transaction Fees**: Jotform charges **0% platform transaction fees** across all tiers (merchants pay only their gateway's standard fees), monetizing payment volume instead via Monthly Payment Submission caps.
4. **Discounts & Refund Guarantee**:
   * Verified **Educational Institutions** and **Nonprofit Organizations** are eligible for up to **50% off** Bronze, Silver, and Gold plans and **30% off** Enterprise.
   * Standard plans include a **30-day money-back guarantee** on initial payments; plans can be upgraded, downgraded, or cancelled anytime.

---

## Deliverable 7: Enterprise Capability Analysis

**Jotform Enterprise** (`https://www.jotform.com/enterprise/`) operates as a fundamentally distinct commercial and architectural tier compared to Starter–Gold.

| Enterprise Capability | Documented Jotform Enterprise Implementation | Availability Classification | Strategic Benchmark Takeaway for Our SaaS |
| :--- | :--- | :--- | :--- |
| **Tenant Isolation Model** | **Dedicated Single-Tenant Server/Instance** per Enterprise organization (separate from multi-tenant standard cloud). | `ENTERPRISE ONLY` | Our SaaS achieves cryptographic & database-enforced isolation (**PostgreSQL RLS + Tenant Context Middleware**) natively for *every* tenant from day one (Phases 08 & 31), avoiding dedicated-server provisioning friction while supporting dedicated deployments if needed later. |
| **Identity & Access (SSO / SCIM)** | **SAML 2.0 SSO**, **Multi-SSO** (multiple IdPs simultaneously), Okta, Microsoft Entra ID (Azure AD), Google Workspace, OneLogin, Duo, plus **SCIM** and **Just-in-Time (JIT)** user provisioning. | `ENTERPRISE ONLY` | Benchmark target for Phase 07 (Prompt 028: MFA, OAuth, Google Sign-In, Enterprise SSO). |
| **Security Controls** | MFA/2FA, org-wide session timeouts, IP allowlisting/restrictions, centralized Admin Console. | `ENTERPRISE ONLY` | Benchmark target for Phase 07 (Prompt 030) and Phase 27 (Security Baseline). |
| **Multi-User & RBAC (`Jotform Teams`)** | Shared departmental workspaces, centralized asset ownership, sub-user accounts, role-based access controls across forms, tables, workflows, sign, apps, and AI agents. | `ENTERPRISE ONLY` | Major gap in Jotform's SMB/Agency tiers. Offering multi-user RBAC & multi-workspace isolation in mid-tier plans (Phases 08–09) captures agencies and event teams priced out of Enterprise. |
| **White-Labeling & Custom Domains** | Full branding removal, custom subdomains (`forms.company.com`) with free managed SSL certificates, custom SMTP email servers, branded mobile apps and AI agents. | `ENTERPRISE ONLY` | High value for Agencies and Event Organizers; our Phase 16 (Prompt 075) makes custom domains and branding first-class for Event Websites and Forms. |
| **Compliance & Certifications** | **SOC 2 Type II** (dedicated environment), **PCI DSS Level 1**, **HIPAA + BAA**, **GDPR**, **CCPA**; underlying **GCP & AWS** infrastructure maintains **ISO 27001 / 27017 / 27018** and SOC 1/2/3. | `ENTERPRISE ONLY` (SOC 2 dedicated env) / `PLAN RESTRICTED` (HIPAA Gold+) | Guides Phase 27 Compliance Readiness & Evidence (Prompts 135–140). Note: Jotform's own corporate ISO 27001 certification (distinct from AWS/GCP cloud infra) is classified `UNVERIFIED` below. |
| **Encryption** | 256-bit SSL (SHA-256) in transit; **Encrypted Forms 2.0** (end-to-end client-side encryption with access code/private key, historically RSA-2048). | `AVAILABLE` (baseline SSL & Encrypted Forms) | Guides Phase 27 Data Encryption & Retention (Prompt 136). |
| **Data Residency** | Dedicated local regional data centers (US, EU, Australia, and other configurable regions) for sovereignty compliance. | `ENTERPRISE ONLY` | Guides Phase 32 Production Infrastructure & Regional Deployment strategy. |
| **Audit Logs & Governance** | Admin Console activity/audit logs tracking user logins, admin edits, form performance, and submission access. | `ENTERPRISE ONLY` | Implemented across organization & security scopes in Phases 09 (Prompt 040) and 27 (Prompt 137). |
| **Commercial Terms, SLA & Support** | Custom contract pricing, dedicated customer support/account team, contractual SLAs, unlimited forms/submissions/API/storage. | `ENTERPRISE ONLY` *(exact pricing & SLA % `UNVERIFIED`)* | Guides Phase 26 Enterprise Entitlements & Phase 29 Super Admin Support Tools. |

---

## Deliverable 8: Research Sources and Confidence Register

### 8.1 Primary Official Sources Register (`Research Date: 2026-12-30`)

| Source ID | Official Source URL | Scope Verified | Confidence |
| :--- | :--- | :--- | :--- |
| `SRC-01` | `https://www.jotform.com/pricing/` | Starter, Bronze, Silver, Gold, Enterprise plan structure, monthly/annual prices, core limits, 30-day guarantee, Edu/Nonprofit discounts | `HIGH` |
| `SRC-02` | `https://www.jotform.com/help/408-understanding-your-account-usage-and-limits/` | Monthly vs. non-resetting limits, auto-disable behavior, oldest-submission deletion rule, upload space purge rules | `HIGH` |
| `SRC-03` | `https://www.jotform.com/features/` | Form Builder capabilities, drag-and-drop editor, Classic & Card layouts, templates, themes | `HIGH` |
| `SRC-04` | `https://www.jotform.com/features/conditional-logic/` | All 6 conditional logic rule types (Show/Hide, Update/Calculate, Enable/Require/Mask, Skip/Hide Page, Thank You Page, Email Routing) | `HIGH` |
| `SRC-05` | `https://www.jotform.com/widgets/` | Widget ecosystem including Form Calculation, Ticket Purchases, Inventory, Dynamic QR Code, QR Code Reader, Spreadsheet to Form | `HIGH` |
| `SRC-06` | `https://www.jotform.com/form-templates/` | 20,000+ form templates across categories including Event Registration | `HIGH` |
| `SRC-07` | `https://www.jotform.com/products/prefill/` | Manual, Form, Tables, Smart PDF, and CRM Prefill workflows; Save & Continue Later | `HIGH` |
| `SRC-08` | `https://www.jotform.com/products/tables/` | Jotform Tables spreadsheet/card/calendar/upload views, editing, action buttons, exports, Inbox | `HIGH` |
| `SRC-09` | `https://www.jotform.com/products/survey-maker/` | Survey Maker, rating fields, branching, polls, and Quiz Maker scoring workflows | `HIGH` |
| `SRC-10` | `https://www.jotform.com/integrations/category/payment-processing` | 40+ payment gateways (Stripe, PayPal, Square, Authorize.Net, Braintree, Mollie, GoCardless), Product List, Subscriptions, Coupons, Tax, Shipping, 0% Jotform fee | `HIGH` |
| `SRC-11` | `https://www.jotform.com/products/workflows/` | Jotform Workflows visual builder, triggers, Approval & Group Approval, If/Else, Conditional Branch, Split/Merge Branches, Wait/Delay, Tasks, Audit Trails | `HIGH` |
| `SRC-12` | `https://www.jotform.com/products/pdf-editor/` | Jotform PDF Editor branded submission PDFs, Smart PDF Forms HTML-to-PDF mapping | `HIGH` |
| `SRC-13` | `https://www.jotform.com/products/sign/` | Jotform Sign e-signature builder, auto-detection, Sign Inbox, Audit Trail metadata, ESIGN/UETA/eIDAS compliance | `HIGH` |
| `SRC-14` | `https://www.jotform.com/integrations/` | 100+ native integrations (Salesforce, HubSpot, Google Sheets, Airtable, Slack, Mailchimp, Cloud Storage), Zapier, Webhooks | `HIGH` |
| `SRC-15` | `https://www.jotform.com/ai/agents/` | Jotform AI Agents, AI Form Generator, Knowledge Base training, multi-channel deployment (Web, Voice, SMS, WhatsApp, Messenger, Instagram, Email), HIPAA Vertex AI/Gemini BAA, privacy stance | `MEDIUM`–`HIGH` |
| `SRC-16` | `https://www.jotform.com/products/report-builder/` | Report Builder auto-generated visual charts/presentations, live embed/PDF exports, Form Analytics traffic/conversion metrics | `HIGH` |
| `SRC-17` | `https://www.jotform.com/security/` | 256-bit SSL, PCI DSS Level 1, GDPR, CCPA, HIPAA BAA, Encrypted Forms 2.0, GCP/AWS ISO 27001/SOC infrastructure | `HIGH` |
| `SRC-18` | `https://www.jotform.com/enterprise/` | Dedicated servers, SAML 2.0 SSO/Multi-SSO, SCIM/JIT, MFA, IP restrictions, session timeouts, local data residency, white-labeling/custom domains, SMTP, Admin Console audit logs, Jotform Teams | `HIGH` |
| `SRC-19` | `https://www.jotform.com/products/mobile-forms/` | Jotform Mobile Forms (iOS/Android), Offline Mode auto-sync, Kiosk Mode, Assign Forms, mobile QR/geolocation fields, Jotform Apps | `HIGH` |
| `SRC-20` | `https://api.jotform.com/docs/` & `https://www.jotform.com/help/406-daily-api-call-limits/` | REST API v1 endpoints, regional base URLs (`api`, `eu-api`, `hipaa-api`, Enterprise `/API`), `APIKEY` Read/Full scopes, pagination (`1,000` max), Webhooks API, SDKs, daily call limits (1K–100K/Unlimited, reset midnight EST) | `HIGH` |

### 8.2 Explicit Register of `UNVERIFIED` Items
Per research governance rules, the following items were **not** publicly disclosed with verifiable precision in official Jotform documentation on `2026-12-30` and are therefore explicitly marked **`UNVERIFIED`** (not assumed absent):

| ID | Topic / Capability | What Remains Unverified | Reason & Impact on Benchmark |
| :--- | :--- | :--- | :--- |
| `UV-01` | **Enterprise Exact Pricing & Minimum Seat Floor** | Exact per-user annual pricing tiers and whether the historical 5-user minimum seat floor is strictly enforced across all Enterprise contracts. | Quote-based sales model; secondary sources cite 5-user baseline, not locked on public pricing page. |
| `UV-02` | **Enterprise Contractual SLA Uptime Percentage** | Exact uptime SLA percentage (e.g., 99.9% vs 99.95%) and service credit structure. | Governed by private Enterprise Master Services Agreements (MSA). |
| `UV-03` | **AI Agents Granular Usage Sub-Quotas** | Exact monthly conversation caps, voice/phone minute limits, SMS message allowances, and knowledge-base document/character caps across Starter, Silver, Gold, and Enterprise tiers. | Public overview lists agent counts (5/25/50/100) and Bronze 1,000 conversations (via secondary summary), but full per-channel AI metering tables require logged-in billing view. |
| `UV-04` | **Webhook Retry Policy & Cryptographic Signing** | Exact retry schedule, dead-letter visibility, payload size cap, and HMAC signature verification headers for Jotform outbound webhooks. | Not specified in the public summary API docs retrieved on `2026-12-30`. |
| `UV-05` | **API Per-Second Burst Rate Limits** | Exact per-second/per-minute concurrency throttling thresholds beneath the published daily API call limits (1K–100K/day). | Only daily totals (resetting midnight EST) and HTTP 429 behavior are explicitly published. |
| `UV-06` | **Corporate ISO 27001 Certification vs. Cloud Provider ISO 27001** | Whether Jotform Inc. holds an independent corporate ISO 27001 certificate in addition to relying on GCP/AWS ISO 27001/27017/27018 certified infrastructure. | Official security docs emphasize SOC 2 Type II (Enterprise) and GCP/AWS ISO certifications; independent Jotform corporate ISO 27001 certificate status was not verified publicly. |
| `UV-07` | **Custom Domains on Non-Enterprise Tiers** | Whether any legacy or promotional non-Enterprise tiers still retain limited custom domain mapping outside Jotform Enterprise. | Current official documentation positions full custom domain hosting with SSL as a Jotform Enterprise capability. |

---

## Acceptance Criteria Verification (`PROMPT 002`)

* [x] **Every research category addressed**: All 23 research areas (Account/Workspace through Subscription Plans & Restrictions) are individually analyzed with Purpose, User Workflow, Inputs, Outputs, Dependencies, Availability Status, Source URLs, Research Date (`2026-12-30`), and Confidence Level.
* [x] **All 8 required deliverables included**: Product Overview, Complete Functional Inventory, Feature-by-Feature Research, User Workflow Analysis, Integration Analysis, Pricing & Plan Restrictions, Enterprise Capability Analysis, and Research Sources & Confidence Register.
* [x] **Mandatory status taxonomy enforced**: Every capability classified using `AVAILABLE`, `PARTIALLY AVAILABLE`, `NOT AVAILABLE`, `ENTERPRISE ONLY`, `PLAN RESTRICTED`, and `UNVERIFIED`.
* [x] **Every significant factual claim sourced**: Mapped to 20 official Jotform documentation, product, security, pricing, and API URLs.
* [x] **Unverified information explicitly identified**: 7 undisclosed/unconfirmed items logged transparently in §8.2 without treating missing documentation as proof of non-existence.
* [x] **Zero proprietary copying & zero application code written**: Pure functional competitive intelligence research; repository application code untouched.
