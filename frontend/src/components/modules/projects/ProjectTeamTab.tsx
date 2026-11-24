'use client';

/**
 * Dream Byte Solutions — Project Team Roster & Assignment Tab
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Plus,
  Trash2,
  UserCheck,
  ShieldAlert,
  Clock,
  Briefcase,
  X,
  ExternalLink,
} from 'lucide-react';
import {
  Project,
  ProjectMember,
  ProjectMemberRole,
  PROJECT_MEMBER_ROLES,
} from '@/types/projects';
import { useProjects } from '@/context/ProjectContext';
import { useTeam } from '@/context/TeamContext';
import { formatDisplayDate } from '@/lib/taskSelectors';

interface ProjectTeamTabProps {
  project: Project;
}

export function ProjectTeamTab({ project }: ProjectTeamTabProps) {
  const {
    addProjectMember,
    removeProjectMember,
    assignProjectManager,
    canEditProject,
  } = useProjects();
  const { employees } = useTeam();
  const canEdit = canEditProject(project);

  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedRole, setSelectedRole] = useState<ProjectMemberRole>('Full Stack Developer');
  const [allocatedHours, setAllocatedHours] = useState<number>(20);

  const [memberToRemove, setMemberToRemove] = useState<ProjectMember | null>(null);
  const [removalReason, setRemovalReason] = useState('');

  // Employees not yet in project
  const existingEmployeeIds = project.members.map((m) => m.employeeId);
  const availableEmployees = employees.filter(
    (emp) => !existingEmployeeIds.includes(emp.id)
  );

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployeeId) return;

    const emp = employees.find((e) => e.id === selectedEmployeeId);
    if (!emp) return;

    addProjectMember(project.id, {
      employeeId: emp.id,
      name: emp.fullName,
      projectRole: selectedRole,
      allocatedHoursPerWeek: allocatedHours,
    });

    setIsAddMemberModalOpen(false);
    setSelectedEmployeeId('');
  };

  const handleConfirmRemoval = () => {
    if (!memberToRemove) return;
    removeProjectMember(project.id, memberToRemove.employeeId, removalReason);
    setMemberToRemove(null);
    setRemovalReason('');
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Project Delivery Team</h3>
          <p className="text-xs text-slate-500">
            Dedicated team allocation. Changing project membership preserves organizational department roles.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setIsAddMemberModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Member</span>
          </button>
        )}
      </div>

      {/* Members Grid / Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {project.members.map((member) => {
          const isManager = member.employeeId === project.projectManagerId;

          return (
            <div
              key={member.employeeId}
              className={`p-4 rounded-xl border bg-white shadow-2xs flex flex-col justify-between space-y-3 transition-all ${
                isManager ? 'border-indigo-200 ring-1 ring-indigo-500/20' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs ${
                        isManager
                          ? 'bg-indigo-600 text-white'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                      }`}
                    >
                      {member.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/team/${member.employeeId}`}
                          className="text-xs font-bold text-slate-900 hover:text-indigo-600 hover:underline"
                        >
                          {member.name}
                        </Link>
                        {isManager && (
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700">
                            PM
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 block">
                        {member.projectRole}
                      </span>
                    </div>
                  </div>

                  {canEdit && !isManager && (
                    <button
                      type="button"
                      onClick={() => setMemberToRemove(member)}
                      className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Remove Member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-1 pt-3 text-xs text-slate-600">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Allocated Time:</span>
                    <span className="font-semibold text-slate-800">
                      {member.allocatedHoursPerWeek} hrs / week
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Assigned Since:</span>
                    <span className="text-slate-700">
                      {formatDisplayDate(member.assignedAt)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="font-mono text-slate-400 text-[10px]">
                  {member.employeeId}
                </span>
                <Link
                  href={`/team/${member.employeeId}`}
                  className="text-indigo-600 hover:text-indigo-800 font-semibold inline-flex items-center gap-0.5"
                >
                  <span>Profile</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Member Modal */}
      {isAddMemberModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Add Project Member</h3>
              <button
                type="button"
                onClick={() => setIsAddMemberModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Employee
                </label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  required
                >
                  <option value="">-- Choose team member --</option>
                  {availableEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.designation} • {emp.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Project Role
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  {PROJECT_MEMBER_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Weekly Allocated Hours
                </label>
                <input
                  type="number"
                  min="1"
                  max="40"
                  value={allocatedHours}
                  onChange={(e) => setAllocatedHours(parseInt(e.target.value, 10) || 20)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddMemberModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-lg border text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  Assign to Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Member Confirmation Dialog */}
      {memberToRemove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-3">
            <div className="flex items-center gap-2.5 text-rose-600">
              <ShieldAlert className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900">
                Remove {memberToRemove.name} from Project?
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              This will remove <strong>{memberToRemove.name}</strong> from project delivery tasks and checklists for <strong>{project.name}</strong>. Their organizational team status under Team Management will remain untouched.
            </p>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Reason for Removal (Optional)
              </label>
              <input
                type="text"
                value={removalReason}
                onChange={(e) => setRemovalReason(e.target.value)}
                placeholder="e.g. Completed deliverable phase or reassigned to other squad"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMemberToRemove(null)}
                className="px-3 py-1.5 text-xs rounded-lg border text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoval}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700"
              >
                Confirm Removal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
