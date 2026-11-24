'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  Users,
  Briefcase,
  TrendingUp,
  Building2,
  Database,
  Info,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { Employee, Team } from '@/types/team';
import { useTeam } from '@/context/TeamContext';

interface TeamActivityPanelProps {
  employees: Employee[];
  teams: Team[];
}

export function TeamActivityPanel({ employees, teams }: TeamActivityPanelProps) {
  const { getEmployeeWorkStats } = useTeam();

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-600" />
            <span>Operational CRM Activity & Workload Radar</span>
          </h3>
          <p className="text-xs text-slate-500">
            Current work allocation across Leads, Prospects, Deals, and Client Accounts.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>Active CRM Staff: <strong>{employees.length}</strong></span>
        </div>
      </div>

      {/* Disclaimers Notice */}
      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 text-xs text-slate-600 space-y-1">
        <div className="flex items-center gap-1.5 font-bold text-slate-700">
          <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span>Operational Logging Purpose:</span>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          This dashboard summarizes customer relationship interactions, active deal ownerships, and prospect intake. It is an operational CRM capacity tool and is strictly independent of employee attendance, timesheets, or payroll calculations.
        </p>
      </div>

      {/* Activity Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
              <th className="py-3 px-4">Staff Member</th>
              <th className="py-3 px-4">Department & Squad</th>
              <th className="py-3 px-4 text-center">Assigned Leads</th>
              <th className="py-3 px-4 text-center">Prospects Ingested</th>
              <th className="py-3 px-4 text-center">Active Deals</th>
              <th className="py-3 px-4 text-center">Won Contracts</th>
              <th className="py-3 px-4 text-center">Client Accounts</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {employees.map((emp) => {
              const stats = getEmployeeWorkStats(emp.id);

              return (
                <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                  {/* Member Name */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0">
                        {emp.initials}
                      </div>
                      <div>
                        <Link
                          href={`/team/${emp.id}`}
                          className="font-bold text-navy-900 hover:text-indigo-600 transition-colors block truncate max-w-[140px]"
                        >
                          {emp.fullName}
                        </Link>
                        <span className="text-[10px] text-slate-400 block truncate">
                          {emp.designation}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Department & Squad */}
                  <td className="py-3 px-4">
                    <span className="font-semibold text-slate-700 block truncate max-w-[140px]">
                      {emp.department}
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      {emp.location}
                    </span>
                  </td>

                  {/* Assigned Leads */}
                  <td className="py-3 px-4 text-center">
                    <Link
                      href="/leads"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
                      title="View assigned leads"
                    >
                      <Briefcase className="w-3 h-3" />
                      <span>{stats.assignedLeadsCount}</span>
                    </Link>
                  </td>

                  {/* Prospects Ingested */}
                  <td className="py-3 px-4 text-center">
                    <Link
                      href="/data-collection"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 hover:bg-purple-100 transition-colors"
                      title="View collected prospects"
                    >
                      <Database className="w-3 h-3" />
                      <span>{stats.collectedProspectsCount}</span>
                    </Link>
                  </td>

                  {/* Active Deals */}
                  <td className="py-3 px-4 text-center">
                    <Link
                      href="/deals"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
                      title="View active pipeline deals"
                    >
                      <TrendingUp className="w-3 h-3" />
                      <span>{stats.assignedDealsCount}</span>
                    </Link>
                  </td>

                  {/* Won Contracts */}
                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800">
                      {stats.wonDealsCount}
                    </span>
                  </td>

                  {/* Client Accounts */}
                  <td className="py-3 px-4 text-center">
                    <Link
                      href="/clients"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
                      title="View assigned corporate clients"
                    >
                      <Building2 className="w-3 h-3" />
                      <span>{stats.assignedClientsCount}</span>
                    </Link>
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-right">
                    <Link
                      href={`/team/${emp.id}`}
                      className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-semibold text-xs"
                    >
                      <span>Work Profile</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
