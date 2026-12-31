'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Building2,
  Calendar,
  FileSpreadsheet,
  GitBranch,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Map,
  MapPin,
  Menu,
  Mic,
  Plus,
  Settings,
  Shield,
  Table2,
  UserCheck,
  Users,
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
  };

  const platformNav: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'events', label: 'Events & Ticketing', icon: <Calendar className="w-4 h-4" /> },
    { id: 'forms', label: 'Form Studio', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'workflows', label: 'Workflows', icon: <GitBranch className="w-4 h-4" /> },
    { id: 'crm', label: 'CRM & Ledger', icon: <Users className="w-4 h-4" /> },
    { id: 'security', label: 'Security & Sessions', icon: <Shield className="w-4 h-4" /> },
  ];

  const discoveryNav: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'matrix', label: 'Competitor Matrix', icon: <Table2 className="w-4 h-4" /> },
    { id: 'roadmap', label: 'Roadmap & Vision', icon: <Map className="w-4 h-4" /> },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          onClick={() => navigate('overview')}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          EventFlow OS
        </button>
        <button
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 border-b border-slate-100 space-y-3">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="tenant-org-select" className="text-xs font-medium text-slate-500">
              Organization
            </label>
            <button
              type="button"
              onClick={() => {
                setNewOrgError(null);
                setShowCreateOrgModal(true);
              }}
              className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              + New
            </button>
          </div>

          {tenantsLoading ? (
            <div className="flex items-center gap-2 px-2.5 py-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-md">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              <span>Loading organizations...</span>
            </div>
          ) : tenants.length > 0 ? (
            <select
              id="tenant-org-select"
              value={activeTenant?.tenantId ?? ''}
              disabled={tenantSwitching}
              onChange={(e) => void switchTenant(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
            >
              {tenants.map((t) => (
                <option key={t.tenantId} value={t.tenantId}>
                  {t.organizationName} ({t.roleCode})
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={() => setShowCreateOrgModal(true)}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Create Organization</span>
            </button>
          )}
        </div>

        {tenantWorkspaces.length > 0 ? (
          <div>
            <label htmlFor="workspace-select" className="block text-xs font-medium text-slate-500 mb-1">
              Workspace
            </label>
            <select
              id="workspace-select"
              value={activeTenantWorkspace?.id ?? ''}
              onChange={(e) => selectWorkspace(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
            >
              {tenantWorkspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label htmlFor="workspace-select" className="block text-xs font-medium text-slate-500 mb-1.5">
              Demo Workspace
            </label>
            <select
              id="workspace-select"
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
            >
              {WORKSPACES.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Event Management</p>
          <div className="space-y-0.5">
            {[
              { href: '/events', label: 'Events', icon: <Calendar className="w-4 h-4" /> },
              { href: '/speakers', label: 'Speakers', icon: <Mic className="w-4 h-4" /> },
              { href: '/venues', label: 'Venues & Rooms', icon: <MapPin className="w-4 h-4" /> },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>

        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Organization & Workspace</p>
          <div className="space-y-0.5">
            {[
              { href: '/workspace', label: 'Workspace Hub', icon: <LayoutDashboard className="w-4 h-4" /> },
              { href: '/organizations', label: 'Organizations', icon: <Building2 className="w-4 h-4" /> },
              { href: '/organizations/members', label: 'Members', icon: <Users className="w-4 h-4" /> },
              { href: '/organizations/teams', label: 'Teams', icon: <UserCheck className="w-4 h-4" /> },
              { href: '/organizations/invitations', label: 'Invitations', icon: <Mail className="w-4 h-4" /> },
              { href: '/organizations/roles', label: 'Roles & Permissions', icon: <KeyRound className="w-4 h-4" /> },
              { href: '/organizations/settings', label: 'Org Settings', icon: <Settings className="w-4 h-4" /> },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>

        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Platform Workspace</p>
          <div className="space-y-0.5">
            {platformNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Phase 01 Deliverables</p>
          <div className="space-y-0.5">
            {discoveryNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="p-4 border-t border-slate-200 flex items-center gap-3 shrink-0">
        <div
          aria-hidden="true"
          className="w-8 h-8 rounded-full bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center text-xs font-semibold shrink-0"
        >
          {getUserInitials(user?.profile.fullName ?? '', user?.email ?? '')}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {user?.profile.fullName || user?.email || 'Authenticated User'}
          </p>
          <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          aria-label="Sign out"
          title="Sign out"
          className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 truncate hidden sm:inline">{activeWorkspace.name}</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {SECTION_LABELS[activeSection]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => {
                setActiveSection('events');
                setShowCreateEventModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Event</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto">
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
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-8 py-3 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span>
            EventFlow OS · {activeTenant?.organizationName || activeWorkspace.name} (PostgreSQL RLS Isolated)
          </span>
          <div className="flex items-center gap-4">
            <Link href="/workspace" className="hover:text-slate-900">
              Workspace
            </Link>
            <Link href="/events" className="hover:text-slate-900">
              Events
            </Link>
            <Link href="/organizations/settings" className="hover:text-slate-900">
              Settings
            </Link>
            <Link href="/security" className="hover:text-slate-900">
              Security
            </Link>
          </div>
        </footer>
      </div>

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
