/**
 * Dream Byte Solutions — Permissions Management Header Component
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React from 'react';
import {
  Shield,
  Plus,
  UserCheck,
  Grid,
  Users,
  Eye,
  History,
} from 'lucide-react';

export type PermissionsTab =
  | 'roles'
  | 'matrix'
  | 'assignments'
  | 'preview'
  | 'history';

interface PermissionsHeaderProps {
  activeTab: PermissionsTab;
  onTabChange: (tab: PermissionsTab) => void;
  onCreateRoleClick: () => void;
  onAssignRoleClick: () => void;
}

export function PermissionsHeader({
  activeTab,
  onTabChange,
  onCreateRoleClick,
  onAssignRoleClick,
}: PermissionsHeaderProps) {
  const tabs = [
    { id: 'roles' as const, label: 'Roles Directory', icon: Shield },
    { id: 'matrix' as const, label: 'Permission Matrix', icon: Grid },
    { id: 'assignments' as const, label: 'Employee Assignments', icon: Users },
    { id: 'preview' as const, label: 'Live Access Preview', icon: Eye },
    { id: 'history' as const, label: 'Change History', icon: History },
  ];

  return (
    <div className="space-y-4">
      {/* Title & Primary Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-1">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Roles & Permissions
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300">
              <Shield className="w-3 h-3" />
              Access Governance
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Manage employee access, create roles and control permissions across the CRM.
          </p>
        </div>

        {/* Global Action Triggers */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onAssignRoleClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
          >
            <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Assign Role</span>
          </button>

          <button
            type="button"
            onClick={onCreateRoleClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Create Role</span>
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto pb-px">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
                isActive
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
