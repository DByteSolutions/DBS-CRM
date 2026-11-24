'use client';

import React from 'react';
import Link from 'next/link';
import { UserPlus, Upload, ArrowRight, Database, Users, ShieldAlert, Sparkles, Filter } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useRolePreview } from '@/context/RolePreviewContext';

interface ProspectHeaderProps {
  activeView: 'list' | 'activity_tracking';
  onViewChange: (view: 'list' | 'activity_tracking') => void;
  onOpenAddModal: () => void;
  onOpenImportModal: () => void;
  totalProspectsCount: number;
  pendingReviewCount: number;
}

export function ProspectHeader({
  activeView,
  onViewChange,
  onOpenAddModal,
  onOpenImportModal,
  totalProspectsCount,
  pendingReviewCount,
}: ProspectHeaderProps) {
  const { role, mockUser } = useRolePreview();

  return (
    <div className="space-y-4">
      {/* Top Banner Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              Data Collection
            </h1>
            <Badge variant="info" size="sm">Staging Gateway</Badge>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              Pre-Pipeline Ingestion
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Collect, organize and verify prospects before adding them to your sales pipeline.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Link to Lead Management */}
          <Link
            href="/leads"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors border border-indigo-200/80"
          >
            <span>Lead Management</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          {/* Import Data CSV Action */}
          <Button
            variant="outline"
            size="md"
            onClick={onOpenImportModal}
            className="gap-1.5 text-xs font-semibold border-slate-200 shadow-xs"
          >
            <Upload className="w-3.5 h-3.5 text-slate-600" />
            <span>Import Data</span>
          </Button>

          {/* Primary Add Prospect */}
          <Button
            variant="primary"
            size="md"
            onClick={onOpenAddModal}
            className="gap-2 shadow-sm font-semibold"
          >
            <UserPlus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Prospect</span>
          </Button>
        </div>
      </div>

      {/* View Switcher Tabs (All Prospects vs Collection Tracking) */}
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
            <Database className="w-4 h-4 text-indigo-600" />
            <span>All Prospects</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 text-slate-700 font-bold border border-slate-200">
              {totalProspectsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('activity_tracking')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all ${
              activeView === 'activity_tracking'
                ? 'bg-white text-navy-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <Users className="w-4 h-4 text-emerald-600" />
            <span>Collection Activity Tracker</span>
            {pendingReviewCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-800 font-bold border border-amber-200">
                {pendingReviewCount} For Review
              </span>
            )}
          </button>
        </div>

        <div className="text-xs text-slate-500 hidden sm:block">
          {activeView === 'list'
            ? 'Staging roster with independent duplicate radar & 1-click lead qualification'
            : 'Track employee harvesting velocity, verification status, and conversion counts'}
        </div>
      </div>
    </div>
  );
}
