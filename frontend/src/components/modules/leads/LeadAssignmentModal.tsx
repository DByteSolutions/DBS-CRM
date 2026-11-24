'use client';

import React, { useState, useEffect } from 'react';
import { UserCheck, Users, ShieldAlert, ArrowRight } from 'lucide-react';
import { Lead } from '@/types/leads';
import { SALES_TEAM_MEMBERS } from '@/mocks/leadsDataConstants';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Avatar } from '@/components/ui/Avatar';
import { useRolePreview } from '@/context/RolePreviewContext';

interface LeadAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  onReassign: (leadId: string, newEmployeeId: string) => void;
}

export function LeadAssignmentModal({
  isOpen,
  onClose,
  lead,
  onReassign,
}: LeadAssignmentModalProps) {
  const { mockUser } = useRolePreview();
  const [selectedEmpId, setSelectedEmpId] = useState(SALES_TEAM_MEMBERS[0].id);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (lead) {
      setSelectedEmpId(lead.assignedTo.id);
    }
  }, [lead]);

  if (!lead) return null;

  const currentEmp = lead.assignedTo;
  const newEmp = SALES_TEAM_MEMBERS.find((e) => e.id === selectedEmpId) || currentEmp;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newEmp.id === currentEmp.id) {
      onClose();
      return;
    }

    setIsSubmitting(true);
    onReassign(lead.id, newEmp.id);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reassign Lead — ${lead.companyName}`}
      description={`Transfer ownership of ${lead.leadCode} to another sales representative.`}
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Current vs New Assignment Card */}
        <div className="p-3 bg-slate-50 border border-slate-200/90 rounded-xl space-y-2.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Assignment Transfer
          </span>

          <div className="flex items-center justify-between gap-2 text-xs">
            {/* Current */}
            <div className="flex items-center gap-2">
              <Avatar name={currentEmp.name} size="sm" />
              <div>
                <span className="font-bold text-navy-900 block truncate max-w-[100px]">
                  {currentEmp.name}
                </span>
                <span className="text-[10px] text-slate-400">Current Owner</span>
              </div>
            </div>

            <ArrowRight className="w-4 h-4 text-indigo-600 flex-shrink-0" />

            {/* Target */}
            <div className="flex items-center gap-2">
              <Avatar name={newEmp.name} size="sm" />
              <div>
                <span className="font-bold text-navy-900 block truncate max-w-[100px]">
                  {newEmp.name}
                </span>
                <span className="text-[10px] text-indigo-600 font-semibold">New Assignee</span>
              </div>
            </div>
          </div>
        </div>

        {/* Rep Selector */}
        <FormField label="Select Target Sales Representative">
          <select
            value={selectedEmpId}
            onChange={(e) => setSelectedEmpId(e.target.value)}
            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {SALES_TEAM_MEMBERS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} — {m.role}
              </option>
            ))}
          </select>
        </FormField>

        <p className="text-[11px] text-slate-500">
          Reassigning records an audit entry in the lead&apos;s activity timeline with your attribution ({mockUser.name}).
        </p>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={isSubmitting}
            className="font-bold text-xs px-5 shadow-xs"
          >
            Confirm Reassignment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
