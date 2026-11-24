'use client';

import React from 'react';
import Link from 'next/link';
import {
  Users,
  Building2,
  Plus,
  UserCheck,
  Activity,
  Layers,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useRolePreview } from '@/context/RolePreviewContext';

interface TeamHeaderProps {
  activeTab: 'directory' | 'departments' | 'activity';
  onTabChange: (tab: 'directory' | 'departments' | 'activity') => void;
  onOpenCreateTeamModal: () => void;
  onOpenMembershipModal: () => void;
  totalEmployeesCount: number;
  totalTeamsCount: number;
}

export function TeamHeader({
  activeTab,
  onTabChange,
  onOpenCreateTeamModal,
  onOpenMembershipModal,
  totalEmployeesCount,
  totalTeamsCount,
}: TeamHeaderProps) {
  const { role } = useRolePreview();
  const canManageTeams = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER' || role === 'PROJECT_MANAGER' || role === 'HR';

  return (
    <div className="space-y-4">
      {/* Top Banner Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight flex items-center gap-2">
              <Users className="w-6 h-6 text-indigo-600" />
              <span>Team Management</span>
            </h1>
            <Badge variant="info" size="sm">Organizational Structure</Badge>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {totalEmployeesCount} Staff Members • {totalTeamsCount} Teams
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
            Manage your team, organize departments and track assigned work.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Internal Chat Shortcut */}
          <Link
            href="/chat"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors border border-indigo-200/80 shadow-xs"
          >
            <span>Open Internal Chat</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          {/* Manage Membership (Authorized) */}
          {canManageTeams && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenMembershipModal}
              className="text-slate-700 border-slate-200 hover:bg-slate-50"
            >
              <UserCheck className="w-3.5 h-3.5 mr-1.5" />
              Manage Members
            </Button>
          )}

          {/* Add Team (Authorized) */}
          {canManageTeams && (
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenCreateTeamModal}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              + Add Team
            </Button>
          )}
        </div>
      </div>

      {/* Navigation Tabs Header */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 max-w-fit overflow-x-auto">
        <button
          type="button"
          onClick={() => onTabChange('directory')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            activeTab === 'directory'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Employee Directory</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('departments')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            activeTab === 'departments'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Departments & Teams</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('activity')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            activeTab === 'activity'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Team Activity Dashboard</span>
        </button>
      </div>
    </div>
  );
}
