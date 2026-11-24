'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { AdminEmployeeWorkloadRow } from '@/types/admin';
import { Team } from '@/types/team';

interface AdminEmployeeOverviewProps {
  workloadRows: AdminEmployeeWorkloadRow[];
  teams: Team[];
  totalEmployees: number;
  activeEmployees: number;
}

export const AdminEmployeeOverview: React.FC<AdminEmployeeOverviewProps> = ({
  workloadRows,
  teams,
  totalEmployees,
  activeEmployees,
}) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Employees & Team Structure</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Operational workload allocation across {totalEmployees} team members ({activeEmployees} active) and {teams.length} teams
          </p>
        </div>

        <Link
          href="/team"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <span>Team Directory</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Privacy Notice Banner */}
      <div className="bg-slate-50/80 border-b border-slate-100 px-5 py-2 text-[11px] text-slate-500">
        <span className="font-semibold text-slate-700">Governance & Privacy:</span> Workload reflects assigned CRM records. Compensation, government IDs, and confidential HR documents are strictly restricted to scheduled Step 2.13.
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/50 font-semibold text-slate-700">
            <tr>
              <th className="p-3.5">Employee Name</th>
              <th className="p-3.5">Department</th>
              <th className="p-3.5 text-center">Assigned Leads</th>
              <th className="p-3.5 text-center">Active Deals</th>
              <th className="p-3.5 text-center">Active Tasks</th>
              <th className="p-3.5 text-center">Overdue Tasks</th>
              <th className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {workloadRows.map((row) => (
              <tr key={row.employeeId} className="hover:bg-slate-50/60 transition">
                <td className="p-3.5">
                  <p className="font-semibold text-slate-900">{row.fullName}</p>
                  <p className="text-[10px] text-slate-400">{row.designation}</p>
                </td>
                <td className="p-3.5">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {row.department}
                  </span>
                </td>
                <td className="p-3.5 text-center font-medium text-slate-700">
                  {row.assignedLeads}
                </td>
                <td className="p-3.5 text-center font-medium text-slate-700">
                  {row.assignedDeals}
                </td>
                <td className="p-3.5 text-center font-medium text-slate-700">
                  {row.activeTasks}
                </td>
                <td className="p-3.5 text-center">
                  <span
                    className={`font-bold ${
                      row.overdueTasks > 0 ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  >
                    {row.overdueTasks}
                  </span>
                </td>
                <td className="p-3.5 text-right">
                  <Link
                    href={`/team/${row.employeeId}`}
                    className="font-semibold text-indigo-600 hover:text-indigo-800 text-[11px]"
                  >
                    View Profile →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
