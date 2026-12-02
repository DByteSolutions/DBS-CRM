'use client';

import React, { useEffect, useState } from 'react';
import { X, SlidersHorizontal, RotateCcw, Check } from 'lucide-react';
import {
  WorkspaceWidgetDef,
  fetchWorkspacePreferences,
  updateWorkspacePreferences,
} from '@/lib/dashboardApi';

interface CustomizeDashboardModalProps {
  open: boolean;
  canViewTeamOverview: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function CustomizeDashboardModal({
  open,
  canViewTeamOverview,
  onClose,
  onSaved,
}: CustomizeDashboardModalProps) {
  const [eligible, setEligible] = useState<WorkspaceWidgetDef[]>([]);
  const [enabledIds, setEnabledIds] = useState<string[]>([]);
  const [defaultTab, setDefaultTab] = useState<'my' | 'team'>('my');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    fetchWorkspacePreferences()
      .then((res) => {
        setEligible(res.eligibleWidgets || []);
        setEnabledIds(res.enabledWidgetIds || []);
        setDefaultTab(res.defaultTab || 'my');
      })
      .catch((err: any) => setError(err?.message || 'Unable to load dashboard preferences.'));
  }, [open]);

  if (!open) return null;

  const toggleWidget = (id: string) => {
    setEnabledIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);
      await updateWorkspacePreferences({
        enabledWidgetIds: enabledIds,
        widgetOrder: eligible.map((w) => w.id),
        defaultTab,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to save dashboard preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    try {
      setSaving(true);
      setError(null);
      const res = await updateWorkspacePreferences({ reset: true });
      setEnabledIds(res.enabledWidgetIds || []);
      setDefaultTab(res.defaultTab || 'my');
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to reset dashboard layout.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Customize Dashboard</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          <p className="text-xs text-slate-500">
            Show or hide widgets you are authorized to view based on your account permissions.
          </p>

          {canViewTeamOverview && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Workspace Tab
              </label>
              <select
                value={defaultTab}
                onChange={(e) => setDefaultTab(e.target.value as 'my' | 'team')}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white outline-none focus:border-blue-500"
              >
                <option value="my">My Workspace</option>
                <option value="team">Team Overview</option>
              </select>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">Eligible Widgets</div>
            {eligible.map((w) => {
              const checked = enabledIds.includes(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => toggleWidget(w.id)}
                  className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'bg-blue-50/70 border-blue-200 text-slate-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>{w.title}</span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      checked
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-slate-300'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Layout'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
