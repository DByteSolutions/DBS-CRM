'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { createClientFromDeal, DealRecord, linkDealClient } from '@/lib/dealsApi';
import { ApiClientError } from '@/lib/apiClient';
import { fetchClients } from '@/lib/clientsApi';
import { IClientAccount } from '@/types/clients';

interface LinkClientModalProps {
  deal: DealRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface DuplicateCandidate {
  clientId: string;
  clientCode: string;
  companyName: string;
  status?: string;
  accountOwnerName?: string;
  email?: string;
  phone?: string;
  reasons: string[];
}

type HandoffMode = 'choose' | 'existing' | 'create';

function normalizeCompanyName(value?: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(
      /\b(pvt|private|ltd|limited|llp|inc|corp|corporation|co|company|technologies|technology|tech|solutions|services)\b/g,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function identityMatch(dealCompany: string, clientCompany: string): 'match' | 'similar' | 'mismatch' {
  const a = normalizeCompanyName(dealCompany);
  const b = normalizeCompanyName(clientCompany);
  if (!a || !b) return 'mismatch';
  if (a === b) return 'match';
  if (a.includes(b) || b.includes(a)) return 'similar';
  return 'mismatch';
}

function readableError(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    if (err.code === 'PERMISSION_DENIED' || err.status === 403) return 'Permission denied';
    if (err.code === 'NETWORK_ERROR' || err.code === 'TIMEOUT_ERROR') return 'Network error';
    if (err.code === 'CONFLICT' || err.status === 409) {
      return err.message || 'Relationship conflict';
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function LinkClientModal({ deal, isOpen, onClose, onSuccess }: LinkClientModalProps) {
  const [mode, setMode] = useState<HandoffMode>('choose');
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<IClientAccount[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<IClientAccount | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkedClient, setLinkedClient] = useState<IClientAccount | null>(null);
  const [alreadyLinked, setAlreadyLinked] = useState(false);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [acknowledgeDuplicates, setAcknowledgeDuplicates] = useState(false);
  const idempotencyKey = useRef('');

  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [location, setLocation] = useState('');
  const [leadSource, setLeadSource] = useState('');
  const [accountOwnerName, setAccountOwnerName] = useState('');

  useEffect(() => {
    if (!isOpen || !deal) return;
    const prefill = deal.handoffPrefill;
    idempotencyKey.current =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `handoff-${deal._id}-${Date.now()}`;
    setMode('choose');
    setSearch('');
    setSelected(null);
    setConfirmed(false);
    setError(null);
    setSubmitting(false);
    setLinkedClient(null);
    setAlreadyLinked(false);
    setDuplicates([]);
    setAcknowledgeDuplicates(false);
    setCompanyName(prefill?.companyName || deal.companyName || '');
    setContactName(prefill?.contactName || deal.contactPerson?.name || '');
    setEmail(prefill?.email || deal.contactPerson?.email || '');
    setPhone(prefill?.phone || deal.contactPerson?.phone || '');
    setAlternatePhone(prefill?.alternatePhone || '');
    setWebsite(prefill?.website || '');
    setIndustry(prefill?.industry || '');
    setLocation(prefill?.location || '');
    setLeadSource(prefill?.leadSource || deal.source || '');
    setAccountOwnerName(prefill?.accountOwnerName || deal.ownerName || '');
  }, [isOpen, deal?._id]);

  useEffect(() => {
    if (!isOpen || mode !== 'existing') return;
    let active = true;
    const handle = setTimeout(() => {
      setSearching(true);
      fetchClients({ search: search.trim() || undefined, limit: 8 })
        .then((res) => {
          if (active) setResults(res.clients || []);
        })
        .catch(() => {
          if (active) {
            setResults([]);
            setError('Network error');
          }
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [isOpen, mode, search]);

  if (!isOpen || !deal) return null;

  const currentLinkedId = deal.clientId || null;
  const match = selected ? identityMatch(deal.companyName, selected.companyName) : 'match';
  const requiresConfirmation = match !== 'match';
  const primaryContact = selected
    ? selected.contacts?.find((c) => c.isPrimary) || selected.contacts?.[0]
    : undefined;
  const targetClient = linkedClient;

  const handleConfirmLink = async () => {
    if (!selected) {
      setError('Select an existing client account to link.');
      return;
    }
    if (requiresConfirmation && !confirmed) {
      setError('Please confirm that you have verified this client identity before linking.');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const res = await linkDealClient(deal._id, selected._id);
      setLinkedClient((res.client as IClientAccount) || selected);
      setAlreadyLinked(Boolean(res.alreadyLinked));
      onSuccess();
    } catch (err) {
      const message = readableError(err, 'Failed to link the opportunity to the client account.');
      setError(
        message.toLowerCase().includes('already linked') ? 'Client already linked' : message
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreate = async () => {
    if (!companyName.trim()) {
      setError('Company / client name is required.');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const res = await createClientFromDeal(deal._id, {
        companyName: companyName.trim(),
        contactName: contactName.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        alternatePhone: alternatePhone.trim() || undefined,
        website: website.trim() || undefined,
        industry: industry.trim() || undefined,
        location: location.trim() || undefined,
        leadSource: leadSource.trim() || undefined,
        accountOwnerName: accountOwnerName.trim() || undefined,
        idempotencyKey: idempotencyKey.current,
        acknowledgeDuplicates,
      });
      setLinkedClient(res.client as IClientAccount);
      setAlreadyLinked(Boolean(res.alreadyLinked) || !res.created);
      setDuplicates([]);
      onSuccess();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'DUPLICATE_RESOURCE') {
        const details = err.details as { candidates?: DuplicateCandidate[] } | undefined;
        setDuplicates(details?.candidates || []);
        setError('Possible existing client detected');
      } else if (err instanceof ApiClientError && (err.status === 409 || err.code === 'CONFLICT')) {
        setError(err.message || 'Relationship conflict');
      } else {
        setError(readableError(err, 'Failed to create the client account.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const selectDuplicate = (candidate: DuplicateCandidate) => {
    setMode('existing');
    setSearch(candidate.clientCode || candidate.companyName);
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Link to Client Management</h3>
              <p className="text-xs text-slate-500 mt-0.5 truncate max-w-sm">
                {deal.title} · {deal.dealCode}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {targetClient ? (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h4 className="text-sm font-bold text-emerald-950">
                  {alreadyLinked ? 'Client already linked' : 'Client created successfully'}
                </h4>
                <p className="text-emerald-800">
                  {alreadyLinked ? 'Opportunity linked successfully. ' : ''}
                  <span className="font-semibold">{deal.title}</span> is linked to{' '}
                  <span className="font-semibold">{targetClient.companyName}</span> (
                  {targetClient.clientCode}).
                </p>
              </div>
              <div className="flex items-center justify-center">
                <a
                  href={`/clients/${targetClient._id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition"
                >
                  <span>View Client Profile</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : currentLinkedId ? (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-emerald-900 font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Linked to Client</span>
                </div>
                <p className="text-emerald-800 leading-relaxed">
                  This opportunity already has a client account. A new client will not be created,
                  and the relationship cannot be reassigned from this screen.
                </p>
              </div>
              <div className="flex items-center justify-center">
                <a
                  href={`/clients/${currentLinkedId}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition"
                >
                  <span>View Client Profile</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : mode === 'choose' ? (
            <div className="space-y-3">
              <p className="text-slate-600">
                This opportunity is marked as Won. Link it to an existing client or create a new client account.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMode('existing');
                    setError(null);
                  }}
                  className="text-left p-4 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 transition space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <div className="font-bold text-slate-900 text-sm">Link Existing Client</div>
                  <p className="text-slate-500 leading-relaxed">
                    Search and link this opportunity to an existing client account.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('create');
                    setError(null);
                  }}
                  className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <div className="font-bold text-slate-900 text-sm">Create New Client</div>
                  <p className="text-slate-500 leading-relaxed">
                    Create a new client account from this Won opportunity&apos;s information.
                  </p>
                </button>
              </div>
            </div>
          ) : mode === 'existing' ? (
            <div className="space-y-4">
              <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl text-indigo-800 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  This will link the Won opportunity to the selected client. No new client will be created.
                </span>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search by company, client name, client ID, email or phone..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
                {searching && (
                  <Loader2 className="w-4 h-4 absolute right-3 top-2.5 text-indigo-500 animate-spin" />
                )}
              </div>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-52 overflow-y-auto bg-white">
                {results.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <p className="text-slate-500">
                      {searching ? 'Searching client directory...' : 'No matching client accounts found.'}
                    </p>
                    {!searching && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('create');
                          setError(null);
                        }}
                        className="text-blue-700 font-bold hover:underline"
                      >
                        Create New Client Instead
                      </button>
                    )}
                  </div>
                ) : (
                  results.map((c) => {
                    const isSelected = selected?._id === c._id;
                    return (
                      <button
                        type="button"
                        key={c._id}
                        onClick={() => {
                          setSelected(c);
                          setConfirmed(false);
                          setError(null);
                        }}
                        className={`w-full text-left p-3 flex items-center justify-between gap-3 transition ${
                          isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 truncate">{c.companyName}</div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {c.clientCode} · {c.accountType} · {c.status}
                            </div>
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
              {selected && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-700">Selected Client</span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-600">
                      {selected.clientCode}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                    <div>
                      <span className="text-slate-400 block">Client name</span>
                      <span className="font-semibold text-slate-800">{selected.companyName}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Account owner / status</span>
                      <span className="font-semibold text-slate-800">
                        {selected.accountOwnerName || 'Unassigned'} · {selected.status}
                      </span>
                    </div>
                    {primaryContact && (
                      <>
                        <div>
                          <span className="text-slate-400 block">Primary contact</span>
                          <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                            {primaryContact.fullName}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Email / phone</span>
                          <span className="font-semibold text-slate-800 flex flex-col gap-0.5">
                            {primaryContact.email && (
                              <span className="flex items-center gap-1.5">
                                <Mail className="w-3.5 h-3.5 text-slate-400" />
                                {primaryContact.email}
                              </span>
                            )}
                            {primaryContact.phone && (
                              <span className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                {primaryContact.phone}
                              </span>
                            )}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  {requiresConfirmation && (
                    <div className="p-3 rounded-xl border bg-amber-50 border-amber-200 text-amber-800 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>Client identity mismatch. Confirm this is the correct account before linking.</span>
                    </div>
                  )}
                  {requiresConfirmation && (
                    <label className="flex items-start gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                      />
                      <span className="text-slate-700">
                        I have verified the client identity and confirm this opportunity should be linked to{' '}
                        {selected.companyName}.
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl text-blue-800">
                Create a new client account from this Won opportunity&apos;s information. Empty fields stay blank until you fill them.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Company / Client Name</span>
                  <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Primary Contact Name</span>
                  <input value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Email</span>
                  <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Phone Number</span>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Alternate Phone</span>
                  <input value={alternatePhone} onChange={(e) => setAlternatePhone(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Business Website</span>
                  <input value={website} onChange={(e) => setWebsite(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Industry / Business Category</span>
                  <input value={industry} onChange={(e) => setIndustry(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Location / Address</span>
                  <input value={location} onChange={(e) => setLocation(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Lead Source</span>
                  <input value={leadSource} onChange={(e) => setLeadSource(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Assigned Account Owner</span>
                  <input value={accountOwnerName} onChange={(e) => setAccountOwnerName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                </label>
              </div>
              <p className="text-slate-500">
                Linked opportunity: <span className="font-semibold text-slate-700">{deal.dealCode}</span>
                {deal.handoffPrefill?.leadCode ? ` · Lead ${deal.handoffPrefill.leadCode}` : ''}
              </p>
              {duplicates.length > 0 && (
                <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 space-y-2 text-amber-900">
                  <div className="font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Possible existing client detected
                  </div>
                  {duplicates.map((candidate) => (
                    <div key={candidate.clientId} className="bg-white border border-amber-100 rounded-lg p-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-800">
                          {candidate.companyName} ({candidate.clientCode})
                        </div>
                        <div className="text-[11px] text-slate-500">{candidate.reasons.join(' · ')}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectDuplicate(candidate)}
                        className="shrink-0 px-2 py-1 rounded-lg bg-indigo-600 text-white font-bold"
                      >
                        Link Existing Client
                      </button>
                    </div>
                  ))}
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acknowledgeDuplicates}
                      onChange={(e) => setAcknowledgeDuplicates(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>I reviewed these accounts and still want to create a separate client.</span>
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/40">
          <button
            type="button"
            onClick={() => {
              if (mode !== 'choose' && !targetClient && !currentLinkedId) {
                setMode('choose');
                setError(null);
                return;
              }
              onClose();
            }}
            className="px-4 py-2 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
          >
            {targetClient || currentLinkedId ? 'Close' : mode === 'choose' ? 'Cancel' : 'Back'}
          </button>
          {!targetClient && !currentLinkedId && mode === 'existing' && (
            <button
              type="button"
              onClick={handleConfirmLink}
              disabled={submitting || !selected || (requiresConfirmation && !confirmed)}
              className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              Confirm & Link Client
            </button>
          )}
          {!targetClient && !currentLinkedId && mode === 'create' && (
            <button
              type="button"
              onClick={handleCreate}
              disabled={submitting || (duplicates.length > 0 && !acknowledgeDuplicates)}
              className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              Create Client & Link Opportunity
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
