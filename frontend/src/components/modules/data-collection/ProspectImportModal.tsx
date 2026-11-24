'use client';

import React, { useState } from 'react';
import { Upload, FileText, CheckCircle2, AlertTriangle, Download, Copy, AlertCircle, Check } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { parseProspectCsv, generateSampleCsvTemplate, CsvParseResult } from '@/lib/csvParser';
import { useProspects } from '@/context/ProspectContext';

interface ProspectImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete?: (count: number) => void;
}

export function ProspectImportModal({
  isOpen,
  onClose,
  onImportComplete,
}: ProspectImportModalProps) {
  const { importProspects } = useProspects();

  const [csvText, setCsvText] = useState('');
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [importSuccessMessage, setImportSuccessMessage] = useState('');

  // Handle live parsing when text changes
  const handleParse = (text: string) => {
    setCsvText(text);
    if (!text.trim()) {
      setParseResult(null);
      return;
    }
    const result = parseProspectCsv(text);
    setParseResult(result);
  };

  // Handle local file selection
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        handleParse(content);
      }
    };
    reader.readAsText(file);
  };

  // Copy sample template to clipboard
  const handleCopySample = () => {
    const sample = generateSampleCsvTemplate();
    navigator.clipboard.writeText(sample);
    setCopiedTemplate(true);
    setTimeout(() => setCopiedTemplate(false), 2000);
  };

  // Download sample template file
  const handleDownloadSample = () => {
    const sample = generateSampleCsvTemplate();
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'dream_byte_crm_prospects_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Confirm import of valid rows
  const handleConfirmImport = () => {
    if (!parseResult || parseResult.validRows.length === 0) return;

    const { importedCount, duplicateCount } = importProspects(parseResult.validRows, 'CSV Bulk Import');
    setImportSuccessMessage(
      `Successfully imported ${importedCount} prospect records (${duplicateCount} flagged for duplicate verification).`
    );

    if (onImportComplete) {
      onImportComplete(importedCount);
    }

    setTimeout(() => {
      setImportSuccessMessage('');
      setCsvText('');
      setParseResult(null);
      onClose();
    }, 1500);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Import Prospects from CSV"
      description="Ingest batch prospect research records. Data is parsed locally in your browser."
      maxWidth="xl"
    >
      <div className="space-y-4">
        {importSuccessMessage ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-600">
              <CheckCircle2 className="w-6 h-6 stroke-2" />
            </div>
            <p className="text-sm font-bold text-navy-900">{importSuccessMessage}</p>
          </div>
        ) : (
          <>
            {/* Template Download & Copy Helpers */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                <span className="text-slate-600 font-medium">
                  Need the standard format? Download or copy the CSV template:
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySample}
                  className="px-2.5 py-1 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  {copiedTemplate ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTemplate ? 'Copied' : 'Copy Template'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSample}
                  className="px-2.5 py-1 rounded bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .csv</span>
                </button>
              </div>
            </div>

            {/* File Upload Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-navy-900 block uppercase tracking-wider">
                Upload CSV File
              </label>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
            </div>

            {/* Or Paste CSV Content Textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-bold text-navy-900 uppercase tracking-wider">
                  Or Paste CSV Text
                </label>
                <span className="text-slate-400">Header row required</span>
              </div>
              <Textarea
                rows={5}
                placeholder="Company Name,Contact Person,Phone,Email,Website,Industry,Service Requirement,Estimated Budget (INR)..."
                value={csvText}
                onChange={(e) => handleParse(e.target.value)}
                className="font-mono text-[11px]"
              />
            </div>

            {/* Parsing Results Breakdown */}
            {parseResult && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-900">
                    Preview ({parseResult.validRows.length} valid rows / {parseResult.invalidRows.length} invalid)
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono">
                    Total Lines: {parseResult.totalParsed}
                  </span>
                </div>

                {/* Valid Rows Preview Table */}
                {parseResult.validRows.length > 0 && (
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 font-bold text-slate-600">
                        <tr>
                          <th className="p-2">Row</th>
                          <th className="p-2">Company</th>
                          <th className="p-2">Contact</th>
                          <th className="p-2">Phone / Email</th>
                          <th className="p-2">Industry</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parseResult.validRows.slice(0, 10).map((r) => (
                          <tr key={r.rowNumber} className="hover:bg-slate-50">
                            <td className="p-2 font-mono text-slate-400">#{r.rowNumber}</td>
                            <td className="p-2 font-bold text-navy-900">{r.companyName}</td>
                            <td className="p-2 text-slate-700">{r.contactName || '—'}</td>
                            <td className="p-2 text-slate-600">{r.phone || r.email || r.website || '—'}</td>
                            <td className="p-2 text-slate-600">{r.industry}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Invalid Rows Alert */}
                {parseResult.invalidRows.length > 0 && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg space-y-1 text-red-800 text-[11px]">
                    <div className="font-bold flex items-center gap-1.5 text-red-700">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{parseResult.invalidRows.length} rows skipped due to missing fields:</span>
                    </div>
                    {parseResult.invalidRows.slice(0, 3).map((inv, idx) => (
                      <p key={idx}>
                        • Line #{inv.rowNumber}: {inv.reason}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!parseResult || parseResult.validRows.length === 0}
                onClick={handleConfirmImport}
                className="font-bold text-xs px-5 shadow-xs gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  Confirm Import ({parseResult ? parseResult.validRows.length : 0} Records)
                </span>
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
