import { CompetitorMeta, MatrixCategoryRow, MatrixStatus } from '../types';

export const COMPETITORS: CompetitorMeta[] = [
  { id: 'jotform', name: 'Jotform', group: 'Benchmark', nativeCount: 19, takeaway: 'Broadest horizontal native footprint (19/28); relies on widgets for Events and locks Teams/White-Label/Security behind Enterprise.' },
  { id: 'typeform', name: 'Typeform', group: 'Form / Survey', nativeCount: 15, takeaway: 'Best-in-class conversational UX and quizzes; absent across Events, Approvals, Docs, E-Sign, and CRM.' },
  { id: 'formstack', name: 'Formstack', group: 'Form / Survey', nativeCount: 16, takeaway: 'Solid paid enterprise intake → doc → e-sign Suite; zero free tier, zero native Events/Ticketing/CRM.' },
  { id: 'paperform', name: 'Paperform', group: 'Form / Survey', nativeCount: 13, takeaway: 'Versatile doc-style forms/payments/AI; splits E-Sign (Papersign) and Workflows (Stepper) into companion tools.' },
  { id: 'fillout', name: 'Fillout', group: 'Form / Survey', nativeCount: 15, takeaway: 'Highest free/self-serve accessibility (13 AV, unlimited seats), depends on external CRMs and lacks Event/Ticketing engines.' },
  { id: 'cognito', name: 'Cognito Forms', group: 'Form / Survey', nativeCount: 14, takeaway: 'Strong repeating fields, approvals, docs, e-sign, and transparent Enterprise HIPAA ($149); lacks Events, Websites, CRM, and AI.' },
  { id: 'surveymonkey', name: 'SurveyMonkey', group: 'Form / Survey', nativeCount: 15, takeaway: 'Research/Survey/Analytics powerhouse (15/28), absent across Events, Approvals, Docs, E-Sign, and CRM.' },
  { id: 'tally', name: 'Tally', group: 'Form / Survey', nativeCount: 11, takeaway: 'Generous free forms, Stripe, API, and MCP; deliberately omits Workflows, Approvals, Events, Docs, and CRM.' },
  { id: 'zoho', name: 'Zoho Forms', group: 'Form / Survey', nativeCount: 14, takeaway: 'Strong low-cost forms, quizzes, approvals, SMS, and HIPAA; splits Events (Backstage), CRM, Docs, and E-Sign into separate apps.' },
  { id: 'msforms', name: 'Microsoft Forms', group: 'Form / Survey', nativeCount: 8, takeaway: 'Ubiquitous internal M365 survey/quiz utility; zero payments, events, workflows, docs, e-sign, or white-labeling.' },
  { id: 'cvent', name: 'Cvent', group: 'Event Mgmt', nativeCount: 19, takeaway: 'Broadest Enterprise Event footprint (19/28), 100% contract-gated with Workspaces, API scale, White-Label, and Security locked to Enterprise.' },
  { id: 'eventbrite', name: 'Eventbrite', group: 'Event Mgmt', nativeCount: 11, takeaway: 'Accessible free-entry Event/Ticketing/QR app, lacks Surveys, Workflows, Approvals, Docs, E-Sign, and White-Labeling.' },
  { id: 'bizzabo', name: 'Bizzabo', group: 'Event Mgmt', nativeCount: 18, takeaway: 'Strong B2B Event OS + Analytics + AI matchmaking on annual contracts; zero general Forms, Docs, E-Sign, or Quizzes.' },
  { id: 'whova', name: 'Whova', group: 'Event Mgmt', nativeCount: 11, takeaway: 'Strong conference engagement, check-in, and surveys; closed developer ecosystem and unverified SOC 2/SSO.' },
  { id: 'swoogo', name: 'Swoogo', group: 'Event Mgmt', nativeCount: 18, takeaway: 'Deepest paid Event + API + Registration coverage; lacks general standalone Forms, Docs/Sign, Quizzes, and Subscription Management.' },
  { id: 'zapier', name: 'Zapier', group: 'Workflow', nativeCount: 12, takeaway: 'Unrivaled 10K+ integration & AI agent layer; lacks native Events, Surveys, Payments, Docs, and E-Sign.' },
  { id: 'make', name: 'Make', group: 'Workflow', nativeCount: 10, takeaway: 'Pure visual node workflow/AI middleware (16 NA — highest non-availability of business domain modules).' },
  { id: 'n8n', name: 'n8n', group: 'Workflow', nativeCount: 10, takeaway: 'Premier developer/LangChain AI workflow engine (14 NA across turnkey business apps).' },
  { id: 'processstreet', name: 'Process Street', group: 'Workflow', nativeCount: 12, takeaway: 'Strong compliance SOP approvals & security; quote-only and absent across public Events, Surveys, Payments, and Ticketing.' },
  { id: 'pandadoc', name: 'PandaDoc', group: 'Docs & Sign', nativeCount: 17, takeaway: 'Strong Docs/E-Sign/Payments/Approvals/Workspaces; completely absent across Events, Surveys, Quizzes, and native CRM.' },
  { id: 'docusign', name: 'DocuSign', group: 'Docs & Sign', nativeCount: 18, takeaway: 'Deep Agreement/IAM/Security/API stack (18/28), completely absent across all Event, Survey, Quiz, and CRM domains.' },
];

