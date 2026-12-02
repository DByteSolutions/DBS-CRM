'use client';

import React, { useEffect, useState } from 'react';
import { X, Plus, Calendar, Trash2, Pause, Play } from 'lucide-react';
import {
  fetchReportSchema,
  createCustomReport,
  fetchSchedules,
  createReportSchedule,
  toggleReportSchedule,
  deleteReportSchedule,
  ReportLibraryItem,
  ReportScheduleItem,
} from '@/lib/reportsApi';

const CATEGORIES = [
  'Lead Insights',
  'Sales & Revenue',
  'Activities & Calls',
  'Client Reports',
  'Project Performance',
  'Team Productivity',
  'Task Reports',
  'Custom Reports',
];

interface CreateReportModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function CreateReportModal({ open, onClose, onCreated }: CreateReportModalProps) {
  const [schema, setSchema] = useState<
    Record<
      string,
      {
        label: string;
        fields: Array<{ key: string; label: string; type: string; groupable?: boolean }>;
      }
    >
  >({});
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Custom Reports');
  const [dataset, setDataset] = useState('leads');
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [groupBy, setGroupBy] = useState('');
  const [metric, setMetric] = useState<'count' | 'sum_value' | 'avg_value'>('count');
  const [visualization, setVisualization] = useState<'table' | 'bar' | 'line' | 'pie' | 'kpi'>('bar');
  const [visibility, setVisibility] = useState<'private' | 'team' | 'organization'>('private');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetchReportSchema()
      .then((res) => {
        setSchema(res.datasets || {});
        const firstFields = res.datasets?.leads?.fields?.slice(0, 4).map((f) => f.key) || [];
        setSelectedFields(firstFields);
        const firstGroup = res.datasets?.leads?.fields?.find((f) => f.groupable)?.key || '';
        setGroupBy(firstGroup);
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const currentDs = schema[dataset];
  const fields = currentDs?.fields || [];
  const groupableFields = fields.filter((f) => f.groupable);

  const handleDatasetChange = (nextDs: string) => {
    setDataset(nextDs);
    const dsFields = schema[nextDs]?.fields || [];
    setSelectedFields(dsFields.slice(0, 4).map((f) => f.key));
    setGroupBy(dsFields.find((f) => f.groupable)?.key || '');
  };

  const toggleField = (key: string) => {
    setSelectedFields((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Report name is required.');
      return;
    }
    if (selectedFields.length === 0) {
      setError('Select at least one column.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await createCustomReport({
        name: name.trim(),
        description: description.trim(),
        category,
        dataset,
        selectedFields,
        groupBy,
        metric,
        visualization,
        visibility,
      });
      setName('');
      setDescription('');
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to create report.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Create Custom Report</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Report Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Monthly Enterprise Pipeline"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white outline-none focus:border-blue-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief explanation of what this report tracks..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Data Source</label>
              <select
                value={dataset}
                onChange={(e) => handleDatasetChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white outline-none focus:border-blue-500"
              >
                {Object.entries(schema).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Visualization
              </label>
              <select
                value={visualization}
                onChange={(e) => setVisualization(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white outline-none focus:border-blue-500"
              >
                <option value="table">Table</option>
                <option value="bar">Bar Chart</option>
                <option value="line">Line Chart</option>
                <option value="pie">Pie / Breakdown</option>
                <option value="kpi">Summary KPI</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white outline-none focus:border-blue-500"
              >
                <option value="private">Private (Only Me)</option>
                <option value="team">Team</option>
                <option value="organization">Organization</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Group By</label>
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white outline-none focus:border-blue-500"
              >
                {groupableFields.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Metric</label>
              <select
                value={metric}
                onChange={(e) => setMetric(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white outline-none focus:border-blue-500"
              >
                <option value="count">Record Count</option>
                <option value="sum_value">Sum Value (INR)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Report Columns (Approved Schema)
            </label>
            <div className="flex flex-wrap gap-2">
              {fields.map((f) => {
                const active = selectedFields.includes(f.key);
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => toggleField(f.key)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-blue-50 border-blue-300 text-blue-700'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Report'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ScheduleReportModalProps {
  open: boolean;
  reports: ReportLibraryItem[];
  defaultReportId?: string;
  onClose: () => void;
}

export function ScheduleReportModal({
  open,
  reports,
  defaultReportId,
  onClose,
}: ScheduleReportModalProps) {
  const [reportId, setReportId] = useState(defaultReportId || '');
  const [scheduleName, setScheduleName] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [deliveryTime, setDeliveryTime] = useState('09:00');
  const [format, setFormat] = useState<'csv' | 'xlsx'>('csv');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [schedules, setSchedules] = useState<ReportScheduleItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSchedules = () => {
    fetchSchedules()
      .then((res) => setSchedules(res.schedules || []))
      .catch(() => {});
  };

  useEffect(() => {
    if (!open) return;
    setReportId(defaultReportId || reports[0]?._id || '');
    loadSchedules();
  }, [open, defaultReportId, reports]);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportId || !scheduleName.trim()) {
      setError('Select a report and enter a schedule name.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await createReportSchedule(reportId, {
        scheduleName: scheduleName.trim(),
        frequency,
        deliveryTime,
        format,
        startDate,
      });
      setScheduleName('');
      loadSchedules();
    } catch (err: any) {
      setError(err?.message || 'Unable to schedule report.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Schedule Report Delivery</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleCreate} className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Report</label>
                <select
                  value={reportId}
                  onChange={(e) => setReportId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none"
                >
                  {reports.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Schedule Name *
                </label>
                <input
                  type="text"
                  value={scheduleName}
                  onChange={(e) => setScheduleName(e.target.value)}
                  placeholder="e.g. Weekly Monday Lead Digest"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Frequency
                </label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Time (IST)
                </label>
                <input
                  type="time"
                  value={deliveryTime}
                  onChange={(e) => setDeliveryTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Format</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                >
                  <option value="csv">CSV</option>
                  <option value="xlsx">Excel</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            {error && (
              <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5">
                {error}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Create Schedule'}
              </button>
            </div>
          </form>

          {/* Existing Schedules */}
          <div>
            <h4 className="text-xs font-bold text-slate-700 mb-2">
              Active Schedules ({schedules.length})
            </h4>
            {schedules.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">
                No scheduled reports configured yet.
              </p>
            ) : (
              <div className="space-y-2">
                {schedules.map((s) => (
                  <div
                    key={s._id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{s.scheduleName}</div>
                      <div className="text-[11px] text-slate-500">
                        {s.reportName} • {s.frequency} at {s.deliveryTime} IST ({s.format.toUpperCase()})
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          toggleReportSchedule(s._id, !s.enabled).then(loadSchedules)
                        }
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                        title={s.enabled ? 'Pause Schedule' : 'Resume Schedule'}
                      >
                        {s.enabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteReportSchedule(s._id).then(loadSchedules)}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500 cursor-pointer"
                        title="Delete Schedule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
