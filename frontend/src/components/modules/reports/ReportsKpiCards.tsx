'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { ReportKpiCard } from '@/types/reports';

interface ReportsKpiCardsProps {
  cards: ReportKpiCard[];
}

const BADGE_COLORS: Record<string, string> = {
  positive: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
  negative: 'bg-rose-50 text-rose-700 border-rose-200/60',
  warning: 'bg-amber-50 text-amber-700 border-amber-200/60',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  info: 'bg-indigo-50 text-indigo-700 border-indigo-200/60',
};

export const ReportsKpiCards: React.FC<ReportsKpiCardsProps> = ({ cards }) => {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const CardContent = (
          <div className="group relative flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-indigo-200 hover:shadow-xs">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{card.title}</span>
                {card.badge && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      BADGE_COLORS[card.badge.variant] || BADGE_COLORS.neutral
                    }`}
                  >
                    {card.badge.text}
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-slate-900">
                  {card.value}
                </span>
                {card.href && (
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400 opacity-0 transition group-hover:opacity-100" />
                )}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400">
              <span className="truncate">{card.subtitle || 'Operational Metric'}</span>
              <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400">
                {card.sourceContext}
              </span>
            </div>
          </div>
        );

        if (card.href) {
          return (
            <Link key={card.id} href={card.href} className="block">
              {CardContent}
            </Link>
          );
        }

        return <div key={card.id}>{CardContent}</div>;
      })}
    </div>
  );
};
