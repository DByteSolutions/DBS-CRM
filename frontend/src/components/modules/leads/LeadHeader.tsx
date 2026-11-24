'use client';

import React from 'react';
import { UserPlus, CalendarCheck, Users, ShieldAlert, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useRolePreview } from '@/context/RolePreviewContext';

interface LeadHeaderProps {
  activeView: 'list' | 'daily_updates';
  onViewChange: (view: 'list' | 'daily_updates') => void;
  onOpenAddModal: () => void;
  totalLeadsCount: number;
  pendingDailyCount: number;
}

export function LeadHeader({
  activeView,
  onViewChange,
  onOpenAddModal,
  totalLeadsCount,
  pendingDailyCount,
}: LeadHeaderProps) {
  const { role, mockUser } = useRolePreview();
  const canAddLead = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER' || role === 'EMPLOYEE';

  return (
    <div className="space-y-4">
      {/* Top Banner Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              Lead Management
            </h1>
            <Badge variant="purple" size="sm">Core Sales</Badge>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              IST (Asia/Kolkata)
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Manage your leads, track daily updates and never miss a follow-up.
          </p>
        </div>

        {/* Action Controls & Simulated Role Pill */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50/80 border border-indigo-100 text-xs text-indigo-700">
            <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
            <span className="font-medium">
              View as: <strong className="font-bold">{mockUser.name}</strong> ({role})
            </span>
          </div>

          {canAddLead && (
            <Button
              variant="primary"
              size="md"
              onClick={onOpenAddModal}
              className="gap-2 shadow-sm font-semibold"
            >
              <UserPlus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Lead</span>
            </Button>
          )}
        </div>
      </div>

      {/* View Switcher Tabs (All Leads vs Daily Team Updates) */}
      <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
        <div className="inline-flex p-1 bg-slate-100/90 rounded-xl border border-slate-200/80 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onViewChange('list')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all ${
              activeView === 'list'
                ? 'bg-white text-navy-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <Users className="w-4 h-4 text-indigo-600" />
            <span>All Leads</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 text-slate-700 font-bold border border-slate-200">
              {totalLeadsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('daily_updates')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all ${
              activeView === 'daily_updates'
                ? 'bg-white text-navy-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <CalendarCheck className="w-4 h-4 text-emerald-600" />
            <span>Daily Team Updates</span>
            {pendingDailyCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-800 font-bold border border-amber-200">
                {pendingDailyCount} Pending
              </span>
            )}
          </button>
        </div>

        <div className="text-xs text-slate-500 hidden sm:block">
          {activeView === 'list'
            ? 'Interactive roster with real-time status filtering & instant search'
            : 'Operational tracking of team call outcomes, notes and scheduled touchpoints'}
        </div>
      </div>
    </div>
  );
}