const AV: MatrixStatus = 'AVAILABLE';
const PR: MatrixStatus = 'PLAN RESTRICTED';
const EO: MatrixStatus = 'ENTERPRISE ONLY';
const PA: MatrixStatus = 'PARTIALLY AVAILABLE';
const NA: MatrixStatus = 'NOT AVAILABLE';
const UV: MatrixStatus = 'UNVERIFIED';

export const MATRIX_ROWS: MatrixCategoryRow[] = [
  {
    id: '01',
    name: 'Authentication',
    scope: 'Email/password, OAuth/social login, 2FA/MFA, and SSO availability.',
    cells: { jotform: AV, typeform: AV, formstack: PR, paperform: AV, fillout: AV, cognito: AV, surveymonkey: AV, tally: AV, zoho: AV, msforms: AV, cvent: PR, eventbrite: AV, bizzabo: PR, whova: PR, swoogo: PR, zapier: AV, make: AV, n8n: AV, processstreet: PR, pandadoc: AV, docusign: PR },
  },
  {
    id: '02',
    name: 'Organizations',
    scope: 'Multi-user organization accounts, member seats, centralized administration, and role delegation.',
    cells: { jotform: EO, typeform: PR, formstack: PR, paperform: PR, fillout: AV, cognito: PR, surveymonkey: PR, tally: PR, zoho: PR, msforms: PR, cvent: PR, eventbrite: AV, bizzabo: PR, whova: PA, swoogo: PR, zapier: PR, make: PR, n8n: PR, processstreet: PR, pandadoc: PR, docusign: PR },
  },
  {
    id: '03',
    name: 'Workspaces',
    scope: 'Logical isolation of assets/teams/clients/departments via multi-workspace structures.',
    cells: { jotform: EO, typeform: AV, formstack: PR, paperform: PR, fillout: AV, cognito: PR, surveymonkey: PR, tally: PR, zoho: PR, msforms: PR, cvent: EO, eventbrite: PA, bizzabo: PR, whova: PA, swoogo: PR, zapier: PR, make: PR, n8n: PR, processstreet: PR, pandadoc: PR, docusign: EO },
  },
  {
    id: '04',
    name: 'Event management',
    scope: 'Native event lifecycle, agendas/sessions, speakers, tracks, capacities, and templates.',
    cells: { jotform: PA, typeform: NA, formstack: NA, paperform: PA, fillout: PA, cognito: NA, surveymonkey: NA, tally: NA, zoho: NA, msforms: NA, cvent: PR, eventbrite: AV, bizzabo: PR, whova: PR, swoogo: PR, zapier: NA, make: NA, n8n: NA, processstreet: PA, pandadoc: NA, docusign: NA },
  },
  {
    id: '05',
    name: 'Event websites',
    scope: 'Drag-and-drop public event microsite builder with branding, SEO, and embedded registration.',
    cells: { jotform: PA, typeform: NA, formstack: NA, paperform: PA, fillout: NA, cognito: NA, surveymonkey: NA, tally: NA, zoho: NA, msforms: NA, cvent: PR, eventbrite: PA, bizzabo: PR, whova: PR, swoogo: PR, zapier: NA, make: NA, n8n: NA, processstreet: NA, pandadoc: NA, docusign: NA },
  },
  {
    id: '06',
    name: 'Form builder',
    scope: 'General-purpose drag-and-drop or block-based form studio with rich field libraries.',
    cells: { jotform: AV, typeform: AV, formstack: PR, paperform: AV, fillout: AV, cognito: AV, surveymonkey: PA, tally: AV, zoho: AV, msforms: AV, cvent: PA, eventbrite: PA, bizzabo: PA, whova: PA, swoogo: PA, zapier: PA, make: NA, n8n: PA, processstreet: PA, pandadoc: PR, docusign: PR },
  },
  {
    id: '07',
    name: 'Conditional logic',
    scope: 'Dynamic rule engine for field visibility, skip/page branching, calculations, and routing.',
    cells: { jotform: AV, typeform: AV, formstack: PR, paperform: AV, fillout: AV, cognito: AV, surveymonkey: PR, tally: AV, zoho: AV, msforms: PA, cvent: PR, eventbrite: PA, bizzabo: PR, whova: UV, swoogo: PR, zapier: PR, make: AV, n8n: AV, processstreet: PR, pandadoc: PR, docusign: PR },
  },
  {
    id: '08',
    name: 'Surveys',
    scope: 'Dedicated survey authoring, Likert/NPS/matrix questions, collectors, and response analysis.',
    cells: { jotform: AV, typeform: AV, formstack: PA, paperform: PA, fillout: AV, cognito: PA, surveymonkey: AV, tally: PA, zoho: PA, msforms: AV, cvent: PA, eventbrite: NA, bizzabo: PA, whova: PR, swoogo: PA, zapier: NA, make: NA, n8n: NA, processstreet: NA, pandadoc: NA, docusign: NA },
  },
  {
    id: '09',
    name: 'Quizzes',
    scope: 'Automated quiz scoring, answer keys, weighted point rubrics, and graded pass/fail results.',
    cells: { jotform: AV, typeform: AV, formstack: PA, paperform: PA, fillout: AV, cognito: PA, surveymonkey: PR, tally: PA, zoho: AV, msforms: AV, cvent: UV, eventbrite: NA, bizzabo: NA, whova: NA, swoogo: NA, zapier: NA, make: NA, n8n: NA, processstreet: NA, pandadoc: NA, docusign: NA },
  },
  {
    id: '10',
    name: 'Registration',
    scope: 'Attendee/participant event registration flows, capacity enforcement, and waitlists.',
    cells: { jotform: PA, typeform: PA, formstack: PA, paperform: PA, fillout: PA, cognito: PA, surveymonkey: PA, tally: PA, zoho: PA, msforms: PA, cvent: PR, eventbrite: AV, bizzabo: PR, whova: PR, swoogo: PR, zapier: NA, make: NA, n8n: NA, processstreet: NA, pandadoc: NA, docusign: NA },
  },
  {
    id: '11',
    name: 'Ticketing',
    scope: 'Multi-tier paid/free tickets, inventory controls, promo codes, issuance, and transfers.',
    cells: { jotform: PA, typeform: NA, formstack: NA, paperform: PA, fillout: NA, cognito: PA, surveymonkey: NA, tally: NA, zoho: NA, msforms: NA, cvent: PR, eventbrite: AV, bizzabo: PR, whova: PR, swoogo: PR, zapier: NA, make: NA, n8n: NA, processstreet: NA, pandadoc: NA, docusign: NA },
  },
  {
    id: '12',
    name: 'Attendee management',
    scope: 'Unified attendee profiles, segmentation, badge generation, and session attendance tracking.',
    cells: { jotform: PA, typeform: NA, formstack: NA, paperform: NA, fillout: NA, cognito: NA, surveymonkey: NA, tally: NA, zoho: NA, msforms: NA, cvent: PR, eventbrite: PA, bizzabo: PR, whova: PR, swoogo: PR, zapier: NA, make: NA, n8n: NA, processstreet: NA, pandadoc: NA, docusign: NA },
  },
  {
    id: '13',
    name: 'QR check-in',
    scope: 'Cryptographic QR pass generation paired with mobile/kiosk scanning and offline check-in.',
    cells: { jotform: PA, typeform: NA, formstack: NA, paperform: NA, fillout: NA, cognito: NA, surveymonkey: NA, tally: NA, zoho: NA, msforms: NA, cvent: PR, eventbrite: AV, bizzabo: PR, whova: PR, swoogo: PR, zapier: NA, make: NA, n8n: NA, processstreet: NA, pandadoc: NA, docusign: NA },
  },
  {
    id: '14',
    name: 'Workflow automation',
    scope: 'Multi-step automated trigger-condition-action orchestration with retries and event bus.',
    cells: { jotform: AV, typeform: PA, formstack: PR, paperform: PA, fillout: AV, cognito: PR, surveymonkey: PA, tally: NA, zoho: PR, msforms: NA, cvent: PA, eventbrite: NA, bizzabo: PA, whova: PA, swoogo: PA, zapier: AV, make: AV, n8n: AV, processstreet: PR, pandadoc: PR, docusign: PR },
  },
  {
    id: '15',
    name: 'Approval management',
    scope: 'Human-in-the-loop single, sequential, or group approval routing with audit trails.',
    cells: { jotform: AV, typeform: NA, formstack: PR, paperform: NA, fillout: UV, cognito: PR, surveymonkey: NA, tally: NA, zoho: PR, msforms: NA, cvent: PA, eventbrite: NA, bizzabo: UV, whova: PA, swoogo: PR, zapier: EO, make: NA, n8n: PA, processstreet: PR, pandadoc: PR, docusign: PR },
  },
  {
    id: '16',
    name: 'AI assistants',
    scope: 'Generative creation, conversational agents, RAG knowledge bases, and analytics insights.',
    cells: { jotform: AV, typeform: PR, formstack: UV, paperform: AV, fillout: AV, cognito: UV, surveymonkey: AV, tally: PA, zoho: PA, msforms: PR, cvent: PR, eventbrite: PA, bizzabo: PR, whova: PA, swoogo: PA, zapier: AV, make: AV, n8n: AV, processstreet: PR, pandadoc: AV, docusign: PR },
  },
  {
    id: '17',
    name: 'Payments',
    scope: 'Native checkout (cards/wallets/ACH), gateway integrations, coupons, taxes, and invoicing.',
    cells: { jotform: AV, typeform: PA, formstack: PR, paperform: AV, fillout: AV, cognito: AV, surveymonkey: PR, tally: AV, zoho: AV, msforms: NA, cvent: PR, eventbrite: AV, bizzabo: PR, whova: PR, swoogo: PR, zapier: NA, make: NA, n8n: NA, processstreet: NA, pandadoc: PR, docusign: PR },
  },
  {
    id: '18',
    name: 'Documents',
    scope: 'Dynamic PDF/Word template engine merging form/event/payment data into branded outputs.',
    cells: { jotform: AV, typeform: NA, formstack: PR, paperform: PA, fillout: PA, cognito: AV, surveymonkey: NA, tally: NA, zoho: PA, msforms: NA, cvent: PA, eventbrite: NA, bizzabo: NA, whova: PA, swoogo: PA, zapier: NA, make: NA, n8n: NA, processstreet: PA, pandadoc: AV, docusign: PR },
  },
  {
    id: '19',
    name: 'E-signatures',
    scope: 'Legally binding electronic signature capture, signer routing, and tamper-evident audit logs.',
    cells: { jotform: AV, typeform: NA, formstack: PR, paperform: PA, fillout: PA, cognito: PR, surveymonkey: NA, tally: PA, zoho: PA, msforms: NA, cvent: NA, eventbrite: NA, bizzabo: NA, whova: NA, swoogo: NA, zapier: NA, make: NA, n8n: NA, processstreet: PA, pandadoc: AV, docusign: PR },
  },
  {
    id: '20',
    name: 'CRM',
    scope: 'Native Contact & Company lifecycle database, segmentation, interaction history, and consent.',
    cells: { jotform: NA, typeform: NA, formstack: NA, paperform: NA, fillout: NA, cognito: NA, surveymonkey: NA, tally: NA, zoho: PA, msforms: NA, cvent: PA, eventbrite: PA, bizzabo: PA, whova: PA, swoogo: PA, zapier: PA, make: NA, n8n: NA, processstreet: PA, pandadoc: NA, docusign: NA },
  },
  {
    id: '21',
    name: 'Email and SMS',
    scope: 'Native email, SMS, and WhatsApp notifications, templates, and omnichannel campaigns.',
    cells: { jotform: PA, typeform: PR, formstack: PA, paperform: PA, fillout: PA, cognito: PA, surveymonkey: PR, tally: PA, zoho: AV, msforms: PA, cvent: PR, eventbrite: PA, bizzabo: PA, whova: PA, swoogo: PA, zapier: PA, make: NA, n8n: NA, processstreet: PA, pandadoc: PA, docusign: PR },
  },
  {
    id: '22',
    name: 'Analytics',
    scope: 'Built-in reporting dashboards, funnel/drop-off metrics, cross-entity exports, and BI.',
    cells: { jotform: AV, typeform: PR, formstack: PR, paperform: AV, fillout: PR, cognito: PA, surveymonkey: AV, tally: PR, zoho: AV, msforms: PA, cvent: PR, eventbrite: AV, bizzabo: PR, whova: PR, swoogo: PR, zapier: PA, make: PA, n8n: PA, processstreet: PR, pandadoc: AV, docusign: PR },
  },
  {
    id: '23',
    name: 'Integrations',
    scope: 'Pre-built third-party SaaS connectors (CRM, storage, marketing, productivity) and iPaaS.',
    cells: { jotform: AV, typeform: AV, formstack: PR, paperform: AV, fillout: AV, cognito: AV, surveymonkey: AV, tally: AV, zoho: AV, msforms: PA, cvent: PR, eventbrite: AV, bizzabo: PR, whova: PR, swoogo: PR, zapier: AV, make: AV, n8n: AV, processstreet: PR, pandadoc: PR, docusign: PR },
  },
  {
    id: '24',
    name: 'APIs',
    scope: 'Public programmatic REST/GraphQL APIs and real-time webhooks for external sync.',
    cells: { jotform: AV, typeform: AV, formstack: PR, paperform: PR, fillout: AV, cognito: PR, surveymonkey: PR, tally: AV, zoho: PA, msforms: UV, cvent: EO, eventbrite: AV, bizzabo: PR, whova: NA, swoogo: PR, zapier: AV, make: PR, n8n: AV, processstreet: PR, pandadoc: PR, docusign: PR },
  },
  {
    id: '25',
    name: 'Subscription management',
    scope: 'Customer-facing recurring billing, usage metering, dunning, and entitlement portals.',
    cells: { jotform: PA, typeform: NA, formstack: PA, paperform: PA, fillout: PA, cognito: PA, surveymonkey: NA, tally: PA, zoho: PA, msforms: NA, cvent: NA, eventbrite: NA, bizzabo: NA, whova: NA, swoogo: NA, zapier: NA, make: NA, n8n: NA, processstreet: NA, pandadoc: PA, docusign: NA },
  },
  {
    id: '26',
    name: 'White-labeling',
    scope: 'Vendor branding removal, custom domain/CNAME hosting with SSL, and branded portals.',
    cells: { jotform: EO, typeform: EO, formstack: EO, paperform: PR, fillout: PR, cognito: PA, surveymonkey: EO, tally: PR, zoho: PR, msforms: NA, cvent: EO, eventbrite: NA, bizzabo: PR, whova: PA, swoogo: PR, zapier: EO, make: UV, n8n: PA, processstreet: UV, pandadoc: PR, docusign: EO },
  },
  {
    id: '27',
    name: 'Enterprise security',
    scope: 'SOC 2, ISO 27001, HIPAA, PCI L1, GDPR, SAML SSO, SCIM, RBAC, audit logs, and residency.',
    cells: { jotform: EO, typeform: EO, formstack: EO, paperform: EO, fillout: UV, cognito: EO, surveymonkey: EO, tally: UV, zoho: PR, msforms: PR, cvent: EO, eventbrite: UV, bizzabo: PR, whova: UV, swoogo: PR, zapier: EO, make: EO, n8n: PR, processstreet: EO, pandadoc: EO, docusign: EO },
  },
  {
    id: '28',
    name: 'Developer tools',
    scope: 'Developer portal, OpenAPI specs, official SDKs, CLI, sandboxes, and custom app tooling.',
    cells: { jotform: AV, typeform: AV, formstack: PR, paperform: PR, fillout: AV, cognito: PR, surveymonkey: AV, tally: AV, zoho: PA, msforms: PA, cvent: PR, eventbrite: AV, bizzabo: PR, whova: NA, swoogo: PR, zapier: AV, make: AV, n8n: AV, processstreet: PR, pandadoc: PR, docusign: AV },
  },
];

