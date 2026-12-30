# PROMPT 003 — Competitor Research and Market Intelligence

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-003-COMPETITOR-INTELLIGENCE` |
| **Prompt Number** | `PROMPT 003` |
| **Prompt Title** | Competitor Research and Market Intelligence |
| **Phase** | Phase 01 — Product Discovery (Batch 01: Prompts 001–010) |
| **Research Date** | `2026-12-30` |
| **Upstream Dependencies** | `DOC-001-PRODUCT-VISION` (`docs/product/01_PRODUCT_VISION.md`), `DOC-002-JOTFORM-BENCHMARK` (`docs/research/02_JOTFORM_BENCHMARK.md`) |
| **Downstream Consumers** | `PROMPT 004` (Market Opportunities), `PROMPT 005` (Product Positioning), `PROMPT 006–009` (PRD & Functional Requirements), `PROMPT 026–168` |
| **Competitors Covered** | **21 Named Competitors** across 5 Groups: Form & Survey (9), Event Management (5), Workflow Automation (4), Documents & Signatures (2), Primary Benchmark (1) |
| **Status** | Completed — Awaiting User Approval |

---

## Epistemic Framework & Research Governance

To preserve analytical rigor across all 168 prompts, every statement in this report adheres to three explicit classifications:
* **`[VERIFIED FACT]`**: Directly confirmed from official vendor websites, product documentation, pricing pages, developer portals, security trust centers, or corroborated independent SaaS directories on **`2026-12-30`**.
* **`[ANALYSIS]`**: Competitive synthesis, structural comparison, trade-off evaluation, strength/weakness assessment, or market positioning derived from verified facts.
* **`[ASSUMPTION]`**: Strategic hypothesis, buyer-behavior inference, or commercial opportunity proposition requiring empirical customer validation in Prompts 004–005 and subsequent go-to-market testing.
* **`UNVERIFIED`**: Explicitly applied whenever official public documentation on `2026-12-30` did not disclose a specific metric, pricing tier, certification, or sub-feature. Missing disclosure is never assumed to mean non-existence.

---

# Deliverable 1: Competitor Profiles (All 21 Named Competitors)

Each of the 21 competitors is evaluated across all **18 mandatory dimensions**. Dimensions **1–14** report **`[VERIFIED FACT]`** (with `UNVERIFIED` noted explicitly where undisclosed); Dimensions **15–17** provide **`[ANALYSIS]`**; Dimension **18** outlines **`[ASSUMPTION]` / Strategic Opportunity** for our platform.

---

## Group A: Form and Survey Competitors (9)

### 1. Typeform
* **Primary Official Sources**: `https://www.typeform.com/`, `https://www.typeform.com/pricing/`, `https://developer.typeform.com/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Conversational, design-led online form and survey builder famous for its one-question-at-a-time UX designed to maximize completion rates and brand polish.
2. **Target Customers** `[VERIFIED FACT]`: Marketing teams, SaaS/B2B demand-generation teams, product researchers, UX/CX teams, agencies, and SMBs prioritizing respondent UX.
3. **Major Product Modules** `[VERIFIED FACT]`: Core Form & Survey Builder, Quiz/Lead-Gen Builder, Typeform AI, VideoAsk (sister asynchronous video product), Growth/Talent vertical packages, Analytics/Conversion Tracking.
4. **Form Capabilities** `[VERIFIED FACT]`: Conversational one-question-at-a-time forms, templates, conditional branching/logic jumps, hidden fields, recall information, calculations, custom endings, embeds; Classic multi-field layouts are secondary.
5. **Event Capabilities** `[VERIFIED FACT]`: Basic RSVP/event registration forms only. No native multi-tier ticketing inventory engine, waitlists, QR ticket issuance, on-site check-in app, badge printing, or event website builder.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Conditional form routing, lead qualification/follow-up rules (on Growth tiers), webhooks, and external automation via Zapier/Make. No general-purpose visual multi-step node workflow or human approval engine.
7. **AI Features** `[VERIFIED FACT]`: Typeform AI form generation from prompts (from Basic tier); higher/specialized Growth tiers add AI clarifying follow-up questions and automated sentiment/topic analysis on open-ended responses.
8. **Payment Features** `[VERIFIED FACT]`: Native Stripe payment question block for simple one-time payments inside forms; no full multi-gateway catalog (40+ gateways), native tax invoicing engine, or financial ledger.
9. **CRM Capabilities** `[VERIFIED FACT]`: No standalone full CRM; relies on integrations with HubSpot, Salesforce (higher tiers), and Pipedrive for contact lifecycle management.
10. **Analytics** `[VERIFIED FACT]`: Basic summary reports on Free/Basic; question-by-question drop-off analytics, conversion rates, Google Analytics, Meta Pixel, and GTM tracking gated to Business tier ($91–$129/mo) and above.
11. **Integrations** `[VERIFIED FACT]`: Native connectors for HubSpot, Google Sheets, Slack, Mailchimp, Notion, Airtable, Zapier, Make; Salesforce and advanced CRM routing reserved for higher/Growth plans.
12. **APIs** `[VERIFIED FACT]`: Public REST API (Create API, Responses API, Webhooks API) accessible from Free/Basic tiers; webhooks unlocked starting on Basic. Exact per-second rate limits for Enterprise: `UNVERIFIED`.
13. **Enterprise Security** `[VERIFIED FACT]`: GDPR compliance, US/EU data residency options, SSO, HIPAA compliance options, and dedicated account management reserved for custom Enterprise contracts.
14. **Pricing** `[VERIFIED FACT]`: Free ($0; **10 responses/mo**), Basic (~$28/mo annual / ~$39 monthly; 100 responses/mo, 1 seat), Plus (~$56/mo annual / ~$79 monthly; 1,000 responses/mo, 3 seats, removes branding, custom subdomain), Business (~$91/mo annual / ~$129 monthly; 10,000 responses/mo, 5 seats, drop-off analytics), Growth/Talent (~$119–$379+/mo), Enterprise (Custom).
15. **Product Limitations** `[ANALYSIS]`: Extremely restrictive response caps on lower tiers (10/mo Free, 100/mo Basic); lacks native multi-step approval workflows, document/e-signature generation, event ticketing/check-in, and full CRM.
16. **Strengths** `[ANALYSIS]`: Benchmark-setting conversational UX and aesthetic polish; strong brand recognition in marketing/lead-gen; strong question-level drop-off insights on Business tier.
17. **Weaknesses** `[ANALYSIS]`: High cost per response at volume; weak operational/back-office capabilities (no native e-sign, approvals, PDFs, or event engine); rigid one-question paradigm slows complex multi-section enterprise intake forms.
18. **Potential Opportunities** `[ASSUMPTION]`: Capture marketing agencies and event marketers paying Typeform high per-response rates by delivering both conversational and multi-field layouts alongside native ticketing, CRM, and AI optimization at superior response economics.

---

### 2. Formstack
* **Primary Official Sources**: `https://www.formstack.com/`, `https://www.formstack.com/pricing`, `https://developers.formstack.com/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Enterprise-oriented workplace productivity and no-code workflow platform unifying forms, document generation, and e-signatures—with especially deep native Salesforce positioning.
2. **Target Customers** `[VERIFIED FACT]`: Regulated mid-market and enterprise organizations in healthcare, higher education, financial services, government, and Salesforce-centric enterprises.
3. **Major Product Modules** `[VERIFIED FACT]`: Formstack Forms, Formstack Documents (formerly WebMerge), Formstack Sign, Formstack Workflows/Approvals, Formstack for Salesforce (native Force.com app), Portals.
4. **Form Capabilities** `[VERIFIED FACT]`: Drag-and-drop builder, conditional logic, calculations, multi-page forms, Save & Resume, partial submissions, A/B testing/conversion kits, file uploads, encryption.
5. **Event Capabilities** `[VERIFIED FACT]`: Event registration forms and payment collection only; no native conference ticketing inventory/waitlists, QR check-in app, badge printing, or event website builder.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Multi-step form approval routing, role-based step handoffs, automated intake-to-document-to-signature pipelines across the Suite.
7. **AI Features** `[VERIFIED FACT]`: AI-assisted developer enablement (`LLMs.txt` on Forms V2025 API); native AI form/document generation capabilities in core self-serve plans: `UNVERIFIED` as a primary public differentiator compared to AI-first rivals.
8. **Payment Features** `[VERIFIED FACT]`: Native integrations with Stripe, PayPal, Authorize.Net, Chargify, and Cybersource for order/registration payment forms; no full native financial ledger.
9. **CRM Capabilities** `[VERIFIED FACT]`: No native standalone CRM; differentiates heavily through native Salesforce architecture (`Formstack for Salesforce`) plus HubSpot/CRM connectors.
10. **Analytics** `[VERIFIED FACT]`: Form views, conversion rates, field bottlenecks, partial submission tracking, and submission reporting; lacks cross-event BI or AI analytics assistant.
11. **Integrations** `[VERIFIED FACT]`: Native connectors for Salesforce (deepest), HubSpot, Google Workspace, Microsoft 365, Stripe, PayPal, Box, Dropbox, Zapier, Make.
12. **APIs** `[VERIFIED FACT]`: Modernized **Forms 2025 API (V2025)** with OpenAPI specification, Admin-managed Personal Access Tokens (PATs), webhooks, and `LLMs.txt` documentation support.
13. **Enterprise Security** `[VERIFIED FACT]`: Data encryption, invisible reCAPTCHA, HIPAA compliance options (Healthcare), PCI-aligned payment flows, SSO and enterprise governance on Enterprise contracts. Exact SOC 2/ISO certificate scope: `UNVERIFIED` on public pricing summary.
14. **Pricing** `[VERIFIED FACT]`: **No permanent free tier**. Forms Plan ($83/mo annual / $99 monthly; 1 Builder user, 25 forms, 1,000 stored submissions/form, 2 GB); Suite Plan ($250/mo annual / $299 monthly; 3 Builder users, 100 forms, 5,000 stored submissions/form, 10 GB, 250 doc deliveries/mo); Salesforce Solutions & Enterprise (Custom Quote).
15. **Product Limitations** `[ANALYSIS]`: Steep entry price ($99/mo just for 1 user on Forms, $299/mo for Suite) with no free tier; limited user seats on self-serve tiers; no native event management, websites, or omnichannel CRM campaigns.
16. **Strengths** `[ANALYSIS]`: Proven intake → document merge → e-signature enterprise workflow; strong healthcare/education compliance pedigree; unmatched native Salesforce architecture; modern V2025 API.
17. **Weaknesses** `[ANALYSIS]`: Prohibitive pricing for individuals, freelancers, and SMBs; legacy UX perception relative to modern form studios; heavy reliance on Salesforce rather than offering unified native CRM/event capabilities.
18. **Potential Opportunities** `[ASSUMPTION]`: Undercut Formstack Suite's $250–$299/mo barrier for SMBs, universities, and mid-market enterprises by bundling superior forms, workflows, documents, e-signatures, *and* full event/CRM capabilities with transparent multi-seat pricing.

---

### 3. Paperform
* **Primary Official Sources**: `https://paperform.co/`, `https://paperform.co/pricing/`, `https://papersign.com/`, `https://stepper.io/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Document-style ("write like a doc") form, landing-page, booking, and lightweight commerce builder expanding into an ecosystem via **Papersign** (e-signatures) and **Stepper** (AI workflow automation).
2. **Target Customers** `[VERIFIED FACT]`: Small businesses, freelancers, creatives, coaches, boutique event hosts, and agencies wanting visually rich landing-page-style forms and bookings.
3. **Major Product Modules** `[VERIFIED FACT]`: Paperform Editor (doc-style & guided mode), Bookings/Scheduling, Payments/Products, Papersign (standalone/integrated e-signature), Stepper (associated free AI workflow tool), AI Insights.
4. **Form Capabilities** `[VERIFIED FACT]`: Free-form document canvas combining rich text, images, video, and fields; guided (one-at-a-time) mode; unlimited forms/fields/views; deep Excel-like calculation formulas; conditional logic; partial submissions; bookings.
5. **Event Capabilities** `[VERIFIED FACT]`: Booking/appointment slots, simple event registration & ticket payment pages; lacks native conference multi-session management, automated waitlists, QR check-in app, badge printing, or attendee portals.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Native after-submission actions/webhooks plus **Stepper** (ecosystem AI workflow automation tool) and Zapier/Make; lacks a unified enterprise multi-department approval engine inside one database.
7. **AI Features** `[VERIFIED FACT]`: AI Form Generation from prompts, AI Logic & Calculations builder, **AI Insights** (summarizing batches of open-ended submissions), and MCP server support for AI agents.
8. **Payment Features** `[VERIFIED FACT]`: Strong native e-commerce/checkout: one-time purchases, subscriptions, bookings, dynamic calculated pricing, coupons, product lists via Stripe, PayPal, Braintree, Square with **0% Paperform transaction fees**.
9. **CRM Capabilities** `[VERIFIED FACT]`: No native CRM; syncs submissions to HubSpot, Pipedrive, Salesforce, and email tools via native connectors, Stepper, or Zapier.
10. **Analytics** `[VERIFIED FACT]`: Built-in submission summaries, conversion analytics, partial submission tracking, AI text summarization, and Google/Meta tracking integration.
11. **Integrations** `[VERIFIED FACT]`: Direct integrations with Google Sheets, Notion, Slack, Mailchimp, HubSpot, Stripe, PayPal, Google Calendar, plus Stepper, Zapier, Make, and webhooks.
12. **APIs** `[VERIFIED FACT]`: Tiered **REST API** (Standard API on Pro+ for submissions/partials; Business API on Business+ for product inventory, coupons, webhooks, spaces/translations) plus MCP server support.
13. **Enterprise Security** `[VERIFIED FACT]`: GDPR compliance, encrypted storage, SOC 2 alignment on higher tiers, custom regional data hosting (AU/EU options on Enterprise). HIPAA availability: `UNVERIFIED` (historically not HIPAA-focused).
14. **Pricing** `[VERIFIED FACT]`: Free ($0; 30 submissions/mo), Essentials (~$24/mo annual / ~$29 monthly; ~1,200/yr), Pro (~$49/mo annual / ~$59 monthly; custom domains, branding removal, Standard API, webhooks), Business (~$99–$124/mo annual / ~$129–$149 monthly; multiple workspaces, user/admin roles, Business API), Enterprise (Custom).
15. **Product Limitations** `[ANALYSIS]`: Split ecosystem (Paperform + Papersign + Stepper as separate properties); lacks full event ticketing/check-in, native CRM, and strict enterprise RLS/HIPAA governance.
16. **Strengths** `[ANALYSIS]`: Best-in-class landing-page-style aesthetic flexibility; powerful calculation syntax; 0% payment fees; strong early adoption of AI logic/insights and MCP.
17. **Weaknesses** `[ANALYSIS]`: Lower submission ceilings on entry paid plans; fragmented multi-product experience across separate domains (Papersign/Stepper); limited enterprise security/RBAC depth compared to Formstack or Cvent.
18. **Potential Opportunities** `[ASSUMPTION]`: Attract freelancers, agencies, and SMBs outgrowing Paperform's doc-style forms by combining bespoke Event Website building with native e-signatures, workflows, CRM, and enterprise governance inside one unified product.

---

