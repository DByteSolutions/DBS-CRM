'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Mail,
  Phone,
  Building2,
  Layers,
  User,
  Calendar,
  CheckCircle2,
  Briefcase,
  TrendingUp,
  Database,
  CheckSquare,
  MessageSquare,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  Info,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Employee, Team } from '@/types/team';
import { useLeads } from '@/context/LeadContext';
import { useProspects } from '@/context/ProspectContext';
import { useClients } from '@/context/ClientContext';
import { useDeals } from '@/context/DealContext';
import { useTeam } from '@/context/TeamContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatINR } from '@/lib/currency';

interface EmployeeProfileProps {
  employee: Employee;
}

export function EmployeeProfile({ employee }: EmployeeProfileProps) {
  const { role } = useRolePreview();
  const { teams } = useTeam();
  const { leads } = useLeads();
  const { prospects } = useProspects();
  const { clients } = useClients();
  const { deals } = useDeals();

  const [activeTab, setActiveTab] = useState<'work' | 'activity' | 'teams'>('work');

  // Filter cross-module records assigned to this employee
  const assignedLeads = leads.filter(
    (l) => l.assignedTo && l.assignedTo.id === employee.id
  );
  const collectedProspects = prospects.filter(
    (p) =>
      (p.collectedBy && p.collectedBy.id === employee.id) ||
      (p.assignedTo && p.assignedTo.id === employee.id)
  );
  const assignedDeals = deals.filter(
    (d) => d.salesOwner && d.salesOwner.id === employee.id
  );
  const managedClients = clients.filter(
    (c) => c.accountManager && c.accountManager.id === employee.id
  );

  // Filter teams this employee belongs to
  const employeeTeams = teams.filter((t) => employee.teamIds.includes(t.id));

  // Confidential financial visibility check
  const canViewFinancials = role === 'SUPER_ADMIN' || role === 'FINANCE' || role === 'SALES_MANAGER';

  return (
    <div className="space-y-6">
      {/* =========================================================================
          Top Breadcrumb & Actions Bar
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <Link
            href="/team"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Team Directory</span>
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              {employee.fullName}
            </h1>
            <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
              {employee.employeeCode}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              {employee.status}
            </span>
          </div>
        </div>

        {/* Shortcuts */}
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href={`/chat?recipient=${employee.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Message Team Member</span>
          </Link>
          <Link
            href="/calendar"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium border border-slate-200 transition-colors"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Check Schedule</span>
          </Link>
        </div>
      </div>

      {/* =========================================================================
          Employee Profile Overview Card
          ========================================================================= */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white font-bold text-lg flex items-center justify-center shrink-0 shadow-xs">
              {employee.initials}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-navy-900">
                {employee.fullName}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-indigo-600">
                {employee.designation}
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                <span className="font-medium text-slate-700">{employee.department}</span>
                <span>•</span>
                <span>{employee.location}</span>
                <span>•</span>
                <span>Joined {employee.joinDate}</span>
              </div>
            </div>
          </div>

          {/* Reporting Line */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 text-xs space-y-1 md:text-right">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Reporting Manager
            </span>
            <span className="font-bold text-slate-800 block">
              {employee.reportingManagerName || 'Executive Board'}
            </span>
            <span className="text-[11px] text-slate-400">
              Department Division Lead
            </span>
          </div>
        </div>

        {/* Work Contact & Skills */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs pt-1">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Work Email</span>
            <a
              href={`mailto:${employee.workEmail}`}
              className="text-slate-800 hover:text-indigo-600 font-semibold flex items-center gap-1.5 mt-0.5 truncate"
            >
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{employee.workEmail}</span>
            </a>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Work Phone</span>
            <a
              href={`tel:${employee.workPhone}`}
              className="text-slate-800 hover:text-indigo-600 font-semibold flex items-center gap-1.5 mt-0.5"
            >
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{employee.workPhone}</span>
            </a>
          </div>

          <div className="sm:col-span-2">
            <span className="text-[11px] font-semibold text-slate-400 block">
              Professional Skills & Expertise
            </span>
            <div className="flex flex-wrap gap-1 mt-1">
              {employee.skills.map((skill, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200/80"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          Workload Metrics Grid (Connected from Leads, Deals, Clients)
          ========================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Assigned Leads
          </span>
          <div className="text-xl font-bold text-navy-900">
            {assignedLeads.length}
          </div>
          <Link
            href="/leads"
            className="text-[11px] text-indigo-600 hover:underline font-semibold flex items-center gap-0.5"
          >
            <span>Open in Leads</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Prospects Ingested
          </span>
          <div className="text-xl font-bold text-navy-900">
            {collectedProspects.length}
          </div>
          <Link
            href="/data-collection"
            className="text-[11px] text-indigo-600 hover:underline font-semibold flex items-center gap-0.5"
          >
            <span>Open Data Collection</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Active Deals
          </span>
          <div className="text-xl font-bold text-navy-900">
            {assignedDeals.length}
          </div>
          <Link
            href="/deals"
            className="text-[11px] text-indigo-600 hover:underline font-semibold flex items-center gap-0.5"
          >
            <span>Open Sales Pipeline</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Managed Clients
          </span>
          <div className="text-xl font-bold text-navy-900">
            {managedClients.length}
          </div>
          <Link
            href="/clients"
            className="text-[11px] text-indigo-600 hover:underline font-semibold flex items-center gap-0.5"
          >
            <span>Open Client Directory</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* =========================================================================
          Detailed Tabs: Assigned Work, Recent Activity, Team Squads
          ========================================================================= */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Navigation Tabs Header */}
        <div className="flex items-center gap-1 p-2 bg-slate-50/90 border-b border-slate-200/80 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('work')}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeTab === 'work'
                ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-indigo-600" />
            <span>Assigned Operational Work ({assignedLeads.length + assignedDeals.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('teams')}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeTab === 'teams'
                ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-purple-600" />
            <span>Squad Memberships ({employeeTeams.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeTab === 'activity'
                ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            <span>Recent CRM Actions</span>
          </button>
        </div>

        {/* Tab Panels */}
        <div className="p-4 sm:p-5">
          {/* TAB 1: ASSIGNED WORK */}
          {activeTab === 'work' && (
            <div className="space-y-4">
              {/* Deals Assigned */}
              {assignedDeals.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Commercial Deals Under Negotiation ({assignedDeals.length})</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {assignedDeals.map((d) => (
                      <div
                        key={d.id}
                        className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-1">
                          <Link
                            href={`/deals/${d.id}`}
                            className="font-bold text-navy-900 hover:text-indigo-600 truncate block max-w-[200px]"
                          >
                            {d.title}
                          </Link>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-100 text-indigo-700">
                            {d.stage}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-500 text-[11px]">
                          <span>{d.companyName}</span>
                          <span className="font-bold text-slate-900">
                            {canViewFinancials ? formatINR(d.dealValueRupees) : 'Confidential'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Leads Assigned */}
              {assignedLeads.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                    <span>Assigned Sales Leads ({assignedLeads.length})</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {assignedLeads.map((l) => (
                      <div
                        key={l.id}
                        className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <Link
                            href={`/leads/${l.id}`}
                            className="font-bold text-navy-900 hover:text-indigo-600 truncate"
                          >
                            {l.companyName}
                          </Link>
                          <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-blue-100 text-blue-800">
                            {l.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {l.serviceRequirement}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tasks Shortcut */}
              <div className="p-3.5 bg-indigo-50/40 rounded-xl border border-indigo-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="text-slate-700 font-medium">
                    Detailed task checklists and scheduling for this employee will be managed in Tasks & Scheduling (Step 2.7).
                  </span>
                </div>
                <Link
                  href="/tasks"
                  className="text-indigo-600 hover:underline font-bold text-xs whitespace-nowrap"
                >
                  Go to Tasks
                </Link>
              </div>
            </div>
          )}

          {/* TAB 2: SQUAD MEMBERSHIPS */}
          {activeTab === 'teams' && (
            <div className="space-y-3">
              {employeeTeams.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400">
                  This employee is not currently assigned to any departmental teams.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {employeeTeams.map((t) => (
                    <div
                      key={t.id}
                      className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                            {t.department}
                          </span>
                          <h5 className="font-bold text-sm text-navy-900 mt-0.5">{t.name}</h5>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">
                          {t.memberEmployeeIds.length} Members
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2">
                        {t.description}
                      </p>
                      <div className="pt-1 border-t border-slate-200/60 text-[11px] text-slate-500">
                        Lead: <strong className="text-slate-700">{t.leadEmployeeName}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: RECENT CRM ACTIONS */}
          {activeTab === 'activity' && (
            <div className="space-y-3">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
                <span className="font-bold text-slate-700 block">Logged Operational Interactions:</span>
                <p className="text-[11px] text-slate-500">
                  This audit log reflects client communications and deal activities authored by {employee.fullName}.
                </p>
              </div>

              {/* Sample logged actions */}
              <div className="space-y-2 text-xs">
                <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="font-semibold text-slate-800">Completed client discovery follow-up</span>
                  </div>
                  <span className="text-[11px] text-slate-400">Recorded today</span>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />
                    <span className="font-semibold text-slate-800">Advanced sales proposal commercial discussion</span>
                  </div>
                  <span className="text-[11px] text-slate-400">2 days ago</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
