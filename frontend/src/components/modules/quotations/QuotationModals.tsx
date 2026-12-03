'use client';

import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, FileText, Upload, AlertTriangle } from 'lucide-react';
import { ClientOptionItem } from '@/lib/financeApi';
import {
  QuotationRowItem,
  createQuotationFullApi,
  formatInrExact,
  importQuotationsApi,
} from '@/lib/quotationsApi';
import { exportTabularData } from '@/lib/exportUtils';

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

export async function downloadQuotationPdf(q: QuotationRowItem) {
  await exportTabularData({
    format: 'pdf',
    filenamePrefix: q.quoteNumber.toLowerCase(),
    title: `Dream Byte Solutions — Quotation ${q.quoteNumber} (${q.clientName})`,
    headers: ['Item Description', 'Qty', 'Unit Price (INR)', 'Disc %', 'GST %', 'Line Total (INR)'],
    rows: [
      ...(q.lineItems || []).map((it: any) => [
        it.description,
        it.quantity,
        formatInrExact(it.unitPricePaise || 0),
        `${it.discountPercent || 0}%`,
        `${it.taxRatePercent || 0}%`,
        formatInrExact(it.lineTotalPaise || 0),
      ]),
      ['', '', '', '', 'Grand Total', formatInrExact(q.grandTotalPaise)],
    ],
  });
}

interface DraftLine {
  description: string;
  quantity: number;
  unitPriceInr: number;
  discountPercent: number;
  taxRatePercent: number;
}

