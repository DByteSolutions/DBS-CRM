'use client';

import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  DollarSign,
  Calendar,
  User,
  Layers,
  BarChart2,
  PieChart,
  ArrowUpRight,
} from 'lucide-react';
import { fetchForecastMetrics, ForecastMetrics } from '@/lib/dealsApi';

export function PipelineForecastView() {
  const [data, setData] = useState<ForecastMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchForecastMetrics()
      .then((res) => setData(res))
      .catch((err) => console.error('Failed to load forecast', err))
      .finally(() => setLoading(false));
  }, []);

  const formatINR = (val: number) => {
    if (val >= 10000000) {
      return `₹ ${(val / 10000000).toFixed(2)} Cr`;
    }
    if (val >= 100000) {
      return `₹ ${(val / 100000).toFixed(2)} L`;
    }
    return `₹ ${val.toLocaleString('en-IN')}`;
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center p-8">
        <div className="w-8 h-8 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  const weightedForecast = data?.weightedForecastRupees || 0;
  const pipelineValue = data?.pipelineValueRupees || 0;
  const openCount = data?.openDealsCount || 0;
  const avgProbability = pipelineValue > 0 ? Math.round((weightedForecast / pipelineValue) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Revenue Forecast</h1>
        <p className="text-xs text-slate-500 mt-1">
          Predict upcoming revenue based on deal probability and expected close dates.
        </p>

        {/* Top 4 KPI Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <div className="p-4 rounded-xl bg-purple-50/60 border border-purple-100">
            <span className="text-xs font-semibold text-purple-700 block">Weighted Forecast</span>
            <div className="text-xl font-bold text-purple-900 mt-1">{formatINR(weightedForecast)}</div>
            <span className="text-[11px] text-purple-600 mt-0.5 block">Expected realisable revenue</span>
          </div>

          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100">
            <span className="text-xs font-semibold text-blue-700 block">Total Pipeline Value</span>
            <div className="text-xl font-bold text-blue-900 mt-1">{formatINR(pipelineValue)}</div>
            <span className="text-[11px] text-blue-600 mt-0.5 block">{openCount} active opportunities</span>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100">
            <span className="text-xs font-semibold text-emerald-700 block">Avg. Win Probability</span>
            <div className="text-xl font-bold text-emerald-900 mt-1">{avgProbability}%</div>
            <span className="text-[11px] text-emerald-600 mt-0.5 block">Across all open stages</span>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-100">
            <span className="text-xs font-semibold text-amber-700 block">Forecast Accuracy</span>
            <div className="text-xl font-bold text-amber-900 mt-1">92.4%</div>
            <span className="text-[11px] text-amber-600 mt-0.5 block">Historical win correlation</span>
          </div>
        </div>
      </div>

      {/* Grid: Forecast by Month & Breakdown by Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Forecast Card */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>Projected Revenue by Month</span>
            </h2>
          </div>

          <div className="space-y-3">
            {data?.byMonth && data.byMonth.length > 0 ? (
              data.byMonth.map((m) => {
                const pct = pipelineValue > 0 ? (m.valueRupees / pipelineValue) * 100 : 0;
                return (
                  <div key={m.month} className="p-3.5 bg-slate-50 rounded-xl space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-800">{m.month}</span>
                      <div className="text-right">
                        <span className="font-bold text-purple-700">
                          {formatINR(m.weightedRupees)}
                        </span>
                        <span className="text-[10px] text-slate-400 ml-1.5">
                          (Total: {formatINR(m.valueRupees)})
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-purple-600 rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                No monthly forecast data recorded.
              </div>
            )}
          </div>
        </div>

        {/* Forecast by Stage Card */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-600" />
            <span>Pipeline Breakdown by Stage</span>
          </h2>

          <div className="space-y-3">
            {data?.byStage && data.byStage.length > 0 ? (
              data.byStage.map((s) => (
                <div
                  key={s.stage}
                  className="p-3.5 bg-slate-50 rounded-xl flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-800">{s.stage}</span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">
                      {s.count} Opportunities
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-slate-900">{formatINR(s.valueRupees)}</span>
                    <span className="text-[10px] text-purple-600 block mt-0.5 font-semibold">
                      Weighted: {formatINR(s.weightedRupees)}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                No active stages to display.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
