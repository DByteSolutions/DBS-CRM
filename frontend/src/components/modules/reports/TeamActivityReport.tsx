'use client';

import React from 'react';
import { TeamActivityMetrics, ReportKpiCard } from '@/types/reports';
import { ReportsKpiCards } from './ReportsKpiCards';
import { HorizontalBarChart } from './ReportsChartPanel';

interface TeamActivityReportProps {
  metrics: TeamActivityMetrics;
}

export const TeamActivityReport: React.FC<TeamActivityReportProps> = ({ metrics }) => {
  const kpiCards: ReportKpiCard[] = [
    {
      id: 'team-employees',
      title: 'Total Active Team',
      value: metrics.totalEmployees,
      subtitle: `${metrics.activeEmployees} active personnel in office/remote`,
      sourceContext: 'TeamContext',
      badge: { text: 'Roster', variant: 'neutral' },
      href: '/team',
    },
    {
      id: 'team-depts',
      title: 'Active Departments',
      value: metrics.departmentsCount,
      subtitle: `${metrics.teamsCount} operational squad teams`,
      sourceContext: 'TeamContext',
      badge: { text: 'Structure', variant: 'info' },
      href: '/team',
    },
  ];

  return (
    <div className="space-y-6">
      <ReportsKpiCards cards={kpiCards} />

      {/* Privacy and Non-Surveillance Notice */}
      <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs text-indigo-900 leading-relaxed space-y-1">
        <p className="font-bold">Team Activity & Privacy Policy:</p>
        <p className="text-indigo-800">
          This report summarizes assigned operational assignments (leads, deals, projects, tasks) from CRM records.
          In accordance with Dream Byte Solutions privacy standards:
        </p>
        <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-indigo-700">
          <li>Team activity does NOT represent employee attendance or working hours.</li>
          <li>No personal data (salaries, PAN, Aadhaar, bank credentials) is ever displayed or exposed.</li>
          <li>Private internal chat messages and direct conversation metadata are strictly excluded.</li>
          <li>No arbitrary employee scoring or competitive ranking algorithms are applied.</li>
        </ul>
      </div>

      {/* Department Activity Chart */}
      <HorizontalBarChart
        title="CRM Operational Engagements by Department"
        description="Aggregate volume of assigned leads, deals, projects, and tasks"
        data={metrics.activityByDepartment}
      />

      {/* Team Activity Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="border-b border-slate-200 p-4">
          <h3 className="text-sm font-bold text-slate-900">Personnel Activity Summary</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Operational distribution across canonical team members
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-700">
              <tr>
                <th className="p-3">Team Member</th>
                <th className="p-3">Department</th>
                <th className="p-3 text-center">Assigned Leads</th>
                <th className="p-3 text-center">Prospects</th>
                <th className="p-3 text-center">Deals</th>
                <th className="p-3 text-center">Clients</th>
                <th className="p-3 text-center">Tasks (Comp / Total)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.employeeActivityRows.map((row) => (
                <tr key={row.employeeId} className="hover:bg-slate-50/80 transition">
                  <td className="p-3">
                    <p className="font-medium text-slate-900">{row.fullName}</p>
                    <p className="text-[10px] text-slate-400">{row.designation}</p>
                  </td>
                  <td className="p-3 text-slate-600">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {row.department}
                    </span>
                  </td>
                  <td className="p-3 text-center font-medium text-slate-700">{row.assignedLeads}</td>
                  <td className="p-3 text-center font-medium text-slate-700">{row.collectedProspects}</td>
                  <td className="p-3 text-center font-medium text-slate-700">{row.assignedDeals}</td>
                  <td className="p-3 text-center font-medium text-slate-700">{row.managedClients}</td>
                  <td className="p-3 text-center">
                    <span className="font-semibold text-emerald-600">{row.completedTasks}</span>
                    <span className="text-slate-400"> / {row.assignedTasks}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
