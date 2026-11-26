'use client';

import React from 'react';
import { MAIN_NAV_ITEMS, ADMIN_NAV_ITEMS } from '@/lib/navigation';
import { filterNavByPermissions } from '@/lib/authNavigation';
import { useAuth } from '@/context/AuthContext';
import { SidebarNavItem } from './SidebarNavItem';

interface SidebarNavigationProps {
  isCollapsed: boolean;
  onNavigate?: () => void;
}

export function SidebarNavigation({ isCollapsed, onNavigate }: SidebarNavigationProps) {
  const { user, effectiveGrants } = useAuth();

  const mainItems = filterNavByPermissions(MAIN_NAV_ITEMS, effectiveGrants, user?.primaryRole);
  const adminItems = filterNavByPermissions(ADMIN_NAV_ITEMS, effectiveGrants, user?.primaryRole);

  const adminSectionTitle =
    user?.primaryRole === 'SUPER_ADMIN'
      ? 'Super Admin'
      : user?.primaryRole === 'HR'
      ? 'HR Management'
      : user?.primaryRole === 'FINANCE'
      ? 'Finance & Accounts'
      : user?.primaryRole === 'SALES_MANAGER'
      ? 'Sales Management'
      : 'Management';

  const isSuperAdmin = user?.primaryRole === 'SUPER_ADMIN';

  return (
    <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto custom-scrollbar">
      {/* Main Workspace Section */}
      <div>
        {!isCollapsed && (
          <div className="px-3 mb-2 flex items-center justify-between">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Main Workspace
            </h2>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-navy-800 text-slate-400 font-mono">
              {mainItems.length}
            </span>
          </div>
        )}
        <ul className="space-y-1">
          {mainItems.map((item) => (
            <SidebarNavItem
              key={item.id}
              item={item}
              isCollapsed={isCollapsed}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      </div>

      {/* Role Administration / Super Admin Section (Rendered when role has access) */}
      {adminItems.length > 0 && (
        <div className="pt-4 border-t border-navy-800">
          {!isCollapsed && (
            <div className="px-3 mb-2 flex items-center justify-between">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                {adminSectionTitle}
              </h2>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800/50 font-mono">
                {adminItems.length}
              </span>
            </div>
          )}
          <ul className="space-y-1">
            {adminItems.map((item) => (
              <SidebarNavItem
                key={item.id}
                item={item}
                isCollapsed={isCollapsed}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        </div>
      )}
    </nav>
  );
}