### 4. Fillout
* **Primary Official Sources**: `https://www.fillout.com/`, `https://www.fillout.com/pricing`, `https://www.fillout.com/help/fillout-rest-api` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Modern, high-velocity "all-in-one" form, scheduling, workflow, and mini-app builder known for deep two-way database integrations (Airtable, Notion, HubSpot, Salesforce) and generous unlimited-seat pricing.
2. **Target Customers** `[VERIFIED FACT]`: Startups, no-code operators (Airtable/Notion power users), agencies, SaaS ops teams, and SMBs.
3. **Major Product Modules** `[VERIFIED FACT]`: Form Builder (classic & multi-page/conversational), Fillout Scheduling, Fillout Workflows, PDF Generation, E-Signatures, Fillout AI / Zite app-building tools.
4. **Form Capabilities** `[VERIFIED FACT]`: 40+ question types, multi-page branching, conditional logic, formulas/calculations, quiz scoring, file uploads, login/verification gates, record lookup & update (for Airtable/Notion/HubSpot), duplicate prevention, partial submissions.
5. **Event Capabilities** `[VERIFIED FACT]`: Scheduling/meeting booking and custom registration/RSVP forms; lacks native multi-tier event ticketing, inventory holds, waitlists, QR badge check-in app, session tracking, or event microsite builder.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Built-in Fillout Workflows for post-submission multi-step routing, emails, PDF creation, and database updates across plans.
7. **AI Features** `[VERIFIED FACT]`: Prompt-based AI form generation (fields + conditional logic) and AI app/workflow assistants (including Zite integration); states customer data is protected from third-party model training.
8. **Payment Features** `[VERIFIED FACT]`: Native Stripe payment collection (products, subscriptions, custom amounts) available starting on the **Free plan**; lacks multi-gateway breadth (40+ gateways) and full double-entry financial ledger.
9. **CRM Capabilities** `[VERIFIED FACT]`: No native standalone CRM; acts as a powerful frontend form/update portal on top of external CRMs/databases (HubSpot, Salesforce, Airtable, Notion).
10. **Analytics** `[VERIFIED FACT]`: Built-in form analytics (Pro+), partial submission visibility (Business+), conversion tracking; lacks multi-event BI dashboards or AI analytics assistant.
11. **Integrations** `[VERIFIED FACT]`: Industry-leading deep bidirectional connectors for Airtable, Notion, HubSpot, Salesforce, Google Sheets, Mailchimp, Slack, Stripe, Google Calendar, Zapier, Make.
12. **APIs** `[VERIFIED FACT]`: Open **REST API** and webhooks available starting on the **Free tier** for programmatic submission retrieval, prefill, and app integration. Exact rate limits: `UNVERIFIED`.
13. **Enterprise Security** `[VERIFIED FACT]`: Data protection controls, zero-training AI stance, enterprise permissions and custom security audits on Enterprise tier; specific SOC 2 Type II / ISO 27001 / HIPAA scope on standard plans: `UNVERIFIED`.
14. **Pricing** `[VERIFIED FACT]`: **Unlimited forms & unlimited team seats on ALL tiers**: Free ($0; 1,000 responses/mo, branding), Starter ($15/mo annual / $19 monthly; 2,000 responses/mo), Pro ($40/mo annual / $49 monthly; 5,000 responses/mo, branding removal, analytics), Business ($75/mo annual / $89 monthly; **unlimited responses**, custom domains, partial submissions), Enterprise (Custom).
15. **Product Limitations** `[ANALYSIS]`: Assumes the user already owns an external database/CRM (Airtable/Notion/HubSpot); no native event lifecycle, ticketing/QR check-in, omnichannel marketing campaigns, or enterprise compliance suite out of the box.
16. **Strengths** `[ANALYSIS]`: Disruptive unlimited-seat pricing and generous free tier (1,000 responses + payments + API); superior modern UX and two-way Airtable/Notion record updates; fast feature velocity.
17. **Weaknesses** `[ANALYSIS]`: Not a standalone system of record (no native CRM, financial ledger, or event operations); less proven in regulated Fortune 500 procurement than Cvent, DocuSign, or Formstack.
18. **Potential Opportunities** `[ASSUMPTION]`: Match Fillout's modern UX and team-friendly multi-seat economics while offering a complete native system of record (PostgreSQL CRM, Events, Ticketing, Ledger, Omnichannel Messaging) so teams don't have to pay for Airtable + Eventbrite + Mailchimp separately.

---

### 5. Cognito Forms
* **Primary Official Sources**: `https://www.cognitoforms.com/`, `https://www.cognitoforms.com/pricing`, `https://www.cognitoforms.com/features/hipaa-compliance` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Process-heavy online form builder specializing in complex calculations, repeating sections/tables, document merging, internal/client portals, and accessible HIPAA compliance.
2. **Target Customers** `[VERIFIED FACT]`: SMBs, healthcare clinics, educational institutions, nonprofits, HR/operations teams, and local government agencies handling structured operational intake.
3. **Major Product Modules** `[VERIFIED FACT]`: Form Builder, Repeating Sections/Tables, Workflow & Approvals, Document Generation (Word/PDF templates), E-Signatures, Client Portals, Data Lookups, Cognito Pay.
4. **Form Capabilities** `[VERIFIED FACT]`: Unlimited forms across all plans; rich repeating sections and tables, advanced expression/calculation engine, conditional logic, lookup fields across forms, Save & Resume (Pro+), e-signatures (Pro+).
5. **Event Capabilities** `[VERIFIED FACT]`: Event registration forms with quantity limits and payments; lacks native multi-tier ticketing/waitlists, QR ticket validation app, badge printing, session attendance, or event website builder.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Structured status-based Workflow & Approvals (Team tier+), task routing, role-scoped public/internal links, auto-creation of linked entries across forms, and Client Portals.
7. **AI Features** `[VERIFIED FACT]`: Public documentation on `2026-12-30` emphasizes deterministic rule/calculation workflows rather than native generative AI assistants or AI agents (`UNVERIFIED` / not a primary featured pillar).
8. **Payment Features** `[VERIFIED FACT]`: Stripe, Square, PayPal, and **Cognito Pay**. 0% platform fee on Team/Business/Enterprise; Individual (2%) and Pro (1%) incur platform fees on Cognito Pay unless passed to customers.
9. **CRM Capabilities** `[VERIFIED FACT]`: Cross-form Data Lookups and Client Portals simulate lightweight operational databases, but no full CRM pipeline, segmentation, or omnichannel campaign engine.
10. **Analytics** `[VERIFIED FACT]`: Entry filtering, custom views, Excel/CSV exports, and 1-year audit log history (Business+); lacks interactive BI dashboards, funnel drop-off analytics, or AI business insights.
11. **Integrations** `[VERIFIED FACT]`: JSON Webhooks, Zapier, Make, Microsoft Power Automate, Google Analytics, payment gateways; smaller native SaaS connector library than Jotform or Zapier.
12. **APIs** `[VERIFIED FACT]`: REST API & JSON webhooks available on Business (50,000 API requests/mo) and Enterprise tiers.
13. **Enterprise Security** `[VERIFIED FACT]`: Encryption in transit & at rest, 2FA, folder permissions & 1-year audit logs (Business+), **HIPAA Compliance + BAA** and **SSO** on Enterprise ($149/mo annual / $199 monthly — notably transparent pricing).
14. **Pricing** `[VERIFIED FACT]`: Individual ($0; 100 entries/mo, 1 user, 100 MB), Pro ($19/mo annual / $24 monthly; 2,000 entries, 1 user, e-sign, branding removed), Team ($49/mo annual / $62 monthly; 10,000 entries, 5 users + 5 guests, workflows & portals), Business ($99/mo annual / $129 monthly; 25,000 entries, 10 users + 15 guests, API 50K/mo, audit logs), Enterprise ($149/mo annual / $199 monthly; unlimited entries, 20 users + 20 guests, 100 GB, HIPAA, SSO, custom doc templates).
15. **Product Limitations** `[ANALYSIS]`: No native event management/check-in, no visual drag-and-drop node workflow canvas (relies on status/action workflow rules), minimal native AI capabilities, dated UI aesthetic, smaller native integration marketplace.
16. **Strengths** `[ANALYSIS]`: Best-in-class repeating tables and calculation logic; transparent, affordable multi-user and HIPAA Enterprise pricing ($149/mo for 20 users + HIPAA + SSO); strong Word/PDF document generation and Client Portals.
17. **Weaknesses** `[ANALYSIS]`: Weak marketing/branding aesthetics (no event website builder or conversational UX); minimal AI adoption; limited native CRM/email marketing; smaller ecosystem than Jotform/Fillout.
18. **Potential Opportunities** `[ASSUMPTION]`: Capture healthcare, education, and SMB ops buyers who love Cognito's repeating fields, portals, and transparent multi-seat pricing, but need modern UX, visual node workflows, governed AI assistants, and native event/CRM suites.

---

### 6. SurveyMonkey
* **Primary Official Sources**: `https://www.surveymonkey.com/`, `https://www.surveymonkey.com/pricing/`, `https://developer.surveymonkey.com/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Global category leader in online surveys, market research, customer experience (CX), and employee feedback analytics.
2. **Target Customers** `[VERIFIED FACT]`: Market researchers, CX/UX teams, HR departments, educational institutions, SMBs, and large global enterprises.
3. **Major Product Modules** `[VERIFIED FACT]`: Survey Builder, SurveyMonkey Audience (paid global panel respondents), AI Analysis Suite, Multi-Survey Dashboards, Enterprise Governance, Quizzes/Forms templates.
4. **Form Capabilities** `[VERIFIED FACT]`: Deep survey question library (matrix, ranking, Likert, NPS, A/B testing, block randomization, skip/branch logic, piping, multilingual surveys); weaker as a general operational intake or complex order form builder.
5. **Event Capabilities** `[VERIFIED FACT]`: Pre- and post-event feedback surveys and basic RSVP collection; no ticketing engine, check-in, badges, waitlists, or event websites.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Survey logic branching, webhook triggers, and CRM/Slack notifications; no visual multi-step business workflow or approval automation engine.
7. **AI Features** `[VERIFIED FACT]`: **"Build with AI"** prompt-based survey generator; **AI Analysis Suite** (*Analyze with AI* & *Thematic Analysis* on higher tiers) for open-ended text summarization, theme detection, and sentiment trends.
8. **Payment Features** `[VERIFIED FACT]`: Basic Stripe payment collection available on select paid tiers for simple fees/donations; not a commerce/ticketing or invoicing platform.
9. **CRM Capabilities** `[VERIFIED FACT]`: No native CRM; integrates with Salesforce, HubSpot, Marketo, and Zendesk to attach survey/NPS data to customer records.
10. **Analytics** `[VERIFIED FACT]`: Category-leading research analytics: crosstabs, statistical significance testing, sentiment/thematic AI, benchmarks, multi-survey dashboards, and CSV/XLS/PDF/PPT exports (Premier/Team+).
11. **Integrations** `[VERIFIED FACT]`: 200+ integrations including Salesforce, HubSpot, Microsoft Teams, Slack, Tableau, Power BI, Mailchimp, Zapier.
12. **APIs** `[VERIFIED FACT]`: Mature REST API v3 for pulling survey responses, managing collectors, user management, and feeding BI data warehouses (advanced API limits typically tied to Enterprise/developer plans).
13. **Enterprise Security** `[VERIFIED FACT]`: Encryption in transit/at rest, SSO, HIPAA compliance options, regional data residency (US, Canada, EU), and centralized admin permissions gated primarily to Enterprise (5-user minimum).
14. **Pricing** `[VERIFIED FACT]`: Basic Free ($0; 10 questions/survey, strict viewable response cap), Standard Monthly ($149/mo monthly; 1,000 responses/mo), Advantage Annual ($39/mo annual; 15,000 responses/yr), Premier Annual ($139/mo annual; 40,000 responses/yr, white-label, crosstabs), Team Advantage ($30/user/mo annual, 3-user min; 50,000 responses/yr), Team Premier ($92/user/mo annual, 3-user min; 100,000 responses/yr), Enterprise (Custom, 5-user min).
15. **Product Limitations** `[ANALYSIS]`: Severe free-tier restriction (10 questions/survey); punishing month-to-month pricing ($149/mo Standard Monthly); narrow focus on surveys rather than operational workflows, e-signatures, payments, or event management.
16. **Strengths** `[ANALYSIS]`: Unmatched survey methodology depth (crosstabs, statistical significance, benchmarks, SurveyMonkey Audience panel); strong AI thematic text analysis; trusted enterprise research brand.
17. **Weaknesses** `[ANALYSIS]`: High per-seat + annual lock-in pricing; inflexible for transactional forms, multi-step approvals, ticketing, or CRM campaigns; cluttered upsell prompts.
18. **Potential Opportunities** `[ASSUMPTION]`: Eliminate standalone SurveyMonkey subscriptions for event organizers, universities, and SMBs by integrating Surveys, Live Polls, Quiz Scoring, and AI Thematic/Analytics Insights natively inside our Phase 13 & Phase 24 engines.

---

### 7. Tally
* **Primary Official Sources**: `https://tally.so/`, `https://tally.so/pricing`, `https://developers.tally.so/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Minimalist, Notion-like ("type `/` to add blocks") form builder famed for offering ~99% of its features—including unlimited forms and submissions—for free under a fair-use policy.
2. **Target Customers** `[VERIFIED FACT]`: Indie makers, startups, Notion/Airtable users, creators, freelancers, and privacy-conscious European SMBs.
3. **Major Product Modules** `[VERIFIED FACT]`: Block-based Form Editor, Payments (Stripe), Partial Submissions, Workspaces/Domains (Pro), Data Retention (Business), Tally API & MCP Server.
4. **Form Capabilities** `[VERIFIED FACT]`: Fast Notion-style block authoring, unlimited forms & submissions (fair-use ~50K+/mo), conditional logic, calculations, answer piping, hidden fields, file uploads (10 MB/file free), basic signature block, custom CSS (Pro).
5. **Event Capabilities** `[VERIFIED FACT]`: Simple RSVP or Stripe ticket-checkout forms only; no ticketing inventory/waitlists, QR passes, check-in app, event websites, or attendee management.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Conditional form redirects/emails and external triggers via webhooks, Zapier, Make; no native visual multi-step workflow or human approval engine.
7. **AI Features** `[VERIFIED FACT]`: Prompt-based AI form creation and an official **Tally MCP Server** enabling Claude/Cursor/AI agents to build, edit, and query forms via natural language.
8. **Payment Features** `[VERIFIED FACT]`: Native Stripe checkout (products, subscriptions, dynamic totals) included on the **Free plan** with 0% Tally fee; Stripe-only (no 40+ gateway catalog or native invoicing/ledger).
9. **CRM Capabilities** `[VERIFIED FACT]`: No native CRM; routes submissions to Notion, Airtable, HubSpot, or Google Sheets.
10. **Analytics** `[VERIFIED FACT]`: Visit analytics, drop-off insights, partial submissions, and GA4/Meta Pixel tracking gated to Pro ($24–$29/mo) and Business ($74–$89/mo).
11. **Integrations** `[VERIFIED FACT]`: Native Notion, Airtable, Google Sheets, Slack, Coda, HubSpot, Zapier, Make, and Webhooks—mostly available on the Free tier.
12. **APIs** `[VERIFIED FACT]`: Public REST API (`https://api.tally.so`, Bearer auth, **100 req/min** rate limit) available **for free** to all users, plus webhooks and MCP server.
13. **Enterprise Security** `[VERIFIED FACT]`: EU-hosted (Belgium/Europe), GDPR-compliant, cookie-free standard forms, encryption in transit & at rest, configurable data retention policies (Business tier). SAML SSO, SCIM, HIPAA, and SOC 2 Type II: `UNVERIFIED` / not positioned as a regulated enterprise suite.
14. **Pricing** `[VERIFIED FACT]`: Free ($0; unlimited forms/submissions under fair use, branding shown), Pro ($24/mo annual / $29 monthly; branding removal, custom domains, unlimited team collaboration, partial submissions, custom CSS, analytics), Business ($74/mo annual / $89 monthly; advanced data retention and business controls).
15. **Product Limitations** `[ANALYSIS]`: No native approval workflows, document/PDF template engine, legally audited e-signature suite, CRM, email campaigns, event ticketing/check-in, or enterprise SSO/RBAC/HIPAA governance.
16. **Strengths** `[ANALYSIS]`: Unrivaled PLG generosity (99% free), ultra-clean Notion-inspired authoring UX, free API & MCP server, strong EU privacy positioning, simple transparent pricing.
17. **Weaknesses** `[ANALYSIS]`: Deliberately lightweight scope—organizations outgrow Tally quickly once they need enterprise security (SSO/RBAC/RLS/audit trails), multi-step workflows, PDFs/contracts, or full event management.
18. **Potential Opportunities** `[ASSUMPTION]`: Offer Tally-level speed and frictionless onboarding for solo/SMB users while providing a seamless upgrade path into full event operations, visual workflows, governed AI, and enterprise compliance without re-platforming.

---