export const COMPLETED_PROMPTS = [
  {
    prompt: 'PROMPT 001',
    title: 'Product Vision and Strategic Positioning',
    phase: '01. Product Discovery',
    batch: 'Batch 01',
    deliverable: 'docs/product/01_PRODUCT_VISION.md',
    status: 'Completed' as const,
    approval: 'Approved (Baseline)',
  },
  {
    prompt: 'PROMPT 002',
    title: 'Jotform Functional Benchmark Research',
    phase: '01. Product Discovery',
    batch: 'Batch 01',
    deliverable: 'docs/research/02_JOTFORM_BENCHMARK.md',
    status: 'Completed' as const,
    approval: 'Approved',
  },
  {
    prompt: 'PROMPT 003',
    title: 'Competitor Research and Market Intelligence',
    phase: '01. Product Discovery',
    batch: 'Batch 01',
    deliverable: 'docs/research/03_COMPETITOR_INTELLIGENCE.md',
    status: 'Completed' as const,
    approval: 'Approved',
  },
  {
    prompt: 'PROMPT 004',
    title: 'Competitor Feature Comparison Matrix',
    phase: '01. Product Discovery',
    batch: 'Batch 01',
    deliverable: 'docs/research/04_COMPETITOR_FEATURE_MATRIX.md',
    status: 'Completed' as const,
    approval: 'Pending User Approval',
  },
  {
    prompt: 'PROMPT 005',
    title: 'Product Positioning',
    phase: '01. Product Discovery',
    batch: 'Batch 01',
    deliverable: 'Next in queue',
    status: 'Up Next' as const,
    approval: 'Not Started',
  },
];

