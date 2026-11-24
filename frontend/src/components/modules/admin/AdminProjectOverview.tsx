'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, FolderKanban } from 'lucide-react';
import { Project } from '@/types/projects';

interface AdminProjectOverviewProps {
  projects: Project[];
}

export const AdminProjectOverview: React.FC<AdminProjectOverviewProps> = ({ projects }) => {
  const activeProjects = projects.filter((p) => p.status !== 'Completed' && p.status !== 'Cancelled');

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <FolderKanban className="h-4 w-4 text-indigo-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Project Delivery Status</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active engineering and solution engagements underway
            </p>
          </div>
        </div>

        <Link
          href="/projects"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <span>All Projects</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Projects Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/50 font-semibold text-slate-700">
            <tr>
              <th className="p-3.5">Project Name</th>
              <th className="p-3.5">Client</th>
              <th className="p-3.5">Project Manager</th>
              <th className="p-3.5 text-center">Status</th>
              <th className="p-3.5 text-center">Health</th>
              <th className="p-3.5 text-right">Target Deadline</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {activeProjects.map((project) => {
              const isOverdue = project.health === 'Overdue';
              const isNeedsAttention = project.health === 'Needs Attention';

              return (
                <tr key={project.id} className="hover:bg-slate-50/60 transition">
                  <td className="p-3.5">
                    <Link
                      href={`/projects/${project.id}`}
                      className="font-semibold text-slate-900 hover:text-indigo-600 transition"
                    >
                      {project.name}
                    </Link>
                    <p className="text-[10px] text-slate-400">{project.projectCode}</p>
                  </td>
                  <td className="p-3.5 text-slate-700 font-medium">
                    {project.clientName}
                  </td>
                  <td className="p-3.5 text-slate-600">
                    {project.projectManagerName}
                  </td>
                  <td className="p-3.5 text-center">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {project.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-center">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                        isOverdue
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : isNeedsAttention
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {project.health}
                    </span>
                  </td>
                  <td className="p-3.5 text-right font-mono text-[11px] text-slate-600">
                    {project.targetDeadline}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
