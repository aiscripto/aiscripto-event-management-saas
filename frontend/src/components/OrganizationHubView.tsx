'use client';

import React, { useEffect, useState } from 'react';
import { Building2, KeyRound, Mail, Settings, UserCheck, Users } from 'lucide-react';
import { OrganizationProfileView } from '@/components/OrganizationProfileView';
import { OrganizationMembersView } from '@/components/OrganizationMembersView';
import { OrganizationTeamsView } from '@/components/OrganizationTeamsView';
import { OrganizationInvitationsView } from '@/components/OrganizationInvitationsView';
import { OrganizationRolesView } from '@/components/OrganizationRolesView';
import { OrganizationSettingsView } from '@/components/OrganizationSettingsView';

export type OrganizationTabKey =
  | 'profile'
  | 'members'
  | 'teams'
  | 'invitations'
  | 'roles'
  | 'settings';

const ORG_TABS: ReadonlyArray<{
  readonly key: OrganizationTabKey;
  readonly step: number;
  readonly label: string;
  readonly icon: React.ReactNode;
}> = [
  { key: 'profile', step: 1, label: 'Profile', icon: <Building2 className="w-4 h-4" /> },
  { key: 'members', step: 2, label: 'Members', icon: <Users className="w-4 h-4" /> },
  { key: 'teams', step: 3, label: 'Teams', icon: <UserCheck className="w-4 h-4" /> },
  { key: 'invitations', step: 4, label: 'Invitations', icon: <Mail className="w-4 h-4" /> },
  { key: 'roles', step: 5, label: 'Roles & Permissions', icon: <KeyRound className="w-4 h-4" /> },
  { key: 'settings', step: 6, label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

export function OrganizationHubView({
  initialTab = 'profile',
}: {
  readonly initialTab?: OrganizationTabKey;
}) {
  const [activeTab, setActiveTab] = useState<OrganizationTabKey>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('tab');
    if (
      param === 'profile' ||
      param === 'members' ||
      param === 'teams' ||
      param === 'invitations' ||
      param === 'roles' ||
      param === 'settings'
    ) {
      setActiveTab(param);
    }
  }, []);

  function handleSelectTab(tab: OrganizationTabKey) {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.pathname === '/organizations') {
        if (tab === 'profile') url.searchParams.delete('tab');
        else url.searchParams.set('tab', tab);
        window.history.replaceState({}, '', url.toString());
      }
    }
  }

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Organization management sections"
        className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 pb-0"
      >
        {ORG_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectTab(tab.key)}
              className={`group inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap rounded-t-xl border transition-colors cursor-pointer -mb-px ${
                isActive
                  ? 'bg-white text-slate-900 border-slate-200 border-b-white shadow-sm'
                  : 'bg-transparent text-slate-600 border-transparent hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 text-slate-600 group-hover:bg-slate-300'
                }`}
              >
                {tab.step}
              </span>
              <span className={isActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {activeTab === 'profile' && <OrganizationProfileView />}
        {activeTab === 'members' && <OrganizationMembersView />}
        {activeTab === 'teams' && <OrganizationTeamsView />}
        {activeTab === 'invitations' && <OrganizationInvitationsView />}
        {activeTab === 'roles' && <OrganizationRolesView />}
        {activeTab === 'settings' && <OrganizationSettingsView />}
      </div>
    </div>
  );
}
