'use client';

import React, { useState } from 'react';
import { X, Upload, AlertTriangle } from 'lucide-react';
import { ClientOptionItem } from '@/lib/financeApi';
import { importInvoicesApi } from '@/lib/invoicesApi';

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

export function ImportInvoicesModal({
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

  const handleImport = async () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setError('Upload a CSV with a header row and at least one invoice row.');
      return;
    }

    const clientByName = new Map(clients.map((c) => [c.companyName.toLowerCase(), c.id]));
    const parsedRows: Array<Record<string, unknown>> = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      const [clientName, issueDate, dueDate, description, qtyStr, priceStr] = cols;
      const clientId = clientByName.get((clientName || '').toLowerCase()) || clients[0]?.id;
      if (!clientId) continue;
      parsedRows.push({
        clientId,
        issueDate: issueDate || todayIsoKolkata(),
        dueDate: dueDate || addDaysIso(todayIsoKolkata(), 15),
        description: description || 'CRM Billing Item',
        quantity: Number(qtyStr) || 1,
        unitPricePaise: Math.round((Number(priceStr) || 0) * 100),
      });
    }

    if (parsedRows.length === 0) {
      setError('No valid invoice rows found.');
      return;
    }

    try {
      setBusy(true);
      setError(null);
      const res = await importInvoicesApi(parsedRows);
      onImported(`Imported ${res.imported} draft invoice(s)${res.failed ? ` (${res.failed} failed)` : ''}.`);
      setCsvText('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Invoice import failed.');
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
            <h2 className="text-base font-bold text-[#202844]">Import Invoices (CSV)</h2>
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
            Expected CSV columns: <code>clientName, issueDate, dueDate, description, quantity, unitPriceInr</code>
          </div>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setCsvText(await f.text());
            }}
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
