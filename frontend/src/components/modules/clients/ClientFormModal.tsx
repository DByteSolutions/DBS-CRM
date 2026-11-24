'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Phone,
  Mail,
  Globe,
  User,
  Briefcase,
  MapPin,
  FileText,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Client,
  ClientStatus,
  CLIENT_STATUSES,
  CLIENT_SERVICE_CATEGORIES,
  DuplicateClientMatch,
} from '@/types/clients';
import { SALES_TEAM_MEMBERS } from '@/mocks/leadsDataConstants';
import { useClients, AddClientInput } from '@/context/ClientContext';
import { useLeads } from '@/context/LeadContext';

interface ClientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientToEdit?: Client | null;
}

export function ClientFormModal({
  isOpen,
  onClose,
  clientToEdit,
}: ClientFormModalProps) {
  const { addClient, updateClient, checkDuplicates } = useClients();
  const { leads } = useLeads();

  // Form State
  const [companyName, setCompanyName] = useState('');
  const [serviceCategory, setServiceCategory] = useState<string>(CLIENT_SERVICE_CATEGORIES[0]);
  const [serviceRequirement, setServiceRequirement] = useState('');
  const [contactName, setContactName] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('India');
  const [billingStreet, setBillingStreet] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [taxIdOrGst, setTaxIdOrGst] = useState('');
  const [assignedManagerId, setAssignedManagerId] = useState(SALES_TEAM_MEMBERS[3].id);
  const [status, setStatus] = useState<ClientStatus>('Active');
  const [notes, setNotes] = useState('');
  const [relatedLeadId, setRelatedLeadId] = useState('');

  // UI accordion state for advanced sections
  const [showLocationSection, setShowLocationSection] = useState(false);
  const [showTaxSection, setShowTaxSection] = useState(false);
  const [showNotesSection, setShowNotesSection] = useState(false);

  // Validation Errors
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateClientMatch[]>([]);
  const [dismissDuplicateWarning, setDismissDuplicateWarning] = useState(false);

  // Populate edit fields
  useEffect(() => {
    if (clientToEdit) {
      setCompanyName(clientToEdit.companyName);
      setServiceCategory(clientToEdit.serviceCategory);
      setServiceRequirement(clientToEdit.serviceRequirement || '');
      setContactName(clientToEdit.primaryContact.fullName);
      setDesignation(clientToEdit.primaryContact.designation);
      setPhone(clientToEdit.primaryContact.phone);
      setEmail(clientToEdit.primaryContact.email);
      setWebsite(clientToEdit.website || '');
      setIndustry(clientToEdit.industry || '');
      setCity(clientToEdit.billingAddress.city);
      setState(clientToEdit.billingAddress.state);
      setCountry(clientToEdit.billingAddress.country || 'India');
      setBillingStreet(clientToEdit.billingAddress.street);
      setPostalCode(clientToEdit.billingAddress.postalCode);
      setTaxIdOrGst(clientToEdit.taxIdOrGst || '');
      setAssignedManagerId(clientToEdit.accountManager.id);
      setStatus(clientToEdit.status);
      setNotes(clientToEdit.notes || '');
      setRelatedLeadId(clientToEdit.originatingLeadId || '');
    } else {
      // Reset form for create
      setCompanyName('');
      setServiceCategory(CLIENT_SERVICE_CATEGORIES[0]);
      setServiceRequirement('');
      setContactName('');
      setDesignation('');
      setPhone('');
      setEmail('');
      setWebsite('');
      setIndustry('');
      setCity('');
      setState('');
      setCountry('India');
      setBillingStreet('');
      setPostalCode('');
      setTaxIdOrGst('');
      setAssignedManagerId(SALES_TEAM_MEMBERS[3].id);
      setStatus('Active');
      setNotes('');
      setRelatedLeadId('');
    }
    setErrors({});
    setDuplicateMatches([]);
    setDismissDuplicateWarning(false);
  }, [clientToEdit, isOpen]);

  // Real-time Duplicate Check
  useEffect(() => {
    if (!companyName && !email && !phone && !website) {
      setDuplicateMatches([]);
      return;
    }

    const matches = checkDuplicates(
      {
        companyName,
        email,
        phone,
        website,
      },
      clientToEdit?.id
    );

    setDuplicateMatches(matches);
  }, [companyName, email, phone, website, checkDuplicates, clientToEdit]);

  // Validate form
  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!companyName.trim()) {
      errs.companyName = 'Client / Company Name is required.';
    }

    if (!serviceCategory.trim()) {
      errs.serviceCategory = 'Service category is required.';
    }

    // At least one valid contact method required: email or phone
    const hasPhone = phone.trim().length > 0;
    const hasEmail = email.trim().length > 0;

    if (!hasPhone && !hasEmail) {
      errs.contactMethod = 'Please provide at least one valid contact method (Phone or Email).';
    }

    if (hasEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Please enter a valid business email address.';
    }

    if (taxIdOrGst.trim() && taxIdOrGst.trim().length > 0) {
      if (taxIdOrGst.trim().length < 8) {
        errs.taxIdOrGst = 'Please enter a valid GSTIN / Corporate Tax ID (minimum 8 characters).';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit Handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    if (clientToEdit) {
      // Update existing client
      const assignedEmp = SALES_TEAM_MEMBERS.find((m) => m.id === assignedManagerId) || clientToEdit.accountManager;

      updateClient(clientToEdit.id, {
        companyName: companyName.trim(),
        serviceCategory,
        serviceRequirement: serviceRequirement.trim() || serviceCategory,
        website: website.trim() || undefined,
        domain: website ? website.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0] : undefined,
        industry: industry.trim() || clientToEdit.industry,
        status,
        accountManager: {
          id: assignedEmp.id,
          name: assignedEmp.name,
          email: assignedEmp.email,
          role: assignedEmp.role,
        },
        primaryContact: {
          ...clientToEdit.primaryContact,
          fullName: contactName.trim() || clientToEdit.primaryContact.fullName,
          designation: designation.trim() || clientToEdit.primaryContact.designation,
          phone: phone.trim() || clientToEdit.primaryContact.phone,
          email: email.trim() || clientToEdit.primaryContact.email,
        },
        billingAddress: {
          street: billingStreet.trim() || clientToEdit.billingAddress.street,
          city: city.trim() || clientToEdit.billingAddress.city,
          state: state.trim() || clientToEdit.billingAddress.state,
          postalCode: postalCode.trim() || clientToEdit.billingAddress.postalCode,
          country: country.trim() || clientToEdit.billingAddress.country,
        },
        taxIdOrGst: taxIdOrGst.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      // Create new client
      addClient({
        companyName,
        serviceCategory,
        serviceRequirement,
        contactName,
        designation,
        phone,
        email,
        website,
        industry,
        city,
        state,
        country,
        billingStreet,
        postalCode,
        taxIdOrGst,
        assignedManagerId,
        status,
        notes,
        relatedLeadId: relatedLeadId || undefined,
      });
    }

    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={clientToEdit ? 'Edit Client Account' : 'Add New Client'}
      description={
        clientToEdit
          ? `Updating corporate account ${clientToEdit.clientCode}`
          : 'Create a new corporate client account. Required fields are kept to a minimum for quick onboarding.'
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
            {clientToEdit ? 'Save Changes' : 'Create Client'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Real-time Duplicate Warning Banner */}
        {duplicateMatches.length > 0 && !dismissDuplicateWarning && (
          <div className="p-3 bg-amber-50/90 border border-amber-200 rounded-xl space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Potential Duplicate Record Detected</span>
              </div>
              <button
                type="button"
                onClick={() => setDismissDuplicateWarning(true)}
                className="text-[11px] text-amber-700 hover:underline font-semibold"
              >
                Dismiss
              </button>
            </div>
            <div className="space-y-1 text-amber-800 text-[11px]">
              {duplicateMatches.map((m, idx) => (
                <div key={idx} className="flex items-start gap-1">
                  <span className="font-semibold">• {m.matchedEntity} &lsquo;{m.matchedName}&rsquo; ({m.matchedWithCode}):</span>
                  <span>{m.reason}</span>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-amber-700 italic">
              Note: This is a non-blocking check. If this is an independent legal entity, division, or affiliate, you may proceed.
            </p>
          </div>
        )}

        {/* Global Contact Method Error */}
        {errors.contactMethod && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{errors.contactMethod}</span>
          </div>
        )}

        {/* =========================================================================
            SECTION 1: Core Company & Contact Information (Mandatory + Primary)
            ========================================================================= */}
        <div className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200/80 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-navy-900 uppercase tracking-wider pb-1 border-b border-slate-200/60">
            <Building2 className="w-3.5 h-3.5 text-indigo-600" />
            <span>Core Account & Contact Details</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Company Name (Required) */}
            <FormField label="Client / Company Name" required error={errors.companyName}>
              <Input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Acme Technologies Pvt Ltd"
                error={!!errors.companyName}
              />
            </FormField>

            {/* Service Category (Required) */}
            <FormField label="Service Category" required error={errors.serviceCategory}>
              <select
                value={serviceCategory}
                onChange={(e) => setServiceCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {CLIENT_SERVICE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {/* Service Requirement Summary */}
          <FormField label="Service Scope / Deliverable Requirement">
            <Input
              type="text"
              value={serviceRequirement}
              onChange={(e) => setServiceRequirement(e.target.value)}
              placeholder="e.g. Automated warehouse logistics portal and real-time fleet telemetry"
            />
          </FormField>

          {/* Primary Contact Person Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <FormField label="Primary Contact Full Name">
              <Input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="e.g. Vikramaditya Sengupta"
              />
            </FormField>

            <FormField label="Designation / Role">
              <Input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Vice President of Engineering"
              />
            </FormField>
          </div>

          {/* Phone & Email (At least one required) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Phone Number" error={errors.phone}>
              <Input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 98201 44521"
                error={!!errors.phone}
              />
            </FormField>

            <FormField label="Business Email" error={errors.email}>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. contact@acmetech.in"
                error={!!errors.email}
              />
            </FormField>
          </div>
        </div>

        {/* =========================================================================
            SECTION 2: Account Management & Commercial Ownership
            ========================================================================= */}
        <div className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200/80 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-navy-900 uppercase tracking-wider pb-1 border-b border-slate-200/60">
            <User className="w-3.5 h-3.5 text-indigo-600" />
            <span>Account Ownership & Status</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Account Manager */}
            <FormField label="Assigned Account Manager">
              <select
                value={assignedManagerId}
                onChange={(e) => setAssignedManagerId(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              >
                {SALES_TEAM_MEMBERS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </FormField>

            {/* Client Status */}
            <FormField label="Account Status">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ClientStatus)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              >
                {CLIENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </FormField>

            {/* Industry */}
            <FormField label="Industry / Sector">
              <Input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g. Healthcare, Fintech, Logistics"
              />
            </FormField>
          </div>

          {/* Website URL */}
          <FormField label="Company Website">
            <Input
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="e.g. https://www.acmetech.in"
            />
          </FormField>
        </div>

        {/* =========================================================================
            SECTION 3: Collapsible Location & Billing Address
            ========================================================================= */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowLocationSection(!showLocationSection)}
            className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-700 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-indigo-500" />
              <span>Billing Address & Location (Optional)</span>
            </span>
            {showLocationSection ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>

          {showLocationSection && (
            <div className="p-3.5 space-y-3 bg-white border-t border-slate-200">
              <FormField label="Street Address">
                <Input
                  type="text"
                  value={billingStreet}
                  onChange={(e) => setBillingStreet(e.target.value)}
                  placeholder="e.g. Plot 42, Electronics City Phase 1, Hosur Road"
                />
              </FormField>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <FormField label="City">
                  <Input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Bengaluru"
                  />
                </FormField>
                <FormField label="State">
                  <Input
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="Karnataka"
                  />
                </FormField>
                <FormField label="Postal Code">
                  <Input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="560100"
                  />
                </FormField>
                <FormField label="Country">
                  <Input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="India"
                  />
                </FormField>
              </div>
            </div>
          )}
        </div>

        {/* =========================================================================
            SECTION 4: Collapsible Tax & Related Lead / Deal Lineage
            ========================================================================= */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTaxSection(!showTaxSection)}
            className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-700 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-indigo-500" />
              <span>GSTIN & Related Pipeline Lineage (Optional)</span>
            </span>
            {showTaxSection ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>

          {showTaxSection && (
            <div className="p-3.5 space-y-3 bg-white border-t border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="GSTIN / Corporate Tax ID" error={errors.taxIdOrGst}>
                  <Input
                    type="text"
                    value={taxIdOrGst}
                    onChange={(e) => setTaxIdOrGst(e.target.value.toUpperCase())}
                    placeholder="e.g. 29AAACA2101K1ZV"
                    error={!!errors.taxIdOrGst}
                  />
                </FormField>

                <FormField label="Originating Lead Association">
                  <select
                    value={relatedLeadId}
                    onChange={(e) => setRelatedLeadId(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">None / Direct Client</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.companyName} ({l.leadCode} - {l.status})
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
            </div>
          )}
        </div>

        {/* =========================================================================
            SECTION 5: Collapsible Internal Notes
            ========================================================================= */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowNotesSection(!showNotesSection)}
            className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-700 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-indigo-500" />
              <span>Account Notes & Onboarding Instructions (Optional)</span>
            </span>
            {showNotesSection ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>

          {showNotesSection && (
            <div className="p-3.5 bg-white border-t border-slate-200">
              <FormField label="Notes">
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Record steering committee schedules, key relationship nuances, or technical constraints..."
                  rows={3}
                />
              </FormField>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
