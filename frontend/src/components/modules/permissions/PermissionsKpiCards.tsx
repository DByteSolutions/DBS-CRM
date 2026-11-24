/**
 * Dream Byte Solutions — Permissions KPI Summary Cards
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React from 'react';
import {
  Shield,
  Layers,
  Users,
  UserX,
  CheckCircle2,
  History,
} from 'lucide-react';
import { usePermissions } from '@/context/PermissionContext';

interface PermissionsKpiCardsProps {
  onCardClick?: (target: 'roles' | 'custom_roles' | 'assignments' | 'unassigned' | 'active_roles' | 'history') => void;
}

export function PermissionsKpiCards({ onCardClick }: PermissionsKpiCardsProps) {
  const { kpis } = usePermissions();

  const cards = [
    {
      id: 'total_roles',
      title: 'Total Configured Roles',
      value: kpis.totalRoles,
      subtitle: `${kpis.totalRoles - kpis.customRoles} System + ${kpis.customRoles} Custom`,
      icon: Shield,
      color: 'blue',
      onClick: () => onCardClick?.('roles'),
    },
    {
      id: 'custom_roles',
      title: 'Custom Roles',
      value: kpis.customRoles,
      subtitle: 'Tailored squad & specialty roles',
      icon: Layers,
      color: 'purple',
      onClick: () => onCardClick?.('custom_roles'),
    },
    {
      id: 'employees_assigned',
      title: 'Staff with Assigned Roles',
      value: kpis.employeesWithRoles,
      subtitle: 'Active staff with role permissions',
      icon: Users,
      color: 'emerald',
      onClick: () => onCardClick?.('assignments'),
    },
    {
      id: 'unassigned_employees',
      title: 'Unassigned Personnel',
      value: kpis.employeesWithoutRoles,
      subtitle: kpis.employeesWithoutRoles > 0 ? 'Requires role assignment' : 'All staff have roles',
      icon: UserX,
      color: kpis.employeesWithoutRoles > 0 ? 'amber' : 'slate',
      onClick: () => onCardClick?.('unassigned'),
    },
    {
      id: 'active_roles',
      title: 'Active Roles in Use',
      value: kpis.activeRoles,
      subtitle: `${kpis.totalRoles - kpis.activeRoles} inactive or disabled`,
      icon: CheckCircle2,
      color: 'indigo',
      onClick: () => onCardClick?.('active_roles'),
    },
    {
      id: 'recent_changes',
      title: 'Audit Log Entries',
      value: kpis.recentChangesCount,
      subtitle: 'Append-only change history',
      icon: History,
      color: 'slate',
      onClick: () => onCardClick?.('history'),
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
      {cards.map((c) => {
        const Icon = c.icon;

        return (
          <button
            key={c.id}
            type="button"
            onClick={c.onClick}
            className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-xs transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 line-clamp-1">
                  {c.title}
                </span>
                <div className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-blue-50 dark:group-hover:bg-blue-950/40 group-hover:text-blue-600 transition-colors">
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {c.value}
              </div>
            </div>
            <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-2 line-clamp-1">
              {c.subtitle}
            </div>
          </button>
        );
      })}
    </div>
  );
}
