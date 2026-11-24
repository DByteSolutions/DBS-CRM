'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Building2,
  User,
  ArrowRight,
  ExternalLink,
  AlertTriangle,
  Plus,
  Link as LinkIcon,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Deal } from '@/types/deals';
import { useDeals } from '@/context/DealContext';
import { useClients } from '@/context/ClientContext';
import { formatINR } from '@/lib/currency';

interface DealClientConversionModalProps {
  isOpen: boolean;
  onClose: () => void;
  deal: Deal | null;
}

export function DealClientConversionModal({
  isOpen,
  onClose,
  deal,
}: DealClientConversionModalProps) {
  const { convertWonDealToClient } = useDeals();
  const { clients } = useClients();

  const [clientOption, setClientOption] = useState<'link_existing' | 'create_new'>('link_existing');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newContactName, setNewContactName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState('Bengaluru');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conversionSuccess, setConversionSuccess] = useState(false);
  const [linkedClientId, setLinkedClientId] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Check matching existing client candidates based on company name
  const matchingClients = React.useMemo(() => {
    if (!deal) return [];
    const query = deal.companyName.toLowerCase().trim();
    return clients.filter((c) => {
      const cName = c.companyName.toLowerCase().trim();
      return cName.includes(query) || query.includes(cName);
    });
  }, [deal, clients]);

  useEffect(() => {
    if (deal) {
      setNewCompanyName(deal.companyName);
      setNewContactName(deal.contactPerson.fullName);
      setNewEmail(deal.contactPerson.email || '');
      setNewPhone(deal.contactPerson.phone || '');
      setNewCity('Bengaluru');
      setIsSubmitting(false);
      setConversionSuccess(false);
      setLinkedClientId(deal.clientId || null);
      setError('');

      // If already linked to a client
      if (deal.clientId) {
        setSelectedClientId(deal.clientId);
        setClientOption('link_existing');
        setConversionSuccess(true);
      } else if (matchingClients.length > 0) {
        setSelectedClientId(matchingClients[0].id);
        setClientOption('link_existing');
      } else {
        setClientOption('create_new');
      }
    }
  }, [deal, matchingClients, isOpen]);

  const handleConvert = () => {
    if (!deal) return;
    setIsSubmitting(true);
    setError('');

    const result = convertWonDealToClient({
      dealId: deal.id,
      clientOption,
      existingClientId: clientOption === 'link_existing' ? selectedClientId : undefined,
      newClientData:
        clientOption === 'create_new'
          ? {
              companyName: newCompanyName.trim() || deal.companyName,
              serviceCategory: deal.serviceCategory,
              contactName: newContactName.trim() || deal.contactPerson.fullName,
              email: newEmail.trim() || deal.contactPerson.email,
              phone: newPhone.trim() || deal.contactPerson.phone,
              billingCity: newCity,
            }
          : undefined,
    });

    setIsSubmitting(false);

    if (result.success && result.clientId) {
      setConversionSuccess(true);
      setLinkedClientId(result.clientId);
    } else {
      setError(result.error || 'Conversion failed. Please try again.');
    }
  };

  if (!deal) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Mark Deal Won & Convert to Client — ${deal.dealCode}`}
      description={`Congratulations! Finalize closing for '${deal.title}' (${formatINR(deal.dealValueRupees)}) and link it to an active corporate client account.`}
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-between w-full">
          <div>
            {conversionSuccess && linkedClientId && (
              <Link
                href={`/clients/${linkedClientId}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 transition-colors"
              >
                <span>View Client Account</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              {conversionSuccess ? 'Done' : 'Cancel'}
            </Button>
            {!conversionSuccess && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleConvert}
                disabled={isSubmitting}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {isSubmitting ? 'Converting...' : 'Confirm Won & Link Client'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Deal Value Highlight Banner */}
        <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider block">
              Won Contract Value
            </span>
            <div className="text-xl font-bold text-emerald-950">
              {formatINR(deal.dealValueRupees)}
            </div>
          </div>
          <div className="text-right text-xs text-emerald-800">
            <span className="font-semibold block">{deal.companyName}</span>
            <span className="text-[11px] text-emerald-700">{deal.serviceCategory}</span>
          </div>
        </div>

        {error && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Success Banner */}
        {conversionSuccess ? (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h4 className="text-sm font-bold text-emerald-950">
              Deal Won & Client Account Successfully Linked!
            </h4>
            <p className="text-xs text-emerald-800 max-w-md mx-auto">
              This commercial contract is now archived as Closed-Won. The corporate client profile has been updated with the contract record and originating lead lineage.
            </p>
          </div>
        ) : (
          /* Client Selection Workflow */
          <div className="space-y-3.5">
            {/* Option Radio Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setClientOption('link_existing')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  clientOption === 'link_existing'
                    ? 'bg-indigo-50/60 border-indigo-500 ring-1 ring-indigo-500 text-indigo-900 shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <LinkIcon className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Link to Existing Client</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Connect deal to an existing corporate client in your directory.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setClientOption('create_new')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  clientOption === 'create_new'
                    ? 'bg-indigo-50/60 border-indigo-500 ring-1 ring-indigo-500 text-indigo-900 shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Plus className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Create New Client Account</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Onboard a new corporate client using imported deal & lead data.
                </p>
              </button>
            </div>

            {/* Link Existing Option Content */}
            {clientOption === 'link_existing' && (
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                <FormField label="Select Existing Client Account">
                  <select
                    value={selectedClientId}
                    onChange={(e) => setSelectedClientId(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">-- Choose Existing Client --</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.clientCode} — {c.status})
                      </option>
                    ))}
                  </select>
                </FormField>

                {matchingClients.length > 0 && (
                  <div className="text-[11px] text-indigo-700 bg-indigo-50 p-2 rounded-lg border border-indigo-100 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>
                      Found {matchingClients.length} potential matching account(s) for &lsquo;{deal.companyName}&rsquo;.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Create New Client Option Content */}
            {clientOption === 'create_new' && (
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Client / Company Name" required>
                    <Input
                      type="text"
                      value={newCompanyName}
                      onChange={(e) => setNewCompanyName(e.target.value)}
                    />
                  </FormField>

                  <FormField label="Primary Contact Person">
                    <Input
                      type="text"
                      value={newContactName}
                      onChange={(e) => setNewContactName(e.target.value)}
                    />
                  </FormField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Contact Email">
                    <Input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                    />
                  </FormField>

                  <FormField label="Contact Phone">
                    <Input
                      type="text"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                    />
                  </FormField>

                  <FormField label="Billing City">
                    <Input
                      type="text"
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                    />
                  </FormField>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
