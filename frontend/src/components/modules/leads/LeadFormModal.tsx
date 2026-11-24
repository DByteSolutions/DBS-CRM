'use client';

import React, { useState, useEffect } from 'react';
import { User, Phone, Mail, Building, Briefcase, IndianRupee, Calendar, FileText, AlertCircle } from 'lucide-react';
import { Lead, LeadStatus, LeadPriority, LEAD_STATUSES, LEAD_PRIORITIES } from '@/types/leads';
import { SALES_TEAM_MEMBERS, SERVICE_REQUIREMENTS, LEAD_SOURCES } from '@/mocks/leadsDataConstants';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { formatINR } from '@/lib/currency';
import { useRolePreview } from '@/context/RolePreviewContext';

interface LeadFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (leadData: any) => void;
  leadToEdit?: Lead | null;
}

export function LeadFormModal({
  isOpen,
  onClose,
  onSave,
  leadToEdit,
}: LeadFormModalProps) {
  const { role } = useRolePreview();
  const isEditing = Boolean(leadToEdit);

  // Form State
  const [contactName, setContactName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [serviceRequirement, setServiceRequirement] = useState(SERVICE_REQUIREMENTS[0]);
  const [source, setSource] = useState(LEAD_SOURCES[0]);
  const [status, setStatus] = useState<LeadStatus>('New');
  const [priority, setPriority] = useState<LeadPriority>('Medium');
  const [budgetStr, setBudgetStr] = useState('');
  const [assignedEmployeeId, setAssignedEmployeeId] = useState(SALES_TEAM_MEMBERS[0].id);
  const [notes, setNotes] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [nextFollowUpTime, setNextFollowUpTime] = useState('11:00 AM');

  // Validation State
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync state on open/edit
  useEffect(() => {
    if (leadToEdit) {
      setContactName(leadToEdit.contactPerson.name);
      setCompanyName(leadToEdit.companyName);
      setPhone(leadToEdit.contactPerson.phone || '');
      setEmail(leadToEdit.contactPerson.email || '');
      setAlternatePhone(leadToEdit.contactPerson.alternatePhone || '');
      setDesignation(leadToEdit.contactPerson.designation || '');
      setServiceRequirement(leadToEdit.serviceRequirement);
      setSource(leadToEdit.source);
      setStatus(leadToEdit.status);
      setPriority(leadToEdit.priority);
      setBudgetStr(leadToEdit.estimatedBudgetRupees ? leadToEdit.estimatedBudgetRupees.toString() : '');
      setAssignedEmployeeId(leadToEdit.assignedTo.id);
      setNotes(leadToEdit.notes || '');
    } else {
      setContactName('');
      setCompanyName('');
      setPhone('+91 ');
      setEmail('');
      setAlternatePhone('');
      setDesignation('');
      setServiceRequirement(SERVICE_REQUIREMENTS[0]);
      setSource(LEAD_SOURCES[0]);
      setStatus('New');
      setPriority('Medium');
      setBudgetStr('');
      setAssignedEmployeeId(SALES_TEAM_MEMBERS[0].id);
      setNotes('');
      setNextFollowUpDate('');
      setNextFollowUpTime('11:00 AM');
    }
    setErrors({});
  }, [leadToEdit, isOpen]);

  // Conditional Contact Validation
  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};

    if (!contactName.trim()) {
      errs.contactName = 'Contact person name is required.';
    }

    const trimmedPhone = phone.replace('+91', '').trim();
    const hasPhone = trimmedPhone.length >= 7;
    const hasEmail = email.trim().length > 3 && email.includes('@');

    if (!hasPhone && !hasEmail) {
      errs.contact = 'Please provide at least one valid contact method (Phone Number or Email).';
    }

    if (email.trim() && !email.includes('@')) {
      errs.email = 'Please enter a valid email address.';
    }

    if (!serviceRequirement) {
      errs.serviceRequirement = 'Please specify the service requirement.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    const parsedBudget = budgetStr ? parseFloat(budgetStr.replace(/,/g, '')) : undefined;

    const payload = {
      contactName,
      companyName: companyName.trim() || `${contactName.trim()}'s Company`,
      phone: phone.trim() !== '+91' ? phone.trim() : undefined,
      email: email.trim() || undefined,
      alternatePhone: alternatePhone.trim() || undefined,
      designation: designation.trim() || undefined,
      serviceRequirement,
      source,
      status,
      priority,
      estimatedBudgetRupees: parsedBudget && !isNaN(parsedBudget) ? parsedBudget : undefined,
      assignedEmployeeId,
      notes: notes.trim() || undefined,
      nextFollowUpDate: nextFollowUpDate || undefined,
      nextFollowUpTime: nextFollowUpDate ? nextFollowUpTime : undefined,
    };

    onSave(payload);
    setIsSubmitting(false);
    onClose();
  };

  const parsedPreviewBudget = budgetStr ? parseFloat(budgetStr.replace(/,/g, '')) : 0;
  const canAssign = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Lead — ${leadToEdit?.leadCode}` : 'Add New Sales Lead'}
      description="Record prospect inquiry, service requirement, and initial follow-up."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errors.contact && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errors.contact}</span>
          </div>
        )}

        {/* Section 1: Contact Information */}
        <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-navy-900 uppercase tracking-wider">
            <User className="w-3.5 h-3.5 text-indigo-600" />
            <span>Prospect & Company Details</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Contact Person Name" required error={errors.contactName}>
              <Input
                placeholder="e.g. Rajesh Sharma"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                autoFocus
              />
            </FormField>

            <FormField label="Company / Organization Name">
              <Input
                placeholder="e.g. Acme Corp Solutions"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </FormField>

            <FormField label="Phone Number (with Country Code)">
              <Input
                placeholder="e.g. +91 98201 12345"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </FormField>

            <FormField label="Email Address" error={errors.email}>
              <Input
                type="email"
                placeholder="e.g. rajesh@acmesuite.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>
          </div>
        </div>

        {/* Section 2: Requirement & Financial Scope (INR) */}
        <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-navy-900 uppercase tracking-wider">
            <Briefcase className="w-3.5 h-3.5 text-indigo-600" />
            <span>Service Requirement & Budget</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Service Requirement" required error={errors.serviceRequirement}>
              <select
                value={serviceRequirement}
                onChange={(e) => setServiceRequirement(e.target.value)}
                className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {SERVICE_REQUIREMENTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </FormField>

            <FormField label="Approximate Budget in INR (₹)">
              <div className="space-y-1">
                <Input
                  type="number"
                  placeholder="e.g. 750000"
                  value={budgetStr}
                  onChange={(e) => setBudgetStr(e.target.value)}
                />
                {parsedPreviewBudget > 0 && (
                  <p className="text-[11px] font-bold text-indigo-700">
                    Preview: {formatINR(parsedPreviewBudget)}
                  </p>
                )}
              </div>
            </FormField>
          </div>
        </div>

        {/* Section 3: Status, Assignment & Follow-up */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FormField label="Lead Status">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as LeadStatus)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Priority Level">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as LeadPriority)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {LEAD_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Assigned Representative">
            <select
              value={assignedEmployeeId}
              onChange={(e) => setAssignedEmployeeId(e.target.value)}
              disabled={!canAssign && !isEditing}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
            >
              {SALES_TEAM_MEMBERS.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.role.split(' ')[0]})</option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Section 4: Scheduled Next Touchpoint (Optional) */}
        {!isEditing && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <FormField label="Next Follow-up Date">
              <Input
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
              />
            </FormField>

            <FormField label="Follow-up Time">
              <Input
                placeholder="e.g. 11:30 AM"
                value={nextFollowUpTime}
                onChange={(e) => setNextFollowUpTime(e.target.value)}
              />
            </FormField>
          </div>
        )}

        {/* Section 5: Notes */}
        <FormField label="Lead Notes / Context">
          <Textarea
            rows={2}
            placeholder="Key discussion points, technical scope notes, or client timing requirements..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>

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
            {isEditing ? 'Save Changes' : 'Save Lead'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
