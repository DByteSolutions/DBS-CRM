/**
 * Dream Byte Solutions — System Settings Header
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React, { useState } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import { Settings, Shield, RotateCcw, AlertCircle, CheckCircle2, X } from 'lucide-react';

export const SystemSettingsHeader: React.FC = () => {
  const { statusMessage, clearStatusMessage, resetToDefaults } = useSettings();
  const { role } = useRolePreview();
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const isSuperAdmin = role === 'SUPER_ADMIN';

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
              <Settings className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">System Settings</h1>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 border border-indigo-200">
                  <Shield className="h-3 w-3" />
                  {role === 'SUPER_ADMIN' ? 'Super Administrator' : `${role} View`}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Manage company information, preferences and CRM configuration.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-center">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
                Reset System Defaults
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Status Feedback Toast/Banner */}
      {statusMessage && (
        <div
          className={`flex items-start justify-between rounded-xl border p-4 shadow-2xs transition-all ${
            statusMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="flex items-start gap-3">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            )}
            <div>
              <div className="text-sm font-semibold">{statusMessage.text}</div>
              <div className="text-xs text-slate-500 mt-0.5">
                All settings updates in Phase 2 are preserved in client-side memory for this demonstration session.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={clearStatusMessage}
            className="rounded-lg p-1 text-slate-400 hover:text-slate-600 focus:outline-hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
                <AlertCircle className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Reset All Settings?</h3>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              This action will reset company profiles, working schedules, holidays, CRM defaults, and finance preferences
              back to the initial demonstration factory defaults.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetToDefaults();
                  setShowResetConfirm(false);
                }}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-indigo-700"
              >
                Confirm Factory Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
