/**
 * Dream Byte Solutions — CRM Operational Preferences
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { CRMDefaultSettings as CRMType } from '@/types/settings';
import { Sliders, Save, Undo2, Check, AlertCircle, CheckCircle2, Users, Target, CheckSquare, Briefcase } from 'lucide-react';

export const CRMPreferencesSettings: React.FC = () => {
  const { crmDefaults, updateCRMDefaults, canEditCategory } = useSettings();
  const isEditable = canEditCategory('crm_defaults');

  const [draft, setDraft] = useState<CRMType>(crmDefaults);
  const [isSavedRecently, setIsSavedRecently] = useState(false);

  useEffect(() => {
    setDraft(crmDefaults);
  }, [crmDefaults]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(crmDefaults);

  const handleFieldChange = (field: keyof CRMType, value: unknown) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handleReset = () => {
    setDraft(crmDefaults);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;

    const res = updateCRMDefaults(draft, 'Updated CRM operational preferences');
    if (res.success) {
      setIsSavedRecently(true);
      setTimeout(() => setIsSavedRecently(false), 3000);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Category Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="h-5 w-5 text-indigo-600" />
              CRM Operational Preferences & Defaults
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Standard operational baselines applied to newly created leads, prospect ingestions, deal stages, and task items.
            </p>
          </div>

          {isEditable && (
            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={handleReset}
                disabled={!isDirty}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Reset
              </button>

              <button
                type="submit"
                disabled={!isDirty}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSavedRecently ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Saved!
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-6">
        {/* Section 1: Lead Management & Prospect Ingestion */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <Users className="h-4 w-4 text-slate-400" />
            Lead Management & Data Collection
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Lead Priority
              </label>
              <select
                disabled={!isEditable}
                value={draft.leadPriority}
                onChange={(e) => handleFieldChange('leadPriority', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Intake Sales Squad
              </label>
              <select
                disabled={!isEditable}
                value={draft.leadAssignedTeam}
                onChange={(e) => handleFieldChange('leadAssignedTeam', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value="team-inbound-sdr">Inbound Outreach & Growth (SDR)</option>
                <option value="team-enterprise-sales">Enterprise Sales Squad</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Follow-up Cadence (Days)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                disabled={!isEditable}
                value={draft.leadFollowupDays}
                onChange={(e) => handleFieldChange('leadFollowupDays', Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-900 block">
                Prospect Ingestion Duplicate Protection Warning
              </span>
              <span className="text-[11px] text-slate-500 block">
                Highlights potential duplicate phone numbers or domains before prospect verification.
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                disabled={!isEditable}
                checked={draft.duplicateWarningEnabled}
                onChange={(e) => handleFieldChange('duplicateWarningEnabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>
        </div>

        {/* Section 2: Sales Pipeline & Deal Stages */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <Target className="h-4 w-4 text-slate-400" />
            Sales Pipeline & Dealing Stages
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Initial Deal Stage
              </label>
              <select
                disabled={!isEditable}
                value={draft.dealInitialStage}
                onChange={(e) => handleFieldChange('dealInitialStage', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value="Discovery">Discovery & Technical Qualification</option>
                <option value="Proposal">Proposal / Commercial Quotation Scoping</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Standard Deal Follow-up Guidance
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draft.dealFollowupGuidance}
                onChange={(e) => handleFieldChange('dealFollowupGuidance', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Tasks & Projects */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <CheckSquare className="h-4 w-4 text-slate-400" />
            Tasks & Project Operational Standards
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Task Priority
              </label>
              <select
                disabled={!isEditable}
                value={draft.taskPriority}
                onChange={(e) => handleFieldChange('taskPriority', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Task Due Reminder Threshold
              </label>
              <select
                disabled={!isEditable}
                value={draft.taskDueReminderDays}
                onChange={(e) => handleFieldChange('taskDueReminderDays', Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value={1}>1 Day Before Due</option>
                <option value={2}>2 Days Before Due</option>
                <option value={3}>3 Days Before Due</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Project Priority
              </label>
              <select
                disabled={!isEditable}
                value={draft.projectPriority}
                onChange={(e) => handleFieldChange('projectPriority', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Project Initial Status
              </label>
              <select
                disabled={!isEditable}
                value={draft.projectInitialStatus}
                onChange={(e) => handleFieldChange('projectInitialStatus', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value="Planning">Planning & Architecture</option>
                <option value="Active">Active In-Flight Sprint</option>
              </select>
            </div>
          </div>
        </div>

        {/* Historical Invariant Callout */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 flex items-start gap-3">
          <CheckCircle2 className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-800">Historical Record Invariant Protection:</span>{' '}
            Adjusting default priorities or follow-up cadences applies exclusively to subsequently authored records.
            Existing deals, tasks, won milestones, and projects are never modified by changes to system preferences.
          </div>
        </div>
      </div>
    </form>
  );
};
