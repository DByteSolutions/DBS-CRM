import React from 'react';
import { TrendingUp, CheckCircle2 } from 'lucide-react';
import { DashboardPerformanceData } from '@/mocks/dashboard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

interface DashboardPerformanceProps {
  performance: DashboardPerformanceData;
}

export function DashboardPerformance({ performance }: DashboardPerformanceProps) {
  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="pb-3">
        <div className="space-y-0.5">
          <CardTitle className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            <span>{performance.title}</span>
          </CardTitle>
          <p className="text-xs text-slate-500">{performance.subtitle}</p>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 flex-1">
        {/* Primary Highlight Badge / Gauge Box */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-blue-50/70 via-indigo-50/70 to-purple-50/70 border border-indigo-100 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-900/70">
              {performance.primaryHighlight.label}
            </span>
            <div className="text-2xl font-extrabold text-navy-900">
              {performance.primaryHighlight.value}
            </div>
            <p className="text-[11px] text-indigo-800 font-medium">
              {performance.primaryHighlight.subtext}
            </p>
          </div>

          <div className="w-12 h-12 rounded-xl bg-white border border-indigo-200/80 shadow-xs flex items-center justify-center text-indigo-600">
            <CheckCircle2 className="w-6 h-6 text-indigo-600 stroke-2" />
          </div>
        </div>

        {/* Progress Breakdown Bars */}
        <div className="space-y-3.5">
          {performance.items.map((item, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">{item.label}</span>
                <span className="font-bold text-navy-900">
                  {item.percentage}%
                  <span className="text-[11px] font-normal text-slate-400 ml-1.5">
                    ({item.formattedValue ? item.formattedValue : `${item.current} / ${item.total}`})
                  </span>
                </span>
              </div>

              {/* Accessible Progress Meter */}
              <div
                className="w-full bg-slate-100 rounded-full h-2 overflow-hidden"
                role="progressbar"
                aria-valuenow={item.percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={item.label}
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${item.colorClass}`}
                  style={{ width: `${Math.min(item.percentage, 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
