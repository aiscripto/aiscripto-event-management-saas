export type NavSection =
  | 'overview'
  | 'events'
  | 'forms'
  | 'workflows'
  | 'crm'
  | 'security'
  | 'matrix'
  | 'roadmap';

export interface WorkspaceTenant {
  id: string;
  name: string;
  segment: string;
  domain: string;
  plan: string;
  rlsRegion: string;
}

export interface TicketTier {
  id: string;
  name: string;
  price: number;
  sold: number;
  capacity: number;
}

export interface AttendeeRecord {
  id: string;
  name: string;
  email: string;
  company: string;
  tier: string;
  qrCode: string;
  checkedIn: boolean;
  checkedInAt?: string;
  waiverSigned: boolean;
}

export interface EventItem {
  id: string;
  workspaceId: string;
  title: string;
  dateRange: string;
  location: string;
  customDomain: string;
  status: 'Published' | 'Draft' | 'Sold Out';
  coverImage?: string;
  tiers: TicketTier[];
  attendees: AttendeeRecord[];
}

export type FieldType = 'text' | 'email' | 'select' | 'number' | 'checkbox' | 'textarea';

export interface FormField {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
  conditionalOn?: {
    fieldId: string;
    equalsValue: string;
  };
}

export interface FormSubmission {
  id: string;
  submittedAt: string;
  respondentName: string;
  respondentEmail: string;
  attendanceType: string;
  dietaryNotes: string;
  status: 'Approved' | 'Pending Review' | 'Synced to CRM';
  calculatedFee: number;
}

export interface WorkflowStep {
  id: string;
  kind: 'Trigger' | 'Condition' | 'Action' | 'Approval';
  domain: 'Events' | 'Forms' | 'Payments' | 'Documents' | 'CRM' | 'Comms';
  title: string;
  detail: string;
}

export interface WorkflowPipeline {
  id: string;
  workspaceId: string;
  name: string;
  active: boolean;
  runsLast30d: number;
  successRate: number;
  lastRun: string;
  steps: WorkflowStep[];
}

export interface ApprovalRequest {
  id: string;
  workspaceId: string;
  title: string;
  requester: string;
  workflowName: string;
  amount: string;
  submittedAt: string;
  status: 'Pending' | 'Approved' | 'Changes Requested';
}

export interface CrmContact {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  company: string;
  role: string;
  segment: 'Enterprise Buyer' | 'VIP Attendee' | 'Speaker' | 'Sponsor' | 'Agency Partner';
  eventsAttended: number;
  lifetimeSpend: number;
  consentEmail: boolean;
  consentSms: boolean;
  lastActivity: string;
}

export interface LedgerTransaction {
  id: string;
  workspaceId: string;
  date: string;
  description: string;
  contactName: string;
  channel: 'Card' | 'ACH' | 'Invoice';
  grossAmount: number;
  platformFee: number;
  netAmount: number;
  status: 'Settled' | 'Pending' | 'Refunded';
}

export type MatrixStatus =
  | 'AVAILABLE'
  | 'PLAN RESTRICTED'
  | 'ENTERPRISE ONLY'
  | 'PARTIALLY AVAILABLE'
  | 'NOT AVAILABLE'
  | 'UNVERIFIED';

export interface CompetitorMeta {
  id: string;
  name: string;
  group: 'Benchmark' | 'Form / Survey' | 'Event Mgmt' | 'Workflow' | 'Docs & Sign';
  nativeCount: number;
  takeaway: string;
}

export interface MatrixCategoryRow {
  id: string;
  name: string;
  scope: string;
  cells: Record<string, MatrixStatus>;
}