export const PRODUCT_PILLARS = [
  {
    number: '01',
    title: 'Event Management',
    phases: 'Phases 10, 14, 15, 16, 25',
    summary: 'Full event lifecycle, multi-tier ticketing, waitlists, custom-domain websites, and offline PWA QR check-in.',
  },
  {
    number: '02',
    title: 'Form Building & Assessments',
    phases: 'Phases 11, 12, 13, 21',
    summary: 'Versioned JSON form builder, conditional logic, calculations, surveys/quizzes, dynamic PDFs, and e-signatures.',
  },
  {
    number: '03',
    title: 'Workflow Automation',
    phases: 'Phase 17',
    summary: 'Visual node-based process orchestration, real-time Event Bus triggers, retries, and human approval gates.',
  },
  {
    number: '04',
    title: 'Governed AI Infrastructure',
    phases: 'Phases 18, 19, 24',
    summary: 'Centralized multi-provider AI gateway with RAG, token metering, guardrails, and 8 specialized assistants.',
  },
  {
    number: '05',
    title: 'Payments & Financial Spine',
    phases: 'Phases 20, 26',
    summary: 'Multi-provider checkout, idempotent webhooks, tax invoicing, double-entry financial ledger, and SaaS billing.',
  },
  {
    number: '06',
    title: 'CRM, Comms & Marketplace',
    phases: 'Phases 22, 23',
    summary: 'Unified Contact/Company CRM with consent tracking, Email/SMS/WhatsApp campaigns, and signed webhooks.',
  },
  {
    number: '07',
    title: 'Analytics & Business Intelligence',
    phases: 'Phase 24',
    summary: 'Cross-domain funnel analytics, custom report builder, scheduled exports, and AI anomaly insights.',
  },
  {
    number: '08',
    title: 'Enterprise Foundation & Ops',
    phases: 'Phases 01–09, 27–33',
    summary: 'PostgreSQL RLS multi-tenancy, SAML/OIDC SSO, custom RBAC, GDPR/DSR compliance, OpenAPI portal, and HA/DR.',
  },
];

