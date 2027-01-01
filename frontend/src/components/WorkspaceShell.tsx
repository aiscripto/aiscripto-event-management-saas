'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  Calendar,
  FileSpreadsheet,
  GitBranch,
  KeyRound,
  LayoutDashboard,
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
import { OrganizationSelector } from '@/components/OrganizationSelector';

const SHELL_ROUTE_PREFIXES = [
  '/events',
  '/forms',
  '/speakers',
  '/venues',
  '/workspace',
  '/organizations',
  '/security',
] as const;

function shouldUseShell(pathname: string): boolean {
  if (pathname === '/') return true;
  return SHELL_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function resolvePageTitle(pathname: string): string {
  if (pathname === '/') return 'Operations Overview';
  if (pathname === '/events') return 'Events';
  if (pathname === '/events/new') return 'Create Event';
  if (pathname.endsWith('/publishing')) return 'Event Lifecycle & Publishing';
  if (pathname.endsWith('/schedule')) return 'Event Schedule & Sessions';
  if (pathname.endsWith('/agenda')) return 'Tracks, Speakers & Agenda';
  if (pathname.endsWith('/registration')) return 'Registration Configuration';
  if (pathname.endsWith('/capacity')) return 'Capacity, Availability & Waitlists';
  if (pathname.endsWith('/public-page')) return 'Public Page Builder & Theme';
  if (pathname.startsWith('/events/')) return 'Event Overview';
  if (pathname === '/forms') return 'Form Studio';
  if (pathname.startsWith('/forms/') && pathname.endsWith('/builder')) return 'Visual Form Builder';
  if (pathname.startsWith('/forms/')) return 'Form Details';
  if (pathname.startsWith('/speakers')) return 'Speakers Directory';
  if (pathname.startsWith('/venues')) return 'Venues & Rooms';
  if (pathname === '/workspace') return 'Workspace Hub';
  if (pathname === '/organizations') return 'Organization Profile';
  if (pathname === '/organizations/new') return 'Create Organization';
  if (pathname.startsWith('/organizations/members')) return 'Members';
  if (pathname.startsWith('/organizations/teams')) return 'Teams';
  if (pathname.startsWith('/organizations/invitations')) return 'Invitations';
  if (pathname.startsWith('/organizations/roles')) return 'Roles & Permissions';
  if (pathname.startsWith('/organizations/settings')) return 'Organization Settings';
  if (pathname.startsWith('/security')) return 'Security & Active Sessions';
  return 'Platform Workspace';
}

function getUserInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';
  const { status, user, logout } = useAuth();
  const { activeTenant, activePermissions } = useTenant();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!shouldUseShell(pathname) || status !== 'authenticated') {
    return <>{children}</>;
  }

  const pageTitle = resolvePageTitle(pathname);
  const canCreateEvent = activePermissions.size === 0 || activePermissions.has('events.write');

  const eventNav = [
    { href: '/events', label: 'Events', icon: <Calendar className="w-4 h-4" /> },
    { href: '/speakers', label: 'Speakers', icon: <Mic className="w-4 h-4" /> },
    { href: '/venues', label: 'Venues & Rooms', icon: <MapPin className="w-4 h-4" /> },
  ];

  const orgNav = [
    { href: '/organizations', label: 'Organizations', icon: <Building2 className="w-4 h-4" /> },
  ];

  const platformNav = [
    { href: '/', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" />, exact: true },
    { href: '/workspace', label: 'Workspace Hub', icon: <LayoutDashboard className="w-4 h-4" /> },
    { href: '/forms', label: 'Form Studio', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { href: '/?section=workflows', label: 'Workflows', icon: <GitBranch className="w-4 h-4" />, exact: true },
    { href: '/?section=crm', label: 'CRM & Ledger', icon: <Users className="w-4 h-4" />, exact: true },
    { href: '/security', label: 'Security & Sessions', icon: <Shield className="w-4 h-4" /> },
  ];

  const deliverablesNav = [
    { href: '/?section=matrix', label: 'Competitor Matrix', icon: <Table2 className="w-4 h-4" />, exact: true },
    { href: '/?section=roadmap', label: 'Roadmap & Vision', icon: <Map className="w-4 h-4" />, exact: true },
  ];

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <Link href="/" className="font-bold text-slate-900 tracking-tight text-base">
          EventFlow OS
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-3.5 py-3 border-b border-slate-200">
        <OrganizationSelector />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Event Management</p>
          <div className="space-y-0.5">
            {eventNav.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Organization</p>
          <div className="space-y-0.5">
            {orgNav.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Platform Workspace</p>
          <div className="space-y-0.5">
            {platformNav.map((item) => {
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Phase 01 Deliverables</p>
          <div className="space-y-0.5">
            {deliverablesNav.map((item) => {
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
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
        {/* Unified Platform Workspace Header (matches EventFlowApp.tsx) */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 truncate hidden sm:inline">
                {activeTenant?.organizationName || 'AIScripto Workspace'}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">{pageTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canCreateEvent && (
              <Link
                href="/events/new"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Event</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 w-full">{children}</main>

        {/* Unified Platform Workspace Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-8 py-3 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span>
            EventFlow OS · {activeTenant?.organizationName || 'Enterprise SaaS'} (PostgreSQL RLS Isolated)
          </span>
          <div className="flex items-center gap-4">
            <Link href="/workspace" className="hover:text-slate-900">
              Workspace
            </Link>
            <Link href="/events" className="hover:text-slate-900">
              Events
            </Link>
            <Link href="/organizations?tab=settings" className="hover:text-slate-900">
              Settings
            </Link>
            <Link href="/security" className="hover:text-slate-900">
              Security
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
