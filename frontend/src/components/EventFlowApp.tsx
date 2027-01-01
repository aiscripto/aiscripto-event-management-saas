'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';
import { CompetitorMatrixView } from '@/components/CompetitorMatrixView';
import { CrmPaymentsView } from '@/components/CrmPaymentsView';
import { EventsView } from '@/components/EventsView';
import { FormBuilderView } from '@/components/FormBuilderView';
import { OverviewView } from '@/components/OverviewView';
import { RoadmapView } from '@/components/RoadmapView';
import { SecuritySettingsView } from '@/components/SecuritySettingsView';
import { WorkflowsView } from '@/components/WorkflowsView';
import {
  INITIAL_APPROVALS,
  INITIAL_CRM_CONTACTS,
  INITIAL_EVENTS,
  INITIAL_FORM_FIELDS,
  INITIAL_LEDGER,
  INITIAL_SUBMISSIONS,
  INITIAL_WORKFLOWS,
  WORKSPACES,
} from '@/data/platformData';
import {
  ApprovalRequest,
  CrmContact,
  EventItem,
  FormField,
  FormSubmission,
  LedgerTransaction,
  NavSection,
  WorkflowPipeline,
} from '@/types';

const SECTION_LABELS: Record<NavSection, string> = {
  overview: 'Overview',
  events: 'Events & Ticketing',
  forms: 'Form Studio',
  workflows: 'Workflows',
  crm: 'CRM & Financial Ledger',
  security: 'Security & Active Sessions',
  matrix: 'Competitor Matrix (Prompt 004)',
  roadmap: 'Product Roadmap (Prompts 001–168)',
};

