'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { MAIN_NAV_ITEMS, ADMIN_NAV_ITEMS } from '@/lib/navigation';
import { filterNavByPermissions } from '@/lib/authNavigation';
import { useAuth } from '@/context/AuthContext';
import { SidebarNavItem } from './SidebarNavItem';

interface SidebarNavigationProps {
  isCollapsed: boolean;
  onNavigate?: () => void;
}

interface NavGroupDef {
  key: string;
  title: string;
  ids: string[];
}

const SIDEBAR_GROUPS: NavGroupDef[] = [
  {
    key: 'workspace',
    title: 'WORKSPACE',
    ids: ['dashboard', 'calendar', 'chat'],
  },
  {
    key: 'sales',
    title: 'SALES',
    ids: ['data-collection', 'leads', 'deals'],
  },
  {
    key: 'delivery',
    title: 'CLIENTS & DELIVERY',
    ids: ['clients', 'projects', 'tasks'],
  },
  {
    key: 'people',
    title: 'TEAM & PEOPLE',
    ids: ['team', 'requests', 'inquiries', 'admin-employees', 'admin-attendance', 'admin-requests', 'admin-resumes', 'admin-documents', 'admin-payroll'],
  },
  {
    key: 'personal',
    title: 'PERSONAL',
    ids: ['my-salary'],
  },
  {
    key: 'finance',
    title: 'FINANCE',
    ids: ['admin-finance', 'admin-quotations', 'admin-invoices'],
  },
  {
    key: 'analytics',
    title: 'ANALYTICS',
    ids: ['reports'],
  },
  {
    key: 'administration',
    title: 'ADMINISTRATION',
    ids: ['admin-overview', 'admin-accounts', 'admin-permissions', 'admin-settings', 'admin-audit'],
  },
];

export function SidebarNavigation({ isCollapsed, onNavigate }: SidebarNavigationProps) {
  const { user, effectiveGrants } = useAuth();
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const groupedSections = useMemo(() => {
    const mainItems = filterNavByPermissions(MAIN_NAV_ITEMS, effectiveGrants, user?.primaryRole);
    const adminItems = filterNavByPermissions(ADMIN_NAV_ITEMS, effectiveGrants, user?.primaryRole);
    const allAllowed = [...mainItems, ...adminItems];
    const byId = new Map(allAllowed.map((item) => [item.id, item]));
    const placedIds = new Set<string>();

    const sections = SIDEBAR_GROUPS.map((grp) => {
      const items = grp.ids
        .map((id) => {
          const found = byId.get(id);
          if (found) placedIds.add(id);
          return found;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
      return { key: grp.key, title: grp.title, items };
    }).filter((s) => s.items.length > 0);

    // Preserve any uncategorized permitted items safely
    const remaining = allAllowed.filter((item) => !placedIds.has(item.id));
    if (remaining.length > 0) {
      sections.push({ key: 'other', title: 'MORE', items: remaining });
    }
    return sections;
  }, [effectiveGrants, user?.primaryRole]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <nav className="flex-1 px-2.5 py-3 space-y-2.5 overflow-y-auto custom-scrollbar">
      {groupedSections.map((section) => {
        const isGroupCollapsed = Boolean(collapsedGroups[section.key]);
        return (
          <div
            key={section.key}
            className={
              isCollapsed
                ? 'py-1'
                : 'rounded-2xl bg-white/60 dark:bg-[#162032]/70 border border-[#E6E9F5]/80 dark:border-[#334155]/80 p-2 space-y-1'
            }
          >
            {!isCollapsed && (
              <button
                type="button"
                onClick={() => toggleGroup(section.key)}
                className="w-full px-2 py-1 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-[#64718A] hover:text-[#202844] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] cursor-pointer"
              >
                <span>{section.title}</span>
                {isGroupCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[#7C879B]" />
                )}
              </button>
            )}

            {(!isGroupCollapsed || isCollapsed) && (
              <ul className="space-y-0.5">
                {section.items.map((item) => (
                  <SidebarNavItem
                    key={item.id}
                    item={item}
                    isCollapsed={isCollapsed}
                    onNavigate={onNavigate}
                  />
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}