### 8. Zoho Forms
* **Primary Official Sources**: `https://www.zoho.com/forms/`, `https://www.zoho.com/forms/pricing.html` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Value-priced, no-code form builder tightly integrated into the sprawling 45+ app Zoho business ecosystem (Zoho CRM, Zoho Desk, Zoho Campaigns, Zoho Sign, Zoho Backstage).
2. **Target Customers** `[VERIFIED FACT]`: Price-sensitive SMBs, mid-market teams, and global organizations already standardized on Zoho One / Zoho CRM.
3. **Major Product Modules** `[VERIFIED FACT]`: Form Builder (Standard & Card), Multi-Level Approvals, Task Assignment, PDF/Document Merge (via Zoho Writer/Sign ecosystem), Mobile Offline App, Reports, Payment Forms.
4. **Form Capabilities** `[VERIFIED FACT]`: 30+ field types, multi-page and conversational Card forms, conditional logic, calculations, prefill, field encryption, PDF/image-to-form AI conversion, offline mobile capture.
5. **Event Capabilities** `[VERIFIED FACT]`: Basic event registration forms and payment collection; full event management lives in a separate Zoho product (**Zoho Backstage**), not natively inside Zoho Forms.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Automated email/SMS notifications, task assignment, and **multi-level sequential approval workflows** starting on Standard ($25/mo annual), including conditional CRM push post-approval.
7. **AI Features** `[VERIFIED FACT]`: AI Form Builder generating forms from text prompts and converting scanned PDFs/images into live digital forms.
8. **Payment Features** `[VERIFIED FACT]`: Native Stripe, PayPal, Razorpay, Square, and Zoho Checkout integrations with calculated totals, taxes, and shipping.
9. **CRM Capabilities** `[VERIFIED FACT]`: Deepest native integration with **Zoho CRM** (auto-create/update Leads, Contacts, Deals, conditional on approval clearance), plus Zoho Desk and Zoho Campaigns; no built-in standalone CRM inside Zoho Forms itself.
10. **Analytics** `[VERIFIED FACT]`: Built-in form reports, UTM tracking, conversion analytics, and deeper BI via Zoho Analytics integration.
11. **Integrations** `[VERIFIED FACT]`: Deep native Zoho Suite connectors + Salesforce, Google Sheets, Mailchimp, Zapier, Zoho Flow, Webhooks.
12. **APIs** `[VERIFIED FACT]`: Webhooks for real-time submission push and Zoho developer ecosystem/REST integrations (extensible with Zoho Creator/Flow). Exact standalone Zoho Forms API rate limits: `UNVERIFIED`.
13. **Enterprise Security** `[VERIFIED FACT]`: SSL, encryption at rest, GDPR/CCPA compliance, ISO/IEC cloud security alignment, and **HIPAA compliance** + form encryption on Premium ($90/mo annual). SAML SSO available via broader Zoho Directory/One.
14. **Pricing** `[VERIFIED FACT]`: Free ($0; 1 user, 3 forms, 500 submissions/mo, 200 MB), Basic ($10/mo annual / $12 monthly; 1 user, unlimited forms, 10,000 submissions/mo, 500 MB), Standard ($25/mo annual / $30 monthly; 10 users, 25,000 submissions/mo, 2 GB, approvals), Professional ($50/mo annual / $60 monthly; 25 users, 75,000 submissions/mo, 5 GB), Premium ($90/mo annual / $110 monthly; 100 users, 150,000 submissions/mo, 10 GB, HIPAA).
15. **Product Limitations** `[ANALYSIS]`: Fragmented across dozens of separate Zoho apps (Forms vs. Backstage vs. Sign vs. CRM vs. Flow vs. Campaigns) with inconsistent UX and separate admin models; storage caps are tight (500 MB–10 GB).
16. **Strengths** `[ANALYSIS]`: Exceptional price-to-volume ratio ($25/mo for 10 users & 25K submissions; $90/mo for 100 users & HIPAA); deep native Zoho CRM synergy; built-in approvals and Card layout.
17. **Weaknesses** `[ANALYSIS]`: Cluttered legacy UI compared to Typeform/Fillout/Tally; fragmented cross-app suite experience; tight file upload storage limits; non-Zoho organizations see diminished value.
18. **Potential Opportunities** `[ASSUMPTION]`: Win SMBs and mid-market buyers who want Zoho's all-in-one value proposition (forms + events + CRM + sign + workflows) without navigating 6 disjointed apps with inconsistent interfaces.

---

### 9. Microsoft Forms
* **Primary Official Sources**: `https://www.microsoft.com/en-us/microsoft-365/online-surveys-polls-quizzes`, `https://learn.microsoft.com/en-us/forms-pro/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Ubiquitous lightweight survey, poll, and quiz tool bundled natively into Microsoft 365 for internal corporate and educational use.
2. **Target Customers** `[VERIFIED FACT]`: Microsoft 365 enterprises, K–12 schools, universities, government agencies, and corporate internal teams.
3. **Major Product Modules** `[VERIFIED FACT]`: Forms (surveys/polls), Auto-Graded Quizzes, Live Presentation Polls (PowerPoint/Teams), Excel Live Sync; extended externally via Microsoft Power Automate and Dynamics 365 Customer Voice.
4. **Form Capabilities** `[VERIFIED FACT]`: Basic field types (choice, text, rating, date, Likert, ranking, Net Promoter Score, file upload for internal org users only), simple branching logic, quiz auto-grading, up to 5M responses/form on M365 Business plans.
5. **Event Capabilities** `[VERIFIED FACT]`: Basic internal RSVP/registration forms only; no ticketing, payments, waitlists, QR passes, check-in, or public event websites.
6. **Workflow Capabilities** `[VERIFIED FACT]`: None natively inside Forms; relies completely on **Microsoft Power Automate** (separate licensing for premium connectors) to trigger approvals, emails, and SharePoint/Teams workflows.
7. **AI Features** `[VERIFIED FACT]`: **Microsoft 365 Copilot** integration ($32/user/mo add-on on qualifying M365 licenses) assists with drafting forms/quizzes and analyzing Excel-synced responses within enterprise privacy boundaries.
8. **Payment Features** `[VERIFIED FACT]`: **None natively** (no payment gateways, checkout, or invoicing).
9. **CRM Capabilities** `[VERIFIED FACT]`: None natively inside Microsoft Forms; enterprise CRM requires separate **Microsoft Dynamics 365** licensing and Power Automate connectors.
10. **Analytics** `[VERIFIED FACT]`: Instant basic summary charts and live one-click export/sync to Microsoft Excel; advanced BI requires Power BI.
11. **Integrations** `[VERIFIED FACT]`: Tight native Microsoft 365 integration (Teams, Excel, SharePoint, OneDrive, Outlook, PowerPoint); external SaaS integrations require Power Automate or Zapier.
12. **APIs** `[VERIFIED FACT]`: Limited direct standalone Forms REST API (interactions primarily occur via Power Automate connectors, Excel/SharePoint outputs, and Microsoft Graph / Power Platform APIs). Direct full CRUD public Forms API: `UNVERIFIED` / historically restricted.
13. **Enterprise Security** `[VERIFIED FACT]`: Inherits full Microsoft 365 enterprise security: encryption at rest/in transit, GDPR, HIPAA, ISO/IEC 27001, SOC compliance, Microsoft Entra ID SSO/MFA, M365 Admin Center governance, and strict Copilot zero-training boundaries.
14. **Pricing** `[VERIFIED FACT]`: Included free with personal Microsoft account (capped at 200 responses/form); M365 Personal/Family (~$9.99–$12.99/mo; 1,000 responses/form); M365 Business plans (starting ~$7+/user/mo annual; up to 5,000,000 responses/form, 400 forms/user); M365 Copilot add-on ($32/user/mo annual).
15. **Product Limitations** `[ANALYSIS]`: No payment processing, no e-signatures, no PDF generation, no public file uploads for external respondents, weak branding/custom domains, minimal conditional logic/calculations, no event engine.
16. **Strengths** `[ANALYSIS]`: Zero incremental software cost for M365 organizations; massive 5M response ceiling; instant Excel/Teams integration; gold-standard enterprise security & IT governance.
17. **Weaknesses** `[ANALYSIS]`: Unsuitable for external commercial events, paid registrations, branded customer experiences, complex multi-step workflows (without Power Automate specialists), or legal document signing.
18. **Potential Opportunities** `[ASSUMPTION]`: Position our platform to M365 enterprises and universities not as a replacement for quick internal Teams polls, but as their **external commercial, event, payment, e-sign, and automated operational engine** with seamless Microsoft Entra ID SSO and Teams/Excel/Graph sync.

---

## Group B: Event Management Competitors (5)

### 10. Cvent
* **Primary Official Sources**: `https://www.cvent.com/`, `https://www.cvent.com/en/event-management-software`, `https://www.cvent.com/en/trust-center` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Dominant global enterprise event management, hospitality venue-sourcing, and meetings management suite for complex in-person, virtual, and hybrid event portfolios.
2. **Target Customers** `[VERIFIED FACT]`: Fortune 500 enterprises, global associations, large hospitality/conference producers, government agencies, and enterprise marketing/procurement teams.
3. **Major Product Modules** `[VERIFIED FACT]`: Event Registration & Marketing, Attendee Hub (virtual/hybrid & mobile app), OnArrival (onsite check-in & badge printing), Cvent Supplier Network (CSN venue sourcing + Reposite AI), Event Diagramming (3D floor plans), Budget/Task/Resource Management, Meeting Request Forms (MRFs).
4. **Form Capabilities** `[VERIFIED FACT]`: Deep event-specific registration forms, multi-path attendee types, session selection, and Meeting Request Forms (MRFs); not designed as a general-purpose standalone business form/PDF/e-sign suite.
5. **Event Capabilities** `[VERIFIED FACT]`: Industry-benchmark end-to-end event lifecycle: venue sourcing, 3D diagramming, multi-tier registration, hotel blocks, email marketing, Attendee Hub mobile/virtual app, OnArrival kiosks & on-demand badge printing, session capacity control, exhibitor lead capture.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Event-scoped approval workflows (e.g., Meeting Request Forms, budget approvals) and automated attendee email triggers; lacks a general-purpose visual node-based business automation designer.
7. **AI Features** `[VERIFIED FACT]`: **CventIQ™** AI framework providing automated agenda building, content repurposing, personalized attendee recommendations, AI-assisted venue/vendor sourcing (Reposite), and virtual engagement automation.
8. **Payment Features** `[VERIFIED FACT]`: Integrated merchant payment processing, invoicing, discount codes, tax/currency handling, and event budget tracking under PCI DSS Level 1 compliance.
9. **CRM Capabilities** `[VERIFIED FACT]`: Event contact lists and attendee engagement scoring; relies on native Salesforce, HubSpot, and Marketo integrations as the enterprise CRM system of record.
10. **Analytics** `[VERIFIED FACT]`: Extensive cross-event portfolio reporting, attendance dashboards, budget/ROI tracking, session attendance, and engagement scoring.
11. **Integrations** `[VERIFIED FACT]`: Native enterprise connectors for Salesforce, HubSpot, Marketo, Eloqua, Zoom, Webex, Concur, and hospitality systems.
12. **APIs** `[VERIFIED FACT]`: Comprehensive REST API (events, attendees, sessions, surveys, exhibitors) and webhooks; daily call limits scale sharply by tier (Professional restricted / ~1,000 calls/day; Enterprise ~15,000+ calls/day + webhooks).
13. **Enterprise Security** `[VERIFIED FACT]`: Gold-standard compliance: **ISO 27001, ISO 27701, SOC 1 & SOC 2 Type II, PCI DSS Level 1, CSA STAR, TX-RAMP**, GDPR (EU/UK), CCPA, active-active redundancy (~99.97% uptime), RBAC, MFA, and SSO (primarily Enterprise).
14. **Pricing** `[VERIFIED FACT]`: **No public rate card (custom quote only)**; combines annual platform license + implementation fees + **per-registrant volume fees** across Professional (up to 15 users, limited API/SSO) and Enterprise (unlimited users, full suite). White-glove services (`OnArrival 360`, `Attendee Hub 360`) billed per event. Exact Enterprise contract floors: `UNVERIFIED` (publicly undisclosed).
15. **Product Limitations** `[ANALYSIS]`: Opaque, high-cost annual + per-registrant contracts; steep learning curve and lengthy onboarding; rigid outside event management (not a general form/document/workflow SaaS); gates SSO and real API scale behind Enterprise.
16. **Strengths** `[ANALYSIS]`: Unrivaled enterprise compliance stack; comprehensive venue-sourcing network (CSN); battle-tested OnArrival check-in/badging and 3D diagramming at massive scale.
17. **Weaknesses** `[ANALYSIS]`: Prohibitive total cost and complexity for SMBs, agencies, educators, and agile teams; legacy modular UI fragmentation across acquired tools; per-registrant fees penalize growth.
18. **Potential Opportunities** `[ASSUMPTION]`: Displace Cvent for mid-market enterprises, agencies, and universities seeking modern UX, transparent SaaS pricing (without punishing per-registrant taxes), unified visual workflows, general-purpose forms/e-sign, and centralized AI assistants.

---

### 11. Eventbrite
* **Primary Official Sources**: `https://www.eventbrite.com/`, `https://www.eventbrite.com/organizer/pricing/`, `https://www.eventbrite.com/security/`, `https://www.eventbrite.com/platform/api` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Self-serve consumer-facing ticketing platform and public event discovery marketplace optimized for public, community, entertainment, and local events.
2. **Target Customers** `[VERIFIED FACT]`: Individual creators, independent organizers, live music/arts venues, nonprofits, workshops, local SMBs, and community event hosts.
3. **Major Product Modules** `[VERIFIED FACT]`: Ticketing & Registration, Eventbrite Discovery Marketplace, Eventbrite Organizer Check-In App, Eventbrite Ads & Marketing Suite (Pro), Reserved Seating, Payouts/Reporting.
4. **Form Capabilities** `[VERIFIED FACT]`: Basic custom registration checkout questions per order or attendee; lacks advanced multi-page conditional logic, calculations, file uploads, standalone forms, surveys/quizzes, or e-signatures.
5. **Event Capabilities** `[VERIFIED FACT]`: Fast event listing creation, multi-tier tickets (Early Bird, VIP, add-ons), reserved seating maps, promo codes, organic marketplace discovery, Eventbrite Organizer mobile check-in app with offline scanning and door sales.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Automated pre/post-event reminder emails and basic webhooks; no visual workflow builder, approval engine, or cross-domain automation.
7. **AI Features** `[VERIFIED FACT]`: AI event creation tools (drafting event descriptions, titles, and page copy) and AI-powered Smart Audiences/recommendations on the discovery marketplace.
8. **Payment Features** `[VERIFIED FACT]`: Integrated Eventbrite Payment Processing (credit/debit, PayPal, Apple Pay) with automated payouts; charges high per-ticket service & processing fees (US standard: **3.7% + $1.79 service fee + 2.9% payment processing** per paid ticket).
9. **CRM Capabilities** `[VERIFIED FACT]`: Light attendee directory/buyer history and basic email campaigns (Pro); lacks full company/contact CRM, complex consent governance, or SMS/WhatsApp orchestration.
10. **Analytics** `[VERIFIED FACT]`: Real-time ticket sales, gross revenue, payout tracking, traffic sources, and conversion reports; lacks custom cross-domain BI or AI business analytics.
11. **Integrations** `[VERIFIED FACT]`: Native/Zapier connectors for Mailchimp, Meta/Instagram Ads, Salesforce, HubSpot, Zoom, WordPress, and Google Analytics.
12. **APIs** `[VERIFIED FACT]`: Public **Eventbrite REST API v3** (JSON) for programmatic event creation, order/attendee retrieval, and webhook notifications.
13. **Enterprise Security** `[VERIFIED FACT]`: **PCI DSS Level 1** (Merchant & Service Provider, audited by Coalfire), **SOC 2 & SOC 3** reports available, GDPR privacy program, AWS EC2 hosting, independent penetration testing. Enterprise SAML SSO/RBAC/RLS multi-department governance: `UNVERIFIED` / not core enterprise focus.
14. **Pricing** `[VERIFIED FACT]`: Free events: **$0** (no ticket fees). Paid events (US standard): **3.7% + $1.79/ticket service fee + 2.9% order payment processing** (absorbable or passed to buyer). Optional Eventbrite Pro marketing subscriptions (~$15–$69+/mo) raise email send limits but **do not reduce per-ticket fees**.
15. **Product Limitations** `[ANALYSIS]`: Steep per-ticket fees erode margins on higher-priced conferences; Eventbrite brand/marketplace competes for attendee attention (showing competitor events); minimal form logic, no e-signatures, no custom-domain white-label event websites, no enterprise multi-tenancy/RBAC.
16. **Strengths** `[ANALYSIS]`: Zero upfront cost for free/small events; massive consumer discovery marketplace; rapid 5-minute event publishing; reliable mobile scanning app.
17. **Weaknesses** `[ANALYSIS]`: Expensive at scale (~6.6% + $1.79/ticket); poor white-label brand control; weak B2B/enterprise registration logic; no non-event forms, workflows, or document signing.
18. **Potential Opportunities** `[ASSUMPTION]`: Convert growing event organizers and SMBs tired of losing 6–10% of ticket revenue to Eventbrite fees—and losing brand ownership on Eventbrite's marketplace—onto a white-label custom-domain platform with 0% platform ticketing surcharges on subscription tiers.

---

