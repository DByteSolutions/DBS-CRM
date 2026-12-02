'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { ExportFormat } from '@/lib/exportUtils';

interface ExportDropdownProps {
  onExport: (format: ExportFormat) => void | Promise<void>;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function ExportDropdown({
  onExport,
  label = 'Export',
  disabled = false,
  className = '',
}: ExportDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleSelect = async (format: ExportFormat) => {
    setIsOpen(false);
    await onExport(format);
  };

  return (
    <div className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer disabled:opacity-50 ${
          isOpen ? 'ring-2 ring-blue-500 border-blue-500' : ''
        } ${className}`}
      >
        <Download className="w-4 h-4" />
        <span>{label}</span>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-50">
            <button
              type="button"
              onClick={() => handleSelect('csv')}
              className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left cursor-pointer"
            >
              Export as CSV
            </button>
            <button
              type="button"
              onClick={() => handleSelect('excel')}
              className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left cursor-pointer"
            >
              Export as Excel
            </button>
            <button
              type="button"
              onClick={() => handleSelect('pdf')}
              className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left cursor-pointer"
            >
              Export as PDF
            </button>
          </div>
        </>
      )}
    </div>
  );
}
