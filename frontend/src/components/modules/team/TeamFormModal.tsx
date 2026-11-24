'use client';

import React, { useState, useEffect } from 'react';
import {
  Layers,
  Users,
  Building2,
  AlertTriangle,
  UserCheck,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Team, Department, DEPARTMENTS, Employee } from '@/types/team';
import { useTeam } from '@/context/TeamContext';

interface TeamFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  teamToEdit?: Team | null;
}

export function TeamFormModal({
  isOpen,
  onClose,
  teamToEdit,
}: TeamFormModalProps) {
  const { employees, createTeam, updateTeam } = useTeam();

  const [name, setName] = useState('');
  const [department, setDepartment] = useState<Department>(DEPARTMENTS[0]);
  const [leadEmployeeId, setLeadEmployeeId] = useState('');
  const [description, setDescription] = useState('');
  const [responsibilitiesRaw, setResponsibilitiesRaw] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (teamToEdit) {
      setName(teamToEdit.name);
      setDepartment(teamToEdit.department);
      setLeadEmployeeId(teamToEdit.leadEmployeeId);
      setDescription(teamToEdit.description);
      setResponsibilitiesRaw(teamToEdit.responsibilities.join('\n'));
    } else {
      setName('');
      setDepartment(DEPARTMENTS[0]);
      setLeadEmployeeId(employees[0]?.id || '');
      setDescription('');
      setResponsibilitiesRaw('Coordinate sprint execution and client deliverables\nMaintain technical excellence and quality benchmarks');
    }
    setErrors({});
  }, [teamToEdit, isOpen, employees]);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!name.trim()) {
      errs.name = 'Team name is required.';
    }
    if (!leadEmployeeId) {
      errs.leadEmployeeId = 'Please select a designated Team Lead.';
    }
    if (!description.trim()) {
      errs.description = 'Please provide a team description.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const responsibilities = responsibilitiesRaw
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean);

    if (teamToEdit) {
      updateTeam(teamToEdit.id, {
        name: name.trim(),
        department,
        leadEmployeeId,
        description: description.trim(),
        responsibilities,
      });
    } else {
      createTeam({
        name: name.trim(),
        department,
        leadEmployeeId,
        description: description.trim(),
        responsibilities,
      });
    }

    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={teamToEdit ? 'Edit Functional Team' : 'Create New Team'}
      description={
        teamToEdit
          ? `Editing team squad '${teamToEdit.name}'`
          : 'Define a new departmental squad or functional team, assign a team lead, and outline responsibilities.'
      }
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
          >
            {teamToEdit ? 'Save Changes' : 'Create Team'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Team Name */}
        <FormField label="Team / Squad Name" required error={errors.name}>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Enterprise Solution Architects"
            error={!!errors.name}
          />
        </FormField>

        {/* Department & Team Lead */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Department Division" required>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as Department)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Assigned Team Lead" required error={errors.leadEmployeeId}>
            <select
              value={leadEmployeeId}
              onChange={(e) => setLeadEmployeeId(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">-- Select Team Lead --</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.designation})
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Description */}
        <FormField label="Team Description / Purpose" required error={errors.description}>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Outline the operational charter and domain focus of this squad..."
            rows={3}
          />
        </FormField>

        {/* Key Responsibilities */}
        <FormField label="Key Responsibilities (One per line)">
          <Textarea
            value={responsibilitiesRaw}
            onChange={(e) => setResponsibilitiesRaw(e.target.value)}
            placeholder="e.g. Manage B2B pipeline contracts\nDeliver accessible user experiences"
            rows={3}
          />
        </FormField>
      </form>
    </Modal>
  );
}
