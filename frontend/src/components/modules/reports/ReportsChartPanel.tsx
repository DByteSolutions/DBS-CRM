'use client';

import React from 'react';
import { ChartDataPoint, StageFunnelPoint } from '@/types/reports';
import { formatINR } from '@/lib/currency';

interface HorizontalBarChartProps {
  title: string;
  description?: string;
  data: ChartDataPoint[];
  emptyMessage?: string;
}

export const HorizontalBarChart: React.FC<HorizontalBarChartProps> = ({
  title,
  description,
  data,
  emptyMessage = 'No records available in this period',
}) => {
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs">
      <div className="mb-4">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
      </div>

      {data.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">{emptyMessage}</div>
      ) : (
        <div className="space-y-3">
          {data.map((item) => {
            const pct = Math.round((item.value / maxValue) * 100);
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 truncate max-w-[200px]">
                    {item.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-900">
                      {item.formattedValue || item.value}
                    </span>
                    {item.percentage !== undefined && (
                      <span className="text-[11px] text-slate-400">({item.percentage}%)</span>
                    )}
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: item.color || '#4F46E5',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface StageFunnelChartProps {
  title: string;
  description?: string;
  stages: StageFunnelPoint[];
}

export const StageFunnelChart: React.FC<StageFunnelChartProps> = ({
  title,
  description,
  stages,
}) => {
  const maxVal = Math.max(...stages.map((s) => s.totalValueINR), 1);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs">
      <div className="mb-4">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
      </div>

      <div className="space-y-3.5">
        {stages.map((stage) => {
          const widthPct = Math.max(Math.round((stage.totalValueINR / maxVal) * 100), 4);
          const isWon = stage.stage === 'Won';
          const isLost = stage.stage === 'Lost';

          return (
            <div key={stage.stage} className="rounded-lg border border-slate-100 p-2.5 bg-slate-50/50">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{stage.stage}</span>
                  <span className="rounded bg-slate-200/70 px-1.5 py-0.2 text-[10px] font-medium text-slate-600">
                    {stage.count} deals
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-slate-900">{formatINR(stage.totalValueINR)}</span>
                  {!isWon && !isLost && (
                    <span className="ml-1 text-[11px] text-slate-500">
                      (Weighted: {formatINR(stage.weightedValueINR)})
                    </span>
                  )}
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isWon ? 'bg-emerald-500' : isLost ? 'bg-rose-500' : 'bg-indigo-600'
                  }`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
