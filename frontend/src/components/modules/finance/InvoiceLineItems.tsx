'use client';

/**
 * Dream Byte Solutions — Interactive Financial Line Item Manager
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React from 'react';
import { Plus, Trash2, Tag, Calculator } from 'lucide-react';
import { FinancialLineItem, MoneyPaise } from '@/types/finance';
import {
  calculateLineItem,
  formatMoneyINR,
  rupeesToPaise,
  paiseToRupees,
} from '@/lib/financeCalculations';

interface InvoiceLineItemsProps {
  items: FinancialLineItem[];
  onChange: (updatedItems: FinancialLineItem[]) => void;
  readOnly?: boolean;
}

export function InvoiceLineItems({
  items,
  onChange,
  readOnly = false,
}: InvoiceLineItemsProps) {
  const handleAddItem = () => {
    const defaultPricePaise = 5000000; // ₹50,000
    const newItemCalculations = calculateLineItem({
      quantity: 1,
      unitPricePaise: defaultPricePaise,
      discountPercent: 0,
      taxRatePercent: 18,
    });

    const newItem: FinancialLineItem = {
      id: `li-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      description: 'Professional Engineering Consulting Services',
      hsnSacCode: '998313',
      quantity: 1,
      unit: 'Fixed Scope',
      unitPricePaise: defaultPricePaise,
      discountPercent: 0,
      taxRatePercent: 18,
      ...newItemCalculations,
    };

    onChange([...items, newItem]);
  };

  const handleUpdateItem = (index: number, updates: Partial<FinancialLineItem>) => {
    const current = items[index];
    const merged = { ...current, ...updates };

    const recalc = calculateLineItem({
      quantity: merged.quantity,
      unitPricePaise: merged.unitPricePaise,
      discountPercent: merged.discountPercent,
      discountAmountPaise: merged.discountAmountPaise,
      taxRatePercent: merged.taxRatePercent,
    });

    const updatedItem: FinancialLineItem = {
      ...merged,
      ...recalc,
    };

    const nextList = [...items];
    nextList[index] = updatedItem;
    onChange(nextList);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    const nextList = items.filter((_, i) => i !== index);
    onChange(nextList);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
          <Calculator className="w-4 h-4 text-blue-500" />
          Service Line Items & Commercial Pricing ({items.length})
        </h4>
        {!readOnly && (
          <button
            type="button"
            onClick={handleAddItem}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-semibold transition-colors border border-blue-200 dark:border-blue-900"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Line Item
          </button>
        )}
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850/50 space-y-2.5 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Item / Service Description *
                </label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={item.description}
                  onChange={(e) => handleUpdateItem(idx, { description: e.target.value })}
                  placeholder="e.g. Multi-Tenant Cloud Architecture & Telemetry Setup"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {!readOnly && items.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveItem(idx)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 mt-5 transition-colors"
                  title="Remove item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              {/* Quantity */}
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Quantity</label>
                <input
                  type="number"
                  disabled={readOnly}
                  min={1}
                  step={1}
                  value={item.quantity}
                  onChange={(e) =>
                    handleUpdateItem(idx, {
                      quantity: Math.max(1, Number(e.target.value)),
                    })
                  }
                  className="w-full px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              {/* Unit */}
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Unit</label>
                <select
                  disabled={readOnly}
                  value={item.unit}
                  onChange={(e) => handleUpdateItem(idx, { unit: e.target.value })}
                  className="w-full px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="Fixed Scope">Fixed Scope</option>
                  <option value="Hours">Hours</option>
                  <option value="Days">Days</option>
                  <option value="Months">Months</option>
                  <option value="Milestone">Milestone</option>
                  <option value="Units">Units</option>
                </select>
              </div>

              {/* Unit Price in INR */}
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Unit Price (₹)</label>
                <input
                  type="number"
                  disabled={readOnly}
                  min={0}
                  step={100}
                  value={paiseToRupees(item.unitPricePaise)}
                  onChange={(e) =>
                    handleUpdateItem(idx, {
                      unitPricePaise: rupeesToPaise(Number(e.target.value)),
                    })
                  }
                  className="w-full px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              {/* Discount % */}
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Discount %</label>
                <input
                  type="number"
                  disabled={readOnly}
                  min={0}
                  max={100}
                  value={item.discountPercent || 0}
                  onChange={(e) =>
                    handleUpdateItem(idx, {
                      discountPercent: Math.min(100, Math.max(0, Number(e.target.value))),
                    })
                  }
                  className="w-full px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              {/* GST Tax Rate */}
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">GST Rate</label>
                <select
                  disabled={readOnly}
                  value={item.taxRatePercent}
                  onChange={(e) =>
                    handleUpdateItem(idx, { taxRatePercent: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value={18}>18% (Standard)</option>
                  <option value={12}>12% (IT Hardware)</option>
                  <option value={5}>5% (Special)</option>
                  <option value={0}>0% (Exempt)</option>
                </select>
              </div>

              {/* Line Total */}
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Line Total</label>
                <div className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white truncate">
                  {formatMoneyINR(item.lineTotalPaise)}
                </div>
              </div>
            </div>

            {/* Subtotal & Discount footnote */}
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
              <span>
                Taxable: {formatMoneyINR(item.lineTaxablePaise)} (Subtotal: {formatMoneyINR(item.lineSubtotalPaise)}
                {item.lineDiscountPaise > 0 && ` - Disc: ${formatMoneyINR(item.lineDiscountPaise)}`})
              </span>
              <span>GST ({item.taxRatePercent}%): {formatMoneyINR(item.lineTaxPaise)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