function calcTotals(lines: DraftLine[]) {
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

export function CreateQuotationFullModal({
  open,
  clients,
  deals,
  onClose,
  onSaved,
}: {
  open: boolean;
  clients: ClientOptionItem[];
  deals: Array<{ id: string; title: string }>;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [title, setTitle] = useState('CRM Implementation & Licensing');
  const [clientId, setClientId] = useState('');
  const [dealId, setDealId] = useState('');
  const [supplyType, setSupplyType] = useState<'Intra-State' | 'Inter-State'>('Intra-State');
  const [issueDate, setIssueDate] = useState(todayIsoKolkata());
  const [validUntil, setValidUntil] = useState(addDaysIso(todayIsoKolkata(), 14));
  const [paymentTerms, setPaymentTerms] = useState('50% advance, 50% on delivery');
  const [termsAndConditions, setTermsAndConditions] = useState(
    'Valid for 14 calendar days from issue date. GST applicable as per Indian tax rules.'
  );
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    { description: 'CRM Implementation & Setup', quantity: 1, unitPriceInr: 120000, discountPercent: 0, taxRatePercent: 18 },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setClientId((p) => p || clients[0]?.id || '');
      setError(null);
    }
  }, [open, clients]);

  if (!open) return null;

  const totals = calcTotals(lines);

  const handleSave = async (submitImmediately: boolean) => {
    if (!clientId) {
      setError('Please select a client.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await createQuotationFullApi({
        title: title.trim() || undefined,
        clientId,
        dealId: dealId || undefined,
        supplyType,
        issueDate,
        validUntil,
        paymentTerms,
        termsAndConditions,
        notes: notes || undefined,
        submitImmediately,
        lineItems: lines.map((l) => ({
          description: l.description,
          quantity: l.quantity,
          unit: 'Units',
          unitPricePaise: Math.round(l.unitPriceInr * 100),
          discountPercent: l.discountPercent,
          taxRatePercent: l.taxRatePercent,
        })),
      });
      onSaved(submitImmediately ? 'Quotation submitted (Pending).' : 'Saved quotation as Draft.');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to create quotation.');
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
            <h2 className="text-base font-bold text-[#202844]">Create Quotation (INR)</h2>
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
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#202844] mb-1">Quotation Title *</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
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
              <label className="block font-semibold text-[#202844] mb-1">Related Opportunity</label>
              <select
                value={dealId}
                onChange={(e) => setDealId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
              >
                <option value="">None</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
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
              <label className="block font-semibold text-[#202844] mb-1">Valid Till *</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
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
              <label className="block font-semibold text-[#202844] mb-1">Payment Terms</label>
              <input
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#202844]">Quotation Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setLines((p) => [
                    ...p,
                    { description: '', quantity: 1, unitPriceInr: 0, discountPercent: 0, taxRatePercent: 18 },
                  ])
                }
                className="inline-flex items-center gap-1 text-[#2F6BFF] font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Line Item</span>
              </button>
            </div>
            {lines.map((l, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#F8F9FF] p-2.5 rounded-xl border border-[#E6E9F5]">
                <input
                  value={l.description}
                  onChange={(e) =>
                    setLines((p) => p.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))
                  }
                  placeholder="Service / item"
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
                  className="col-span-2 px-2 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                />
                <input
                  type="number"
                  min={0}
                  value={l.unitPriceInr}
                  onChange={(e) =>
                    setLines((p) => p.map((x, i) => (i === idx ? { ...x, unitPriceInr: Number(e.target.value) } : x)))
                  }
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
              <span>{formatInrExact(totals.subtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-[#64718A]">
              <span>Discounts</span>
              <span>-{formatInrExact(totals.discountPaise)}</span>
            </div>
            <div className="flex justify-between text-[#64718A]">
              <span>GST / Tax</span>
              <span>{formatInrExact(totals.taxPaise)}</span>
            </div>
            <div className="flex justify-between font-bold text-[#202844] text-sm pt-1 border-t border-[#E6E9F5]">
              <span>Grand Total</span>
              <span>{formatInrExact(totals.grandTotalPaise)}</span>
            </div>
          </div>

          <textarea
            rows={2}
            value={termsAndConditions}
            onChange={(e) => setTermsAndConditions(e.target.value)}
            placeholder="Terms & Conditions..."
            className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E9F5]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#E6E9F5] font-semibold text-[#64718A] cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="px-4 py-2 rounded-xl bg-[#EAF0FF] text-[#4655F5] font-semibold cursor-pointer"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
              className="px-4 py-2 rounded-xl bg-[#2F6BFF] text-white font-semibold cursor-pointer"
            >
              {saving ? 'Submitting...' : 'Submit Quotation'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ImportQuotationsModal({
  open,
  clients,
  onClose,
  onImported,
}: {
  open: boolean;
  clients: ClientOptionItem[];
  onClose: () => void;
  onImported: (msg: string) => void;
}) {
  const [csvText, setCsvText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFile = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
  };

  const handleImport = async () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setError('Upload a CSV with a header row and at least one quotation row.');
      return;
    }

    const clientByName = new Map(clients.map((c) => [c.companyName.toLowerCase(), c.id]));
    const parsedRows: Array<Record<string, unknown>> = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      const [clientName, title, issueDate, validUntil, description, qtyStr, priceStr] = cols;
      const clientId = clientByName.get((clientName || '').toLowerCase()) || clients[0]?.id;
      if (!clientId) continue;
      parsedRows.push({
        clientId,
        title: title || description || 'Imported Quotation',
        issueDate: issueDate || todayIsoKolkata(),
        validUntil: validUntil || addDaysIso(todayIsoKolkata(), 14),
        description: description || title || 'Service',
        quantity: Number(qtyStr) || 1,
        unitPricePaise: Math.round((Number(priceStr) || 0) * 100),
      });
    }

    if (parsedRows.length === 0) {
      setError('No valid quotation rows could be parsed.');
      return;
    }

    try {
      setBusy(true);
      setError(null);
      const res = await importQuotationsApi(parsedRows);
      onImported(`Imported ${res.imported} quotation(s)${res.failed ? ` (${res.failed} failed)` : ''}.`);
      setCsvText('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#4655F5]" />
            <h2 className="text-base font-bold text-[#202844]">Import Quotations (CSV)</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[#64718A] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          {error && (
            <div className="p-2.5 rounded-xl bg-[#FFEAF0] text-[#DC526A] font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <div className="p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-[11px] text-[#64718A]">
            Expected CSV columns: <code>clientName, title, issueDate, validUntil, description, quantity, unitPriceInr</code>
          </div>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => handleFile(e.target.files?.[0] || null)}
            className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E6E9F5]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#E6E9F5] font-semibold text-[#64718A] cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || !csvText}
              onClick={handleImport}
              className="px-4 py-2 rounded-xl bg-[#2F6BFF] text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Importing...' : 'Confirm Import'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