function loadState<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getUserInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AuthenticatedWorkspace({
  initialSection = 'overview',
}: {
  initialSection?: NavSection;
} = {}) {
  const { user, logout } = useAuth();
  const {
    tenants,
    activeTenant,
    workspaces: tenantWorkspaces,
    activeWorkspace: activeTenantWorkspace,
    tenantScopeKey,
    loading: tenantsLoading,
    switching: tenantSwitching,
    error: tenantError,
    switchTenant,
    selectWorkspace,
    createTenant,
  } = useTenant();
  const [activeSection, setActiveSection] = useState<NavSection>(initialSection);
  const [workspaceId, setWorkspaceId] = useState<string>(WORKSPACES[0].id);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [showCreateOrgModal, setShowCreateOrgModal] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgError, setNewOrgError] = useState<string | null>(null);
  const [creatingOrg, setCreatingOrg] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const [events, setEvents] = useState<EventItem[]>(INITIAL_EVENTS);
  const [formFields, setFormFields] = useState<FormField[]>(INITIAL_FORM_FIELDS);
  const [submissions, setSubmissions] = useState<FormSubmission[]>(INITIAL_SUBMISSIONS);
  const [workflows, setWorkflows] = useState<WorkflowPipeline[]>(INITIAL_WORKFLOWS);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>(INITIAL_APPROVALS);
  const [contacts, setContacts] = useState<CrmContact[]>(INITIAL_CRM_CONTACTS);
  const [ledger, setLedger] = useState<LedgerTransaction[]>(INITIAL_LEDGER);

  useEffect(() => {
    setEvents(loadState('ef_events_v1', INITIAL_EVENTS));
    setFormFields(loadState('ef_form_fields_v1', INITIAL_FORM_FIELDS));
    setSubmissions(loadState('ef_submissions_v1', INITIAL_SUBMISSIONS));
    setWorkflows(loadState('ef_workflows_v1', INITIAL_WORKFLOWS));
    setApprovals(loadState('ef_approvals_v1', INITIAL_APPROVALS));
    setContacts(loadState('ef_contacts_v1', INITIAL_CRM_CONTACTS));
    setLedger(loadState('ef_ledger_v1', INITIAL_LEDGER));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem('ef_events_v1', JSON.stringify(events));
      window.localStorage.setItem('ef_form_fields_v1', JSON.stringify(formFields));
      window.localStorage.setItem('ef_submissions_v1', JSON.stringify(submissions));
      window.localStorage.setItem('ef_workflows_v1', JSON.stringify(workflows));
      window.localStorage.setItem('ef_approvals_v1', JSON.stringify(approvals));
      window.localStorage.setItem('ef_contacts_v1', JSON.stringify(contacts));
      window.localStorage.setItem('ef_ledger_v1', JSON.stringify(ledger));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [hydrated, events, formFields, submissions, workflows, approvals, contacts, ledger]);

  const activeWorkspace = WORKSPACES.find((w) => w.id === workspaceId) ?? WORKSPACES[0];

  const workspaceEvents = events.filter((e) => e.workspaceId === workspaceId);
  const workspaceWorkflows = workflows.filter((w) => w.workspaceId === workspaceId);
  const workspaceApprovals = approvals.filter((a) => a.workspaceId === workspaceId);
  const workspaceContacts = contacts.filter((c) => c.workspaceId === workspaceId);
  const workspaceLedger = ledger.filter((l) => l.workspaceId === workspaceId);

  const handleCreateEvent = (newEvent: EventItem) => {
    setEvents((prev) => [newEvent, ...prev]);
  };

  const handleToggleCheckIn = (eventId: string, attendeeId: string) => {
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        return {
          ...evt,
          attendees: evt.attendees.map((att) =>
            att.id === attendeeId
              ? {
                  ...att,
                  checkedIn: !att.checkedIn,
                  checkedInAt: !att.checkedIn ? nowTime : undefined,
                }
              : att
          ),
        };
      })
    );
  };

  const handleAddSubmission = (submission: FormSubmission) => {
    setSubmissions((prev) => [submission, ...prev]);
    const newContact: CrmContact = {
      id: `CRM-${Date.now().toString().slice(-4)}`,
      workspaceId,
      name: submission.respondentName,
      email: submission.respondentEmail,
      company: 'Direct Registration',
      role: 'Registrant',
      segment: submission.calculatedFee >= 1000 ? 'VIP Attendee' : 'Enterprise Buyer',
      eventsAttended: 1,
      lifetimeSpend: submission.calculatedFee,
      consentEmail: true,
      consentSms: false,
      lastActivity: `Form ${submission.id} submitted`,
    };
    setContacts((prev) => [newContact, ...prev]);

    const newTxn: LedgerTransaction = {
      id: `TXN-${Date.now().toString().slice(-5)}`,
      workspaceId,
      date: submission.submittedAt.slice(0, 10),
      description: `${submission.attendanceType} (Form ${submission.id})`,
      contactName: submission.respondentName,
      channel: 'Card',
      grossAmount: submission.calculatedFee,
      platformFee: 0,
      netAmount: Number((submission.calculatedFee * 0.971).toFixed(2)),
      status: 'Settled',
    };
    setLedger((prev) => [newTxn, ...prev]);
  };

  const handleToggleWorkflow = (id: string) => {
    setWorkflows((prev) =>
      prev.map((wf) => (wf.id === id ? { ...wf, active: !wf.active } : wf))
    );
  };

  const handleSimulateRun = (id: string) => {
    setWorkflows((prev) =>
      prev.map((wf) =>
        wf.id === id ? { ...wf, runsLast30d: wf.runsLast30d + 1, lastRun: 'Just now' } : wf
      )
    );
  };

  const handleApprovalAction = (id: string, status: 'Approved' | 'Changes Requested') => {
    setApprovals((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
  };

  const navigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined' && window.location.pathname === '/') {
      const url = new URL(window.location.href);
      if (section === 'overview') url.searchParams.delete('section');
      else url.searchParams.set('section', section);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const searchParams = useSearchParams();

  useEffect(() => {
    const s = searchParams.get('section') as NavSection | null;
    if (s && s in SECTION_LABELS) {
      setActiveSection(s);
    } else if (!s) {
      setActiveSection(initialSection);
    }
  }, [searchParams, initialSection]);

  return (
    <div>
      {tenantError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{tenantError}</span>
        </div>
      )}

      {tenantSwitching ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-600">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <p className="text-sm font-medium">Switching organization workspace...</p>
        </div>
      ) : activeTenant &&
      activeTenant.tenantStatus !== 'ACTIVE' &&
      activeTenant.tenantStatus !== 'TRIAL' &&
      activeSection !== 'security' ? (
        <div className="bg-white border border-amber-200 rounded-xl p-8 text-center max-w-lg mx-auto mt-8">
          <AlertCircle className="w-8 h-8 text-amber-600 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">Organization Unavailable</h2>
          <p className="mt-2 text-sm text-slate-600">
            <span className="font-semibold text-slate-900">{activeTenant.organizationName}</span>{' '}
            is currently in <span className="font-mono">{activeTenant.tenantStatus}</span> status.
            Switch to another authorized organization or contact platform support.
          </p>
        </div>
      ) : (
        <div key={tenantScopeKey}>
          {activeSection === 'overview' && (
            <OverviewView
              workspace={activeWorkspace}
              events={workspaceEvents}
              submissions={submissions}
              workflows={workspaceWorkflows}
              approvals={workspaceApprovals}
              contacts={workspaceContacts}
              ledger={workspaceLedger}
              onNavigate={navigate}
              onApprovalAction={handleApprovalAction}
            />
          )}

          {activeSection === 'events' && (
            <EventsView
              events={workspaceEvents}
              workspaceId={workspaceId}
              onCreateEvent={handleCreateEvent}
              onToggleCheckIn={handleToggleCheckIn}
              showCreateModal={showCreateEventModal}
              onCloseCreateModal={() => setShowCreateEventModal(false)}
              onOpenCreateModal={() => setShowCreateEventModal(true)}
            />
          )}

          {activeSection === 'forms' && (
            <FormBuilderView
              fields={formFields}
              submissions={submissions}
              onUpdateFields={setFormFields}
              onAddSubmission={handleAddSubmission}
            />
          )}

          {activeSection === 'workflows' && (
            <WorkflowsView
              workflows={workspaceWorkflows}
              approvals={workspaceApprovals}
              onToggleWorkflow={handleToggleWorkflow}
              onSimulateRun={handleSimulateRun}
              onApprovalAction={handleApprovalAction}
            />
          )}

          {activeSection === 'crm' && (
            <CrmPaymentsView contacts={workspaceContacts} ledger={workspaceLedger} />
          )}

          {activeSection === 'security' && <SecuritySettingsView />}

          {activeSection === 'matrix' && <CompetitorMatrixView />}

          {activeSection === 'roadmap' && <RoadmapView />}
        </div>
      )}

      {showCreateOrgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40">
          <div className="bg-white border border-slate-200 rounded-xl shadow-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Create Organization</h2>
              <button
                type="button"
                onClick={() => setShowCreateOrgModal(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Provision an isolated tenant environment with its own default workspace and owner membership.
            </p>
            {newOrgError && (
              <div
                role="alert"
                className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
              >
                {newOrgError}
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newOrgName.trim() || creatingOrg) return;
                setCreatingOrg(true);
                setNewOrgError(null);
                const result = await createTenant({ name: newOrgName.trim() });
                setCreatingOrg(false);
                if (result.ok) {
                  setNewOrgName('');
                  setShowCreateOrgModal(false);
                } else {
                  setNewOrgError(result.error ?? 'Unable to create organization.');
                }
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="new-org-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Organization name
                </label>
                <input
                  id="new-org-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="Acme Global Events"
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateOrgModal(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingOrg || newOrgName.trim().length < 2}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {creatingOrg && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Create organization</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
