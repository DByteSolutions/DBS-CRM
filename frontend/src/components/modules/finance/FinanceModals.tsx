'use client';

import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, IndianRupee, FileText, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  ClientOptionItem,
  FinanceInvoiceItem,
  createFinanceInvoiceApi,
  createFinanceQuotationApi,
  fetchFinanceInvoiceDetail,
  formatInrFromPaise,
  issueFinanceInvoiceApi,
  recordFinancePaymentApi,
  voidFinanceInvoiceApi,
} from '@/lib/financeApi';

function todayIsoKolkata() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDaysIso(baseIso: string, days: number) {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

interface DraftLine {
  description: string;
  quantity: number;
  unitPriceInr: number;
  discountPercent: number;
  taxRatePercent: number;
}

function calcLineTotals(lines: DraftLine[]) {
  let sub = 0;
  let disc = 0;
  let tax = 0;
  lines.forEach((l) => {
    const s = Math.round(l.quantity * l.unitPriceInr * 100);
    const d = Math.round((s * (l.discountPercent || 0)) / 100);
    const tx = Math.round(((s - d) * (l.taxRatePercent || 0)) / 100);
    sub += s;
    disc += d;
    tax += tx;
  });
  return { subtotalPaise: sub, discountPaise: disc, taxPaise: tax, grandTotalPaise: sub - disc + tax };
}

export function CreateInvoiceModal({
  open,
  clients,
  canIssue,
  onClose,
  onSaved,
}: {
  open: boolean;
  clients: ClientOptionItem[];
  canIssue: boolean;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [clientId, setClientId] = useState('');
  const [supplyType, setSupplyType] = useState<'Intra-State' | 'Inter-State'>('Intra-State');
  const [issueDate, setIssueDate] = useState(todayIsoKolkata());
  const [dueDate, setDueDate] = useState(addDaysIso(todayIsoKolkata(), 15));
  const [paymentTerms, setPaymentTerms] = useState('Net 15 Days');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    { description: 'CRM Implementation & Retainer', quantity: 1, unitPriceInr: 50000, discountPercent: 0, taxRatePercent: 18 },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setClientId((prev) => prev || clients[0]?.id || '');
      setError(null);
    }
  }, [open, clients]);

  if (!open) return null;

  const totals = calcLineTotals(lines);

  const submitInvoice = async (issueImmediately: boolean) => {
    if (!clientId) {
      setError('Please select a client.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await createFinanceInvoiceApi({
        clientId,
        supplyType,
        issueDate,
        dueDate,
        paymentTerms,
        notes: notes || undefined,
        issueImmediately,
        lineItems: lines.map((l) => ({
          description: l.description,
          quantity: l.quantity,
          unit: 'Units',
          unitPricePaise: Math.round(l.unitPriceInr * 100),
          discountPercent: l.discountPercent,
          taxRatePercent: l.taxRatePercent,
        })),
      });
      onSaved(issueImmediately ? 'Created and issued invoice.' : 'Saved invoice as Draft.');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to create invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#2F6BFF]" />
            <h2 className="text-base font-bold text-[#202844]">Create Invoice (INR)</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[#64718A] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-[#DC526A] font-semibold">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Client *</label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName} ({c.clientCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">GST Supply Type</label>
              <select
                value={supplyType}
                onChange={(e) => setSupplyType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
              >
                <option value="Intra-State">Intra-State (CGST + SGST)</option>
                <option value="Inter-State">Inter-State (IGST)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Issue Date *</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Due Date *</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#202844]">Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    { description: '', quantity: 1, unitPriceInr: 0, discountPercent: 0, taxRatePercent: 18 },
                  ])
                }
                className="inline-flex items-center gap-1 text-[#2F6BFF] font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            {lines.map((l, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#F8F9FF] p-2.5 rounded-xl border border-[#E6E9F5]">
                <input
                  value={l.description}
                  onChange={(e) =>
                    setLines((p) => p.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))
                  }
                  placeholder="Description"
                  className="col-span-4 px-2 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                />
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  value={l.quantity}
                  onChange={(e) =>
                    setLines((p) => p.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))
                  }
                  placeholder="Qty"
                  className="col-span-2 px-2 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                />
                <input
                  type="number"
                  min={0}
                  value={l.unitPriceInr}
                  onChange={(e) =>
                    setLines((p) => p.map((x, i) => (i === idx ? { ...x, unitPriceInr: Number(e.target.value) } : x)))
                  }
                  placeholder="Price (₹)"
                  className="col-span-2 px-2 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={l.discountPercent}
                  onChange={(e) =>
                    setLines((p) => p.map((x, i) => (i === idx ? { ...x, discountPercent: Number(e.target.value) } : x)))
                  }
                  placeholder="Disc %"
                  className="col-span-1 px-1.5 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                />
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={l.taxRatePercent}
                  onChange={(e) =>
                    setLines((p) => p.map((x, i) => (i === idx ? { ...x, taxRatePercent: Number(e.target.value) } : x)))
                  }
                  placeholder="Tax %"
                  className="col-span-2 px-2 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                />
                <button
                  type="button"
                  disabled={lines.length === 1}
                  onClick={() => setLines((p) => p.filter((_, i) => i !== idx))}
                  className="col-span-1 text-[#DC526A] disabled:opacity-30 flex justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] space-y-1">
            <div className="flex justify-between text-[#64718A]">
              <span>Subtotal</span>
              <span>{formatInrFromPaise(totals.subtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-[#64718A]">
              <span>Discounts</span>
              <span>-{formatInrFromPaise(totals.discountPaise)}</span>
            </div>
            <div className="flex justify-between text-[#64718A]">
              <span>GST / Tax</span>
              <span>{formatInrFromPaise(totals.taxPaise)}</span>
            </div>
            <div className="flex justify-between font-bold text-[#202844] text-sm pt-1 border-t border-[#E6E9F5]">
              <span>Grand Total</span>
              <span>{formatInrFromPaise(totals.grandTotalPaise)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              placeholder="Payment terms..."
              className="px-3 py-2 rounded-xl border border-[#E6E9F5]"
            />
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Internal notes..."
              className="px-3 py-2 rounded-xl border border-[#E6E9F5]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E9F5]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E6E9F5] font-semibold text-[#64718A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => submitInvoice(false)}
              className="px-4 py-2 rounded-xl bg-[#EAF0FF] text-[#4655F5] font-semibold cursor-pointer"
            >
              Save Draft
            </button>
            {canIssue && (
              <button
                type="button"
                disabled={saving}
                onClick={() => submitInvoice(true)}
                className="px-4 py-2 rounded-xl bg-[#2F6BFF] text-white font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Create & Issue'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CreateQuotationModal({
  open,
  clients,
  onClose,
  onSaved,
}: {
  open: boolean;
  clients: ClientOptionItem[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [clientId, setClientId] = useState('');
  const [issueDate, setIssueDate] = useState(todayIsoKolkata());
  const [validUntil, setValidUntil] = useState(addDaysIso(todayIsoKolkata(), 30));
  const [description, setDescription] = useState('Enterprise CRM Licensing & Setup');
  const [amountInr, setAmountInr] = useState(100000);
  const [taxRate, setTaxRate] = useState(18);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setClientId((p) => p || clients[0]?.id || '');
      setError(null);
    }
  }, [open, clients]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await createFinanceQuotationApi({
        clientId,
        supplyType: 'Intra-State',
        issueDate,
        validUntil,
        lineItems: [
          {
            description,
            quantity: 1,
            unit: 'Package',
            unitPricePaise: Math.round(amountInr * 100),
            discountPercent: 0,
            taxRatePercent: taxRate,
          },
        ],
      });
      onSaved('Created new quotation.');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to create quotation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#202844]">Create Quotation</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[#64718A] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
          {error && <div className="p-2.5 rounded-xl bg-[#FFEAF0] text-[#DC526A] font-semibold">{error}</div>}
          <div>
            <label className="block font-semibold text-[#202844] mb-1">Client *</label>
            <select
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
            >
              <option value="">Select client...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#202844] mb-1">Scope / Item *</label>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Amount (INR) *</label>
              <input
                type="number"
                required
                min={1}
                value={amountInr}
                onChange={(e) => setAmountInr(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">GST %</label>
              <input
                type="number"
                min={0}
                max={40}
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Issue Date</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Valid Until</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E9F5]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#E6E9F5] font-semibold text-[#64718A] cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#2F6BFF] text-white font-semibold cursor-pointer">
              {saving ? 'Saving...' : 'Create Quotation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RecordPaymentModal({
  open,
  invoices,
  preselectedInvoiceId,
  canVerify,
  onClose,
  onRecorded,
}: {
  open: boolean;
  invoices: FinanceInvoiceItem[];
  preselectedInvoiceId?: string;
  canVerify: boolean;
  onClose: () => void;
  onRecorded: (msg: string) => void;
}) {
  const payableInvoices = invoices.filter((i) => i.status === 'Issued' && i.balanceDuePaise > 0);
  const [invoiceId, setInvoiceId] = useState('');
  const [amountInr, setAmountInr] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayIsoKolkata());
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState('');
  const [verifyImmediately, setVerifyImmediately] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const targetId = preselectedInvoiceId || payableInvoices[0]?.id || '';
      setInvoiceId(targetId);
      const found = payableInvoices.find((i) => i.id === targetId);
      setAmountInr(found ? String(Math.round(found.balanceDuePaise / 100)) : '');
      setPaymentReference('');
      setNotes('');
      setError(null);
    }
  }, [open, preselectedInvoiceId, payableInvoices.length]);

  if (!open) return null;

  const selectedInvoice = payableInvoices.find((i) => i.id === invoiceId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) {
      setError('Select an issued invoice with an outstanding balance.');
      return;
    }
    const amtPaise = Math.round(Number(amountInr) * 100);
    if (!Number.isFinite(amtPaise) || amtPaise <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    if (amtPaise > selectedInvoice.balanceDuePaise) {
      setError(
        `Amount cannot exceed outstanding balance of ${formatInrFromPaise(selectedInvoice.balanceDuePaise)}.`
      );
      return;
    }

    try {
      setSaving(true);
      setError(null);
      await recordFinancePaymentApi({
        invoiceId: selectedInvoice.id,
        amountPaise: amtPaise,
        paymentMethod,
        paymentDate,
        paymentReference: paymentReference.trim() || undefined,
        notes: notes.trim() || undefined,
        idempotencyKey: `pay-${selectedInvoice.id}-${amtPaise}-${Date.now()}`,
        verifyImmediately: canVerify && verifyImmediately,
      });
      onRecorded(
        canVerify && verifyImmediately
          ? `Recorded & verified payment for ${selectedInvoice.invoiceNumber}.`
          : `Recorded payment for ${selectedInvoice.invoiceNumber} (Pending Verification).`
      );
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to record payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-[#0CA58A]" />
            <h2 className="text-base font-bold text-[#202844]">Record Client Payment</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[#64718A] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          {error && (
            <div className="p-2.5 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-[#DC526A] font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold text-[#202844] mb-1">Issued Invoice *</label>
            <select
              required
              value={invoiceId}
              onChange={(e) => {
                setInvoiceId(e.target.value);
                const inv = payableInvoices.find((i) => i.id === e.target.value);
                if (inv) setAmountInr(String(Math.round(inv.balanceDuePaise / 100)));
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
            >
              <option value="">Select unpaid/partial invoice...</option>
              {payableInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} — {inv.clientName} (Due: {formatInrFromPaise(inv.balanceDuePaise)})
                </option>
              ))}
            </select>
          </div>

          {selectedInvoice && (
            <div className="p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] flex justify-between">
              <span className="text-[#64718A]">Authoritative Balance Due:</span>
              <span className="font-bold text-[#202844]">
                {formatInrFromPaise(selectedInvoice.balanceDuePaise)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Payment Amount (INR) *</label>
              <input
                type="number"
                required
                min={1}
                step="0.01"
                value={amountInr}
                onChange={(e) => setAmountInr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Payment Date *</label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Payment Method *</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
              >
                {['Bank Transfer', 'UPI', 'NEFT', 'RTGS', 'IMPS', 'Cheque', 'Cash', 'Other'].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Transaction Reference</label>
              <input
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="UTR / Ref No."
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Remarks or bank settlement notes..."
            className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
          />

          {canVerify && (
            <label className="flex items-center gap-2 cursor-pointer text-[#202844] font-medium">
              <input
                type="checkbox"
                checked={verifyImmediately}
                onChange={(e) => setVerifyImmediately(e.target.checked)}
              />
              <span>Verify and allocate payment immediately</span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E9F5]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#E6E9F5] font-semibold text-[#64718A] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || payableInvoices.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0CA58A] hover:bg-[#098B74] text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saving ? 'Recording...' : 'Record Payment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function InvoiceDetailModal({
  invoiceId,
  canIssue,
  canRecordPayment,
  onClose,
  onChanged,
  onRecordPaymentClick,
}: {
  invoiceId: string | null;
  canIssue: boolean;
  canRecordPayment: boolean;
  onClose: () => void;
  onChanged: (msg: string) => void;
  onRecordPaymentClick: (invoiceId: string) => void;
}) {
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof fetchFinanceInvoiceDetail>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!invoiceId) {
      setDetail(null);
      return;
    }
    fetchFinanceInvoiceDetail(invoiceId)
      .then(setDetail)
      .catch((err) => setError(err?.message || 'Unable to load invoice details.'));
  }, [invoiceId]);

  if (!invoiceId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#202844]">
            {detail?.invoice.invoiceNumber || 'Invoice Details'}
          </h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[#64718A] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {error && <div className="p-2.5 rounded-xl bg-[#FFEAF0] text-[#DC526A] font-semibold">{error}</div>}
          {!detail ? (
            <div className="py-8 text-center text-[#64718A]">Loading invoice...</div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5]">
                <div>
                  <div className="text-[#64718A]">Client</div>
                  <div className="font-bold text-[#202844]">{detail.invoice.clientName}</div>
                </div>
                <div>
                  <div className="text-[#64718A]">Status</div>
                  <div className="font-bold text-[#202844]">{detail.invoice.displayStatus}</div>
                </div>
                <div>
                  <div className="text-[#64718A]">Grand Total</div>
                  <div className="font-bold text-[#202844]">
                    {formatInrFromPaise(detail.invoice.grandTotalPaise)}
                  </div>
                </div>
                <div>
                  <div className="text-[#64718A]">Balance Due</div>
                  <div className="font-bold text-[#DC526A]">
                    {formatInrFromPaise(detail.invoice.balanceDuePaise)}
                  </div>
                </div>
              </div>

              <div>
                <div className="font-bold text-[#202844] mb-1.5">Line Items</div>
                <div className="border border-[#E6E9F5] rounded-xl divide-y divide-[#EEF1FA]">
                  {detail.invoice.lineItems.map((it, idx) => (
                    <div key={idx} className="p-2.5 flex justify-between">
                      <div>
                        <div className="font-semibold text-[#202844]">{it.description}</div>
                        <div className="text-[11px] text-[#64718A]">
                          Qty {it.quantity} × {formatInrFromPaise(it.unitPricePaise)} (GST {it.taxRatePercent}%)
                        </div>
                      </div>
                      <div className="font-bold text-[#202844]">
                        {formatInrFromPaise(it.lineTotalPaise)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-bold text-[#202844] mb-1.5">Recorded Payments</div>
                {detail.payments.length === 0 ? (
                  <p className="text-[#64718A]">No payments recorded yet.</p>
                ) : (
                  <div className="border border-[#E6E9F5] rounded-xl divide-y divide-[#EEF1FA]">
                    {detail.payments.map((p) => (
                      <div key={p.id} className="p-2.5 flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-[#202844]">
                            {p.paymentNumber} ({p.paymentMethod})
                          </div>
                          <div className="text-[11px] text-[#64718A]">
                            {p.paymentDate} • {p.verificationStatus}
                            {p.isReversed ? ' • Reversed' : ''}
                          </div>
                        </div>
                        <div className="font-bold text-[#0CA58A]">
                          {formatInrFromPaise(p.amountPaise)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#E6E9F5]">
                {canIssue && detail.invoice.status === 'Draft' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await issueFinanceInvoiceApi(detail.invoice.id);
                        onChanged(`Issued invoice ${detail.invoice.invoiceNumber}.`);
                        onClose();
                      } catch (err: any) {
                        setError(err?.message || 'Unable to issue invoice.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                  >
                    Issue Invoice
                  </button>
                )}
                {canRecordPayment && detail.invoice.status === 'Issued' && detail.invoice.balanceDuePaise > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRecordPaymentClick(detail.invoice.id);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#0CA58A] text-white font-semibold cursor-pointer"
                  >
                    Record Payment
                  </button>
                )}
                {canIssue && detail.invoice.status !== 'Void' && detail.invoice.paidAmountPaise === 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await voidFinanceInvoiceApi(detail.invoice.id, 'Voided by Finance Admin');
                        onChanged(`Voided invoice ${detail.invoice.invoiceNumber}.`);
                        onClose();
                      } catch (err: any) {
                        setError(err?.message || 'Unable to void invoice.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#FFEAF0] text-[#DC526A] font-semibold cursor-pointer"
                  >
                    Void Invoice
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
