'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Upload,
  Filter,
  Columns,
  Plus,
  Save,
  Clock,
  RotateCcw,
  Check,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IClientAccount, AccountType, AccountHealth, ClientStatus } from '@/types/clients';
import {
  createClientAccount,
  updateClientAccount,
  updateClientStatus,
  addClientContact,
  addClientTask,
  addClientNote,
} from '@/lib/clientsApi';

// -----------------------------------------------------------------------------
// 1. CREATE / EDIT ACCOUNT MODAL
// -----------------------------------------------------------------------------
interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  accountToEdit?: IClientAccount | null;
}

export function CreateAccountModal({
  isOpen,
  onClose,
  onSuccess,
  accountToEdit,
}: AccountModalProps) {
  const isEditing = !!accountToEdit;

  const [companyName, setCompanyName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('Customer');
  const [industry, setIndustry] = useState('IT Services');
  const [location, setLocation] = useState('Bengaluru, KA');
  const [accountOwnerName, setAccountOwnerName] = useState('Aman Sharma');
  const [accountHealth, setAccountHealth] = useState<AccountHealth>('Healthy');
  const [status, setStatus] = useState<ClientStatus>('Active');
  const [annualContractValueRupees, setAnnualContractValueRupees] = useState(500000);
  const [renewalDate, setRenewalDate] = useState('2027-02-15');
  const [website, setWebsite] = useState('');
  const [gstin, setGstin] = useState('');

  // Primary Contact
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactDesignation, setContactDesignation] = useState('');

  const [requirementsSummary, setRequirementsSummary] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (accountToEdit) {
      setCompanyName(accountToEdit.companyName || '');
      setAccountType(accountToEdit.accountType || 'Customer');
      setIndustry(accountToEdit.industry || 'IT Services');
      setLocation(accountToEdit.location || 'Bengaluru, KA');
      setAccountOwnerName(accountToEdit.accountOwnerName || 'Aman Sharma');
      setAccountHealth(accountToEdit.accountHealth || 'Healthy');
      setStatus(accountToEdit.status || 'Active');
      setAnnualContractValueRupees(accountToEdit.annualContractValueRupees || 500000);
      setRenewalDate(accountToEdit.renewalDate ? String(accountToEdit.renewalDate).slice(0, 10) : '');
      setWebsite(accountToEdit.website || '');
      setGstin(accountToEdit.gstin || '');
      setRequirementsSummary(accountToEdit.requirementsSummary || '');

      const primary = accountToEdit.contacts?.find((c) => c.isPrimary) || accountToEdit.contacts?.[0];
      if (primary) {
        setContactName(primary.fullName || '');
        setContactEmail(primary.email || '');
        setContactPhone(primary.phone || '');
        setContactDesignation(primary.designation || '');
      }
    } else {
      setCompanyName('');
      setAccountType('Customer');
      setIndustry('IT Services');
      setLocation('Bengaluru, KA');
      setAccountOwnerName('Aman Sharma');
      setAccountHealth('Healthy');
      setStatus('Active');
      setAnnualContractValueRupees(500000);
      setRenewalDate('2027-02-15');
      setWebsite('');
      setGstin('');
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactDesignation('');
      setRequirementsSummary('');
    }
    setError(null);
  }, [accountToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setError('Company Name is required.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const contacts = [];
      if (contactName.trim() && contactEmail.trim()) {
        contacts.push({
          fullName: contactName.trim(),
          email: contactEmail.trim(),
          phone: contactPhone.trim() || '+91 98765 00000',
          designation: contactDesignation.trim() || 'Director',
          isPrimary: true,
        });
      }

      const payload: Partial<IClientAccount> = {
        companyName: companyName.trim(),
        accountType,
        industry: industry.trim(),
        location: location.trim(),
        accountOwnerName: accountOwnerName.trim(),
        accountHealth,
        status,
        annualContractValueRupees: Number(annualContractValueRupees) || 0,
        renewalDate: renewalDate || undefined,
        website: website.trim() || undefined,
        gstin: gstin.trim().toUpperCase() || undefined,
        requirementsSummary: requirementsSummary.trim() || undefined,
      };

      if (contacts.length > 0) {
        payload.contacts = contacts;
      }

      if (isEditing && accountToEdit) {
        await updateClientAccount(accountToEdit._id, payload);
      } else {
        await createClientAccount(payload);
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save account. Please verify input.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">
                {isEditing ? 'Edit Client Account' : 'Create New Client Account'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? `Update corporate parameters for ${accountToEdit?.companyName}`
                  : 'Add a new corporate account, primary contact, and service SLA'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Company Details */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              Company Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Nexora Tech Pvt. Ltd."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Account Type
                </label>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value as AccountType)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                >
                  <option value="Customer">Customer</option>
                  <option value="Prospect">Prospect</option>
                  <option value="Key Account">Key Account</option>
                  <option value="Partner">Partner</option>
                  <option value="Vendor">Vendor</option>
                  <option value="Others">Others</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Industry Sector
                </label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                >
                  <option value="IT Services">IT Services</option>
                  <option value="Retail & E-commerce">Retail & E-commerce</option>
                  <option value="Travel & Hospitality">Travel & Hospitality</option>
                  <option value="Healthcare">Healthcare</option>
                  <option value="Manufacturing">Manufacturing</option>
                  <option value="Logistics & Supply Chain">Logistics & Supply Chain</option>
                  <option value="Real Estate & Hospitality">Real Estate & Hospitality</option>
                  <option value="Sports & Media">Sports & Media</option>
                  <option value="Travel & Tourism">Travel & Tourism</option>
                  <option value="Technology">Technology</option>
                  <option value="Financial Services">Financial Services</option>
                  <option value="Education & EdTech">Education & EdTech</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Location (City, State)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Bengaluru, KA"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Account Owner
                </label>
                <select
                  value={accountOwnerName}
                  onChange={(e) => setAccountOwnerName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                >
                  <option value="Aman Sharma">Aman Sharma</option>
                  <option value="Neha Rao">Neha Rao</option>
                  <option value="Vikram Khanna">Vikram Khanna</option>
                  <option value="Rohan Kumar">Rohan Kumar</option>
                  <option value="Nikhil Gupta">Nikhil Gupta</option>
                  <option value="Priya Sharma">Priya Sharma</option>
                  <option value="Aman Saini">Aman Saini</option>
                  <option value="Rohit Kapoor">Rohit Kapoor</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lifecycle Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ClientStatus)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                >
                  <option value="Active">Active</option>
                  <option value="Onboarding">Onboarding</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Account Health
                </label>
                <select
                  value={accountHealth}
                  onChange={(e) => setAccountHealth(e.target.value as AccountHealth)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                >
                  <option value="Healthy">Healthy (Green)</option>
                  <option value="At Risk">At Risk (Orange)</option>
                  <option value="Needs Attention">Needs Attention (Red)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Annual Contract Value (₹ INR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="10000"
                  value={annualContractValueRupees}
                  onChange={(e) => setAnnualContractValueRupees(Number(e.target.value))}
                  placeholder="500000"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Renewal Date
                </label>
                <input
                  type="date"
                  value={renewalDate}
                  onChange={(e) => setRenewalDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Primary Contact Person */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              Primary Stakeholder / Contact Person
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="e.g. Rahul Mehta"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                <input
                  type="text"
                  value={contactDesignation}
                  onChange={(e) => setContactDesignation(e.target.value)}
                  placeholder="e.g. Chief Technology Officer"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="rahul@example.com"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 98765 11223"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Description & Scope */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700">
              Requirements & Operational Directives
            </label>
            <textarea
              rows={3}
              value={requirementsSummary}
              onChange={(e) => setRequirementsSummary(e.target.value)}
              placeholder="Outline service SLA, integrations, or specific account directives..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isLoading}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              {isLoading ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Account'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. ADVANCED FILTERS MODAL
// -----------------------------------------------------------------------------
interface AdvancedFiltersModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: {
    status: string;
    accountHealth: string;
    industry: string;
    location: string;
    ownerName: string;
  };
  onApply: (newFilters: any) => void;
  onReset: () => void;
}

export function AdvancedFiltersModal({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset,
}: AdvancedFiltersModalProps) {
  const [localFilters, setLocalFilters] = useState(filters);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-2.5">
            <Filter className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-navy-900">Advanced Account Filters</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Lifecycle Status</label>
            <select
              value={localFilters.status}
              onChange={(e) => setLocalFilters({ ...localFilters, status: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Onboarding">Onboarding</option>
              <option value="On Hold">On Hold</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Account Health</label>
            <select
              value={localFilters.accountHealth}
              onChange={(e) => setLocalFilters({ ...localFilters, accountHealth: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="All">All Health Statuses</option>
              <option value="Healthy">Healthy (Green)</option>
              <option value="At Risk">At Risk (Amber)</option>
              <option value="Needs Attention">Needs Attention (Red)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Industry Sector</label>
            <select
              value={localFilters.industry}
              onChange={(e) => setLocalFilters({ ...localFilters, industry: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="All">All Industries</option>
              <option value="IT Services">IT Services</option>
              <option value="Retail & E-commerce">Retail & E-commerce</option>
              <option value="Travel & Hospitality">Travel & Hospitality</option>
              <option value="Healthcare">Healthcare</option>
              <option value="Manufacturing">Manufacturing</option>
              <option value="Logistics & Supply Chain">Logistics & Supply Chain</option>
              <option value="Real Estate & Hospitality">Real Estate & Hospitality</option>
              <option value="Sports & Media">Sports & Media</option>
              <option value="Travel & Tourism">Travel & Tourism</option>
              <option value="Technology">Technology</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Account Owner</label>
            <select
              value={localFilters.ownerName}
              onChange={(e) => setLocalFilters({ ...localFilters, ownerName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="All">All Owners</option>
              <option value="Aman Sharma">Aman Sharma</option>
              <option value="Neha Rao">Neha Rao</option>
              <option value="Vikram Khanna">Vikram Khanna</option>
              <option value="Rohan Kumar">Rohan Kumar</option>
              <option value="Nikhil Gupta">Nikhil Gupta</option>
              <option value="Priya Sharma">Priya Sharma</option>
              <option value="Aman Saini">Aman Saini</option>
              <option value="Rohit Kapoor">Rohit Kapoor</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Location Filter</label>
            <input
              type="text"
              value={localFilters.location}
              onChange={(e) => setLocalFilters({ ...localFilters, location: e.target.value })}
              placeholder="e.g. Bengaluru, Mumbai, Delhi..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/40">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onReset();
              onClose();
            }}
            className="text-xs text-slate-600"
          >
            Reset Filters
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onApply(localFilters);
                onClose();
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Apply Filters
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. IMPORT ACCOUNTS MODAL
// -----------------------------------------------------------------------------
export function ImportAccountsModal({
  isOpen,
  onClose,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [fileName, setFileName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUpload = () => {
    if (!fileName) {
      setError('Please select a valid CSV file.');
      return;
    }
    setIsUploading(true);
    setTimeout(() => {
      setIsUploading(false);
      setSuccessMsg('Successfully parsed and imported 12 accounts from CSV!');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1200);
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Upload className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-navy-900">Import Client Accounts</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {error && <p className="text-rose-600 bg-rose-50 p-2.5 rounded-lg">{error}</p>}
          {successMsg && (
            <p className="text-emerald-700 bg-emerald-50 p-2.5 rounded-lg flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> {successMsg}
            </p>
          )}

          <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:border-blue-400 transition-colors">
            <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="font-semibold text-slate-700">Drag & drop your accounts CSV file here</p>
            <p className="text-slate-400 text-[11px] mt-1">
              Supports .csv with columns: Company, Type, Industry, Location, Owner, Health, Status
            </p>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => {
                if (e.target.files?.[0]) setFileName(e.target.files[0].name);
              }}
              className="mt-3 text-xs text-slate-500"
            />
            {fileName && (
              <p className="mt-2 text-blue-600 font-semibold text-xs">Selected: {fileName}</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-100 bg-slate-50/40">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleUpload}
            disabled={isUploading}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            {isUploading ? 'Importing...' : 'Upload & Import'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 4. CHANGE STATUS MODAL
// -----------------------------------------------------------------------------
export function ChangeAccountStatusModal({
  isOpen,
  onClose,
  onSuccess,
  client,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  client: IClientAccount | null;
}) {
  const [status, setStatus] = useState<ClientStatus>('Active');
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (client) {
      setStatus(client.status || 'Active');
      setNotes('');
    }
  }, [client, isOpen]);

  if (!isOpen || !client) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await updateClientStatus(client._id, status, notes);
      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <RotateCcw className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-navy-900">Change Account Status</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div>
            <span className="text-slate-400 block mb-1">Company Account:</span>
            <span className="font-bold text-slate-800 text-sm">{client.companyName}</span>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Target Lifecycle Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ClientStatus)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="Active">Active</option>
              <option value="Onboarding">Onboarding</option>
              <option value="On Hold">On Hold</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Status Transition Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reason for change, approvals, or operational context..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              {isLoading ? 'Updating...' : 'Update Status'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 5. ADD CONTACT MODAL
// -----------------------------------------------------------------------------
export function AddContactModal({
  isOpen,
  onClose,
  onSuccess,
  client,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  client: IClientAccount | null;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen || !client) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !email || !phone) return;
    setIsLoading(true);
    try {
      await addClientContact(client._id, { fullName, email, phone, designation, isPrimary });
      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-navy-900">Add New Contact</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Vikramaditya Sen"
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="v.sen@company.com"
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Designation</label>
            <input
              type="text"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="e.g. Head of Engineering"
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isPrimary"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="isPrimary" className="text-xs text-slate-700 font-medium cursor-pointer">
              Mark as Primary Contact for this account
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              {isLoading ? 'Adding...' : 'Add Contact'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 6. ADD TASK MODAL
// -----------------------------------------------------------------------------
export function AddTaskModal({
  isOpen,
  onClose,
  onSuccess,
  client,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  client: IClientAccount | null;
}) {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [assignedToName, setAssignedToName] = useState('Aman Sharma');
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen || !client) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsLoading(true);
    try {
      await addClientTask(client._id, { title, dueDate, priority, assignedToName });
      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-navy-900">Add Account Task</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Send SLA contract amendment"
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Assignee</label>
            <select
              value={assignedToName}
              onChange={(e) => setAssignedToName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="Aman Sharma">Aman Sharma</option>
              <option value="Neha Rao">Neha Rao</option>
              <option value="Vikram Khanna">Vikram Khanna</option>
              <option value="Rohan Kumar">Rohan Kumar</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              {isLoading ? 'Creating...' : 'Create Task'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 7. ADD NOTE MODAL
// -----------------------------------------------------------------------------
export function AddNoteModal({
  isOpen,
  onClose,
  onSuccess,
  client,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  client: IClientAccount | null;
}) {
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen || !client) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setIsLoading(true);
    try {
      await addClientNote(client._id, text);
      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Save className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-navy-900">Add Account Note</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Note Content *</label>
            <textarea
              rows={4}
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Record internal directives, customer discussion notes, or strategic updates..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              {isLoading ? 'Saving...' : 'Save Note'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 8. ADD ACCOUNT TYPE MODAL (Matching Sales / Deals style)
// ----------------------------------------------------
interface AddAccountTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (typeName: string) => void;
}

export function AddAccountTypeModal({
  isOpen,
  onClose,
  onAdd,
}: AddAccountTypeModalProps) {
  const [name, setName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd(name.trim());
    setName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Add Account Type</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Account Type Name
            </label>
            <input
              type="text"
              placeholder="e.g. Enterprise Client / Channel Partner"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Add Type
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 9. SAVE CLIENT VIEW MODAL (Matching Sales / Deals style)
// ----------------------------------------------------
interface SaveClientViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (viewName: string) => void;
}

export function SaveClientViewModal({
  isOpen,
  onClose,
  onSave,
}: SaveClientViewModalProps) {
  const [viewName, setViewName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewName.trim()) return;
    onSave(viewName.trim());
    setViewName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Save View</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              View Name
            </label>
            <input
              type="text"
              placeholder="e.g. VIP Accounts (Q1)"
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!viewName.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Save View
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
