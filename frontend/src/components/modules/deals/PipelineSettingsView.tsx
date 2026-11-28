'use client';

import React, { useState } from 'react';
import {
  Settings,
  Sliders,
  CheckCircle2,
  Lock,
  Plus,
  Trash2,
  ShieldAlert,
} from 'lucide-react';

export function PipelineSettingsView() {
  const [stages, setStages] = useState([
    { name: 'Qualification', defaultProb: 20, color: '#3B82F6' },
    { name: 'Discovery', defaultProb: 40, color: '#6366F1' },
    { name: 'Proposal Sent', defaultProb: 60, color: '#A855F7' },
    { name: 'Negotiation', defaultProb: 80, color: '#F59E0B' },
    { name: 'Closed Won', defaultProb: 100, color: '#10B981' },
    { name: 'Closed Lost', defaultProb: 0, color: '#EF4444' },
  ]);

  const [requireLostReason, setRequireLostReason] = useState(true);
  const [allowDirectWon, setAllowDirectWon] = useState(true);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Pipeline Settings</h1>
        <p className="text-xs text-slate-500 mt-1">
          Configure default pipeline stages, win probability mappings, and deal movement rules.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stages configuration */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Standard Pipeline Stages</h2>
              <p className="text-xs text-slate-500">Ordered sequence of stages and default probabilities</p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {stages.map((st, i) => (
              <div
                key={st.name}
                className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center font-bold text-slate-600 text-[11px]">
                    {i + 1}
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">{st.name}</span>
                    <span className="text-[10px] text-slate-400 block">Default: {st.defaultProb}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className="w-4 h-4 rounded-full border border-white shadow-xs"
                    style={{ backgroundColor: st.color }}
                  />
                  <span className="text-slate-400 font-medium">Locked System Stage</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Transition Rules */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">Transition Policies</h2>

          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
              <div>
                <span className="font-bold text-slate-800 block">Mandatory Lost Reason</span>
                <span className="text-[11px] text-slate-500">
                  Require explanation before marking deal as Lost
                </span>
              </div>
              <input
                type="checkbox"
                checked={requireLostReason}
                onChange={(e) => setRequireLostReason(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
              <div>
                <span className="font-bold text-slate-800 block">Quick Won Action</span>
                <span className="text-[11px] text-slate-500">
                  Allow marking as Won directly from any stage
                </span>
              </div>
              <input
                type="checkbox"
                checked={allowDirectWon}
                onChange={(e) => setAllowDirectWon(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
            </div>

            <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 text-[11px] text-blue-700">
              Currency is locked to INR (₹) and timezone is locked to Asia/Kolkata per organizational standards.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