### 12. Bizzabo
* **Primary Official Sources**: `https://www.bizzabo.com/`, `https://www.bizzabo.com/security`, `https://developers.bizzabo.com/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Modern mid-market and enterprise **"Event Experience OS"** specializing in B2B conferences, experiential marketing, virtual/hybrid video production, and proprietary wearable smart-badge technology (`Klik SmartBadge™`).
2. **Target Customers** `[VERIFIED FACT]`: B2B technology companies, enterprise field/event marketing teams, corporate conference producers, and global associations.
3. **Major Product Modules** `[VERIFIED FACT]`: Core Event Experience OS (registration, websites, emails, Command Center), Klik SmartBadge™ (onsite wearables), Virtual Production Suite, Advanced Onsite (badge printing/check-in), Sponsor ROI & Portal, Networking/Speaker Portals, Branded Mobile App.
4. **Form Capabilities** `[VERIFIED FACT]`: Advanced event registration flows with conditional attendee types and ticket paths; no standalone general-purpose business form builder, quiz engine, or contract/e-signature builder.
5. **Event Capabilities** `[VERIFIED FACT]`: End-to-end B2B conference execution: unlimited events/registrations, custom event websites, ticketing, studio-grade virtual video streaming, white-label mobile app, Klik wearable badges for passive tracking & lead capture, sponsor ROI portals, 1:1 networking.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Automated speaker/attendee email campaigns, registration routing, and Martech syncing; no standalone node-based general business workflow or document approval designer.
7. **AI Features** `[VERIFIED FACT]`: AI attendance forecasting & agenda optimization, audience campaign targeting, **ICP (Ideal Customer Profile) AI matchmaking** for attendees and sponsors, engagement scoring, and analytics insights.
8. **Payment Features** `[VERIFIED FACT]`: Integrated ticketing payments, promo codes, and PCI DSS SAQ D v4 payment security; not a general invoicing/financial ledger platform outside events.
9. **CRM Capabilities** `[VERIFIED FACT]`: Event contact management and engagement scoring; built to integrate deeply into enterprise CRMs (**Salesforce/MCAE, HubSpot, Marketo, Oracle Eloqua**).
10. **Analytics** `[VERIFIED FACT]`: Cross-event analytics, sponsor ROI dashboards, Klik passive booth/session traffic telemetry, registration conversion, and CRM attribution.
11. **Integrations** `[VERIFIED FACT]`: Deep native Martech/CRM connectors (Salesforce, HubSpot, Marketo, Eloqua), webhooks, and Zapier.
12. **APIs** `[VERIFIED FACT]`: Modern OpenAPI 3.0.1 REST API (hosted via Stoplight) enabling custom connectors, data syncing, and workflow automation.
13. **Enterprise Security** `[VERIFIED FACT]`: **SOC 2 Type II**, **ISO 27001** alignment, **GDPR** (SCCs), **CCPA**, **PCI DSS SAQ D v4**, AWS & GCP infrastructure, and **SSO** for both organizers and attendees.
14. **Pricing** `[VERIFIED FACT]`: Annual subscription contracts only—core Event Experience OS cited starting around **$499/user/month** (billed annually) or **~$17,999+/year** base flat-rate tiers, scaling steeply with modules (Klik wearables, Virtual Studio, Branded App, Sponsor Portal). Exact current module add-on rates: `UNVERIFIED` (quote-based).
15. **Product Limitations** `[ANALYSIS]`: High annual price floor (~$18K+/yr) excludes SMBs, freelancers, educators, and small agencies; focused exclusively on B2B events (no standalone form studio, surveys/quizzes, e-signatures, or general business workflow automation).
16. **Strengths** `[ANALYSIS]`: Polished modern B2B UI; differentiated Klik wearable badge hardware; deep Salesforce/Marketo/HubSpot attribution; strong virtual production and sponsor ROI tooling.
17. **Weaknesses** `[ANALYSIS]`: Expensive modular upsells; annual lock-in; zero utility for non-event intake, contracts, approvals, or general SaaS workflow automation.
18. **Potential Opportunities** `[ASSUMPTION]`: Capture B2B marketing teams and mid-market enterprises that love Bizzabo's modern event aesthetic and CRM integration, but want unified forms, documents, AI workflows, and omnichannel engagement year-round at a lower TCO.

---

### 13. Whova
* **Primary Official Sources**: `https://whova.com/`, `https://whova.com/pricing/`, `https://whova.com/features/event-check-in/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Award-winning, attendee-engagement-first all-in-one event management platform popular for its flexible per-event pricing and high-adoption mobile event app.
2. **Target Customers** `[VERIFIED FACT]`: Conferences, academic/university summits, professional associations, trade shows, nonprofits, and mid-sized corporate events.
3. **Major Product Modules** `[VERIFIED FACT]`: Mobile & Web Event App (agendas, community boards, matchmaking), Registration & Ticketing, Event Website Builder, Abstract & Speaker Management, Exhibitor/Sponsor Lead Retrieval, Check-In & Badging, Live Polls/Surveys/Certificates.
4. **Form Capabilities** `[VERIFIED FACT]`: Event registration forms, call-for-speakers/abstract submission forms, session feedback surveys, and live polls; not a general-purpose conditional form or calculation engine.
5. **Event Capabilities** `[VERIFIED FACT]`: Comprehensive conference suite: multi-tier ticketing, drag-and-drop event site, QR mobile check-in, self-check-in kiosks with instant badge printing, session QR check-in flyers, abstract review routing, digital business cards, gamification, and digital certificates.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Event-specific automation (confirmation emails, abstract review assignments, automated announcements); lacks a general-purpose visual node workflow engine or cross-business approval builder.
7. **AI Features** `[VERIFIED FACT]`: AI-powered attendee networking/matchmaking recommendations; broader generative AI assistant suite (event planning, workflow generation, RAG support): `UNVERIFIED` / limited public disclosure.
8. **Payment Features** `[VERIFIED FACT]`: Native Stripe ticketing checkout, add-ons, promo codes, and financial tracking with standard processing fees; no multi-gateway catalog or general billing/ledger engine.
9. **CRM Capabilities** `[VERIFIED FACT]`: Event-scoped attendee/exhibitor directories and lead retrieval; relies on HubSpot, Mailchimp, or AMS integrations for ongoing CRM.
10. **Analytics** `[VERIFIED FACT]`: Attendance metrics, session check-ins, sponsor banner impressions, exhibitor lead counts, poll/survey summaries, and post-event reports.
11. **Integrations** `[VERIFIED FACT]`: Native/Zapier connectors for Stripe, Zoom, HubSpot, Mailchimp, Eventbrite, and select Association Management Systems (AMS).
12. **APIs** `[VERIFIED FACT]`: **No broad open public REST API** for custom software builds; focuses on pre-built connectors and Zapier syncing (enterprise custom API terms: `UNVERIFIED`).
13. **Enterprise Security** `[VERIFIED FACT]`: GDPR alignment, no raw credit card storage on primary servers, routine independent & white-hat penetration testing, and 2FA for accounts. Formal SOC 2 Type II, ISO 27001, HIPAA, and SAML/SCIM SSO status: `UNVERIFIED` in public security pages retrieved on `2026-12-30`.
14. **Pricing** `[VERIFIED FACT]`: **Flexible per-event pricing** (multi-event/multi-year packages available): Event App & Organizer Tools typically **$2,800–$15,000/event**; Comprehensive Event Management typically **$10,000–$30,000/event** depending on attendee count (exact quotes via sales). Attendee app is free to download.
15. **Product Limitations** `[ANALYSIS]`: Lack of an open developer REST API/SDK ecosystem; per-event pricing becomes costly for high-frequency event portfolios; limited enterprise IT security certifications disclosed publicly; not usable for non-event forms, contracts, or automation.
16. **Strengths** `[ANALYSIS]`: Industry-leading attendee mobile engagement and networking; strong academic/association features (abstract management, session QR check-in, certificates); avoids mandatory annual lock-in for single-event organizers.
17. **Weaknesses** `[ANALYSIS]`: Closed developer ecosystem (weak API/webhook extensibility); dated web admin UX compared to modern SaaS; limited white-label/custom-domain flexibility; opaque quote-based pricing.
18. **Potential Opportunities** `[ASSUMPTION]`: Win universities, associations, and multi-event organizers who like Whova's check-in, session tracking, and certificates, but need a year-round SaaS subscription, full open REST API/webhooks, enterprise SSO/RLS, and unified form/document/CRM capabilities.

---

### 14. Swoogo
* **Primary Official Sources**: `https://swoogo.events/`, `https://swoogo.events/pricing/`, `https://developer.swoogo.com/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Unlimited-event, unlimited-registration event management platform prized by corporate event planners for deeply conditional registration logic, white-label websites, and predictable user-based annual pricing.
2. **Target Customers** `[VERIFIED FACT]`: Corporate event marketing teams, B2B enterprises, agencies running high-volume/high-frequency event portfolios, and associations migrating off Cvent's per-registrant fees.
3. **Major Product Modules** `[VERIFIED FACT]`: Conditional Registration Engine, White-Label Website Builder (40+ widgets, CSS/HTML), Email Marketing, Event Hub/Agenda, Reporting/Analytics; paid add-ons for Go Onsite Pro (badging/check-in), Mobile Apps, SSO, Sub-accounts, Call for Speakers.
4. **Form Capabilities** `[VERIFIED FACT]`: **Best-in-class event registration form logic**: unlimited registration types, custom questions, personas, uncapped conditional branching, and attendee approval workflows; however, strictly scoped to events (not standalone general forms/PDFs/e-signatures).
5. **Event Capabilities** `[VERIFIED FACT]`: Unlimited in-person/virtual/hybrid events and unlimited registrations, custom-domain white-label event websites, sessions/tracks/speakers/sponsors, core check-in + Go Onsite Pro add-on, Call for Speakers add-on.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Attendee approval workflows, triggered event emails, planner alerts, and Enterprise API-triggered automations/webhooks; lacks a general-purpose visual multi-step business workflow designer.
7. **AI Features** `[VERIFIED FACT]`: Modern AI interoperability via **Model Context Protocol (MCP) server** support allowing secure event-data querying by external AI tools; native in-app generative AI assistants (planning/form/support): `UNVERIFIED`.
8. **Payment Features** `[VERIFIED FACT]`: Multi-gateway payment processing, discount codes, invoicing, and transaction tracking under PCI DSS Level 1 compliance.
9. **CRM Capabilities** `[VERIFIED FACT]`: Built-in event contact database (`CRM contacts` API object) and segmentation; primarily designed to sync bidirectionally with Salesforce, HubSpot, and Marketo.
10. **Analytics** `[VERIFIED FACT]`: 15+ built-in event reports, custom report builder, and automated scheduled report emails shareable securely with non-users.
11. **Integrations** `[VERIFIED FACT]`: 30+ free native integrations (Salesforce, HubSpot, Marketo, Zoom, etc.) without hidden connector fees, plus webhooks.
12. **APIs** `[VERIFIED FACT]`: Well-documented public **REST API v1** (`https://api.swoogo.com/api/v1`) with ~140 endpoints (events, registrants, sessions, speakers, contacts, transactions, discounts) authenticated via **OAuth2 client-credentials**, plus Enterprise webhooks and MCP server.
13. **Enterprise Security** `[VERIFIED FACT]`: **SOC 2, ISO 27001, PCI DSS Level 1**, MFA, flexible RBAC, 99.9% uptime SLA (Enterprise), strict "never sell attendee data" policy; **SSO** sold as an add-on/Enterprise capability.
14. **Pricing** `[VERIFIED FACT]`: **Flat-rate user-based annual pricing** (unlimited events & registrations): 1 Full User (~$11,800/yr + 1 reporting user, 1 custom domain), 3 Users (~$16,500/yr), 5 Users (~$26,000/yr), 8 Users (~$38,400/yr), Enterprise (Custom). Add-ons (Go Onsite Pro, Mobile App, SSO, Extra Custom Domains, Sub-accounts, Call for Speakers) cost extra.
15. **Product Limitations** `[ANALYSIS]`: Steep entry price ($11,800/yr for 1 user); core capabilities like advanced check-in/badging, mobile app, SSO, and sub-accounts require paid add-ons; no standalone general forms, document/e-signature engine, or multi-assistant AI suite.
16. **Strengths** `[ANALYSIS]`: Zero per-registrant penalty fees; industry-leading conditional registration logic; clean white-label website builder; strong OAuth2 REST API (~140 endpoints) + MCP; strong compliance (SOC 2, ISO 27001, PCI L1).
17. **Weaknesses** `[ANALYSIS]`: Priced out of reach for individuals, freelancers, SMBs, and smaller agencies; add-on nickel-and-diming for SSO, sub-accounts, and mobile apps; narrow focus on events only.
18. **Potential Opportunities** `[ASSUMPTION]`: Bring Swoogo-caliber conditional registration, unlimited-feeling scalable tiers, and white-label event sites down-market to SMBs/agencies *and* up-market to enterprises—with check-in PWA, forms, visual workflows, e-sign, CRM, and 8 AI assistants included natively.

---

## Group C: Workflow Automation Competitors (4)

### 15. Zapier
* **Primary Official Sources**: `https://zapier.com/`, `https://zapier.com/pricing`, `https://zapier.com/security`, `https://platform.zapier.com/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: The market-leading no-code SaaS integration and AI orchestration platform connecting **10,000+ apps** and expanding into an agentic app suite (Zaps, Tables, Interfaces, Chatbots, AI Agents, MCP).
2. **Target Customers** `[VERIFIED FACT]`: Operations managers, marketers, agencies, SMBs, and enterprise IT/RevOps teams gluing together multi-vendor SaaS stacks.
3. **Major Product Modules** `[VERIFIED FACT]`: Zaps (multi-step workflows), Zapier Tables (database with AI fields), Zapier Interfaces (forms/portals/landing pages), Zapier Chatbots, AI Agents & AI by Zapier, Zapier MCP, Canvas (diagramming).
4. **Form Capabilities** `[VERIFIED FACT]`: **Zapier Interfaces** provides basic forms and portals linked to Tables/Zaps; lacks deep conditional form logic, complex calculations, PDF merge, e-signatures, quiz scoring, or rich brand design.
5. **Event Capabilities** `[VERIFIED FACT]`: None natively; only acts as integration glue connecting external tools like Eventbrite, Zoom, and HubSpot.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Benchmark no-code trigger-action automation (10,000+ apps, 90,000+ actions), multi-step Zaps, Paths (branching), Filters, Formatters, Delays, Auto-Replay, Webhooks, and JavaScript/Python Code steps.
7. **AI Features** `[VERIFIED FACT]`: **AI by Zapier** (tiered model multipliers + BYOK), **Zapier Chatbots**, **AI Agents**, and **Zapier MCP** allowing external AI agents (Claude/ChatGPT) to invoke 10,000+ app actions securely with hidden credentials.
8. **Payment Features** `[VERIFIED FACT]`: No native payment/ticketing/ledger engine; integrates with Stripe, PayPal, QuickBooks, etc. via Zaps.
9. **CRM Capabilities** `[VERIFIED FACT]`: Lightweight record storage in **Zapier Tables**; not a native CRM or email/SMS marketing platform.
10. **Analytics** `[VERIFIED FACT]`: Task history logs, error alerts, and Enterprise observability/usage analytics; no event/revenue/survey BI dashboards.
11. **Integrations** `[VERIFIED FACT]`: Unmatched ecosystem of **10,000+ SaaS integrations**, Webhooks by Zapier, and API by Zapier.
12. **APIs** `[VERIFIED FACT]`: Zapier Developer Platform & SDK for building public/private app connectors, webhooks, and MCP endpoints.
13. **Enterprise Security** `[VERIFIED FACT]`: **SOC 2 Type II, SOC 3, GDPR, CCPA**, SAML SSO (Team+), SCIM provisioning, folder permissions, audit logs, Enterprise app/action-level governance restrictions, encrypted credential vault. HIPAA compliance: `UNVERIFIED` (historically excluded from standard BAA coverage).
14. **Pricing** `[VERIFIED FACT]`: Free ($0; 100 tasks/mo, 1 user, 2-step Zaps, 15-min polling), Professional ($19.99/mo annual / $29.99 monthly; starts at 750 tasks/mo, 1 user, multi-step Zaps, premium apps, webhooks), Team ($69/mo annual / $103.50 monthly; starts at 2,000 tasks/mo, up to 25 users, SAML SSO, 1-min polling), Enterprise (Custom; unlimited users, app governance). AI steps incur task multipliers (or BYOK).
15. **Product Limitations** `[ANALYSIS]`: Per-task pricing escalates steeply at high operational volume (especially with multi-step loops and AI multipliers); no native domain apps (events, ticketing, e-signatures, advanced forms, CRM); brittle when upstream third-party APIs change.
16. **Strengths** `[ANALYSIS]`: Unrivaled 10,000+ app ecosystem; fast non-technical adoption; strong recent expansion into Tables/Interfaces/Chatbots/MCP; mature enterprise governance (app/action restrictions).
17. **Weaknesses** `[ANALYSIS]`: High cost per execution at scale; forces customers to pay for 5–10 external SaaS subscriptions *plus* Zapier's glue tax; weak native UI for customer-facing forms/events/portals.
18. **Potential Opportunities** `[ASSUMPTION]`: Eliminate the "Zapier glue tax" for core event-to-form-to-payment-to-CRM-to-document workflows via our native Phase 17 Event-Bus Workflow Engine—while still supporting Zapier/Make/Webhooks in Phase 23 for long-tail external apps.

---

### 16. Make (formerly Integromat)
* **Primary Official Sources**: `https://www.make.com/`, `https://www.make.com/en/pricing`, `https://www.make.com/en/security`, `https://developers.make.com/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Visual, node-based workflow automation and iPaaS platform renowned for complex data transformations, branching/iteration, visual clarity, and cost-efficient credit-based execution compared to Zapier.
2. **Target Customers** `[VERIFIED FACT]`: Agencies, RevOps/technical marketers, no-code automation consultants, SMBs, and mid-market/enterprise ops teams.
3. **Major Product Modules** `[VERIFIED FACT]`: Visual Scenario Builder (routers, iterators, aggregators, error handlers), Data Stores, Make AI Agents App, Make Grid/Observability, Make Developer Hub & Custom Apps.
4. **Form Capabilities** `[VERIFIED FACT]`: None natively (connects to external form builders like Jotform, Typeform, Tally, Fillout via webhooks/triggers).
5. **Event Capabilities** `[VERIFIED FACT]`: None natively; orchestrates external event/ticketing tools via API/webhooks.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Industry-benchmark visual drag-and-drop node canvas supporting complex routers, array iterators/aggregators, error-handling directives (`Resume`, `Break`, `Rollback`, `Commit`), HTTP/JSON/XML transforms, and scheduled or webhook-triggered execution.
7. **AI Features** `[VERIFIED FACT]`: Native **Make AI Agents App**, visual AI agent builder, built-in AI tools (Web Search, Content Extractor), and BYOK connections to OpenAI, Anthropic Claude, and Google Gemini.
8. **Payment Features** `[VERIFIED FACT]`: None natively; integrates with Stripe, PayPal, Xero, QuickBooks, etc.
9. **CRM Capabilities** `[VERIFIED FACT]`: Lightweight internal Data Stores only; integrates externally with HubSpot, Salesforce, Pipedrive, Zoho, etc.
10. **Analytics** `[VERIFIED FACT]`: Execution logs, scenario telemetry, credit consumption tracking; no business/event/marketing BI dashboards.
11. **Integrations** `[VERIFIED FACT]`: 2,000+ pre-built app modules plus arbitrary HTTP/GraphQL/SOAP/Webhook modules and custom app SDK.
12. **APIs** `[VERIFIED FACT]`: RESTful **Make API** (requires paid plan, scoped user tokens) for managing scenarios, connections, and admin tasks, plus Developer Hub, CLI, and SDKs.
13. **Enterprise Security** `[VERIFIED FACT]`: **SOC 2 Type II, SOC 3, GDPR**, AWS EC2 private VPC architecture with encrypted PostgreSQL/RDS, enterprise audit logs and RBAC. HIPAA/ISO 27001 specifics: `UNVERIFIED` in retrieved summary.
14. **Pricing** `[VERIFIED FACT]`: Credit-based (1 standard operation = 1 credit; native AI uses dynamic credits): Free ($0; 1,000 credits/mo, 15-min interval), Core (~$9–$16/mo; 10,000 credits/mo, 1-min interval), Pro & Teams (higher credit blocks, RBAC, priority execution), Enterprise (Custom).
15. **Product Limitations** `[ANALYSIS]`: Pure middleware/iPaaS—zero native front-end applications (no forms, event sites, ticketing, e-signatures, or CRM); polling triggers consume credits even when no new records exist; steeper learning curve for non-technical business users than Zapier.
16. **Strengths** `[ANALYSIS]`: Best-in-class visual node-based canvas UX and error handling; dramatically lower cost per operation than Zapier; powerful data transformation (iterators/aggregators) and native AI Agents.
17. **Weaknesses** `[ANALYSIS]`: Still requires buying and maintaining separate SaaS apps for every business function; credit burn from polling/AI can be unpredictable; lacks built-in human approval UIs/inboxes out of the box.
18. **Potential Opportunities** `[ASSUMPTION]`: Use Make's intuitive visual node-based canvas as a UX benchmark for our Phase 17 Visual Workflow Designer—combining Make-grade visual branching/error recovery with **native domain triggers, built-in human approvals, and zero external SaaS glue**.

