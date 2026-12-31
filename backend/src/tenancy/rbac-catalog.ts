/**
 * Authoritative Organization RBAC Permission & Built-In Role Catalog (PROMPT 038).
 *
 * Strictly scoped to organization-level permissions. Platform-level super-admin
 * capabilities (`isPlatformAdmin`) are evaluated separately and can never be
 * granted through organization roles.
 */

export interface PermissionDefinition {
  readonly key: string;
  readonly domain: string;
  readonly label: string;
  readonly description: string;
  readonly isSensitive: boolean;
  readonly isPiiUnmask: boolean;
}

export const PERMISSION_CATALOG: readonly PermissionDefinition[] = Object.freeze([
  // Organization
  { key: 'org.read', domain: 'organization', label: 'View Organization', description: 'View organization profile, workspaces, and settings.', isSensitive: false, isPiiUnmask: false },
  { key: 'org.manage', domain: 'organization', label: 'Manage Organization', description: 'Update organization profile, settings, workspaces, teams, and lifecycle.', isSensitive: true, isPiiUnmask: false },
  // Members & Roles
  { key: 'members.read', domain: 'members', label: 'View Members', description: 'List organization members, teams, and invitations.', isSensitive: false, isPiiUnmask: false },
  { key: 'members.invite', domain: 'members', label: 'Manage & Invite Members', description: 'Invite, add, suspend, reactivate, and remove organization members.', isSensitive: true, isPiiUnmask: false },
  { key: 'roles.manage', domain: 'roles', label: 'Manage Roles & Permissions', description: 'Create/edit custom roles and assign roles within delegation scope.', isSensitive: true, isPiiUnmask: false },
  // Events
  { key: 'events.read', domain: 'events', label: 'View Events', description: 'View events, schedules, and venues.', isSensitive: false, isPiiUnmask: false },
  { key: 'events.write', domain: 'events', label: 'Create & Edit Events', description: 'Create, update, and archive events.', isSensitive: false, isPiiUnmask: false },
  { key: 'events.publish', domain: 'events', label: 'Publish Events', description: 'Publish events and public event pages.', isSensitive: false, isPiiUnmask: false },
  // Forms & Submissions
  { key: 'forms.read', domain: 'forms', label: 'View Forms & Surveys', description: 'View forms, surveys, and quizzes.', isSensitive: false, isPiiUnmask: false },
  { key: 'forms.write', domain: 'forms', label: 'Create & Edit Forms', description: 'Build, edit, and publish forms and surveys.', isSensitive: false, isPiiUnmask: false },
  { key: 'submissions.read', domain: 'submissions', label: 'View Submissions', description: 'View form and survey submissions (masked PII by default).', isSensitive: false, isPiiUnmask: false },
  { key: 'submissions.unmask_pii', domain: 'submissions', label: 'Unmask Submission PII', description: 'Reveal sensitive personally identifiable submission fields.', isSensitive: true, isPiiUnmask: true },
  { key: 'submissions.export', domain: 'submissions', label: 'Export Submissions', description: 'Export submission and attendee datasets to CSV/files.', isSensitive: true, isPiiUnmask: false },
  // Ticketing & Attendees
  { key: 'tickets.manage', domain: 'ticketing', label: 'Manage Tickets & Pricing', description: 'Configure ticket types, inventory, and promo codes.', isSensitive: false, isPiiUnmask: false },
  { key: 'orders.read', domain: 'orders', label: 'View Orders', description: 'Inspect registration orders and payment status.', isSensitive: false, isPiiUnmask: false },
  { key: 'orders.refund', domain: 'orders', label: 'Issue Refunds', description: 'Process order cancellations and financial refunds.', isSensitive: true, isPiiUnmask: false },
  { key: 'attendees.checkin', domain: 'attendees', label: 'Check-In Attendees', description: 'Scan QR codes and manage on-site attendee check-in.', isSensitive: false, isPiiUnmask: false },
  // Workflows, AI, CRM, Docs, Integrations, Analytics, Billing, Audit
  { key: 'workflows.manage', domain: 'workflows', label: 'Manage Workflows', description: 'Create, publish, and operate automated workflows.', isSensitive: false, isPiiUnmask: false },
  { key: 'ai.use', domain: 'ai', label: 'Use AI Assistants', description: 'Run organization AI planning, form, and analytics assistants.', isSensitive: false, isPiiUnmask: false },
  { key: 'ai.admin', domain: 'ai', label: 'Administer AI & Knowledge Base', description: 'Manage AI guardrails, prompts, and knowledge sources.', isSensitive: true, isPiiUnmask: false },
  { key: 'crm.read', domain: 'crm', label: 'View CRM & Contacts', description: 'View organization contacts, companies, and campaigns.', isSensitive: false, isPiiUnmask: false },
  { key: 'crm.write', domain: 'crm', label: 'Manage CRM & Communications', description: 'Edit contacts and send email/SMS campaigns.', isSensitive: false, isPiiUnmask: false },
  { key: 'docs.manage', domain: 'documents', label: 'Manage Documents & Signatures', description: 'Create templates and send documents for signature.', isSensitive: false, isPiiUnmask: false },
  { key: 'integrations.manage', domain: 'integrations', label: 'Manage Integrations & Webhooks', description: 'Connect OAuth apps, webhooks, and API keys.', isSensitive: true, isPiiUnmask: false },
  { key: 'analytics.read', domain: 'analytics', label: 'View Analytics & Reports', description: 'View dashboards and run organization reports.', isSensitive: false, isPiiUnmask: false },
  { key: 'billing.manage', domain: 'billing', label: 'Manage Billing & Subscriptions', description: 'Manage SaaS subscription plans, invoices, and payment methods.', isSensitive: true, isPiiUnmask: false },
  { key: 'audit.read', domain: 'audit', label: 'View Audit Logs', description: 'Inspect organization security and activity audit logs.', isSensitive: true, isPiiUnmask: false },
]);

