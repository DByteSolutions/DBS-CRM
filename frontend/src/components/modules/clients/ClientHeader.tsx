'use client';

import React from 'react';
import Link from 'next/link';
import {
  Building2,
  Plus,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
  Briefcase,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useRolePreview } from '@/context/RolePreviewContext';

interface ClientHeaderProps {
  onOpenAddModal: () => void;
  onFilterActiveClients: () => void;
  onFilterNeedsAttention: () => void;
  totalClientsCount: number;
  needsAttentionCount: number;
}

export function ClientHeader({
  onOpenAddModal,
  onFilterActiveClients,
  onFilterNeedsAttention,
  totalClientsCount,
  needsAttentionCount,
}: ClientHeaderProps) {
  const { role } = useRolePreview();

  // Super Admin, Sales Manager, and Employee can add/edit clients
  const canAddClient = role !== 'HR';

  return (
    <div className="space-y-4">
      {/* Top Banner Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight flex items-center gap-2">
              <Building2 className="w-6 h-6 text-indigo-600" />
              <span>Client Management</span>
            </h1>
            <Badge variant="info" size="sm">Corporate Accounts</Badge>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {totalClientsCount} Total Accounts
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
            Manage your clients, keep track of relationships and access important information in one place.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Quick Filter: View Active Clients */}
          <button
            type="button"
            onClick={onFilterActiveClients}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors border border-emerald-200/80 shadow-xs"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>View Active Clients</span>
          </button>

          {/* Quick Filter: View Clients Needing Attention */}
          <button
            type="button"
            onClick={onFilterNeedsAttention}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition-colors border border-amber-200/80 shadow-xs"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Clients Needing Attention</span>
            {needsAttentionCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                {needsAttentionCount}
              </span>
            )}
          </button>

          {/* Cross-module quick link to Leads */}
          <Link
            href="/leads"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors border border-slate-200"
          >
            <span>Leads Pipeline</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          {/* Primary Action: Add Client */}
          {canAddClient && (
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenAddModal}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              + Add Client
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