---

### 17. n8n
* **Primary Official Sources**: `https://n8n.io/`, `https://n8n.io/pricing/`, `https://docs.n8n.io/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Fair-code (Sustainable Use License), developer-friendly workflow automation and AI agent orchestration platform supporting both Cloud and full Self-Hosted deployment with execution-based pricing.
2. **Target Customers** `[VERIFIED FACT]`: Developers, AI engineers, technical agencies, DevOps/IT teams, and privacy-sensitive enterprises demanding data sovereignty and custom code flexibility.
3. **Major Product Modules** `[VERIFIED FACT]`: Visual Node Workflow Editor, Native LangChain AI Agent & RAG Nodes, Native Form Trigger Nodes, JavaScript/Python Code Nodes, Queue Mode & Git Version Control (Business/Enterprise), n8n Cloud & Self-Hosted Docker.
4. **Form Capabilities** `[VERIFIED FACT]`: Built-in **Form Trigger nodes** allow basic multi-step web forms inside workflows; lacks rich branding/themes, drag-and-drop visual form designer, payment checkouts, e-signatures, or submission tables/analytics.
5. **Event Capabilities** `[VERIFIED FACT]`: None natively; developer-assembled via external APIs/webhooks.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Exceptionally powerful visual + code-hybrid orchestration: branching, loops, sub-workflows, error workflows, queue mode horizontal scaling, Git source control, and inline JS/Python with npm packages.
7. **AI Features** `[VERIFIED FACT]`: Industry-leading **AI-native LangChain nodes** supporting multi-provider LLMs (OpenAI, Anthropic, Google Gemini, local Ollama models), vector stores/RAG, tool-calling AI agents, BYOK, and in-editor AI workflow assistant.
8. **Payment Features** `[VERIFIED FACT]`: None natively; connects to Stripe/PayPal APIs via nodes.
9. **CRM Capabilities** `[VERIFIED FACT]`: None natively; connects to external databases/CRMs.
10. **Analytics** `[VERIFIED FACT]`: Execution history, concurrency/queue telemetry, and SIEM log streaming (Enterprise); no business/event/marketing analytics.
11. **Integrations** `[VERIFIED FACT]`: Hundreds of built-in nodes + community nodes + universal HTTP/Webhook/Database (PostgreSQL/Redis) nodes.
12. **APIs** `[VERIFIED FACT]`: Public REST API for workflow/credential/execution management, custom node SDK, and native webhook endpoints.
13. **Enterprise Security** `[VERIFIED FACT]`: Full data sovereignty via self-hosting behind corporate firewalls; Business/Enterprise tiers add **SSO (SAML, OIDC, LDAP)**, external secret stores (**HashiCorp Vault, AWS Secrets Manager**), external binary storage, **SIEM log streaming**, Git version control, and RBAC. SOC 2 Type II certification status for Cloud: `UNVERIFIED` in retrieved pages.
14. **Pricing** `[VERIFIED FACT]`: **Execution-based pricing (unlimited users, unlimited steps per workflow)**: Community Self-Hosted (**€0 / Free**), Starter Cloud (**€20/mo** annual; 2,500 executions/mo, 5 concurrent), Pro Cloud (**€50/mo** annual; 10,000 executions/mo, 50 concurrent, rollback), Business Self-Hosted (**€667/mo** annual; ~40K executions, Git, SSO/environments, 50% startup discount), Enterprise (Custom, Cloud or Self-Hosted, 200+ concurrent).
15. **Product Limitations** `[ANALYSIS]`: Requires technical/engineering expertise (especially self-hosting, Docker, Redis queue mode, JSON debugging); no turnkey business applications (no events, ticketing, check-in, CRM, e-signatures, or executive dashboards).
16. **Strengths** `[ANALYSIS]`: Best-in-class developer/AI agent orchestration; generous execution-based pricing (100-step workflow = 1 execution); BYOK + local model support; self-hosted data sovereignty.
17. **Weaknesses** `[ANALYSIS]`: Steep technical barrier for non-technical event organizers, marketers, and SMB staff; steep price jump from Pro Cloud (€50/mo) to Business Self-Hosted (€667/mo) for SSO/Git.
18. **Potential Opportunities** `[ASSUMPTION]`: Adopt n8n's architectural strengths—multi-provider AI gateway, RAG/tool nodes, execution-based fairness, and webhook extensibility (Phases 17–18)—wrapped inside a turnkey, business-ready SaaS UI usable by non-technical organizers and enterprises alike.

---

### 18. Process Street
* **Primary Official Sources**: `https://www.process.st/`, `https://www.process.st/pricing/`, `https://www.process.st/security/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: **Compliance Operations Platform** converting Standard Operating Procedures (SOPs) into trackable, enforced checklist workflows, approval routines, and structured operational Data Sets.
2. **Target Customers** `[VERIFIED FACT]`: Operations, HR, IT/compliance, customer onboarding, and property/healthcare teams executing repeatable human checklists and audit-ready SOPs.
3. **Major Product Modules** `[VERIFIED FACT]`: Workflow Runs (enforced checklists), Approvals & Conditional Logic, Pages (internal SOP knowledge base), Data Sets (structured tables), Guest Forms/Tasks, Process AI & AI Agents (*Cora*).
4. **Form Capabilities** `[VERIFIED FACT]`: Rich form fields embedded inside workflow tasks (text, file uploads, digital signatures, multi-choice, media) with guest access for external stakeholders; not a public marketing/conversion form or survey/quiz studio.
5. **Event Capabilities** `[VERIFIED FACT]`: Internal event-planning SOP checklists only; no public event websites, ticketing, payments, QR passes, or attendee check-in.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Strong human-centric operational workflows: enforced sequential stop tasks, conditional branching, manager approvals, dynamic due dates, recurring schedules, and audit-ready task completion logs.
7. **AI Features** `[VERIFIED FACT]`: **Process AI** and compliance AI agents (including *Cora*) for drafting SOP workflows, summarizing operational runs, monitoring compliance guardrails, and assisting task execution.
8. **Payment Features** `[VERIFIED FACT]`: None natively (requires external payment integrations via Zapier/Power Automate).
9. **CRM Capabilities** `[VERIFIED FACT]`: Structured internal **Data Sets** store operational records, but no full customer CRM, segmentation, or omnichannel email/SMS campaign engine.
10. **Analytics** `[VERIFIED FACT]`: Workflow run completion status, bottleneck tracking, SLA due dates, and Data Set reporting; no marketing funnel or financial analytics.
11. **Integrations** `[VERIFIED FACT]`: Native/third-party connectors for Salesforce, Slack, Microsoft Teams, Zapier, Make, Microsoft Power Automate, and Tray.io.
12. **APIs** `[VERIFIED FACT]`: Public REST API and Model Context Protocol (MCP) support for programmatic management of workflows, runs, data sets, and directories. Exact rate limits: `UNVERIFIED`.
13. **Enterprise Security** `[VERIFIED FACT]`: **SOC 2 Type II, ISO 27001, HIPAA-readiness**, SAML SSO, SCIM user provisioning, granular RBAC, and encryption in transit & at rest.
14. **Pricing** `[VERIFIED FACT]`: **Quote-based only** (no public dollar amounts listed on primary pricing page); tiers include Startup (capped e.g., 5,000 Data Set records), Pro (14-day free trial), and Enterprise (custom compliance/security). Exact per-seat prices: `UNVERIFIED` (sales-quoted).
15. **Product Limitations** `[ANALYSIS]`: Opaque quote-based pricing; narrowly optimized for internal human SOP checklists rather than customer-facing forms, event commerce, payment ledgers, or automated API-heavy node orchestration.
16. **Strengths** `[ANALYSIS]`: Strong human-in-the-loop accountability, enforced sequential tasks, compliance documentation (`Pages`), and enterprise security stack (SOC 2 Type II, ISO 27001, HIPAA, SCIM).
17. **Weaknesses** `[ANALYSIS]`: Not suitable for public data capture, high-volume registrations, ticketing, payments, or external marketing; quote-only pricing creates self-serve friction.
18. **Potential Opportunities** `[ASSUMPTION]`: Incorporate Process Street's enforced approval checkpoints, SLA timers, and auditability into our Phase 17 Approval Engine and Event Operations checklists while offering transparent self-serve pricing and full customer-facing engines.

---

## Group D: Documents and Signatures Competitors (2)

### 19. PandaDoc
* **Primary Official Sources**: `https://www.pandadoc.com/`, `https://www.pandadoc.com/pricing/`, `https://developers.pandadoc.com/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: All-in-one document automation, sales proposal, quoting (CPQ), and electronic signature platform optimized to accelerate revenue and deal closing.
2. **Target Customers** `[VERIFIED FACT]`: B2B sales teams, agencies, freelancers, SMBs, RevOps teams, and mid-market enterprises generating proposals, quotes, contracts, and agreements.
3. **Major Product Modules** `[VERIFIED FACT]`: Document Editor & Content Library, E-Signatures, Interactive Pricing Tables, Web Forms (Business+), Approval Workflows, Integrated Payments, CPQ (Enterprise), Document Analytics, API/Embedded Signing.
4. **Form Capabilities** `[VERIFIED FACT]`: **Web Forms** (available starting on Business tier — $49–$65/seat/mo) capture client data via link/embed to pre-fill agreements directly; lacks general-purpose multi-page survey/quiz/event form versatility.
5. **Event Capabilities** `[VERIFIED FACT]`: Event vendor/sponsor/venue contract proposals and waivers only; no event registration, ticketing, websites, or on-site check-in.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Document approval workflows (Business tier) and custom conditional workflow automation (Enterprise); strictly centered on agreement/quote lifecycles.
7. **AI Features** `[VERIFIED FACT]`: AI document assistants (including MCP integrations with ChatGPT and Claude) to draft, summarize, and extract contract text.
8. **Payment Features** `[VERIFIED FACT]`: Native payment collection (credit card, ACH via Stripe/PayPal/Square/QuickBooks) directly upon proposal signature on paid plans; subject to gateway fees.
9. **CRM Capabilities** `[VERIFIED FACT]`: Lightweight contact/recipient directory; value multiplies via deep bidirectional CRM integrations (**Salesforce, HubSpot, Pipedrive, Zoho CRM**).
10. **Analytics** `[VERIFIED FACT]`: Granular recipient document engagement analytics (page-by-page time spent, opens, views, completion velocity); no event/survey/marketing BI.
11. **Integrations** `[VERIFIED FACT]`: Deep native CRM connectors (HubSpot, Salesforce, Pipedrive, Zoho), payment gateways, Zapier, Make, Google Workspace, Slack.
12. **APIs** `[VERIFIED FACT]`: Developer REST API for programmatic document creation, status webhooks, and embedded signing; high-volume API usage tied to usage credits or custom Enterprise developer plans.
13. **Enterprise Security** `[VERIFIED FACT]`: **SOC 2 Type II, HIPAA, GDPR**, legally binding e-signature audit trails, SSO, custom user roles, and team workspaces (Enterprise).
14. **Pricing** `[VERIFIED FACT]`: Free ($0; 5 docs/mo, max 2 recipients, 5 templates), Starter ($19/seat/mo annual / $35 monthly; unlimited uploads & e-signatures), Business ($49/seat/mo annual / $65 monthly; CRM integrations, Web Forms, approval workflows, custom branding, content library), Enterprise (Custom; CPQ, SSO, advanced workflow automation, team workspaces).
15. **Product Limitations** `[ANALYSIS]`: Per-seat pricing scales quickly for broad teams; Web Forms and approvals locked behind $49–$65/seat Business tier; no event management, surveys/quizzes, or general multi-domain workflow orchestration.
16. **Strengths** `[ANALYSIS]`: Beautiful interactive proposal/quote editor with embedded pricing tables and instant sign-and-pay flow; page-level recipient engagement analytics; strong CRM integrations.
17. **Weaknesses** `[ANALYSIS]`: Narrow sales-document focus; expensive per-seat cost for occasional signers/approvers; CPQ and SSO locked to Enterprise.
18. **Potential Opportunities** `[ASSUMPTION]`: Eliminate standalone PandaDoc seats for freelancers, agencies, and event teams (who use it for client proposals, sponsor contracts, and waivers) via our Phase 21 Document Template & E-Signature Engine integrated directly with Payments, Forms, and CRM.

---

### 20. DocuSign
* **Primary Official Sources**: `https://www.docusign.com/`, `https://www.docusign.com/products-and-pricing`, `https://developers.docusign.com/` *(Researched `2026-12-30`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: The global enterprise standard for electronic signatures, now expanding into **Intelligent Agreement Management (IAM)**—combining eSignature, Web Forms, Maestro workflow orchestration, and AI contract repository intelligence.
2. **Target Customers** `[VERIFIED FACT]`: Global enterprises, legal/procurement teams, financial institutions, real estate, healthcare, government, and SMBs requiring maximum legal defensibility.
3. **Major Product Modules** `[VERIFIED FACT]`: DocuSign eSignature, **IAM (Intelligent Agreement Management)**, **Maestro** (no-code agreement workflow builder), **Web Forms** & PowerForms, **Agreement Manager** (AI repository), CLM (Contract Lifecycle Management), Identity Verification (IDV), Notary.
4. **Form Capabilities** `[VERIFIED FACT]`: **Web Forms** (IAM Professional / Business Pro+) capture dynamic mobile-friendly inputs with real-time validation that populate agreement templates; not a standalone survey, quiz, or event registration form studio.
5. **Event Capabilities** `[VERIFIED FACT]`: Event liability waivers, speaker releases, and vendor/sponsor agreements only; no event management, ticketing, check-in, or event websites.
6. **Workflow Capabilities** `[VERIFIED FACT]`: **DocuSign Maestro** orchestrates no-code agreement workflows (ID verification → Web Form → data check → document generation → approvals → signature → archive); capped at **3 workflows** (IAM Standard) and **10 workflows** (IAM Professional).
7. **AI Features** `[VERIFIED FACT]`: **Agreement Manager AI** turns PDF contracts into a searchable smart repository extracting metadata, renewal dates, obligations, and risks (subject to annual document/extraction allowances, e.g., ~500 docs/user/yr on standard IAM).
8. **Payment Features** `[VERIFIED FACT]`: Payment collection integrated into signing envelopes (Business Pro / IAM Professional+) via Stripe, Braintree, Authorize.Net, CyberSource, Zuora; no ticketing inventory or financial ledger.
9. **CRM Capabilities** `[VERIFIED FACT]`: None natively; enterprise-grade connectors integrate deeply into Salesforce, Microsoft Dynamics, SAP, and Workday.
10. **Analytics** `[VERIFIED FACT]`: Envelope completion velocity, agreement obligation/renewal tracking (AI Agreement Manager), and admin usage reports.
11. **Integrations** `[VERIFIED FACT]`: **1,000+ pre-built enterprise integrations** (Salesforce, Microsoft 365, Google Workspace, Workday, SAP, ServiceNow, Zoom).
12. **APIs** `[VERIFIED FACT]`: Extensive developer platform (eSignature REST API, Rooms, Click, Monitor, Maestro APIs) with free developer sandboxes; production API plans start around **$50/month** (annual) with strict automated envelope caps (standard/pro plans cap automated Web Form/Bulk/API sends at ~100/user/yr).
13. **Enterprise Security** `[VERIFIED FACT]`: Global enterprise trust benchmark: **SOC 2, HIPAA, GDPR**, eIDAS/ESIGN/UETA compliance, advanced Identity Verification (IDV), MFA, tamper-evident Certificate of Completion, flexible data residency, and SSO (Okta/Entra ID).
14. **Pricing** `[VERIFIED FACT]`:
    * *Standalone eSignature*: Personal ($10/mo annual / $15 monthly; 1 user, 5 envelopes/mo), Standard ($25/user/mo annual / $45 monthly; 100 envelopes/user/yr), Business Pro ($40/user/mo annual / $65 monthly; 100 envelopes/user/yr, Web Forms, payments, bulk send).
    * *IAM Plans (3-user min on Standard/Pro)*: IAM Starter (~$40–$48/user/mo annual), IAM Standard ($45/user/mo annual / $50 monthly; 3 workflows, AI repo), IAM Professional ($75/user/mo annual / $80 monthly; 10 workflows, Web Forms, AI extraction), IAM Enterprise (Custom).
