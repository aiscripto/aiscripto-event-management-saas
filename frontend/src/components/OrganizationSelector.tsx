'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Building2, Check, ChevronDown, LayoutGrid, Loader2, Plus, Search } from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

function getOrgInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'OR';
}

export function OrganizationSelector({ onSwitched }: { onSwitched?: () => void }) {
  const { tenants, activeTenant, switching, switchTenant } = useTenant();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const filteredTenants = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t) =>
        t.organizationName.toLowerCase().includes(q) ||
        t.organizationSlug.toLowerCase().includes(q) ||
        t.roleName.toLowerCase().includes(q)
    );
  }, [tenants, query]);

  const handleSelect = async (tenantId: string) => {
    setOpen(false);
    setQuery('');
    if (tenantId === activeTenant?.tenantId) return;
    const ok = await switchTenant(tenantId);
    if (ok) onSwitched?.();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={switching}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-left transition focus:outline-none focus:ring-2 focus:ring-blue-600/30"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-blue-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {activeTenant ? getOrgInitials(activeTenant.organizationName) : <Building2 className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {activeTenant ? activeTenant.organizationName : 'Select Organization'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {activeTenant ? `${activeTenant.roleName} • ${activeTenant.tenantStatus}` : 'No active organization'}
            </div>
          </div>
        </div>
        {switching ? (
          <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden min-w-[260px]"
        >
          {tenants.length > 3 && (
            <div className="p-2 border-b border-slate-100">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter organizations..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-slate-200 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filteredTenants.length === 0 ? (
              <p className="text-xs text-slate-500 p-3 text-center">No matching organizations.</p>
            ) : (
              filteredTenants.map((org) => {
                const isSelected = activeTenant?.tenantId === org.tenantId;
                const isOperational = org.tenantStatus === 'ACTIVE' || org.tenantStatus === 'TRIAL';
                return (
                  <button
                    key={org.tenantId}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => void handleSelect(org.tenantId)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition ${
                      isSelected ? 'bg-blue-50 text-blue-800' : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{org.organizationName}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {org.roleName}
                        {!isOperational ? ` • ${org.tenantStatus}` : ''}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-100 p-1.5 bg-slate-50/70 space-y-0.5">
            <Link
              href="/workspace"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 hover:bg-white"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-slate-500" /> Workspace Hub
            </Link>
            <Link
              href="/organizations/new"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-600 hover:bg-white"
            >
              <Plus className="w-3.5 h-3.5" /> Create Organization
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
