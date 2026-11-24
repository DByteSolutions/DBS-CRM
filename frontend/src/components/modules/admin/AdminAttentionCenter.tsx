'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, AlertTriangle, Info, CheckCircle2, ArrowRight } from 'lucide-react';
import { AdminAttentionItem } from '@/types/admin';

interface AdminAttentionCenterProps {
  items: AdminAttentionItem[];
}

export const AdminAttentionCenter: React.FC<AdminAttentionCenterProps> = ({ items }) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white px-5 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
            <AlertCircle className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Needs Your Attention</h2>
            <p className="text-[11px] text-slate-500">
              Immediate operational alerts and items requiring administrative follow-up
            </p>
          </div>
        </div>

        {items.length > 0 && (
          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700 border border-rose-200">
            {items.length} {items.length === 1 ? 'Action Required' : 'Actions Required'}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-500 mb-2" />
            <h3 className="text-sm font-bold text-slate-900">
              Everything looks up to date
            </h3>
            <p className="text-xs text-slate-500 max-w-md mt-1">
              No urgent CRM actions or operational bottlenecks require review at this time.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {items.map((item) => {
              const isHigh = item.urgency === 'high';
              const isWarning = item.urgency === 'warning';

              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                    isHigh
                      ? 'border-rose-200 bg-rose-50/40 hover:bg-rose-50/70'
                      : isWarning
                      ? 'border-amber-200 bg-amber-50/40 hover:bg-amber-50/70'
                      : 'border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50/70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {isHigh ? (
                          <AlertCircle className="h-4 w-4 text-rose-600 flex-shrink-0" />
                        ) : isWarning ? (
                          <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0" />
                        ) : (
                          <Info className="h-4 w-4 text-indigo-600 flex-shrink-0" />
                        )}
                        <span className="text-xs font-bold text-slate-900">{item.title}</span>
                      </div>

                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isHigh
                            ? 'bg-rose-100 text-rose-700'
                            : isWarning
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {item.count} items
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 pt-2.5">
                    <span className="text-[10px] font-medium text-slate-400">
                      Module: <strong className="text-slate-600">{item.module}</strong>
                    </span>
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
