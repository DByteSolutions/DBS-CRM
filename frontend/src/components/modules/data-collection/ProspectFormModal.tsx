'use client';

import React, { useState, useEffect } from 'react';
import { Building, User, Phone, Mail, Globe, Briefcase, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Prospect, ProspectIndustry, PROSPECT_INDUSTRIES } from '@/types/prospects';
import { SALES_TEAM_MEMBERS, SERVICE_REQUIREMENTS, LEAD_SOURCES } from '@/mocks/leadsDataConstants';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { formatINR } from '@/lib/currency';
import { useProspects } from '@/context/ProspectContext';
import { useRolePreview } from '@/context/RolePreviewContext';

interface ProspectFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (prospectData: any) => void;
  prospectToEdit?: Prospect | null;
}

export function ProspectFormModal({
  isOpen,
  onClose,
  onSave,
  prospectToEdit,
}: ProspectFormModalProps) {
  const { checkDuplicatesForInput } = useProspects();
  const { role } = useRolePreview();
  const isEditing = Boolean(prospectToEdit);

  // Form State
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState<ProspectIndustry>(PROSPECT_INDUSTRIES[0]);
  const [location, setLocation] = useState('India');
  const [source, setSource] = useState(LEAD_SOURCES[0]);
  const [serviceRequirement, setServiceRequirement] = useState(SERVICE_REQUIREMENTS[0]);
  const [budgetStr, setBudgetStr] = useState('');
  const [assignedEmployeeId, setAssignedEmployeeId] = useState(SALES_TEAM_MEMBERS[0].id);
  const [researchNotes, setResearchNotes] = useState('');

  // Validation & Live Duplicate Radar State
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [duplicateMatches, setDuplicateMatches] = useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (prospectToEdit) {
      setCompanyName(prospectToEdit.companyName);
      setContactName(prospectToEdit.contactPerson.name || '');
      setPhone(prospectToEdit.contactPerson.phone || '');
      setEmail(prospectToEdit.contactPerson.email || '');
      setAlternatePhone(prospectToEdit.contactPerson.alternatePhone || '');
      setDesignation(prospectToEdit.contactPerson.designation || '');
      setWebsite(prospectToEdit.website || '');
      setIndustry(prospectToEdit.industry);
      setLocation(prospectToEdit.location || 'India');
      setSource(prospectToEdit.source);
      setServiceRequirement(prospectToEdit.serviceRequirement || SERVICE_REQUIREMENTS[0]);
      setBudgetStr(prospectToEdit.estimatedBudgetRupees ? prospectToEdit.estimatedBudgetRupees.toString() : '');
      setAssignedEmployeeId(prospectToEdit.assignedTo.id);
      setResearchNotes(prospectToEdit.researchNotes || '');
    } else {
      setCompanyName('');
      setContactName('');
      setPhone('+91 ');
      setEmail('');
      setAlternatePhone('');
      setDesignation('');
      setWebsite('');
      setIndustry(PROSPECT_INDUSTRIES[0]);
      setLocation('India');
      setSource(LEAD_SOURCES[0]);
      setServiceRequirement(SERVICE_REQUIREMENTS[0]);
      setBudgetStr('');
      setAssignedEmployeeId(SALES_TEAM_MEMBERS[0].id);
      setResearchNotes('');
    }
    setErrors({});
    setDuplicateMatches([]);
  }, [prospectToEdit, isOpen]);

  // Live duplicate check on blur or field change
  const runLiveDuplicateCheck = () => {
    if (!email.trim() && !phone.trim() && !website.trim()) {
      setDuplicateMatches([]);
      return;
    }
    const matches = checkDuplicatesForInput(
      { email, phone, website, companyName },
      prospectToEdit?.id
    );
    setDuplicateMatches(matches);
  };

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};

    if (!companyName.trim()) {
      errs.companyName = 'Company or business name is required.';
    }

    const trimmedPhone = phone.replace('+91', '').trim();
    const hasPhone = trimmedPhone.length >= 7;
    const hasEmail = email.trim().length > 3 && email.includes('@');
    const hasWebsite = website.trim().length > 3;

    if (!hasPhone && !hasEmail && !hasWebsite) {
      errs.identifier = 'Please provide at least one useful research identifier (Phone, Email, or Website Domain).';
    }

    if (email.trim() && !email.includes('@')) {
      errs.email = 'Please enter a valid email address.';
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
      companyName: companyName.trim(),
      contactName: contactName.trim() || undefined,
      phone: phone.trim() !== '+91' ? phone.trim() : undefined,
      email: email.trim() || undefined,
      alternatePhone: alternatePhone.trim() || undefined,
      designation: designation.trim() || undefined,
      website: website.trim() || undefined,
      industry,
      location: location.trim() || undefined,
      source,
      serviceRequirement,
      estimatedBudgetRupees: parsedBudget && !isNaN(parsedBudget) ? parsedBudget : undefined,
      assignedEmployeeId,
      researchNotes: researchNotes.trim() || undefined,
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
      title={isEditing ? `Edit Prospect — ${prospectToEdit?.prospectCode}` : 'Add Business Prospect'}
      description="Capture raw prospect records, research findings, and company identifiers."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errors.identifier && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>{errors.identifier}</span>
          </div>
        )}

        {/* Live Duplicate Radar Notification */}
        {duplicateMatches.length > 0 && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5 text-xs text-amber-900">
            <div className="flex items-center gap-2 font-bold text-amber-800">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>Duplicate Radar Warning ({duplicateMatches.length} match detected)</span>
            </div>
            {duplicateMatches.map((m, idx) => (
              <p key={idx} className="text-[11px] text-amber-800 pl-6">
                • {m.reason}
              </p>
            ))}
            <p className="text-[10px] text-slate-500 pl-6 italic">
              Record will be flagged for review to prevent accidental duplicate pipelines.
            </p>
          </div>
        )}

        {/* Section 1: Company & Core Identifiers */}
        <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-navy-900 uppercase tracking-wider">
            <Building className="w-3.5 h-3.5 text-indigo-600" />
            <span>Company & Website Identifiers</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Company or Business Name" required error={errors.companyName}>
              <Input
                placeholder="e.g. NexGen Cloud Systems"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                autoFocus
              />
            </FormField>

            <FormField label="Website or Domain URL">
              <Input
                placeholder="e.g. https://nexgencloud.io"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                onBlur={runLiveDuplicateCheck}
              />
            </FormField>

            <FormField label="Industry Vertical">
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value as ProspectIndustry)}
                className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {PROSPECT_INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>{ind}</option>
                ))}
              </select>
            </FormField>

            <FormField label="Location / City">
              <Input
                placeholder="e.g. Bengaluru, Karnataka"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </FormField>
          </div>
        </div>

        {/* Section 2: Contact Information */}
        <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-navy-900 uppercase tracking-wider">
            <User className="w-3.5 h-3.5 text-indigo-600" />
            <span>Contact Person & Touchpoint Channels</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Contact Person Name">
              <Input
                placeholder="e.g. Aditya Kashyap"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </FormField>

            <FormField label="Designation / Role">
              <Input
                placeholder="e.g. VP of Engineering"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
              />
            </FormField>

            <FormField label="Phone Number (with Country Code)">
              <Input
                placeholder="e.g. +91 98450 11223"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onBlur={runLiveDuplicateCheck}
              />
            </FormField>

            <FormField label="Email Address" error={errors.email}>
              <Input
                type="email"
                placeholder="e.g. aditya.k@nexgencloud.io"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={runLiveDuplicateCheck}
              />
            </FormField>
          </div>
        </div>

        {/* Section 3: Requirement, Budget (INR) & Assignment */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FormField label="Expected Service Requirement">
            <select
              value={serviceRequirement}
              onChange={(e) => setServiceRequirement(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {SERVICE_REQUIREMENTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Estimated Budget in INR (₹)">
            <div className="space-y-1">
              <Input
                type="number"
                placeholder="e.g. 850000"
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

          <FormField label="Assigned Staff">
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

        {/* Section 4: Notes */}
        <FormField label="Research Notes & Qualification Criteria">
          <Textarea
            rows={2}
            placeholder="Market research insights, tech stack findings, company employee count..."
            value={researchNotes}
            onChange={(e) => setResearchNotes(e.target.value)}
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
            {isEditing ? 'Save Changes' : 'Save Prospect'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
