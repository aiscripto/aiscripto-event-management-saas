'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  Building2,
  Calendar,
  Layers,
  Loader2,
  Mail,
  Plus,
  Shield,
  Sliders,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';
import { OrganizationSelector } from '@/components/OrganizationSelector';

export function UserWorkspaceView() {
  const { status, user } = useAuth();
  const {
    tenants,
    activeTenant,
    workspaceSummary,
    activePermissions,
    tenantScopeKey,
    loading,
    switching,
    error,
    restoreOrganization,
    refreshTenants,
  } = useTenant();

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading your workspace...
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
          <Building2 className="w-10 h-10 text-blue-600 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-slate-900">Sign in to access your workspace</h1>
          <p className="text-sm text-slate-600 mt-1 mb-4">
            Authenticate to view your organizations, switch workspaces, or accept team invitations.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const isOperational =
    activeTenant && (activeTenant.tenantStatus === 'ACTIVE' || activeTenant.tenantStatus === 'TRIAL');

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Workspace Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="font-bold text-slate-900 tracking-tight shrink-0">
              EventFlow OS
            </Link>
            <div className="w-60 sm:w-72">
              <OrganizationSelector />
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline text-slate-600">{user?.email}</span>
            <Link
              href="/security"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Account Security
            </Link>
          </div>
        </div>
      </header>

      <main key={tenantScopeKey} className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void refreshTenants()}
              className="px-3 py-1 rounded-md bg-white border border-red-200 text-xs font-medium text-red-700"
            >
              Refresh Access
            </button>
          </div>
        )}

        {switching ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-600">
            <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-blue-600" />
            Switching organization context securely...
          </div>
        ) : tenants.length === 0 ? (
          /* First-use Onboarding: User has no organizations yet */
          <section className="bg-white border border-slate-200 rounded-xl p-10 text-center shadow-sm max-w-2xl mx-auto">
            <Building2 className="w-12 h-12 text-blue-600 mx-auto mb-3" />
            <h1 className="text-xl font-semibold text-slate-900">Welcome to EventFlow OS</h1>
            <p className="text-sm text-slate-600 mt-2 mb-6">
              You do not belong to any organization yet. Create your first organization workspace or open an invitation link sent by your administrator.
            </p>
            <Link
              href="/organizations/new"
              className="inline-flex items-center px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Create Your First Organization
            </Link>
          </section>
        ) : !isOperational && activeTenant ? (
          /* Suspended or Archived Organization State */
          <section className="bg-amber-50 border border-amber-200 rounded-xl p-8 max-w-2xl mx-auto space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h1 className="text-lg font-semibold text-amber-900">
                  {activeTenant.organizationName} is {activeTenant.tenantStatus}
                </h1>
                <p className="text-sm text-amber-800 mt-1">
                  Operational workspace features are unavailable while this organization is {activeTenant.tenantStatus.toLowerCase()}.
                  Switch to another organization above or restore access if you are an administrator.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {activeTenant.tenantStatus === 'ARCHIVED' && (
                <button
                  type="button"
                  onClick={() => void restoreOrganization(activeTenant.tenantId)}
                  className="px-4 py-2 rounded-lg bg-amber-900 text-white text-sm font-medium hover:bg-amber-800"
                >
                  Restore Organization
                </button>
              )}
              <Link
                href="/organizations"
                className="px-4 py-2 rounded-lg bg-white border border-amber-300 text-sm font-medium text-amber-900 hover:bg-amber-100/50"
              >
                View All Organizations
              </Link>
            </div>
          </section>
        ) : (
          /* Active Tenant Workspace Dashboard */
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold text-slate-900">
                  {activeTenant?.organizationName}
                </h1>
                <p className="text-sm text-slate-600">
                  Role: <strong>{activeTenant?.roleName}</strong> • Slug:{' '}
                  <span className="font-mono">/{activeTenant?.organizationSlug}</span>
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shrink-0"
              >
                Open Operations Console
              </Link>
            </div>

            {/* Real Tenant-Scoped Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                { label: 'Workspaces', value: workspaceSummary?.metrics.activeWorkspaces ?? 0, icon: <Layers className="w-4 h-4 text-blue-600" /> },
                { label: 'Active Members', value: workspaceSummary?.metrics.activeMembers ?? 0, icon: <Users className="w-4 h-4 text-emerald-600" /> },
                { label: 'Teams', value: workspaceSummary?.metrics.activeTeams ?? 0, icon: <UserCheck className="w-4 h-4 text-indigo-600" /> },
                { label: 'Pending Invites', value: workspaceSummary?.metrics.pendingInvitations ?? 0, icon: <Mail className="w-4 h-4 text-amber-600" /> },
                { label: 'Custom Roles', value: workspaceSummary?.metrics.customRoles ?? 0, icon: <Shield className="w-4 h-4 text-slate-600" /> },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">{stat.label}</span>
                    {stat.icon}
                  </div>
                  <p className="text-2xl font-bold text-slate-900 mt-2">{stat.value}</p>
                </div>
              ))}
            </div>

            {/* Permission-Aware Workspace Navigation */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-4">Organization Modules</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { href: '/events', label: 'Events', desc: 'Create & manage events, venues & drafts', perm: 'events.read', icon: <Calendar className="w-4 h-4" /> },
                  { href: '/organizations', label: 'Organization Profile', desc: 'Details, slug & lifecycle', perm: 'org.read', icon: <Building2 className="w-4 h-4" /> },
                  { href: '/organizations/members', label: 'Members', desc: 'Directory, roles & status', perm: 'members.read', icon: <Users className="w-4 h-4" /> },
                  { href: '/organizations/teams', label: 'Teams', desc: 'Operational crew assignments', perm: 'members.read', icon: <UserCheck className="w-4 h-4" /> },
                  { href: '/organizations/invitations', label: 'Invitations', desc: 'Invite & onboard teammates', perm: 'members.invite', icon: <Mail className="w-4 h-4" /> },
                  { href: '/organizations/roles', label: 'Roles & Permissions', desc: 'RBAC & custom role matrix', perm: 'members.read', icon: <Shield className="w-4 h-4" /> },
                  { href: '/organizations/settings', label: 'Settings', desc: 'Branding, localization & features', perm: 'org.read', icon: <Sliders className="w-4 h-4" /> },
                ]
                  .filter((item) => activePermissions.size === 0 || activePermissions.has(item.perm))
                  .map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="p-4 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50/30 transition flex items-start gap-3"
                    >
                      <div className="p-2 rounded-lg bg-slate-100 text-slate-700">{item.icon}</div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
                      </div>
                    </Link>
                  ))}
              </div>
            </section>

            {/* Tenant-Scoped Recent Audit Activity */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-600" /> Recent Organization Activity
              </h2>
              {!workspaceSummary?.metrics.recentActivity.length ? (
                <p className="text-sm text-slate-500">No recent activity recorded.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {workspaceSummary.metrics.recentActivity.map((act) => (
                    <li key={act.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                          {act.action}
                        </span>
                        <span className="text-xs text-slate-500 ml-2">{act.targetType}</span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {new Date(act.occurredAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