export const ROADMAP_HORIZONS = [
  {
    horizon: 'Horizon 1',
    title: 'Enterprise Core & Multi-Tenant Foundation',
    batches: 'Batches 01–04 · Phases 01–09 · Prompts 001–040',
    progress: 10,
    status: 'In Progress (Phase 01)',
    focus: 'Discovery, PRD, System Architecture, Design System, PostgreSQL RLS, SSO/MFA & RBAC.',
  },
  {
    horizon: 'Horizon 2',
    title: 'Core Product Engines — Events, Forms, Surveys & Sites',
    batches: 'Batches 05–08 · Phases 10–16 · Prompts 041–077',
    progress: 0,
    status: 'Planned',
    focus: 'Event Management, Advanced Form Builder, Form Renderer, Quizzes, Ticketing, QR Check-In, Website Builder.',
  },
  {
    horizon: 'Horizon 3',
    title: 'Automation, Centralized AI & Financial Spine',
    batches: 'Batches 08–11 · Phases 17–21 · Prompts 078–109',
    progress: 0,
    status: 'Planned',
    focus: 'Visual Workflow & Approvals, Multi-Provider AI Gateway + 8 Assistants, Payments Ledger, Docs & E-Sign.',
  },
  {
    horizon: 'Horizon 4',
    title: 'CRM, Omnichannel Comms, Analytics, PWAs & Billing',
    batches: 'Batches 11–14 · Phases 22–26 · Prompts 110–134',
    progress: 0,
    status: 'Planned',
    focus: 'Unified CRM, Email/SMS/WhatsApp, Integration Marketplace, BI Analytics, Offline PWAs, SaaS Subscriptions.',
  },
  {
    horizon: 'Horizon 5',
    title: 'Compliance, Ecosystem, Scale & Production Audit',
    batches: 'Batches 14–17 · Phases 27–33 · Prompts 135–168',
    progress: 0,
    status: 'Planned',
    focus: 'Security/DSR, Developer Portal & SDKs, Super Admin, HA/DR, 6-Layer QA Suite, CI/CD & Final Audit.',
  },
];