15. **Product Limitations** `[ANALYSIS]`: Steep per-user pricing paired with tight **100 automated envelope/user/year** ceilings and workflow caps (3–10 workflows on IAM); complex multi-SKU licensing; zero event management, CRM, or general operational platform functionality.
16. **Strengths** `[ANALYSIS]`: Unmatched global legal brand trust and compliance acceptance; 1,000+ enterprise connectors; Maestro + Agreement Manager AI make it formidable in pure legal/CLM workflows.
17. **Weaknesses** `[ANALYSIS]`: Expensive per-seat + envelope overage structure; high friction for non-legal operational use cases (event waivers, intake forms, quick approvals); API production plans billed separately.
18. **Potential Opportunities** `[ASSUMPTION]`: Deliver integrated, legally audited e-signatures + dynamic document generation (Phase 21) natively inside event registration, forms, and workflows—saving SMBs and enterprises from paying $45–$75/user/mo for DocuSign seats on operational waivers and agreements, while still supporting DocuSign as a Phase 21/23 pluggable provider when enterprise legal mandates it.

---

## Group E: Primary Functional Benchmark (1)

### 21. Jotform *(Primary Functional Benchmark — Cross-Referenced with `DOC-002-JOTFORM-BENCHMARK`)*
* **Primary Official Sources**: `https://www.jotform.com/`, `https://www.jotform.com/pricing/`, `https://www.jotform.com/enterprise/`, `https://www.jotform.com/ai/agents/`, `https://api.jotform.com/docs/` *(Researched `2026-12-30`; full 23-area audit in `docs/research/02_JOTFORM_BENCHMARK.md`)*
1. **Company & Product Positioning** `[VERIFIED FACT]`: Horizontal, form-centric no-code workspace suite (`My Workspace`) spanning forms, tables, workflows/approvals, PDFs, e-signatures, mobile offline forms, and multi-channel AI Agents.
2. **Target Customers** `[VERIFIED FACT]`: Individuals, freelancers, SMBs, healthcare clinics, educators/nonprofits (50% discount), and large enterprises (via Jotform Enterprise dedicated instances).
3. **Major Product Modules** `[VERIFIED FACT]`: Form Builder (Classic & Card), Jotform Tables, Jotform Inbox, Jotform Workflows (Approvals), PDF Editor & Smart PDF Forms, Jotform Sign, Report Builder & Form Analytics, Jotform Apps, Jotform Mobile Forms (Offline/Kiosk), Jotform AI Agents, Jotform Teams (Enterprise).
4. **Form Capabilities** `[VERIFIED FACT]`: Industry-benchmark functional breadth: 20,000+ templates, 100+ widgets, 6 conditional logic types, Form Calculation widget, Smart PDF conversion, Prefill (Manual/Tables/CRM), Save & Continue, Classic & Card layouts.
5. **Event Capabilities** `[VERIFIED FACT]`: **`PARTIALLY AVAILABLE`** — assembled via templates, Product List/Ticket Purchases/Inventory widgets, Dynamic QR Code widget, and separate QR Reader check-in forms. Lacks native multi-session event management, atomic ticket holds/waitlist auto-promotion, ticket transfers/refunds, badge printing, attendee portals, and SEO event website builder.
6. **Workflow Capabilities** `[VERIFIED FACT]`: Strong visual **Jotform Workflows** (If/Else, Conditional Branch, Split/Merge parallel paths, Wait/Delay, Single & Group Approvals, Tasks, PDF/Sign actions), but triggers are primarily anchored to form submissions rather than platform-wide event buses or external webhooks/schedules.
7. **AI Features** `[VERIFIED FACT]`: AI Form Generator and **Jotform AI Agents** (5–100 agents by tier) trained on Knowledge Bases and deployed across Web, Voice/Phone, SMS, WhatsApp, Email, Messenger, Instagram (HIPAA AI via Google Gemini on Vertex AI). Granular per-channel AI quotas: `UNVERIFIED`.
8. **Payment Features** `[VERIFIED FACT]`: **40+ payment gateways** (Stripe, PayPal, Square, Authorize.Net, Braintree, Mollie, GoCardless, etc.), Product List, subscriptions, coupons, taxes, PDF invoices, **0% Jotform fee**—but strictly capped by Monthly Payment Submissions (10 Free / 100 Bronze / 250 Silver / 1,000 Gold).
9. **CRM Capabilities** `[VERIFIED FACT]`: No native unified Contact/Company CRM graph or omnichannel email/SMS campaign engine; data lives in form-siloed **Jotform Tables** synced externally to Salesforce/HubSpot.
10. **Analytics** `[VERIFIED FACT]`: **Report Builder** (auto-generated visual slide decks) and **Form Analytics** (views, conversion, drop-offs, device/geo); scoped per-form rather than cross-event/revenue BI.
11. **Integrations** `[VERIFIED FACT]`: 100+ native integrations (Salesforce, HubSpot, Google Sheets, Airtable, Slack, Mailchimp, Drive, Zoom) + Zapier, Make, n8n, Webhooks.
12. **APIs** `[VERIFIED FACT]`: REST API v1 (`api`, `eu-api`, `hipaa-api`, Enterprise `/API`), Read/Full API keys, Webhooks API, 6 language SDKs; daily limits reset midnight EST (1K Free → 100K Gold → Unlimited Enterprise). Burst limits & webhook HMAC signing: `UNVERIFIED`.
13. **Enterprise Security** `[VERIFIED FACT]`: 256-bit SSL, PCI DSS Level 1, GDPR/CCPA, Encrypted Forms 2.0 (All); HIPAA + BAA (`Gold+`); SOC 2 Type II dedicated servers, SAML 2.0 SSO/Multi-SSO, SCIM/JIT, IP restrictions, Local Data Residency, Audit Logs (`ENTERPRISE ONLY`).
14. **Pricing** `[VERIFIED FACT]`: Starter ($0; 1 user, 5 forms, 100 subs/mo, 10 payments/mo, 10 signed docs/mo), Bronze ($34/mo annual / $39 monthly; 1 user, 25 forms, 1K subs, 100 payments/sign), Silver ($39/mo annual / $49 monthly; 1 user, 50 forms, 2.5K subs, 250 payments/sign), Gold ($99/mo annual / $129 monthly; 1 user, 100 forms, 10K subs, 1K payments/sign, HIPAA), Enterprise (Custom quote; multi-user Teams, unlimited). 50% Edu/Nonprofit discount.
15. **Product Limitations** `[ANALYSIS]`: **Single-user restriction** across all non-Enterprise plans (Starter–Gold); hard-cap form disabling on monthly overages and oldest-submission auto-deletion on storage caps; no native event lifecycle engine, custom-domain event websites (non-Enterprise), unified CRM, or omnichannel campaigns.
16. **Strengths** `[ANALYSIS]`: Broadest horizontal no-code form/PDF/Sign/Approval/Payment/AI Agent bundle in market; 20,000+ templates; 40+ gateways at 0% fee; mature Offline/Kiosk mobile app.
17. **Weaknesses** `[ANALYSIS]`: Forces growing teams/agencies into Enterprise contracts just to get >1 named seat or shared workspaces; form-siloed data model breaks down for complex events, attendee management, and multi-channel CRM.
18. **Potential Opportunities** `[ASSUMPTION]`: Match Jotform's form/logic/PDF/Sign/approval breadth while winning on **five decisive fronts**: (1) native multi-user RBAC & workspaces on non-Enterprise tiers, (2) full native Event/Ticketing/Check-In/Website engine, (3) unified Contact/Company CRM & Email/SMS/WhatsApp campaigns, (4) event-bus-wide Workflow Engine, and (5) Centralized Multi-Provider AI Gateway powering 8 specialized assistants.

---

# Deliverable 2: Competitor Feature Inventory (21-Competitor Matrix)

*Legend: **`Full`** = Native, production-grade core module | **`Partial`** = Basic, add-on, widget-workaround, or tier-gated subset | **`None`** = Absent natively (requires external tool) | **`UNV`** = Unverified in public docs (`2026-12-30`).*

| Competitor | Group | Advanced Forms & Logic | Surveys & Quizzes | Native Events & Ticketing | Onsite QR Check-In & Badges | Event Website Builder | Visual Workflows & Approvals | AI Capabilities | Native Payments & Commerce | Docs & E-Signatures | Native CRM & Campaigns | Cross-Domain Analytics / BI | Open REST API & Webhooks | Enterprise Security (SSO/SOC2/HIPAA) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Jotform** *(Benchmark)* | Benchmark | **Full** | **Full** | Partial *(widgets)* | Partial *(separate form)* | None *(Apps only)* | **Full** *(form-triggered)* | **Full** *(AI Agents/Gen)* | **Full** *(40+ gw, capped)* | **Full** *(PDF + Sign)* | None *(Tables only)* | Partial *(per-form)* | **Full** *(daily caps)* | **Full** *(Gold/Ent)* |
| **Typeform** | Form/Survey | **Full** *(conversational)* | **Full** | None | None | None | Partial *(routing)* | **Full** *(Gen/Sentiment)* | Partial *(Stripe)* | None | None | Partial *(Business+)* | **Full** | **Full** *(Ent)* |
| **Formstack** | Form/Survey | **Full** | Partial | None | None | None | **Full** *(Suite)* | Partial *(UNV core)* | **Full** | **Full** *(Suite)* | None *(SFDC native)* | Partial | **Full** *(V2025)* | **Full** *(HIPAA/Ent)* |
| **Paperform** | Form/Survey | **Full** *(doc-style)* | Partial | Partial *(bookings)* | None | Partial *(doc pages)* | Partial *(Stepper)* | **Full** *(Gen/Logic/Insights)* | **Full** *(0% fee)* | Partial *(Papersign)* | None | Partial | **Full** *(Pro+/MCP)* | Partial *(GDPR/SOC2)* |
| **Fillout** | Form/Survey | **Full** | **Full** | Partial *(scheduling)* | None | None | Partial *(post-submit)* | **Full** *(Gen/Zite)* | **Full** *(Stripe free)* | Partial *(PDF/Sign)* | None *(Airtable/Notion)* | Partial *(Pro+)* | **Full** *(Free+)* | Partial *(Ent custom)* |
| **Cognito Forms** | Form/Survey | **Full** *(repeating)* | Partial | Partial *(qty caps)* | None | None | **Full** *(status/portals)* | None / UNV | **Full** | **Full** *(Word/PDF/Sign)* | None *(Portals)* | Partial | Partial *(Bus+)* | **Full** *(Ent $149)* |
| **SurveyMonkey** | Form/Survey | Partial | **Full** *(leader)* | None | None | None | Partial *(alerts)* | **Full** *(AI Build/Thematic)* | Partial | None | None | **Full** *(research)* | **Full** *(Ent)* | **Full** *(Ent)* |
| **Tally** | Form/Survey | **Full** *(blocks)* | Partial | None | None | None | None *(webhooks)* | Partial *(Gen/MCP)* | Partial *(Stripe free)* | Partial *(basic sig)* | None | Partial *(Pro+)* | **Full** *(Free/MCP)* | Partial *(GDPR EU)* |
| **Zoho Forms** | Form/Survey | **Full** | Partial | None *(Backstage sep)* | None | None | **Full** *(approvals)* | Partial *(Gen/PDF scan)* | **Full** | Partial *(Zoho Sign sep)* | Partial *(Zoho CRM sep)* | Partial | Partial *(webhooks)* | **Full** *(Prem HIPAA)* |
| **Microsoft Forms** | Form/Survey | Partial | **Full** *(quizzes)* | None | None | None | None *(Power Auto sep)* | Partial *(Copilot $32)* | None | None | None | Partial *(Excel)* | Partial *(Graph/PA)* | **Full** *(M365)* |
| **Cvent** | Event Mgmt | Partial *(reg only)* | Partial *(post-event)* | **Full** *(leader)* | **Full** *(OnArrival)* | **Full** | Partial *(MRF/event)* | **Full** *(CventIQ)* | **Full** | None | Partial *(event lists)* | **Full** *(portfolio)* | **Full** *(Ent)* | **Full** *(ISO/SOC2/PCI)* |
| **Eventbrite** | Event Mgmt | Partial *(checkout)* | None | **Full** *(marketplace)* | **Full** *(Organizer app)* | Partial *(listings)* | None | Partial *(copy/recs)* | **Full** *(high fees)* | None | Partial *(light/Pro)* | Partial *(sales)* | **Full** *(v3)* | Partial *(PCI/SOC2)* |
| **Bizzabo** | Event Mgmt | Partial *(reg only)* | Partial *(polls)* | **Full** *(Event OS)* | **Full** *(Klik/Onsite)* | **Full** | Partial *(campaigns)* | **Full** *(ICP match)* | **Full** | None | Partial *(SFDC/HubSpot)* | **Full** *(ROI)* | **Full** *(OpenAPI)* | **Full** *(SOC2/ISO/SSO)* |
| **Whova** | Event Mgmt | Partial *(reg/abstracts)* | Partial *(polls/surveys)* | **Full** | **Full** *(QR/kiosks)* | **Full** | Partial *(event rules)* | Partial *(matchmaking)* | Partial *(Stripe)* | None *(certs only)* | Partial *(attendee dir)* | Partial *(event)* | None *(connectors)* | Partial *(GDPR/2FA)* |
| **Swoogo** | Event Mgmt | Partial *(deep reg)* | Partial | **Full** *(unlimited)* | Partial *(add-on)* | **Full** *(white-label)* | Partial *(reg approvals)* | Partial *(MCP)* | **Full** | None | Partial *(contacts)* | **Full** *(custom rpts)* | **Full** *(OAuth2/MCP)* | **Full** *(SOC2/ISO/PCI)* |
| **Zapier** | Workflow | Partial *(Interfaces)* | None | None | None | None | **Full** *(10K+ apps)* | **Full** *(Agents/MCP)* | None | None | None *(Tables)* | Partial *(task ops)* | **Full** *(SDK)* | **Full** *(SOC2/SSO/SCIM)* |
| **Make** | Workflow | None | None | None | None | None | **Full** *(visual nodes)* | **Full** *(AI Agents)* | None | None | None *(Data Stores)* | Partial *(ops)* | **Full** *(paid)* | **Full** *(SOC2/GDPR)* |
| **n8n** | Workflow | Partial *(Form node)* | None | None | None | None | **Full** *(code+nodes)* | **Full** *(LangChain/RAG)* | None | None | None | Partial *(SIEM)* | **Full** *(self-host)* | **Full** *(Bus/Ent SSO)* |
| **Process Street** | Workflow | Partial *(task fields)* | None | None | None | None | **Full** *(SOP/approvals)* | **Full** *(Process AI/Cora)* | None | Partial *(task sig)* | None *(Data Sets)* | Partial *(SLA)* | **Full** *(API/MCP)* | **Full** *(SOC2/ISO/HIPAA)* |
| **PandaDoc** | Docs & Sign | Partial *(Web Forms Bus+)* | None | None | None | None | Partial *(doc approvals)* | Partial *(draft/MCP)* | **Full** *(sign+pay)* | **Full** *(leader CPQ)* | None *(CRM sync)* | Partial *(doc views)* | **Full** *(credits)* | **Full** *(SOC2/HIPAA/SSO)* |
| **DocuSign** | Docs & Sign | Partial *(Web Forms Pro+)* | None | None | None | None | **Full** *(Maestro IAM)* | **Full** *(AI Repo)* | Partial *(Pro+)* | **Full** *(global std)* | None *(CRM sync)* | Partial *(agreements)* | **Full** *(paid $50+)* | **Full** *(SOC2/HIPAA/IDV)* |
| **OUR SAAS PLATFORM** *(Target Scope — DOC-001)* | **Unified Platform** | **Full** *(Ph 11–12)* | **Full** *(Ph 13)* | **Full** *(Ph 10, 14)* | **Full** *(Ph 15, 25 PWA)* | **Full** *(Ph 16)* | **Full** *(Ph 17 Event Bus)* | **Full** *(Ph 18–19: 8 Assistants + RAG)* | **Full** *(Ph 20 Ledger)* | **Full** *(Ph 21)* | **Full** *(Ph 22 Email/SMS/WA)* | **Full** *(Ph 24 + AI BI)* | **Full** *(Ph 23, 28)* | **Full** *(Ph 07–09, 27 RLS/SSO)* |

