/**
 * Canonical Tenant Data Ownership Classification Registry (PROMPT 033).
 *
 * Classifies every module in the 14-file Prisma schema (186 tables) into its
 * authoritative ownership tier so repositories, RLS policies, and API guards
 * enforce consistent isolation boundaries.
 */

export type EntityOwnershipTier =
  | 'PLATFORM_OWNED'
  | 'USER_OWNED'
  | 'ORGANIZATION_OWNED'
  | 'GLOBALLY_SHARED'
  | 'ORGANIZATION_CONFIG'
  | 'PUBLIC_CONTROLLED';

export interface ModuleOwnershipClassification {
  readonly module: string;
  readonly schemaFile: string;
  readonly primaryTier: EntityOwnershipTier;
  readonly secondaryTiers?: readonly EntityOwnershipTier[];
  readonly rlsEnforced: boolean;
  readonly publicReadCondition?: string;
  readonly keyEntities: readonly string[];
  readonly ownershipRule: string;
}

export const MODULE_OWNERSHIP_CLASSIFICATIONS: readonly ModuleOwnershipClassification[] =
  Object.freeze([
    {
      module: 'Identity & Authentication',
      schemaFile: '01_identity.prisma',
      primaryTier: 'USER_OWNED',
      secondaryTiers: ['PLATFORM_OWNED'],
      rlsEnforced: false,
      keyEntities: [
        'users',
        'user_credentials',
        'user_profiles',
        'user_security_states',
        'auth_sessions',
        'mfa_devices',
        'mfa_recovery_codes',
        'account_verification_tokens',
        'password_reset_tokens',
        'auth_audit_logs',
      ],
      ownershipRule:
        'Users belong to global identity so one person can belong to multiple organizations; auth_audit_logs uses hybrid RLS (tenant_id NULL for pre-tenant events, tenant-scoped once active).',
    },
    {
      module: 'Tenancy, Organizations & RBAC',
      schemaFile: '02_tenancy_rbac.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['ORGANIZATION_CONFIG', 'GLOBALLY_SHARED'],
      rlsEnforced: true,
      keyEntities: [
        'tenants',
        'organizations',
        'workspaces',
        'org_memberships',
        'workspace_memberships',
        'org_invitations',
        'roles',
        'permissions',
        'role_permissions',
        'org_audit_logs',
      ],
      ownershipRule:
        'Organizations, workspaces, memberships, and org audit logs are strictly tenant-owned under FORCE RLS. System permissions and system roles (tenant_id IS NULL) are globally shared read-only templates.',
    },
    {
      module: 'Events & Venues',
      schemaFile: '03_events.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['PUBLIC_CONTROLLED'],
      rlsEnforced: true,
      publicReadCondition: 'events.status = PUBLISHED AND events.visibility = PUBLIC',
      keyEntities: [
        'events',
        'event_sessions',
        'event_speakers',
        'event_tracks',
        'event_venues',
        'event_collaborators',
        'event_templates',
      ],
      ownershipRule:
        'All events and nested sessions/tracks/venues belong to a single tenant_id and workspace_id. Public event pages expose only published, non-sensitive projection fields.',
    },
    {
      module: 'Forms, Submissions & Files',
      schemaFile: '04_forms_files.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['PUBLIC_CONTROLLED'],
      rlsEnforced: true,
      publicReadCondition: 'forms.status = PUBLISHED for anonymous schema render & submit',
      keyEntities: [
        'forms',
        'form_versions',
        'form_fields',
        'form_logic_rules',
        'form_submissions',
        'form_submission_answers',
        'file_assets',
      ],
      ownershipRule:
        'Forms, versions, submissions, and uploaded file assets are strictly tenant-owned. Public form respondents can only render published form schemas and submit new responses; reading submissions always requires tenant authorization.',
    },
    {
      module: 'Surveys, Polls & Quizzes',
      schemaFile: '05_surveys.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['PUBLIC_CONTROLLED'],
      rlsEnforced: true,
      publicReadCondition: 'Published surveys/polls accept public responses via signed/public slug',
      keyEntities: [
        'surveys',
        'survey_questions',
        'survey_responses',
        'polls',
        'poll_votes',
        'quiz_scoring_rules',
      ],
      ownershipRule:
        'Survey definitions, responses, and quiz analytics are tenant-owned; aggregates are never combined across organizations.',
    },
    {
      module: 'Ticketing, Orders & Registrations',
      schemaFile: '06_ticketing.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['PUBLIC_CONTROLLED'],
      rlsEnforced: true,
      publicReadCondition: 'Public ticket catalog for published events; order lookup requires buyer token or tenant auth',
      keyEntities: [
        'ticket_types',
        'promo_codes',
        'registrations',
        'orders',
        'order_items',
        'issued_tickets',
        'waitlist_entries',
      ],
      ownershipRule:
        'Ticket inventory, pricing rules, orders, and issued QR tickets are scoped to tenant_id + event_id with composite foreign-key integrity.',
    },
    {
      module: 'Attendee Management & Check-In',
      schemaFile: '07_attendees.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      rlsEnforced: true,
      keyEntities: [
        'attendees',
        'attendee_segments',
        'checkin_stations',
        'checkin_scans',
        'badge_templates',
        'session_attendance_logs',
      ],
      ownershipRule:
        'Attendee PII, badges, and check-in scans are strictly tenant-owned; QR validation verifies both ticket signature and active tenant_id.',
    },
    {
      module: 'Event Websites & Domains',
      schemaFile: '08_websites.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['ORGANIZATION_CONFIG', 'PUBLIC_CONTROLLED'],
      rlsEnforced: true,
      publicReadCondition: 'Published event websites resolved via verified custom domain or tenant slug',
      keyEntities: [
        'event_websites',
        'website_pages',
        'website_themes',
        'custom_domains',
      ],
      ownershipRule:
        'Website drafts, themes, and domain verification records are tenant-owned; published HTML/SEO metadata is served publicly only for verified active tenants.',
    },
    {
      module: 'Workflow Automation Engine',
      schemaFile: '09_workflows.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      rlsEnforced: true,
      keyEntities: [
        'workflows',
        'workflow_versions',
        'workflow_nodes',
        'workflow_runs',
        'workflow_step_logs',
        'workflow_approvals',
      ],
      ownershipRule:
        'Workflow graphs, triggers, runs, and approval tasks execute strictly within the owning tenant context; workers revalidate tenant operational status before running.',
    },
    {
      module: 'AI Assistants & Knowledge Base',
      schemaFile: '10_ai.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['PLATFORM_OWNED'],
      rlsEnforced: true,
      keyEntities: [
        'ai_conversations',
        'ai_messages',
        'ai_knowledge_sources',
        'ai_embeddings',
        'ai_usage_ledger',
        'ai_prompt_templates',
      ],
      ownershipRule:
        'Knowledge bases, vector embeddings, conversations, and usage ledgers are strictly tenant-isolated (zero cross-tenant RAG retrieval). Platform model registry entries are platform-owned.',
    },
    {
      module: 'Payments, Invoices & SaaS Billing',
      schemaFile: '11_payments_billing.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['PLATFORM_OWNED', 'GLOBALLY_SHARED'],
      rlsEnforced: true,
      keyEntities: [
        'payment_accounts',
        'payment_transactions',
        'refunds',
        'financial_ledger_entries',
        'tenant_subscriptions',
        'subscription_invoices',
        'saas_plans',
      ],
      ownershipRule:
        'Merchant payment accounts, transactions, refunds, and tenant subscriptions are strictly tenant-owned. SaaS pricing plan catalog (`saas_plans`) is globally shared / platform-managed.',
    },
    {
      module: 'Documents, CRM, Communications & Integrations',
      schemaFile: '12_docs_crm_integ.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['ORGANIZATION_CONFIG'],
      rlsEnforced: true,
      keyEntities: [
        'document_templates',
        'generated_documents',
        'crm_contacts',
        'crm_companies',
        'email_campaigns',
        'notification_logs',
        'integration_connections',
        'webhook_endpoints',
        'api_keys',
      ],
      ownershipRule:
        'CRM contacts, generated documents, communication logs, OAuth credentials, webhooks, and API keys are strictly tenant-owned; credentials are encrypted per tenant.',
    },
    {
      module: 'Analytics, Reporting & Platform Administration',
      schemaFile: '13_analytics_admin_infra.prisma',
      primaryTier: 'ORGANIZATION_OWNED',
      secondaryTiers: ['PLATFORM_OWNED', 'GLOBALLY_SHARED'],
      rlsEnforced: true,
      keyEntities: [
        'analytics_events',
        'custom_reports',
        'scheduled_report_runs',
        'platform_feature_flags',
        'platform_admin_audit_logs',
      ],
      ownershipRule:
        'Analytics events and custom reports are tenant-owned and never aggregated across tenants without explicit platform-admin authorization. Global feature flags and super-admin logs are platform-owned.',
    },
  ]);
