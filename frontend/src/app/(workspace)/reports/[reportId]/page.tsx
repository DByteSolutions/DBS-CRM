'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, BarChart3, Calendar } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import {
  runReportById,
  downloadReportCsv,
  ReportRunResult,
  formatInrCompact,
} from '@/lib/reportsApi';

export default function ReportDetailPage() {
  const params = useParams<{ reportId: string }>();
  const reportId = params?.reportId || '';

  const [datePreset, setDatePreset] = useState('last_30_days');
  const [data, setData] = useState<ReportRunResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!reportId) return;
    setLoading(true);
    setError(null);
    runReportById(reportId, { datePreset })
      .then((res) => setData(res))
      .catch((err: any) => setError(err?.message || 'Unable to load report details.'))
      .finally(() => setLoading(false));
  }, [reportId, datePreset]);

  const maxChartVal = Math.max(1, ...(data?.chartData || []).map((c) => c.value));

  const formatCell = (val: any, type: string) => {
    if (val === null || val === undefined || val === '') return '—';
    if (type === 'currency' && typeof val === 'number') {
      return formatInrCompact(val);
    }
    if (type === 'date') {
      const d = new Date(val);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          timeZone: 'Asia/Kolkata',
        });
      }
    }
    return String(val);
  };

  const handleExport = async (format: ExportFormat) => {
    if (!data) return;
    if (format === 'csv') {
      await downloadReportCsv(reportId, { datePreset });
      return;
    }
    exportTabularData({
      filenamePrefix: data.report.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      title: data.report.name,
      format,
      headers: data.columns.map((c) => c.label),
      rows: data.rows.map((row) => data.columns.map((c) => formatCell(row[c.key], c.type))),
    });
  };

  return (
    <PageContainer maxWidth="full">
    <div className="space-y-4 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/reports"
            className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">
                {data?.report.name || 'Report Details'}
              </h1>
              {data?.report.category && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  {data.report.category}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {data?.report.description || 'Authorized CRM report drill-down'}
              {data?.period && ` • ${data.period.startStr} to ${data.period.endStr} (${data.period.timezone})`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value)}
              className="bg-transparent font-semibold text-slate-800 outline-none"
            >
              <option value="today">Today</option>
              <option value="last_7_days">Last 7 Days</option>
              <option value="last_30_days">Last 30 Days</option>
              <option value="this_month">This Month</option>
              <option value="this_quarter">This Quarter</option>
              <option value="this_year">This Year</option>
            </select>
          </div>

          <ExportDropdown onExport={handleExport} disabled={!data} label="Export" />
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-400">
          Running report aggregation...
        </div>
      ) : data ? (
        <>
          {/* Grouped Summary Chart */}
          {data.chartData.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <BarChart3 className="w-4 h-4 text-blue-600" />
                <span>Summary Breakdown ({data.totalRows} records)</span>
              </div>
              <div className="space-y-2.5">
                {data.chartData.map((item) => {
                  const pct = Math.max(4, Math.round((item.value / maxChartVal) * 100));
                  return (
                    <div key={item.label} className="grid grid-cols-12 items-center gap-3 text-xs">
                      <div className="col-span-3 font-medium text-slate-700 truncate">
                        {item.label}
                      </div>
                      <div className="col-span-7 bg-slate-100 rounded-full h-3 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="col-span-2 text-right font-semibold text-slate-800 tabular-nums">
                        {data.report.metric === 'sum_value'
                          ? formatInrCompact(item.value)
                          : item.value}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Detailed Drill-Down Table */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                Detailed Records ({data.rows.length})
              </span>
            </div>
            {data.rows.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No authorized records matched this report for the selected period.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                      {data.columns.map((c) => (
                        <th key={c.key} className="py-2.5 px-4 whitespace-nowrap">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {data.rows.map((row, idx) => (
                      <tr key={row._id || idx} className="hover:bg-slate-50/60">
                        {data.columns.map((c) => (
                          <td key={c.key} className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                            {formatCell(row[c.key], c.type)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
    </PageContainer>
  );
}
