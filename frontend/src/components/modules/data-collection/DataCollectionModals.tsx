'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  UserPlus,
  Building,
  Mail,
  Phone,
  Globe,
  MapPin,
  Tag,
  DollarSign,
  AlertCircle,
  Copy,
  Check,
  Code,
  QrCode,
  Link as LinkIcon,
  Smartphone,
  Monitor,
  ChevronDown,
  Search,
  Sparkles,
  Zap,
  CheckCircle2,
  Key,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import {
  ProspectRecord,
  createProspect,
  updateProspect,
  createCaptureSource,
  CollectionFormRecord,
  AssigneeOption,
  fetchAssignees,
  fetchMetaIntegrationStatus,
  simulateMetaLead,
  MetaIntegrationStatus,
} from '@/lib/dataCollectionApi';
import { useAuth } from '@/context/AuthContext';

// ==========================================
// SEARCHABLE EMPLOYEE SELECT
// ==========================================
interface SearchableEmployeeSelectProps {
  selectedOwnerName: string;
  selectedOwnerId?: string;
  onSelect: (emp: AssigneeOption) => void;
  label?: string;
}

export function SearchableEmployeeSelect({
  selectedOwnerName,
  selectedOwnerId,
  onSelect,
  label = 'Assigned Owner',
}: SearchableEmployeeSelectProps) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [assignees, setAssignees] = useState<AssigneeOption[]>([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load assignees from backend
  const loadAssignees = useCallback(async (q?: string) => {
    try {
      setLoading(true);
      const res = await fetchAssignees(q);
      setAssignees(res.assignees || []);
    } catch (err) {
      console.error('Failed to load assignees:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadAssignees(search);
    }
  }, [isOpen, search, loadAssignees]);

  // Click outside listener
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside);
      return () => document.removeEventListener('mousedown', handleOutside);
    }
  }, [isOpen]);

  const selectedInitials = (selectedOwnerName || 'User')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white flex items-center justify-between hover:border-slate-300 transition-colors text-left"
      >
        <div className="flex items-center gap-2 truncate">
          <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold text-[9px] flex items-center justify-center flex-shrink-0">
            {selectedInitials}
          </span>
          <span className="font-semibold text-slate-800 truncate">
            {selectedOwnerName}
            {user?.employee?.fullName === selectedOwnerName && (
              <span className="ml-1 text-[10px] font-normal text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                You
              </span>
            )}
          </span>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 ml-2" />
      </button>

      {/* Searchable Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in-50 zoom-in-95 duration-100">
          {/* Search Box */}
          <div className="p-2 border-b border-slate-100 bg-slate-50/50">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, ID, phone, email..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400 text-slate-800"
              />
            </div>
          </div>

          {/* List of Employees */}
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-50">
            {loading ? (
              <div className="p-4 text-center text-xs text-slate-400">Loading employees...</div>
            ) : assignees.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">
                No employees found matching &quot;{search}&quot;
              </div>
            ) : (
              assignees.map((emp) => {
                const isSelected =
                  emp.fullName === selectedOwnerName || emp._id === selectedOwnerId;
                const isYou = user?.employee?.id === emp._id || user?.employee?.fullName === emp.fullName;
                const initials = emp.fullName
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <button
                    key={emp._id}
                    type="button"
                    onClick={() => {
                      onSelect(emp);
                      setIsOpen(false);
                      setSearch('');
                    }}
                    className={`w-full p-2.5 text-left flex items-center justify-between hover:bg-blue-50/50 transition-colors ${
                      isSelected ? 'bg-blue-50/80 font-bold' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {emp.fullName}
                          </span>
                          {isYou && (
                            <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.2 rounded-full">
                              You
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1 rounded">
                            {emp.employeeCode}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                          <span>{emp.designation || emp.department || 'Employee'}</span>
                          {emp.workPhone && <span>• {emp.workPhone}</span>}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <Check className="w-4 h-4 text-blue-600 flex-shrink-0 ml-2" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 1. ADD PROSPECT MODAL
// ==========================================
interface AddProspectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (prospect: ProspectRecord) => void;
}

export function AddProspectModal({ isOpen, onClose, onSuccess }: AddProspectModalProps) {
  const { user } = useAuth();
  const currentUserName = user?.employee?.fullName || 'Aman S.';

  const [companyName, setCompanyName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [website, setWebsite] = useState('');
  const [location, setLocation] = useState('Bengaluru, India');
  const [source, setSource] = useState('Website');
  const [serviceRequirement, setServiceRequirement] = useState('CRM Implementation');
  const [estimatedBudgetRupees, setEstimatedBudgetRupees] = useState('1500000');
  const [assignedOwnerName, setAssignedOwnerName] = useState(currentUserName);
  const [assignedOwnerId, setAssignedOwnerId] = useState<string | undefined>(user?.employee?.id);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (user?.employee?.fullName) {
        setAssignedOwnerName(user.employee.fullName);
        setAssignedOwnerId(user.employee.id);
      }
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setError('Company name is required.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await createProspect({
        companyName: companyName.trim(),
        contactName: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        designation: designation.trim() || undefined,
        alternatePhone: alternatePhone.trim() || undefined,
        website: website.trim() || undefined,
        location: location.trim() || undefined,
        source,
        serviceRequirement,
        estimatedBudgetRupees: Number(estimatedBudgetRupees) || 0,
        assignedOwnerName: assignedOwnerName || user?.employee?.fullName || undefined,
        assignedOwnerId: assignedOwnerId || (user?.employee && assignedOwnerName === user.employee.fullName ? user.employee.id : undefined),
        notes: notes.trim() || undefined,
      });

      onSuccess(res.prospect);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create prospect.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">Add Prospect</h2>
              <p className="text-xs text-slate-500">Collect and stage new inbound prospect data</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-130px)]">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Company & Website */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Nexora Tech Pvt. Ltd."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Website</label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="e.g. www.nexora.com"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Contact Name & Designation */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahul Mehta"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="e.g. Head of Operations"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Phone & Email */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rahul.mehta@nexora.com"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Source & Owner */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Website">Website</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="CSV Import">CSV Import</option>
                  <option value="Referral">Referral</option>
                  <option value="Campaign">Campaign</option>
                  <option value="Manual Entry">Manual Entry</option>
                  <option value="Landing Page">Landing Page</option>
                  <option value="Embedded Forms">Embedded Forms</option>
                  <option value="QR Code">QR Code</option>
                </select>
              </div>
              <div>
                <SearchableEmployeeSelect
                  selectedOwnerName={assignedOwnerName}
                  selectedOwnerId={assignedOwnerId}
                  onSelect={(emp) => {
                    setAssignedOwnerName(emp.fullName);
                    setAssignedOwnerId(emp._id);
                  }}
                />
              </div>
            </div>

            {/* Location & Estimated Budget */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Bengaluru, India"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estimated Budget (₹)</label>
                <input
                  type="number"
                  value={estimatedBudgetRupees}
                  onChange={(e) => setEstimatedBudgetRupees(e.target.value)}
                  placeholder="e.g. 1500000"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Service Requirement */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Interested Service</label>
              <select
                value={serviceRequirement}
                onChange={(e) => setServiceRequirement(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="CRM Implementation">CRM Implementation</option>
                <option value="Custom Software Development">Custom Software Development</option>
                <option value="Cloud Architecture & DevOps">Cloud Architecture & DevOps</option>
                <option value="AI / ML Integration">AI / ML Integration</option>
                <option value="Mobile App Development">Mobile App Development</option>
                <option value="Enterprise Security Audit">Enterprise Security Audit</option>
              </select>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Internal Notes</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Initial prospect context, timeline, or special requirements..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Add Prospect'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 2. EDIT PROSPECT MODAL
// ==========================================
interface EditProspectModalProps {
  isOpen: boolean;
  prospect: ProspectRecord | null;
  onClose: () => void;
  onSuccess: (updated: ProspectRecord) => void;
}

export function EditProspectModal({ isOpen, prospect, onClose, onSuccess }: EditProspectModalProps) {
  const { user } = useAuth();
  const [companyName, setCompanyName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [website, setWebsite] = useState('');
  const [location, setLocation] = useState('');
  const [source, setSource] = useState('Website');
  const [serviceRequirement, setServiceRequirement] = useState('');
  const [assignedOwnerName, setAssignedOwnerName] = useState('Aman S.');
  const [assignedOwnerId, setAssignedOwnerId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && prospect) {
      setCompanyName(prospect.companyName || '');
      setName(prospect.contactPerson?.name || '');
      setEmail(prospect.contactPerson?.email || '');
      setPhone(prospect.contactPerson?.phone || '');
      setDesignation(prospect.contactPerson?.designation || '');
      setWebsite(prospect.website || '');
      setLocation(prospect.location || 'Bengaluru, India');
      setSource(prospect.source || 'Website');
      setServiceRequirement(prospect.serviceRequirement || 'CRM Implementation');
      setAssignedOwnerName(prospect.assignedOwnerName || 'Aman S.');
      setAssignedOwnerId(prospect.assignedOwnerId || undefined);
      setError(null);
    }
  }, [isOpen, prospect]);

  if (!isOpen || !prospect) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      const res = await updateProspect(prospect._id, {
        companyName: companyName.trim(),
        contactPerson: {
          name: name.trim() || undefined,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          designation: designation.trim() || undefined,
        },
        website: website.trim() || undefined,
        location: location.trim() || undefined,
        source,
        serviceRequirement,
        assignedOwnerName,
        assignedOwnerId,
      });

      onSuccess(res.prospect);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update prospect.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">Edit Prospect</h2>
              <p className="text-xs text-slate-500">Update record {prospect.prospectCode}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-130px)]">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Website</label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Website">Website</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="CSV Import">CSV Import</option>
                  <option value="Referral">Referral</option>
                  <option value="Campaign">Campaign</option>
                  <option value="Manual Entry">Manual Entry</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <SearchableEmployeeSelect
                selectedOwnerName={assignedOwnerName}
                selectedOwnerId={assignedOwnerId}
                onSelect={(emp) => {
                  setAssignedOwnerName(emp.fullName);
                  setAssignedOwnerId(emp._id);
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 3. SOURCE SETUP MODAL
// ==========================================
interface SourceSetupModalProps {
  isOpen: boolean;
  source: any;
  onClose: () => void;
}

export function SourceSetupModal({ isOpen, source, onClose }: SourceSetupModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [metaStatus, setMetaStatus] = useState<MetaIntegrationStatus | null>(null);
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationResult, setSimulationResult] = useState<{
    success: boolean;
    prospectCode?: string;
    name?: string;
    message?: string;
  } | null>(null);

  const isMetaSource =
    source?.type === 'meta_ads' ||
    (source?.name && /meta|facebook|instagram/i.test(source.name));

  const loadMetaStatus = useCallback(async () => {
    try {
      setIsLoadingMeta(true);
      const res = await fetchMetaIntegrationStatus();
      setMetaStatus(res);
    } catch (err) {
      console.error('Failed to load Meta integration status:', err);
    } finally {
      setIsLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && isMetaSource) {
      loadMetaStatus();
      setSimulationResult(null);
    }
  }, [isOpen, isMetaSource, loadMetaStatus]);

  if (!isOpen || !source) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSimulateMetaLead = async () => {
    try {
      setIsSimulating(true);
      setSimulationResult(null);
      const res = await simulateMetaLead({
        full_name: 'Rajesh Sharma',
        phone_number: '+91 9876543210',
        email: 'rajesh.sharma@example.com',
        company_name: 'Apex Logistics Pvt Ltd',
        city: 'Bengaluru',
        service: 'CRM Implementation & Lead Automation',
        campaign_name: 'Meta Real Estate Scale 2026',
      });

      setSimulationResult({
        success: true,
        prospectCode: res.prospectCode,
        name: res.prospect?.contactPerson?.name || 'Rajesh Sharma',
        message: `Success! Lead ${res.prospectCode} ingested into CRM list with source "Meta / Facebook Ads".`,
      });

      // Reload counts
      loadMetaStatus();
    } catch (err: any) {
      setSimulationResult({
        success: false,
        message: err.message || 'Failed to simulate Meta lead',
      });
    } finally {
      setIsSimulating(false);
    }
  };

  const defaultMetaWebhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin.replace(':3000', ':5001')}/api/v1/data-collection/webhooks/meta`
      : 'http://localhost:5001/api/v1/data-collection/webhooks/meta';

  const publicUrl = `https://crm.dreambytesolutions.com/forms/${source.sourceId.toLowerCase()}`;
  const embedCode = `<iframe src="${publicUrl}" width="100%" height="600" frameborder="0"></iframe>`;
  const webhookUrl = isMetaSource
    ? metaStatus?.webhookUrl || defaultMetaWebhookUrl
    : `https://api.dreambytesolutions.com/api/v1/data-collection/public/forms/${source.sourceId.toLowerCase()}/submit`;
  const verifyToken = metaStatus?.verifyToken || 'dreambyte_meta_secret_2026';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
              isMetaSource ? 'bg-blue-600 text-white border-blue-700' : 'bg-blue-50 text-blue-600 border-blue-100'
            }`}>
              {isMetaSource ? <Zap className="w-5 h-5 fill-current" /> : <Code className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-navy-900">{source.name} Setup</h2>
                {isMetaSource && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
                    Direct Webhook
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {isMetaSource
                  ? 'Real-time webhook synchronization for Facebook & Instagram Lead Ads'
                  : 'Integration instructions and live credentials'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {/* META-SPECIFIC VIEW */}
          {isMetaSource ? (
            <div className="space-y-4">
              {/* Ready / Status Banner */}
              <div className="p-3.5 rounded-xl border border-blue-100 bg-blue-50/60 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 animate-pulse" />
                  <div>
                    <h4 className="text-xs font-bold text-navy-900">
                      Webhook Architecture Active & Ready
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      The backend webhook receiver is fully operational. Whenever you add your{' '}
                      <code className="px-1 py-0.5 bg-white text-blue-700 font-mono text-[10px] rounded border border-blue-200">
                        META_PAGE_ACCESS_TOKEN
                      </code>{' '}
                      into <code className="text-slate-800 font-mono">backend/.env</code>, live customer fields will sync automatically!
                    </p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-xs font-bold text-navy-900">
                    {metaStatus?.totalMetaLeads ?? source.prospectsCount ?? 0}
                  </span>
                  <span className="block text-[10px] text-slate-400">Total Leads</span>
                </div>
              </div>

              {/* 1. Callback Webhook URL */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-600" />
                    <span>Meta Webhook Callback URL</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal">Paste in developers.facebook.com</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={webhookUrl}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-600 select-all"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(webhookUrl, 'meta_webhook')}
                    className="px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200 flex items-center gap-1 flex-shrink-0"
                  >
                    {copiedKey === 'meta_webhook' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedKey === 'meta_webhook' ? 'Copied' : 'Copy URL'}</span>
                  </button>
                </div>
              </div>

              {/* 2. Verify Token */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-purple-600" />
                    <span>Meta Verify Token (hub.verify_token)</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal">Matches backend/.env</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={verifyToken}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-600 select-all"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(verifyToken, 'meta_token')}
                    className="px-3 py-2 text-xs font-semibold text-purple-600 hover:bg-purple-50 rounded-lg border border-purple-200 flex items-center gap-1 flex-shrink-0"
                  >
                    {copiedKey === 'meta_token' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedKey === 'meta_token' ? 'Copied' : 'Copy Token'}</span>
                  </button>
                </div>
              </div>

              {/* 3. Setup Steps Checklist */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <h5 className="text-[11px] font-bold text-navy-900 uppercase tracking-wider">
                  Quick 4-Step Connection Guide
                </h5>
                <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>
                    Go to <strong className="text-slate-800">developers.facebook.com</strong> &rarr; Select your Meta App.
                  </li>
                  <li>
                    Add <strong className="text-slate-800">Webhooks</strong> &rarr; Select <strong className="text-slate-800">Page / Leadgen</strong>.
                  </li>
                  <li>
                    Paste the <strong>Callback URL</strong> and <strong>Verify Token</strong> above &rarr; Click <em>Verify and Save</em>.
                  </li>
                  <li>
                    Under Meta Business Suite &rarr; System Users, generate token with <code className="text-indigo-600 font-mono text-[10px]">leads_retrieval</code> permission and paste in <code className="text-slate-800 font-mono text-[10px]">backend/.env</code>.
                  </li>
                </ol>
              </div>

              {/* 4. Interactive Simulation Test Tool */}
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h5 className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Test & Verify Meta Flow Now</span>
                    </h5>
                    <p className="text-[11px] text-slate-500">
                      Simulate a live Meta Lead submission to verify duplicate checks, scoring & list appearance.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isSimulating}
                    onClick={handleSimulateMetaLead}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isSimulating ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Zap className="w-3.5 h-3.5 fill-current" />
                    )}
                    <span>{isSimulating ? 'Sending...' : '⚡ Test Meta Lead'}</span>
                  </button>
                </div>

                {simulationResult && (
                  <div className={`p-3 rounded-lg text-xs flex items-center justify-between gap-2 animate-in fade-in ${
                    simulationResult.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
                  }`}>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>{simulationResult.message}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* STANDARD CAPTURE SOURCE VIEW */
            <div className="space-y-4">
              {/* Public Link */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-blue-600" />
                  <span>Public Form URL</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={publicUrl}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-600 select-all"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(publicUrl, 'link')}
                    className="px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200 flex items-center gap-1"
                  >
                    {copiedKey === 'link' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedKey === 'link' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Embed Code */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Code className="w-3.5 h-3.5 text-purple-600" />
                  <span>HTML Embed Code</span>
                </label>
                <div className="relative">
                  <textarea
                    readOnly
                    rows={3}
                    value={embedCode}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-600 select-all"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(embedCode, 'embed')}
                    className="absolute right-2 top-2 px-2.5 py-1 text-xs font-medium text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-md flex items-center gap-1 shadow-2xs"
                  >
                    {copiedKey === 'embed' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'embed' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Webhook API */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-emerald-600" />
                  <span>API Intake Webhook</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={webhookUrl}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-600 select-all"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(webhookUrl, 'webhook')}
                    className="px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200 flex items-center gap-1"
                  >
                    {copiedKey === 'webhook' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedKey === 'webhook' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end px-6 py-4 border-t border-slate-100 bg-slate-50/50">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 4. ADD CAPTURE SOURCE MODAL
// ==========================================
interface AddSourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (source: any) => void;
}

export function AddSourceModal({ isOpen, onClose, onSuccess }: AddSourceModalProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState('website');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Source name is required.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await createCaptureSource({
        name: name.trim(),
        type,
        description: description.trim() || `Channel for ${name.trim()}`,
      });
      onSuccess(res.source);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create source.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <h2 className="text-base font-bold text-navy-900">Add Capture Source</h2>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Source Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Partner Portal Forms"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Source Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              <option value="website">Website Forms</option>
              <option value="landing_page">Landing Page</option>
              <option value="linkedin">LinkedIn</option>
              <option value="referral">Referral</option>
              <option value="campaign">Campaign</option>
              <option value="embedded">Embedded Forms</option>
              <option value="link">Form Link</option>
              <option value="qr">QR Code</option>
              <option value="api">API / Webhook</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe this lead capture source..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              {loading ? 'Creating...' : 'Create Source'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