---

# Deliverable 3: Competitor Strength and Weakness Analysis (`[ANALYSIS]`)

### 3.1 Category-Level Structural Assessment

| Competitor Category | Collective Category Strengths | Collective Structural Weaknesses | Vulnerability to Our Unified Platform |
| :--- | :--- | :--- | :--- |
| **Form & Survey** *(Typeform, Formstack, Paperform, Fillout, Cognito, SurveyMonkey, Tally, Zoho, MS Forms)* | Fast self-serve onboarding; deep field logic, calculations, and survey UX; low entry pricing ($0–$49/mo except Formstack); strong AI form generation momentum. | **Event-blind & CRM-blind**: none provide native multi-tier event ticketing, atomic waitlists, QR check-in/badging, custom event websites, or omnichannel CRM campaigns; hard response/payment caps punish live event spikes; Jotform restricts teams to Enterprise. | **High**: Buyers running events, workshops, admissions, or client intake immediately outgrow standalone forms and must bolt on Eventbrite, Mailchimp, and Zapier. |
| **Event Management** *(Cvent, Eventbrite, Bizzabo, Whova, Swoogo)* | Deep domain execution for conferences, ticketing, onsite check-in/badges, sponsor/speaker portals, and event websites; strong enterprise compliance at top end (Cvent, Bizzabo, Swoogo). | **Bifurcated market trap**: either consumer-grade with punitive ~6.6%+$1.79/ticket fees and poor branding (Eventbrite), or opaque **$11,800–$30,000+/yr** enterprise contracts (Cvent, Bizzabo, Swoogo, Whova); zero non-event utility (no general form studio, e-signatures, visual automation, or year-round CRM). | **Very High**: Massive underserved mid-market (SMBs, agencies, educators, growing event organizers) trapped between Eventbrite's fees and Cvent/Bizzabo/Swoogo's $12K–$30K paywalls. |
| **Workflow Automation** *(Zapier, Make, n8n, Process Street)* | Unmatched cross-app glue (Zapier 10K+ apps), rich visual branching (Make), developer AI/RAG orchestration (n8n), and human SOP compliance (Process Street). | **No native business system of record**: customers pay a "glue tax" on top of 5–10 other SaaS tools; per-task/credit billing spikes unpredictably; brittle against third-party API schema breaks; technical steepness (Make/n8n). | **Moderate-to-High**: We eliminate 80% of internal event/form/payment/CRM/doc glue natively via our Phase 17 Event Bus while remaining open to Zapier/Make/n8n for long-tail apps. |
| **Documents & Signatures** *(PandaDoc, DocuSign)* | High legal trust (ESIGN/UETA/eIDAS/IDV), polished interactive proposals/CPQ (PandaDoc), AI contract repositories & Maestro workflows (DocuSign IAM). | **Expensive per-seat + envelope caps** ($25–$75/user/mo; DocuSign caps automated Web Form sends at 100/user/yr); zero event, survey, or broad operational capabilities. | **High for operational docs/waivers/contracts**: Native Phase 21 Documents & E-Signatures replaces redundant seats for event waivers, client contracts, and receipts, while preserving pluggable DocuSign support for legal-mandated enterprise deals. |
| **Primary Benchmark** *(Jotform)* | Broadest horizontal feature span (Forms + Tables + Workflows + PDF + Sign + 40+ Payments + AI Agents + 20K Templates) in one workspace. | **Single-user lock on Starter–Gold** (Teams = Enterprise Only); **widget-assembled event workarounds** (no true ticketing/waitlist/transfer/check-in/event site domain); form-siloed Tables instead of unified CRM & omnichannel campaigns. | **Direct Primary Target**: Our platform achieves Jotform functional parity on forms/approvals/PDF/Sign while decisively leapfrogging on multi-tenancy, native Events, CRM, and Governed AI. |

### 3.2 Key Cross-Market Patterns Observed (`2026-12-30`)
1. **The Rise of MCP & Agentic AI** `[VERIFIED FACT]`: In 2025–2026, forward-looking platforms (**Jotform AI Agents, Zapier MCP, Tally MCP, Paperform MCP, Swoogo MCP, Process Street MCP/Cora, Make AI Agents, n8n LangChain, DocuSign IAM**) aggressively pivoted from basic prompt generators toward **autonomous agents, RAG knowledge bases, and Model Context Protocol (MCP) interoperability**.
   * *Strategic Implication* `[ANALYSIS]`: Validates our Phase 18 Centralized AI Infrastructure (Multi-Provider Gateway, RAG, Tool Registry, Guardrails, Token Metering) and Phase 19 Eight Specialized Assistants—and signals that exposing clean tool schemas/MCP compatibility in Phase 28 Developer Platform will be a major competitive differentiator.
2. **The Multi-User & Enterprise Security Paywall** `[VERIFIED FACT]`: Across categories, vendors aggressively gate multi-user workspaces, SSO, audit logs, and custom domains to expensive Enterprise quotes (Jotform, Typeform, Cvent, Bizzabo, SurveyMonkey, PandaDoc, DocuSign), whereas challengers like **Fillout** (unlimited seats on all plans), **Cognito Forms** ($49 Team / $149 Enterprise with 20 seats + HIPAA + SSO), and **Zoho Forms** ($25 Standard for 10 users) win rapid adoption via transparent multi-seat tiers.
3. **Hard-Cap Disabling & Per-Registrant Taxes Breed Churn** `[ANALYSIS]`: Jotform's form-disabling caps, Eventbrite's ~6.6%+$1.79 ticket fees, Cvent's per-registrant volume fees, and DocuSign's 100-automated-envelope/user limits directly penalize successful campaigns and events.

---

# Deliverable 4: Pricing Comparison (`[VERIFIED FACT]` & TCO `[ANALYSIS]`)

### 4.1 Standardized Pricing Matrix (All 21 Competitors — Researched `2026-12-30`)

| Competitor | Category | Free Tier | Entry Paid Tier *(Annual / Monthly)* | Mid / Team Tier *(Annual / Monthly)* | High / Business Tier *(Annual / Monthly)* | Enterprise Tier | Primary Pricing Metric(s) | Notable Commercial Friction |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Jotform** *(Benchmark)* | Benchmark | $0 *(5 forms, 100 subs, 10 pay/sign)* | Bronze: $34 / $39 *(1 user, 1K subs)* | Silver: $39 / $49 *(1 user, 2.5K subs)* | Gold: $99 / $129 *(1 user, 10K subs, HIPAA)* | Custom Quote *(multi-user Teams)* | Active forms, monthly subs/payments/sign, storage | **1 user only** on Starter–Gold; hard caps disable forms |
| **Typeform** | Form/Survey | $0 *(10 resp/mo)* | Basic: ~$28 / ~$39 *(100 resp, 1 seat)* | Plus: ~$56 / ~$79 *(1K resp, 3 seats)* | Business: ~$91 / ~$129 *(10K resp, 5 seats)* | Custom *(Growth $119–$379+)* | Monthly responses + user seats | Tiny 10/100 response caps on Free/Basic |
| **Formstack** | Form/Survey | None | Forms: $83 / $99 *(1 user, 25 forms)* | — | Suite: $250 / $299 *(3 users, Docs+Sign)* | Custom Quote *(SFDC/Ent)* | Builder users + forms + doc deliveries | No free tier; steep $99–$299 entry |
| **Paperform** | Form/Survey | $0 *(30 subs/mo)* | Essentials: ~$24 / ~$29 *(~1.2K/yr)* | Pro: ~$49 / ~$59 *(custom domain, API)* | Business: ~$99–$124 / ~$129–$149 | Custom Quote | Annual/monthly submissions + workspaces | Papersign billed separately if standalone |
| **Fillout** | Form/Survey | $0 *(1K resp, unlim seats/forms)* | Starter: $15 / $19 *(2K resp)* | Pro: $40 / $49 *(5K resp, no brand)* | Business: $75 / $89 *(unlimited resp, domain)* | Custom Quote | Monthly responses *(unlimited seats)* | Relies on paid external DB (Airtable/Notion) |
| **Cognito Forms** | Form/Survey | $0 *(100 entries, 1 user)* | Pro: $19 / $24 *(2K entries, 1 user)* | Team: $49 / $62 *(10K entries, 5 users)* | Business: $99 / $129 *(25K, 10 users, API)* | **$149 / $199** *(unlim, 20 users, HIPAA/SSO)* | Monthly entries + users + storage | 1–2% Cognito Pay fee on Free/Pro |
| **SurveyMonkey** | Form/Survey | $0 *(10 Qs/survey)* | Advantage: $39/mo yr *(15K/yr)* | Team Adv: $30/u/mo yr *(3u min = $90/mo)* | Premier: $139/mo yr; Team Prem: $92/u/mo | Custom *(5-user min)* | Per-user seats + annual response pool | $149/mo Standard Monthly penalty; 3-user team min |
| **Tally** | Form/Survey | $0 *(unlim fair-use)* | Pro: $24 / $29 *(domain, unlim team)* | — | Business: $74 / $89 *(data retention)* | `UNVERIFIED` | Workspace feature gating | Lacks enterprise security/workflow/event depth |
| **Zoho Forms** | Form/Survey | $0 *(3 forms, 500 subs)* | Basic: $10 / $12 *(1 user, 10K subs)* | Standard: $25 / $30 *(10 users, approvals)* | Prof: $50/$60 (25u); Prem: $90/$110 (100u, HIPAA) | Included in Zoho One | Users + monthly submissions + tight storage | Tight 500 MB–10 GB storage; fragmented suite |
| **Microsoft Forms** | Form/Survey | $0 *(200 resp personal)* | M365 Personal: ~$9.99 *(1K resp)* | M365 Biz Basic: ~$7+/user/mo *(5M resp)* | M365 E3/E5 + Copilot ($32/user/mo) | M365 Enterprise | Bundled per-user M365 license | No payments, e-sign, or external uploads |
| **Cvent** | Event Mgmt | None | — | Professional: Custom *(<=15 users)* | — | Enterprise: Custom *(unlim users)* | Annual license + **per-registrant fees** + services | High opaque TCO; per-registrant volume tax |
| **Eventbrite** | Event Mgmt | $0 *(free events)* | Paid: **3.7%+$1.79/ticket + 2.9% proc** | Eventbrite Pro: ~$15–$69+/mo *(marketing)* | — | Custom *(high volume)* | **Per-ticket transaction fees** + marketing tier | ~6.6%+$1.79 fee per ticket; Pro doesn't cut fees |
| **Bizzabo** | Event Mgmt | None | — | Core OS: ~$499/u/mo yr or ~$17,999+/yr | Modular add-ons *(Klik, Studio, App)* | Custom Annual Contract | Per-seat / flat annual base + paid add-ons | ~$18K+/yr floor; heavy modular add-on cost |
| **Whova** | Event Mgmt | None *(app free to attendees)* | Event App: ~$2,800–$15,000 / event | Full Suite: ~$10,000–$30,000 / event | Multi-event / multi-year custom | Custom Quote | **Per-event** scaled by attendee count | Expensive for recurring/frequent event series |
| **Swoogo** | Event Mgmt | None | 1 User: ~$11,800/yr *(unlim events/regs)* | 3–5 Users: ~$16,500–$26,000/yr | 8 Users: ~$38,400/yr | Custom Quote *(99.9% SLA)* | **Per-user annual** *(unlimited events/regs)* | $11.8K entry; SSO/Mobile/Onsite Pro cost extra |
| **Zapier** | Workflow | $0 *(100 tasks, 2-step)* | Prof: $19.99 / $29.99 *(750 tasks)* | Team: $69 / $103.50 *(2K tasks, 25u, SSO)* | Scales steeply by task volume | Custom *(app governance)* | Monthly **tasks** + AI multipliers | Cost spikes rapidly on multi-step/AI loops |
| **Make** | Workflow | $0 *(1K credits)* | Core: ~$9–$16 *(10K credits)* | Pro / Teams *(custom credit blocks)* | High-volume credit tiers | Custom Quote | Monthly **credits** (ops + dynamic AI) | Polling triggers burn credits when idle |
| **n8n** | Workflow | €0 *(Self-Hosted Comm)* | Starter Cloud: €20/mo *(2.5K execs)* | Pro Cloud: €50/mo *(10K execs)* | Business Self-Host: **€667/mo** *(40K, SSO/Git)* | Custom *(Cloud or Self-Host)* | Monthly **workflow executions** *(unlim users)* | Massive jump from €50 Pro to €667 Business |
| **Process Street** | Workflow | 14-day trial | Startup *(Quote-only)* | Pro *(Quote-only)* | — | Enterprise *(Quote-only)* | Custom quote (users + Data Set records) | Zero public pricing transparency |
| **PandaDoc** | Docs & Sign | $0 *(5 docs/mo)* | Starter: $19 / $35 per seat | Business: $49 / $65 per seat *(Forms/Appr)* | — | Custom *(CPQ, SSO)* | Per-seat + Enterprise CPQ/API credits | High per-seat cost for occasional signers |
| **DocuSign** | Docs & Sign | Dev Sandbox only | eSign Personal: $10/$15; Std: $25/$45/u | Biz Pro: $40/$65/u; IAM Std: $45/$50/u *(3u min)* | IAM Pro: $75/$80/u *(3u min, 10 flows)* | IAM Enterprise *(Custom)* | Per-seat + **automated envelope caps (100/u/yr)** | Punishing 100-auto-envelope/yr & 3-user floor |

### 4.2 Fragmented Multi-Vendor Stack TCO Comparison (`[ANALYSIS]` / `[ASSUMPTION]`)
To test **Hypothesis `A-01`** from `DOC-001`, consider a representative **5-person Mid-Market Event & Operations Team** running 6 paid events/year (3,000 total paid tickets at $100 avg = $300K GMV), intake/survey forms, approvals, waivers/contracts, and automated CRM follow-ups:
* **Typical Fragmented Stack Annual Cost** *(derived from verified public rates above)*:
  1. **Event Platform**: Eventbrite fees on 3,000 × $100 tickets (~$16,470 in service fees alone before standard 2.9% card processing) *OR* Swoogo 5-User plan (**~$26,000/yr** + Onsite/SSO add-ons) *OR* Bizzabo (**~$18,000–$30,000/yr**).
  2. **Forms & Surveys**: Jotform Enterprise (5-user floor, custom quote) or Typeform Business (**~$1,092/yr**) + SurveyMonkey Team Advantage (**~$1,080/yr**).
  3. **Workflow Automation**: Zapier Team (**~$828–$3,000+/yr** depending on task volume).
  4. **Documents & E-Signatures**: PandaDoc Business × 5 seats (**~$2,940/yr**) or DocuSign IAM Standard × 5 seats (**~$2,700/yr**).
  5. **CRM & Email/SMS Campaigns**: Separate HubSpot/Mailchimp/Twilio stack (**~$2,400–$12,000+/yr**).
  * **Combined Fragmented Annual TCO**: **~$24,000 to $50,000+/year** across 5–6 disconnected vendors, excluding engineering/ops glue labor.
