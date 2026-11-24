'use client';

import React, { useState } from 'react';
import {
  Users,
  UserPlus,
  Trash2,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Team, Employee } from '@/types/team';
import { useTeam } from '@/context/TeamContext';

interface TeamMembershipModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTeam?: Team | null;
}

export function TeamMembershipModal({
  isOpen,
  onClose,
  defaultTeam,
}: TeamMembershipModalProps) {
  const { teams, employees, addEmployeeToTeam, removeEmployeeFromTeam } = useTeam();

  const [selectedTeamId, setSelectedTeamId] = useState(defaultTeam ? defaultTeam.id : teams[0]?.id || '');
  const [employeeToAddId, setEmployeeToAddId] = useState('');
  const [memberToRemove, setMemberToRemove] = useState<Employee | null>(null);

  React.useEffect(() => {
    if (defaultTeam) {
      setSelectedTeamId(defaultTeam.id);
    } else if (teams.length > 0 && !selectedTeamId) {
      setSelectedTeamId(teams[0].id);
    }
  }, [defaultTeam, teams, selectedTeamId]);

  const activeTeam = teams.find((t) => t.id === selectedTeamId);

  // Available employees who are not yet in this team
  const availableEmployees = React.useMemo(() => {
    if (!activeTeam) return [];
    return employees.filter((e) => !activeTeam.memberEmployeeIds.includes(e.id));
  }, [activeTeam, employees]);

  // Current team members
  const currentMembers = React.useMemo(() => {
    if (!activeTeam) return [];
    return activeTeam.memberEmployeeIds
      .map((id) => employees.find((e) => e.id === id))
      .filter(Boolean) as Employee[];
  }, [activeTeam, employees]);

  const handleAddMember = () => {
    if (!activeTeam || !employeeToAddId) return;
    addEmployeeToTeam(activeTeam.id, employeeToAddId);
    setEmployeeToAddId('');
  };

  const handleConfirmRemove = () => {
    if (!activeTeam || !memberToRemove) return;
    removeEmployeeFromTeam(activeTeam.id, memberToRemove.id);
    setMemberToRemove(null);
  };

  if (!isOpen) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Manage Team Membership"
        description="Add staff members to departmental squads or remove existing assignments."
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end w-full">
            <Button variant="primary" size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Select Target Team */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">
              Active Team Squad
            </label>
            <select
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.department}) — {t.memberEmployeeIds.length} members
                </option>
              ))}
            </select>
          </div>

          {activeTeam && (
            <>
              {/* Add Staff Section */}
              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 space-y-2">
                <span className="text-xs font-bold text-indigo-950 block">
                  Add Staff Member to {activeTeam.name}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={employeeToAddId}
                    onChange={(e) => setEmployeeToAddId(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">-- Select Employee to Assign --</option>
                    {availableEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} ({emp.designation} • {emp.department})
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleAddMember}
                    disabled={!employeeToAddId}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5 mr-1" />
                    Add Member
                  </Button>
                </div>
              </div>

              {/* Current Members List */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 block uppercase tracking-wider">
                  Current Squad Members ({currentMembers.length}):
                </span>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-64 overflow-y-auto bg-white">
                  {currentMembers.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      No members assigned to this team yet.
                    </div>
                  ) : (
                    currentMembers.map((emp) => {
                      const isLead = emp.id === activeTeam.leadEmployeeId;

                      return (
                        <div
                          key={emp.id}
                          className="p-3 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                              {emp.initials}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-xs text-navy-900 truncate">
                                  {emp.fullName}
                                </span>
                                {isLead && (
                                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-100 text-indigo-700">
                                    Team Lead
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-500 block truncate">
                                {emp.designation} • {emp.department}
                              </span>
                            </div>
                          </div>

                          {/* Removal Action (Disabled for sole member or primary lead) */}
                          <div>
                            {!isLead ? (
                              <button
                                type="button"
                                onClick={() => setMemberToRemove(emp)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                                title="Remove from this team"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">Lead</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!memberToRemove}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleConfirmDelete}
        title="Remove Staff from Team"
        message={`Are you sure you want to remove ${memberToRemove?.fullName} from ${activeTeam?.name}? This action unassigns them from this squad without altering their employee record.`}
        confirmLabel="Remove Member"
        isDestructive={true}
      />
    </>
  );

  function handleConfirmDelete() {
    handleConfirmRemove();
  }
}
