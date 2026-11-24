'use client';

import React from 'react';
import Link from 'next/link';
import {
  Trello,
  List,
  Plus,
  ArrowRight,
  TrendingUp,
  Clock,
  Briefcase,
  Users,
  CheckCircle2,
  DollarSign,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatINR } from '@/lib/currency';
import { useRolePreview } from '@/context/RolePreviewContext';

interface DealHeaderProps {
  viewMode: 'kanban' | 'list';
  onViewModeChange: (mode: 'kanban' | 'list') => void;
  onOpenCreateModal: () => void;
  onQuickFilter: (type: 'active' | 'followups' | 'all') => void;
  totalActiveValueRupees: number;
  activeDealsCount: number;
  overdueFollowUpsCount: number;
}

export function DealHeader({
  viewMode,
  onViewModeChange,
  onOpenCreateModal,
  onQuickFilter,
  totalActiveValueRupees,
  activeDealsCount,
  overdueFollowUpsCount,
}: DealHeaderProps) {
  const { role } = useRolePreview();
  const canCreateDeal = role !== 'HR';

  return (
    <div className="space-y-4">
      {/* Top Banner Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-indigo-600" />
              <span>Sales Pipeline</span>
            </h1>
            <Badge variant="purple" size="sm">Revenue Engine</Badge>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              {formatINR(totalActiveValueRupees)} Active Pipeline
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
            Track opportunities, manage negotiations and close deals.
          </p>
        </div>

        {/* Action Controls & View Switcher */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Quick Actions */}
          <button
            type="button"
            onClick={() => onQuickFilter('active')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors border border-indigo-200/80 shadow-xs"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>View Pipeline</span>
          </button>

          <button
            type="button"
            onClick={() => onQuickFilter('followups')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition-colors border border-amber-200/80 shadow-xs"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Review Follow-ups</span>
            {overdueFollowUpsCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                {overdueFollowUpsCount}
              </span>
            )}
          </button>

          {/* Kanban / List View Switcher */}
          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => onViewModeChange('kanban')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${
                viewMode === 'kanban'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Kanban Board View"
            >
              <Trello className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kanban</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${
                viewMode === 'list'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Tabular List View"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>

          {/* Primary Action: Create Deal */}
          {canCreateDeal && (
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenCreateModal}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              + Create Deal
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
