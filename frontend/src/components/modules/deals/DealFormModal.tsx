'use client';

import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  User,
  Building2,
  Calendar,
  AlertTriangle,
  Clock,
  Sparkles,
  Info,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Deal,
  DealStage,
  DEAL_STAGES,
  DealPriority,
  DEAL_PRIORITIES,
  DEFAULT_STAGE_PROBABILITIES,
} from '@/types/deals';
import { CLIENT_SERVICE_CATEGORIES } from '@/types/clients';
import { SALES_TEAM_MEMBERS } from '@/mocks/leadsDataConstants';
import { useDeals, CreateDealInput } from '@/context/DealContext';
import { useLeads } from '@/context/LeadContext';
import { formatINR } from '@/lib/currency';

interface DealFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  dealToEdit?: Deal | null;
}

export function DealFormModal({
  isOpen,
  onClose,
  dealToEdit,
}: DealFormModalProps) {
  const { createDeal, updateDeal } = useDeals();
  const { leads } = useLeads();

  // Form State
  const [title, setTitle] = useState('');
  const [leadId, setLeadId] = useState('');
  const [dealValueRupees, setDealValueRupees] = useState<number>(500000);
  const [dealValueRaw, setDealValueRaw] = useState('500000');
  const [salesOwnerId, setSalesOwnerId] = useState(SALES_TEAM_MEMBERS[3].id);
  const [stage, setStage] = useState<DealStage>('Qualification');
  const [probabilityPercent, setProbabilityPercent] = useState<number>(20);
  const [priority, setPriority] = useState<DealPriority>('Medium');
  const [serviceCategory, setServiceCategory] = useState<string>(CLIENT_SERVICE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [expectedClosingDate, setExpectedClosingDate] = useState('2026-12-31');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Populate data when editing or opening
  useEffect(() => {
    if (dealToEdit) {
      setTitle(dealToEdit.title);
      setLeadId(dealToEdit.leadId);
      setDealValueRupees(dealToEdit.dealValueRupees);
      setDealValueRaw(String(dealToEdit.dealValueRupees));
      setSalesOwnerId(dealToEdit.salesOwner.id);
      setStage(dealToEdit.stage);
      setProbabilityPercent(dealToEdit.probabilityPercent);
      setPriority(dealToEdit.priority);
      setServiceCategory(dealToEdit.serviceCategory);
      setDescription(dealToEdit.description || '');
      setExpectedClosingDate(dealToEdit.expectedClosingDate || '2026-12-31');
      setNextFollowUpDate(dealToEdit.nextFollowUpDate || '');
      setNotes('');
    } else {
      // Default to the first available lead
      const defaultLead = leads[0];
      setTitle(defaultLead ? `${defaultLead.companyName} Implementation` : 'New Sales Opportunity');
      setLeadId(defaultLead ? defaultLead.id : '');
      setDealValueRupees(defaultLead?.estimatedBudgetRupees || 500000);
      setDealValueRaw(String(defaultLead?.estimatedBudgetRupees || 500000));
      setSalesOwnerId(SALES_TEAM_MEMBERS[3].id);
      setStage('Qualification');
      setProbabilityPercent(DEFAULT_STAGE_PROBABILITIES.Qualification);
      setPriority('Medium');
      setServiceCategory(CLIENT_SERVICE_CATEGORIES[0]);
      setDescription('');
      setExpectedClosingDate('2026-12-31');
      setNextFollowUpDate('');
      setNotes('');
    }
    setErrors({});
  }, [dealToEdit, isOpen, leads]);

  // When Lead is selected in Create mode, auto-fill company and service
  const handleLeadSelect = (selectedLeadId: string) => {
    setLeadId(selectedLeadId);
    const lead = leads.find((l) => l.id === selectedLeadId);
    if (lead) {
      if (!dealToEdit) {
        setTitle(`${lead.companyName} — Commercial Contract`);
      }
      if (lead.estimatedBudgetRupees) {
        setDealValueRupees(lead.estimatedBudgetRupees);
        setDealValueRaw(String(lead.estimatedBudgetRupees));
      }
      if (lead.serviceRequirement) {
        setServiceCategory(lead.serviceRequirement);
      }
      if (lead.assignedTo) {
        setSalesOwnerId(lead.assignedTo.id);
      }
    }
  };

  // Sync stage with default probability
  const handleStageSelect = (newStage: DealStage) => {
    setStage(newStage);
    setProbabilityPercent(DEFAULT_STAGE_PROBABILITIES[newStage]);
  };

  const handleValueChange = (valStr: string) => {
    setDealValueRaw(valStr);
    const parsed = parseInt(valStr.replace(/\D/g, ''), 10);
    setDealValueRupees(isNaN(parsed) ? 0 : parsed);
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!title.trim()) {
      errs.title = 'Deal Title is required.';
    }
    if (!leadId) {
      errs.leadId = 'Please select a related qualified Lead.';
    }
    if (!dealValueRupees || dealValueRupees <= 0) {
      errs.dealValue = 'Please enter a valid deal amount in INR (greater than ₹0).';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    if (dealToEdit) {
      const assignedOwner =
        SALES_TEAM_MEMBERS.find((m) => m.id === salesOwnerId) || dealToEdit.salesOwner;

      updateDeal(dealToEdit.id, {
        title: title.trim(),
        dealValueRupees,
        stage,
        probabilityPercent,
        priority,
        serviceCategory,
        description: description.trim() || undefined,
        expectedClosingDate,
        nextFollowUpDate: nextFollowUpDate || undefined,
        salesOwner: assignedOwner,
      });
    } else {
      createDeal({
        title: title.trim(),
        leadId,
        dealValueRupees,
        salesOwnerId,
        stage,
        probabilityPercent,
        priority,
        serviceCategory,
        description: description.trim() || undefined,
        expectedClosingDate,
        nextFollowUpDate: nextFollowUpDate || undefined,
        notes: notes.trim() || undefined,
      });
    }

    onClose();
  };

  const selectedLead = leads.find((l) => l.id === leadId);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={dealToEdit ? 'Edit Sales Deal' : 'Create New Deal'}
      description={
        dealToEdit
          ? `Editing commercial opportunity ${dealToEdit.dealCode}`
          : 'Instantiate a new sales deal from an existing qualified lead. Company information is imported automatically.'
      }
      maxWidth="xl"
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
            {dealToEdit ? 'Save Deal Changes' : 'Create Deal in Pipeline'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Deal Title (Required) */}
        <FormField label="Deal Title / Project Headline" required error={errors.title}>
          <Input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Acme Technologies — Enterprise Logistics Engine"
            error={!!errors.title}
          />
        </FormField>

        {/* Lead Selection (Required) */}
        <div className="p-3 bg-indigo-50/40 rounded-xl border border-indigo-100 space-y-2">
          <FormField label="Related Originating Lead" required error={errors.leadId}>
            <select
              value={leadId}
              onChange={(e) => handleLeadSelect(e.target.value)}
              disabled={!!dealToEdit}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">-- Select Qualified Lead --</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.companyName} ({l.leadCode} — {l.status})
                </option>
              ))}
            </select>
          </FormField>

          {/* Auto-populated Lead Summary */}
          {selectedLead && (
            <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-indigo-100">
              <span className="font-semibold text-indigo-900">
                Contact: {selectedLead.contactPerson.name} ({selectedLead.contactPerson.designation || 'Stakeholder'})
              </span>
              <span>{selectedLead.contactPerson.phone || selectedLead.contactPerson.email}</span>
            </div>
          )}
        </div>

        {/* Deal Value in INR (Required) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Deal Amount in INR (₹)" required error={errors.dealValue}>
            <Input
              type="text"
              value={dealValueRaw}
              onChange={(e) => handleValueChange(e.target.value)}
              placeholder="e.g. 1500000"
              error={!!errors.dealValue}
            />
            <span className="text-[11px] text-indigo-600 font-bold mt-1 block">
              Preview: {formatINR(dealValueRupees)}
            </span>
          </FormField>

          {/* Service Category */}
          <FormField label="Service Requirement Category">
            <select
              value={serviceCategory}
              onChange={(e) => setServiceCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              {CLIENT_SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Stage & Probability */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FormField label="Initial Pipeline Stage">
            <select
              value={stage}
              onChange={(e) => handleStageSelect(e.target.value as DealStage)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              {DEAL_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Win Probability (%)">
            <Input
              type="number"
              min={0}
              max={100}
              value={probabilityPercent}
              onChange={(e) => setProbabilityPercent(Number(e.target.value))}
            />
          </FormField>

          <FormField label="Deal Priority">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as DealPriority)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              {DEAL_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p} Priority
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Owner & Close Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Sales Owner / Representative">
            <select
              value={salesOwnerId}
              onChange={(e) => setSalesOwnerId(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              {SALES_TEAM_MEMBERS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Target Closing Date">
            <Input
              type="date"
              value={expectedClosingDate}
              onChange={(e) => setExpectedClosingDate(e.target.value)}
            />
          </FormField>
        </div>

        {/* Optional Description / Scope */}
        <FormField label="Deal Scope / Project Deliverable Description">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Record deliverable details, SLA agreements, or deployment milestones..."
            rows={2}
          />
        </FormField>
      </form>
    </Modal>
  );
}
