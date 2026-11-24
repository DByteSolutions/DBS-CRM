'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Layers,
  Users,
  Building2,
  UserCheck,
  Plus,
  Edit2,
  Trash2,
  ArrowRight,
  ShieldAlert,
  Briefcase,
  CheckCircle2,
} from 'lucide-react';
import { Team, Department, DEPARTMENTS, Employee } from '@/types/team';
import { Button } from '@/components/ui/Button';
import { useRolePreview } from '@/context/RolePreviewContext';

interface DepartmentTeamViewProps {
  teams: Team[];
  employees: Employee[];
  onOpenCreateTeamModal: () => void;
  onOpenEditTeamModal: (team: Team) => void;
  onOpenMembershipModal: (team?: Team) => void;
  onSelectTeamDetail: (team: Team) => void;
}

export function DepartmentTeamView({
  teams,
  employees,
  onOpenCreateTeamModal,
  onOpenEditTeamModal,
  onOpenMembershipModal,
  onSelectTeamDetail,
}: DepartmentTeamViewProps) {
  const { role } = useRolePreview();
  const canManageTeams = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER' || role === 'PROJECT_MANAGER' || role === 'HR';

  const [selectedDept, setSelectedDept] = useState<Department | 'All'>('All');

  // Filter teams by department
  const filteredTeams = selectedDept === 'All'
    ? teams
    : teams.filter((t) => t.department === selectedDept);

  // Helper to get members of a team
  const getTeamMembers = (memberIds: string[]) => {
    return memberIds
      .map((id) => employees.find((e) => e.id === id))
      .filter(Boolean) as Employee[];
  };

  return (
    <div className="space-y-4">
      {/* Department Filter Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedDept('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              selectedDept === 'All'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Departments ({teams.length})
          </button>
          {DEPARTMENTS.map((dept) => {
            const count = teams.filter((t) => t.department === dept).length;
            return (
              <button
                key={dept}
                type="button"
                onClick={() => setSelectedDept(dept)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedDept === dept
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {dept} ({count})
              </button>
            );
          })}
        </div>

        {canManageTeams && (
          <Button
            variant="primary"
            size="sm"
            onClick={onOpenCreateTeamModal}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Create Team
          </Button>
        )}
      </div>

      {/* Teams Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTeams.map((team) => {
          const members = getTeamMembers(team.memberEmployeeIds);
          const lead = employees.find((e) => e.id === team.leadEmployeeId);

          return (
            <div
              key={team.id}
              className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2.5">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                      {team.department}
                    </span>
                    <h3 className="font-bold text-sm text-navy-900 mt-0.5">
                      {team.name}
                    </h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100 shrink-0">
                    {members.length} {members.length === 1 ? 'Member' : 'Members'}
                  </span>
                </div>

                {/* Team Lead */}
                <div className="p-2.5 bg-slate-50 rounded-lg flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                      {lead ? lead.initials : 'TL'}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block">Team Lead</span>
                      <span className="font-semibold text-slate-800 truncate block">
                        {team.leadEmployeeName}
                      </span>
                    </div>
                  </div>
                  {lead && (
                    <Link
                      href={`/team/${lead.id}`}
                      className="text-indigo-600 hover:underline text-[11px] font-semibold shrink-0"
                    >
                      Profile
                    </Link>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {team.description}
                </p>

                {/* Members Avatars Roster */}
                <div className="space-y-1 pt-1 border-t border-slate-100">
                  <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">
                    Squad Members:
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {members.slice(0, 5).map((m) => (
                      <Link
                        key={m.id}
                        href={`/team/${m.id}`}
                        className="w-7 h-7 rounded-full bg-slate-200 hover:bg-indigo-100 hover:text-indigo-700 text-slate-700 flex items-center justify-center font-bold text-[10px] transition-colors shadow-2xs"
                        title={`${m.fullName} (${m.designation})`}
                      >
                        {m.initials}
                      </Link>
                    ))}
                    {members.length > 5 && (
                      <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center font-bold text-[10px] border border-slate-200">
                        +{members.length - 5}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons Footer */}
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onSelectTeamDetail(team)}
                  className="text-slate-700 border-slate-200 hover:bg-slate-50 w-full"
                >
                  View Details
                </Button>

                {canManageTeams ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenMembershipModal(team)}
                    className="text-indigo-600 border-indigo-200 hover:bg-indigo-50 w-full"
                  >
                    Manage Staff
                  </Button>
                ) : (
                  <Link
                    href={`/chat?team=${team.id}`}
                    className="py-1.5 px-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold text-center transition-colors flex items-center justify-center gap-1"
                  >
                    <span>Team Chat</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