* **Commercial Takeaway** `[ASSUMPTION]`: A unified Enterprise Event + Form + Workflow + Document + CRM + AI platform priced cleanly in tiered SaaS bands (Self-Serve Free/Starter/Pro → Team/Business/Agency → Enterprise, with 0% platform ticketing fee on paid plans) creates an immediate **50–70% TCO reduction** while eliminating data silos.

---

# Deliverable 5: Market Positioning Analysis (`[ANALYSIS]` & `[ASSUMPTION]`)

### 5.1 Market Segmentation & Strategic White-Space Map (`[ANALYSIS]`)

Mapping all 21 competitors across two critical axes—**Horizontal Business Process Breadth** (Forms + Workflows + Docs/Sign + CRM + AI) vs. **Event Lifecycle Depth** (Ticketing + Waitlists + Websites + Onsite QR Check-In + Attendee Experience)—reveals an unmistakable structural void:

```
HIGH  ▲
Event │   [Cvent]           [Bizzabo]
Depth │   [Swoogo]          [Whova]
      │
      │   [Eventbrite]                            ★ STRATEGIC WHITE SPACE ★
      │                                           OUR UNIFIED ENTERPRISE SAAS
      │                                           (Full Event OS + Jotform-Grade Forms
      │                                            + Visual Event-Bus Workflows + Docs/Sign
      │                                            + Unified CRM/Campaigns + Governed AI
      │                                            + Native Multi-Tenant PostgreSQL RLS)
      │
      │                     [Paperform]           [Jotform] *(Primary Benchmark)*
      │                     [Fillout]             [Formstack] / [Cognito Forms]
      │   [Typeform]        [Zoho Forms]
      │   [SurveyMonkey]    [PandaDoc]            [DocuSign IAM]
LOW   │   [Tally] [MS Forms] [Process Street]     [Zapier] [Make] [n8n]
      └──────────────────────────────────────────────────────────────────────────►
      LOW (Single-Purpose / Point Tool)           HIGH (Broad Operational Platform)
                        Horizontal Business Process & Automation Breadth
```

### 5.2 Empirical Validation of `DOC-001` Strategic Hypotheses
* **Hypothesis `A-01` (Stack Fragmentation Pain)** → **STRONGLY CORROBORATED `[ANALYSIS]`**: Zero of the 21 researched competitors natively combine deep conditional forms/surveys, full conference ticketing & offline QR check-in, custom-domain event websites, event-bus visual workflow automation, dynamic e-signature documents, double-entry payment ledgers, unified Contact/Company CRM with Email/SMS/WhatsApp campaigns, and a centralized multi-provider AI gateway.
* **Hypothesis `A-02` (Jotform Functional Benchmark Floor)** → **CONFIRMED `[VERIFIED FACT]`**: Jotform holds the broadest horizontal feature footprint among all 20 non-benchmark competitors, making it the right functional floor—while its single-user plan wall, hard-cap disabling, form-siloed tables, and widget-hacked event registration expose clear attack vectors.

### 5.3 Five Defensible Competitive Moats for Our Platform (`[ASSUMPTION]`)
1. **True Single-Database Convergence (Event ↔ Form ↔ Payment ↔ Document ↔ CRM ↔ Workflow)**: Eliminates brittle Zapier/Make glue and CSV reconciliation; every ticket buyer, form respondent, waiver signer, and attendee check-in resolves to one PostgreSQL Contact graph with RLS isolation.
2. **Bridging the Event Pricing Chasm**: Captures the massive mid-market stranded between **Eventbrite's ~6.6%+$1.79 ticket tax** and **Cvent/Bizzabo/Swoogo's $12K–$30K+ annual paywalls** via transparent, multi-seat SaaS tiers with offline PWA QR check-in and custom-domain Event Websites.
3. **Multi-User Teams & Agency Multi-Workspaces Below Enterprise**: Directly undercuts Jotform's Starter–Gold 1-user ceiling and Swoogo's paid sub-account add-ons by delivering Organizations, Workspaces, Departments, Custom RBAC, and Resource Sharing natively (Phases 08–09).
4. **Governed Enterprise AI Operating Layer (Not Isolated Chat Widgets)**: Moves ahead of point AI features with a **Centralized Multi-Provider AI Gateway** (Phase 18: token metering, cost quotas, prompt versioning, RAG knowledge bases, guardrails, tool registry) driving **8 specialized domain assistants** (Phase 19) plus AI Business Insights (Phase 24).
5. **Open Developer & Integration Ecosystem**: Combines internal zero-glue convergence with an Integration Marketplace, encrypted OAuth Credential Vault, signed Inbound/Outbound Webhooks, OpenAPI Sandbox, and SDKs (Phases 23 & 28)—avoiding Whova's closed ecosystem and Jotform's coarse Read/Full API keys.

---

# Deliverable 6: Source Register & Explicit `UNVERIFIED` Register

### 6.1 Complete Source Register (`Research Date: 2026-12-30`)

| Source ID | Competitor | Official Website / Primary Reference URL(s) | Scope Verified | Confidence |
| :--- | :--- | :--- | :--- | :---: |
| `SRC-001` | **Typeform** | `https://www.typeform.com/`, `https://www.typeform.com/pricing/`, `https://developer.typeform.com/` | Pricing tiers, response caps, Typeform AI, API/webhooks, Enterprise SSO/HIPAA/residency | `HIGH` |
| `SRC-002` | **Formstack** | `https://www.formstack.com/`, `https://www.formstack.com/pricing`, `https://developers.formstack.com/` | Forms ($83/$99) & Suite ($250/$299) pricing, Salesforce focus, V2025 OpenAPI/PAT/`LLMs.txt`, HIPAA | `HIGH` |
| `SRC-003` | **Paperform** | `https://paperform.co/`, `https://paperform.co/pricing/`, `https://papersign.com/`, `https://stepper.io/` | Pricing tiers, 0% payment fee, Papersign, Stepper, AI Form/Logic/Insights, tiered REST API & MCP | `HIGH` |
| `SRC-004` | **Fillout** | `https://www.fillout.com/`, `https://www.fillout.com/pricing`, `https://www.fillout.com/help/fillout-rest-api` | Unlimited seats/forms pricing, Free tier (1K resp/payments/API), Scheduling, Workflows, PDF/Sign, AI/Zite | `HIGH` |
| `SRC-005` | **Cognito Forms** | `https://www.cognitoforms.com/`, `https://www.cognitoforms.com/pricing`, `https://www.cognitoforms.com/features/hipaa-compliance` | All 5 tiers ($0–$149/mo annual), repeating fields, Workflows/Portals, Cognito Pay fees, Enterprise HIPAA/SSO, API | `HIGH` |
| `SRC-006` | **SurveyMonkey** | `https://www.surveymonkey.com/`, `https://www.surveymonkey.com/pricing/`, `https://developer.surveymonkey.com/` | Individual/Team/Enterprise pricing, Build with AI & Thematic Analysis, crosstabs, 200+ integrations, SSO/HIPAA/residency | `HIGH` |
| `SRC-007` | **Tally** | `https://tally.so/`, `https://tally.so/pricing`, `https://developers.tally.so/` | Free/Pro ($24/$29)/Business ($74/$89), free Stripe/API (100 req/min)/MCP, EU GDPR cookie-free stance | `HIGH` |
| `SRC-008` | **Zoho Forms** | `https://www.zoho.com/forms/`, `https://www.zoho.com/forms/pricing.html` | Free–Premium ($0–$90/mo annual), user/submission/storage caps, approvals, Zoho CRM native sync, AI PDF-to-form, HIPAA | `HIGH` |
| `SRC-009` | **Microsoft Forms** | `https://www.microsoft.com/en-us/microsoft-365/online-surveys-polls-quizzes`, `https://www.microsoft.com/en-us/microsoft-365/copilot` | M365 bundled limits (200 personal → 5M business), Copilot ($32/u/mo), Power Automate dependency, M365 compliance | `HIGH` |
| `SRC-010` | **Cvent** | `https://www.cvent.com/`, `https://www.cvent.com/en/event-management-software`, `https://www.cvent.com/en/trust-center` | Core modules (Attendee Hub, OnArrival, CSN, Diagramming), CventIQ AI, API tier limits, ISO 27001/27701/SOC 2/PCI L1 | `HIGH` |
| `SRC-011` | **Eventbrite** | `https://www.eventbrite.com/`, `https://www.eventbrite.com/organizer/pricing/`, `https://www.eventbrite.com/security/`, `https://www.eventbrite.com/platform/api` | US fees (3.7%+$1.79 + 2.9%), Pro tiers, Organizer app, AI copy/recommendations, REST API v3, PCI L1 & SOC 2/3 | `HIGH` |
| `SRC-012` | **Bizzabo** | `https://www.bizzabo.com/`, `https://www.bizzabo.com/security`, `https://developers.bizzabo.com/` | Event Experience OS modules (Klik SmartBadge, Virtual Studio, Sponsor ROI), ICP AI, OpenAPI 3.0.1, SOC 2/ISO 27001/SSO, pricing range | `MEDIUM`–`HIGH` |
| `SRC-013` | **Whova** | `https://whova.com/`, `https://whova.com/pricing/`, `https://whova.com/features/event-check-in/` | Per-event pricing ranges ($2.8K–$30K), Event App, QR/kiosk/session check-in, abstracts, connector model, GDPR/pentest/2FA | `MEDIUM`–`HIGH` |
| `SRC-014` | **Swoogo** | `https://swoogo.events/`, `https://swoogo.events/pricing/`, `https://developer.swoogo.com/` | Flat user-based annual pricing (~$11.8K–$38.4K+), unlimited events/regs, conditional logic, ~140-endpoint OAuth2 API & MCP, SOC 2/ISO/PCI | `HIGH` |
| `SRC-015` | **Zapier** | `https://zapier.com/`, `https://zapier.com/pricing`, `https://zapier.com/security`, `https://platform.zapier.com/` | Free/Prof ($19.99)/Team ($69)/Ent pricing, 10K+ apps, Tables/Interfaces/Chatbots/Agents/MCP, SOC 2/SSO/SCIM/app governance | `HIGH` |
| `SRC-016` | **Make** | `https://www.make.com/`, `https://www.make.com/en/pricing`, `https://www.make.com/en/security`, `https://developers.make.com/` | Credit-based pricing (1K Free, 10K Core ~$9–$16), AI Agents App, Make API, AWS VPC/SOC 2 Type II/GDPR | `HIGH` |
| `SRC-017` | **n8n** | `https://n8n.io/`, `https://n8n.io/pricing/`, `https://docs.n8n.io/` | Execution pricing (Free self-host, €20 Starter, €50 Pro, €667 Business, Ent), LangChain AI nodes, Form Trigger, SSO/Vault/SIEM | `HIGH` |
| `SRC-018` | **Process Street** | `https://www.process.st/`, `https://www.process.st/pricing/`, `https://www.process.st/security/` | Quote-only tiers (Startup/Pro/Ent), SOP checklists, Pages, Data Sets, Process AI/*Cora*, API/MCP, SOC 2/ISO 27001/HIPAA/SCIM | `HIGH` |
| `SRC-019` | **PandaDoc** | `https://www.pandadoc.com/`, `https://www.pandadoc.com/pricing/`, `https://developers.pandadoc.com/` | Free/Starter ($19/$35)/Business ($49/$65)/Ent, Web Forms, Approvals, Payments, CPQ (Ent), AI/MCP, SOC 2/HIPAA/GDPR | `HIGH` |
| `SRC-020` | **DocuSign** | `https://www.docusign.com/`, `https://www.docusign.com/products-and-pricing`, `https://developers.docusign.com/` | eSignature ($10/$25/$40 annual) & IAM ($45/$75 annual, 3u min), Web Forms, Maestro (3/10 flows), AI Repo, 100 auto-send cap, API ($50+) | `HIGH` |
| `SRC-021` | **Jotform** | `https://www.jotform.com/` *(20 official URLs in `docs/research/02_JOTFORM_BENCHMARK.md` §8.1)* | Full 23-area functional, pricing, Enterprise, AI Agents, and REST API v1 benchmark | `HIGH` |

### 6.2 Explicit `UNVERIFIED` Register
Per research rules, the following items lacked sufficient primary public verification on `2026-12-30` and are recorded explicitly without fabrication:

| ID | Competitor(s) | Unverified Aspect | Rationale |
| :--- | :--- | :--- | :--- |
| `UV-C01` | **Cvent, Bizzabo, Whova, Process Street, Formstack Ent, Typeform Ent, SurveyMonkey Ent, PandaDoc Ent, DocuSign IAM Ent, Jotform Ent** | Exact custom Enterprise contract pricing, multi-year discounting, and contractual SLA credit schedules | Quote-only enterprise sales models; secondary range estimates cited only where corroborated (e.g., Bizzabo, Whova, Swoogo) and never fabricated for pure quote-only plans. |
| `UV-C02` | **Whova** | Formal SOC 2 Type II, ISO 27001, HIPAA, and SAML/SCIM SSO availability; private Enterprise API terms | Public security pages highlight GDPR, penetration testing, 2FA, and no raw card storage; formal SOC 2/ISO/SSO attestations were not publicly verified on `2026-12-30`. |
| `UV-C03` | **Tally** | Enterprise SAML SSO, SCIM, HIPAA BAA, and SOC 2 Type II certification status | Public pages emphasize EU hosting, GDPR, cookie-free forms, encryption, and Business data retention; Enterprise compliance tier not publicly listed. |
| `UV-C04` | **Fillout** | Exact SOC 2 Type II / ISO 27001 / HIPAA BAA availability across standard plans; exact REST API rate limits | Enterprise security audits are custom-quoted; exact public API throttling numbers not disclosed in summary docs. |
| `UV-C05` | **Formstack & Cognito Forms** | Native generative AI form/assistant feature depth in standard self-serve plans | Formstack highlights API `LLMs.txt` and Cognito Forms focuses on deterministic rules/portals; native in-app generative AI suites were not confirmed as primary pillars on `2026-12-30`. |
| `UV-C06` | **Swoogo & Whova** | Native in-app generative AI assistants (event planning, copywriting, RAG support agents) | Swoogo documents MCP server interoperability and Whova documents AI networking/matchmaking; broader native generative AI assistant suites remain unverified. |
| `UV-C07` | **Zapier, Make, n8n** | HIPAA BAA availability (Zapier/Make) and n8n Cloud SOC 2 Type II certification scope | SOC 2 Type II/GDPR verified for Zapier/Make and self-hosted sovereignty/SSO/Vault verified for n8n; HIPAA BAA and n8n Cloud SOC 2 certificate specifics were not publicly verified on `2026-12-30`. |
| `UV-C08` | **Microsoft Forms & Zoho Forms** | Direct standalone CRUD REST API rate limits and webhook signing specifications | Microsoft Forms routes automation primarily via Power Automate/Graph; Zoho Forms highlights webhooks and Zoho Flow/Creator extensions. |
| `UV-C09` | **Jotform** | Exact per-channel AI Agent conversation/voice/SMS quotas across Silver/Gold/Enterprise and webhook HMAC signing | Carried forward from `DOC-002-JOTFORM-BENCHMARK` §8.2 (`UV-01` through `UV-07`). |

---

## Acceptance Criteria Verification (`PROMPT 003`)

* [x] **All 21 named competitors addressed**: Form & Survey (Typeform, Formstack, Paperform, Fillout, Cognito Forms, SurveyMonkey, Tally, Zoho Forms, Microsoft Forms), Event Management (Cvent, Eventbrite, Bizzabo, Whova, Swoogo), Workflow Automation (Zapier, Make, n8n, Process Street), Documents & Signatures (PandaDoc, DocuSign), and Primary Benchmark (Jotform).
* [x] **All 18 research requirements covered for every competitor**: Company/product positioning, target customers, major modules, form, event, workflow, AI, payment, CRM, analytics, integrations, APIs, enterprise security, pricing, limitations, strengths, weaknesses, and potential opportunities.
* [x] **All 6 required deliverables produced**: Competitor Profiles, Competitor Feature Inventory, Competitor Strength & Weakness Analysis, Pricing Comparison, Market Positioning Analysis, and Source Register.
* [x] **Epistemic distinction enforced**: Verified Facts (`[VERIFIED FACT]`), Analysis (`[ANALYSIS]`), Assumptions (`[ASSUMPTION]`), and `UNVERIFIED` gaps clearly separated with official source URLs and `2026-12-30` research date.
* [x] **Zero invented features/pricing & zero application code written**: Strictly research deliverable saved to `docs/research/03_COMPETITOR_INTELLIGENCE.md`.
