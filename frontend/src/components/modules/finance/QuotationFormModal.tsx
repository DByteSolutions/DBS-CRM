'use client';

/**
 * Dream Byte Solutions — Quotation Form Modal Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState } from 'react';
import {
  Receipt,
  X,
  Check,
  AlertCircle,
  Building,
  Calendar,
  FileText,
  Calculator,
} from 'lucide-react';
import {
  FinancialLineItem,
  GSTSupplyType,
  FinancialTotals,
} from '@/types/finance';
import { useFinance } from '@/context/FinanceContext';
import { useClients } from '@/context/ClientContext';
import { useDeals } from '@/context/DealContext';
import { Client } from '@/types/clients';
import { Deal } from '@/types/deals';
import {
  calculateDocumentTotals,
  calculateLineItem,
  formatMoneyINR,
  rupeesToPaise,
} from '@/lib/financeCalculations';
import { InvoiceLineItems } from './InvoiceLineItems';

interface QuotationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onQuotationCreated?: (quotationId: string) => void;
}

export function QuotationFormModal({
  isOpen,
  onClose,
  onQuotationCreated,
}: QuotationFormModalProps) {
  const { createQuotation } = useFinance();
  const { clients } = useClients();
  const { deals } = useDeals();

  const [selectedClientId, setSelectedClientId] = useState<string>(
    clients[0]?.id || 'client-acme-corp'
  );
  const [selectedDealId, setSelectedDealId] = useState<string>('');
  const [serviceCategory, setServiceCategory] = useState<string>(
    'Enterprise Cloud & Software Development'
  );
  const [placeOfSupply, setPlaceOfSupply] = useState<string>('Karnataka (29)');
  const [supplyType, setSupplyType] = useState<GSTSupplyType>('Intra-State');

  // Dates
  const todayYmd = new Date().toISOString().split('T')[0];
  const [quotationDate, setQuotationDate] = useState<string>(todayYmd);

  // Default valid until 60 days
  const defaultValidDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 60);
    return d.toISOString().split('T')[0];
  };
  const [validUntil, setValidUntil] = useState<string>(defaultValidDate());

  const [projectScopeSummary, setProjectScopeSummary] = useState<string>(
    'Turnkey delivery of core microservices, front-end portal, and QA automation.'
  );
  const [paymentTerms, setPaymentTerms] = useState<string>(
    '40% Advance upon agreement signoff, 40% on milestone UAT, 20% on go-live.'
  );
  const [notes, setNotes] = useState<string>('');
  const [termsAndConditions, setTermsAndConditions] = useState<string>(
    'Commercial pricing valid for 60 calendar days. Standard Master Services Agreement applies.'
  );

  // Line items state
  const defaultLineItem = {
    id: `li-${Date.now()}-1`,
    description: 'Enterprise Logistics Microservices Architecture & Integration',
    hsnSacCode: '998313',
    quantity: 1,
    unit: 'Fixed Scope',
    unitPricePaise: rupeesToPaise(500000), // ₹5,00,000
    discountPercent: 0,
    taxRatePercent: 18,
    ...calculateLineItem({
      quantity: 1,
      unitPricePaise: rupeesToPaise(500000),
      discountPercent: 0,
      taxRatePercent: 18,
    }),
  };

  const [lineItems, setLineItems] = useState<FinancialLineItem[]>([defaultLineItem]);
  const [error, setError] = useState<string>('');

  if (!isOpen) return null;

  // Selected client object
  const selectedClient = clients.find((c: Client) => c.id === selectedClientId);

  // Filter deals for selected client
  const clientDeals = deals.filter(
    (d: Deal) =>
      !selectedClientId ||
      d.clientId === selectedClientId ||
      d.companyName.toLowerCase().includes(selectedClient?.companyName.toLowerCase() || '')
  );

  // Live document totals
  const documentTotals: FinancialTotals = calculateDocumentTotals(lineItems, supplyType);

  const handlePlaceOfSupplyChange = (place: string) => {
    setPlaceOfSupply(place);
    // If Karnataka, default to Intra-State; otherwise Inter-State
    if (place.includes('Karnataka') || place.includes('29')) {
      setSupplyType('Intra-State');
    } else {
      setSupplyType('Inter-State');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedClient) {
      setError('Please select a valid client.');
      return;
    }

    if (lineItems.length === 0) {
      setError('Quotation must have at least one line item.');
      return;
    }

    const linkedDeal = deals.find((d: Deal) => d.id === selectedDealId);

    const res = createQuotation({
      clientId: selectedClient.id,
      clientName: selectedClient.companyName,
      clientGstin: selectedClient.taxIdOrGst || '29AABCA1234B1Z2',
      clientBillingAddress: `${selectedClient.billingAddress?.city || 'Bengaluru'}, ${selectedClient.billingAddress?.state || 'Karnataka'}`,
      dealId: linkedDeal?.id,
      dealTitle: linkedDeal?.title,
      quotationDate,
      validUntil,
      serviceCategory: serviceCategory.trim(),
      placeOfSupply,
      supplyType,
      projectScopeSummary: projectScopeSummary.trim(),
      paymentTerms: paymentTerms.trim(),
      notes: notes.trim() || undefined,
      termsAndConditions: termsAndConditions.trim() || undefined,
      lineItems,
    });

    if (!res.success) {
      setError(res.error || 'Failed to create quotation.');
      return;
    }

    if (onQuotationCreated && res.quotationId) {
      onQuotationCreated(res.quotationId);
    }
    handleClose();
  };

  const handleClose = () => {
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Create Commercial Quotation
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Itemized pricing proposal, discounts, and GST calculation in INR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Client & Deal Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select Client *
              </label>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {clients.map((c: Client) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName} ({c.billingAddress?.city || 'Bengaluru'}, {c.billingAddress?.state || 'Karnataka'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Related Won Deal (Optional)
              </label>
              <select
                value={selectedDealId}
                onChange={(e) => setSelectedDealId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">No linked deal (Direct Quote)</option>
                {clientDeals.map((d: Deal) => (
                  <option key={d.id} value={d.id}>
                    {d.title} (₹{(d.dealValueRupees).toLocaleString('en-IN')})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Commercial Meta & Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Service Category *
              </label>
              <input
                type="text"
                required
                value={serviceCategory}
                onChange={(e) => setServiceCategory(e.target.value)}
                placeholder="e.g. Enterprise Cloud & Software"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Quotation Date *
              </label>
              <input
                type="date"
                required
                value={quotationDate}
                onChange={(e) => setQuotationDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Valid Until *
              </label>
              <input
                type="date"
                required
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Place of Supply & GST Tax Treatment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Place of Supply (State Code)
              </label>
              <select
                value={placeOfSupply}
                onChange={(e) => handlePlaceOfSupplyChange(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-850 text-xs text-slate-900 dark:text-white"
              >
                <option value="Karnataka (29)">Karnataka (29) — Intra-State (CGST + SGST)</option>
                <option value="Maharashtra (27)">Maharashtra (27) — Inter-State (IGST)</option>
                <option value="Delhi (07)">Delhi (07) — Inter-State (IGST)</option>
                <option value="Tamil Nadu (33)">Tamil Nadu (33) — Inter-State (IGST)</option>
                <option value="Telangana (36)">Telangana (36) — Inter-State (IGST)</option>
                <option value="Other State (99)">Other State — Inter-State (IGST)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                GST Tax Distribution
              </label>
              <div className="flex items-center gap-2 mt-1">
                <span className="px-2.5 py-1 rounded text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                  {supplyType}
                </span>
                <span className="text-[11px] text-slate-500">
                  {supplyType === 'Intra-State'
                    ? '9% CGST + 9% SGST split'
                    : '18% full IGST applicable'}
                </span>
              </div>
            </div>
          </div>

          {/* Line Items Builder */}
          <InvoiceLineItems items={lineItems} onChange={setLineItems} />

          {/* Live Document Totals Display */}
          <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-xs space-y-1.5 ml-auto sm:w-80">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Subtotal:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {formatMoneyINR(documentTotals.subtotalPaise)}
              </span>
            </div>
            {documentTotals.totalDiscountPaise > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Total Discount:</span>
                <span>-{formatMoneyINR(documentTotals.totalDiscountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Taxable Base:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {formatMoneyINR(documentTotals.taxableAmountPaise)}
              </span>
            </div>
            {supplyType === 'Intra-State' ? (
              <>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>CGST (Central):</span>
                  <span>{formatMoneyINR(documentTotals.cgstPaise)}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>SGST (State):</span>
                  <span>{formatMoneyINR(documentTotals.sgstPaise)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>IGST (Integrated):</span>
                <span>{formatMoneyINR(documentTotals.igstPaise)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-900 dark:text-white font-bold text-sm pt-2 border-t border-slate-200 dark:border-slate-700">
              <span>Grand Total (INR):</span>
              <span className="text-blue-600 dark:text-blue-400">
                {formatMoneyINR(documentTotals.grandTotalPaise)}
              </span>
            </div>
          </div>

          {/* Scope and Terms */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Project Scope Summary
              </label>
              <textarea
                value={projectScopeSummary}
                onChange={(e) => setProjectScopeSummary(e.target.value)}
                rows={2}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payment Terms & Milestones
              </label>
              <textarea
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                rows={2}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Check className="w-4 h-4" />
              Save Quotation Draft
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