export const VALID_PERMISSION_KEYS: ReadonlySet<string> = new Set(
  PERMISSION_CATALOG.map((p) => p.key)
);

export interface BuiltinRoleDefinition {
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly permissions: readonly string[];
}

export const BUILTIN_ROLE_CATALOG: readonly BuiltinRoleDefinition[] = Object.freeze([
  {
    code: 'ORG_OWNER',
    name: 'Organization Owner',
    description: 'Full organization ownership, billing, RBAC, and module administration.',
    permissions: PERMISSION_CATALOG.map((p) => p.key),
  },
  {
    code: 'ORG_ADMIN',
    name: 'Organization Administrator',
    description: 'Manage organization settings, members, teams, custom roles, and operational modules.',
    permissions: PERMISSION_CATALOG.filter((p) => p.key !== 'billing.manage').map((p) => p.key),
  },
  {
    code: 'EVENT_MANAGER',
    name: 'Event Manager',
    description: 'Manage events, forms, ticketing, workflows, and attendee operations.',
    permissions: [
      'org.read',
      'members.read',
      'events.read',
      'events.write',
      'events.publish',
      'forms.read',
      'forms.write',
      'submissions.read',
      'tickets.manage',
      'orders.read',
      'attendees.checkin',
      'workflows.manage',
      'ai.use',
      'analytics.read',
    ],
  },
  {
    code: 'STAFF',
    name: 'Staff',
    description: 'Day-of-event operations, attendee check-in, and read access to events/forms.',
    permissions: ['org.read', 'members.read', 'events.read', 'forms.read', 'attendees.checkin', 'ai.use'],
  },
  {
    code: 'VIEWER',
    name: 'Viewer',
    description: 'Read-only access to permitted organization resources and reports.',
    permissions: ['org.read', 'members.read', 'events.read', 'forms.read', 'analytics.read'],
  },
]);
