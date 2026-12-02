'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Info } from 'lucide-react';
import { ReportsOverviewData, formatInrCompact } from '@/lib/reportsApi';

interface ReportsChartsGridProps {
  data: ReportsOverviewData | null;
  loading: boolean;
  granularity: 'daily' | 'weekly' | 'monthly';
  onGranularityChange: (g: 'daily' | 'weekly' | 'monthly') => void;
}

const FUNNEL_COLORS = [
  'bg-blue-600',
  'bg-sky-500',
  'bg-indigo-500',
  'bg-purple-500',
  'bg-emerald-500',
];

const FUNNEL_DOTS = [
  'bg-blue-600',
  'bg-sky-500',
  'bg-indigo-500',
  'bg-purple-500',
  'bg-emerald-500',
];

export function ReportsChartsGrid({
  data,
  loading,
  granularity,
  onGranularityChange,
}: ReportsChartsGridProps) {
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);
  const [hoveredRevIdx, setHoveredRevIdx] = useState<number | null>(null);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="xl:col-span-5 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  const trends = data?.leadTrends || [];
  const funnel = data?.salesFunnel || { totalDeals: 0, stages: [] };
  const sources = data?.leadSources || [];
  const revenueMonths = data?.revenueByMonth || [];

  // SVG Line Chart geometry for Lead & Conversion Trends
  const svgW = 560;
  const svgH = 190;
  const padL = 34;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;

  const maxTrendVal = Math.max(
    10,
    ...trends.map((t) => Math.max(t.leads, t.conversions))
  );
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(maxTrendVal * r));

  const getPoint = (idx: number, val: number) => {
    const x =
      trends.length <= 1
        ? padL + chartW / 2
        : padL + (idx / (trends.length - 1)) * chartW;
    const y = padT + chartH - (val / maxTrendVal) * chartH;
    return { x, y };
  };

  const leadsPath = trends
    .map((t, i) => {
      const p = getPoint(i, t.leads);
      return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(' ');

  const convPath = trends
    .map((t, i) => {
      const p = getPoint(i, t.conversions);
      return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(' ');

  const leadsAreaPath =
    trends.length > 0
      ? `${leadsPath} L ${getPoint(trends.length - 1, 0).x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${getPoint(0, 0).x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`
      : '';

  const totalLeadsSum = trends.reduce((s, t) => s + t.leads, 0);
  const totalConvSum = trends.reduce((s, t) => s + t.conversions, 0);

  const maxRevPaise = Math.max(100000, ...revenueMonths.map((r) => r.valuePaise));

  return (
    <div className="space-y-4">
      {/* Row 1: Lead & Conversion Trends + Sales Pipeline Funnel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Lead & Conversion Trends */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-slate-900">Lead &amp; Conversion Trends</h3>
              <span title="Leads created vs. converted to Opportunities/Won in selected period">
                <Info className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600" />
                  Leads ({totalLeadsSum})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-purple-500" />
                  Conversions ({totalConvSum})
                </span>
              </div>

              <select
                value={granularity}
                onChange={(e) =>
                  onGranularityChange(e.target.value as 'daily' | 'weekly' | 'monthly')
                }
                className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-700 outline-none focus:border-blue-400"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          {trends.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              No lead activity is available for the selected period.
            </div>
          ) : (
            <div className="relative">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-48 overflow-visible">
                <defs>
                  <linearGradient id="leadTrendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {yTicks.map((val, idx) => {
                  const y = padT + chartH - (val / maxTrendVal) * chartH;
                  return (
                    <g key={idx}>
                      <line
                        x1={padL}
                        x2={svgW - padR}
                        y1={y}
                        y2={y}
                        stroke="#f1f5f9"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px]"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {leadsAreaPath && <path d={leadsAreaPath} fill="url(#leadTrendGrad)" />}
                <path
                  d={leadsPath}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={convPath}
                  fill="none"
                  stroke="#8b5cf6"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {trends.map((t, i) => {
                  const lp = getPoint(i, t.leads);
                  const cp = getPoint(i, t.conversions);
                  const showLabel =
                    trends.length <= 8 ||
                    i === 0 ||
                    i === trends.length - 1 ||
                    i % Math.ceil(trends.length / 6) === 0;
                  return (
                    <g
                      key={t.date}
                      onMouseEnter={() => setHoveredTrendIdx(i)}
                      onMouseLeave={() => setHoveredTrendIdx(null)}
                      className="cursor-pointer"
                    >
                      <circle cx={lp.x} cy={lp.y} r="3" fill="#ffffff" stroke="#2563eb" strokeWidth="1.8" />
                      <circle cx={cp.x} cy={cp.y} r="3" fill="#ffffff" stroke="#8b5cf6" strokeWidth="1.8" />
                      {showLabel && (
                        <text
                          x={lp.x}
                          y={svgH - 6}
                          textAnchor="middle"
                          className="fill-slate-400 text-[9.5px]"
                        >
                          {t.date.slice(5)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {hoveredTrendIdx !== null && trends[hoveredTrendIdx] && (
                <div className="absolute top-2 right-2 bg-slate-900 text-white text-[11px] rounded-lg px-2.5 py-1.5 shadow-lg pointer-events-none">
                  <div className="font-semibold">{trends[hoveredTrendIdx].date}</div>
                  <div>Leads: {trends[hoveredTrendIdx].leads}</div>
                  <div>Conversions: {trends[hoveredTrendIdx].conversions}</div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sales Pipeline Funnel */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-slate-900">Sales Pipeline Funnel</h3>
              <span title="Current distribution of active and won Deals across pipeline stages">
                <Info className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </div>
            <Link
              href="/reports/sys-opportunity-conversion"
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            >
              Deals ({funnel.totalDeals})
            </Link>
          </div>

          {funnel.totalDeals === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              No pipeline deals available for the selected filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center pt-1">
              {/* Tapered Stacked Funnel */}
              <div className="sm:col-span-6 flex flex-col items-center gap-1.5">
                {funnel.stages.map((st, idx) => {
                  const widthPct = Math.max(32, 100 - idx * 15);
                  return (
                    <Link
                      key={st.stage}
                      href="/reports/sys-opportunity-conversion"
                      style={{ width: `${widthPct}%` }}
                      className={`${FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} text-white text-xs font-bold h-8 rounded-md flex items-center justify-center shadow-2xs hover:opacity-90 transition-opacity`}
                      title={`${st.stage}: ${st.count} deals (${st.percentage}%)`}
                    >
                      {st.count}
                    </Link>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="sm:col-span-6 space-y-2">
                {funnel.stages.map((st, idx) => (
                  <div key={st.stage} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-xs shrink-0 ${
                          FUNNEL_DOTS[idx % FUNNEL_DOTS.length]
                        }`}
                      />
                      <span className="text-slate-700 font-medium truncate">{st.stage}</span>
                    </div>
                    <span className="text-slate-800 font-semibold tabular-nums shrink-0">
                      {st.count} ({st.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Lead Sources + Revenue by Month */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Lead Sources */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 mb-4">
            <h3 className="text-sm font-bold text-slate-900">Lead Sources</h3>
            <span title="Canonical Lead Management source attribution for selected period">
              <Info className="w-3.5 h-3.5 text-slate-400" />
            </span>
          </div>

          {sources.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400">
              No lead source data for the selected filters.
            </div>
          ) : (
            <div className="space-y-3">
              {sources.map((src) => {
                const maxSrc = Math.max(1, sources[0]?.count || 1);
                const barWidth = Math.max(8, Math.round((src.count / maxSrc) * 100));
                return (
                  <div key={src.source} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <div className="col-span-3 text-slate-700 font-medium truncate">
                      {src.source}
                    </div>
                    <div className="col-span-6 bg-slate-100 rounded-full h-3 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <div className="col-span-3 text-right font-semibold text-slate-700 tabular-nums">
                      {src.count} ({src.percentage}%)
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Revenue by Month */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-slate-900">Revenue by Month</h3>
              <span title="Won Deal Value (INR) over the last 6 months">
                <Info className="w-3.5 h-3.5 text-slate-400" />
              </span>
            </div>
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
              Last 6 Months • Won Deal Value
            </span>
          </div>

          {revenueMonths.every((m) => m.valuePaise === 0) ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400">
              No qualifying revenue data was found for the selected filters.
            </div>
          ) : (
            <div className="relative h-44 pt-5 flex items-end justify-between gap-3 px-2 border-b border-slate-200">
              {revenueMonths.map((m, idx) => {
                const heightPct = Math.max(6, Math.round((m.valuePaise / maxRevPaise) * 100));
                return (
                  <div
                    key={m.month}
                    onMouseEnter={() => setHoveredRevIdx(idx)}
                    onMouseLeave={() => setHoveredRevIdx(null)}
                    className="flex-1 flex flex-col items-center justify-end h-full group relative"
                  >
                    <span className="text-[10px] font-bold text-slate-700 mb-1">
                      {m.valuePaise > 0 ? formatInrCompact(m.valuePaise) : '₹0'}
                    </span>
                    <div
                      className="w-full max-w-[44px] rounded-t-md bg-gradient-to-t from-blue-600 to-sky-400 group-hover:from-blue-700 group-hover:to-sky-500 transition-all"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[10px] text-slate-500 mt-1.5 whitespace-nowrap">
                      {m.label}
                    </span>
                    {hoveredRevIdx === idx && (
                      <div className="absolute -top-6 bg-slate-900 text-white text-[10px] px-2 py-1 rounded shadow-md whitespace-nowrap z-10">
                        {m.label}: {formatInrCompact(m.valuePaise)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
