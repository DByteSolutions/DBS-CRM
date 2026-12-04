/**
 * Dream Byte Solutions — Permissions Change History & Audit Trail
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React, { useState, useMemo } from 'react';
import {
  History,
  Search,
  Filter,
  Shield,
  Download,
  Calendar,
  User,
  Clock,
  ArrowRight,
  Sliders,
} from 'lucide-react';
import { usePermissions } from '@/context/PermissionContext';
import { PermissionChangeEvent } from '@/types/permissions';

const ACTION_COLORS: Record<string, string> = {
  CREATE_ROLE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  UPDATE_ROLE: 'bg-blue-100 text-blue-800 border-blue-200',
  UPDATE_PERMISSIONS: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  ASSIGN_ROLE: 'bg-purple-100 text-purple-800 border-purple-200',
  REMOVE_ROLE: 'bg-rose-100 text-rose-800 border-rose-200',
  TOGGLE_ROLE_STATUS: 'bg-amber-100 text-amber-800 border-amber-200',
  DELETE_ROLE: 'bg-rose-100 text-rose-800 border-rose-200',
  DUPLICATE_ROLE: 'bg-teal-100 text-teal-800 border-teal-200',
  CHANGE_PRIMARY_ROLE: 'bg-indigo-100 text-indigo-800 border-indigo-200',
};

export function PermissionsHistory() {
  const { history } = usePermissions();

  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  const filteredHistory = useMemo(() => {
    return history.filter((event) => {
      const detailsText = event.details || event.description || '';
      const actionType = event.actionType || event.action.toUpperCase().replace(/\s+/g, '_');

      const matchesSearch =
        searchQuery.trim() === '' ||
        event.actorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.targetName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        detailsText.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.id.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesAction = actionFilter === 'all' || actionType === actionFilter;

      return matchesSearch && matchesAction;
    });
  }, [history, searchQuery, actionFilter]);

  // Export CSV handler
  const handleExportCSV = () => {
    const headers = ['Event ID', 'Timestamp (UTC)', 'Actor Name', 'Actor ID', 'Action Type', 'Target ID', 'Target Name', 'Details'];
    const rows = filteredHistory.map((e) => {
      const detailsText = e.details || e.description || '';
      const actionType = e.actionType || e.action.toUpperCase().replace(/\s+/g, '_');
      return [
        e.id,
        e.timestamp,
        e.actorName,
        e.actorId,
        actionType,
        e.targetId,
        e.targetName,
        `"${detailsText.replace(/"/g, '""')}"`,
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `permissions_audit_log_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search audit log by actor, role, or change details..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>Action:</span>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none"
            >
              <option value="all">All Action Types</option>
              <option value="CREATE_ROLE">Role Creation</option>
              <option value="UPDATE_PERMISSIONS">Permission Updates</option>
              <option value="ASSIGN_ROLE">Role Assignments</option>
              <option value="REMOVE_ROLE">Role Revocations</option>
              <option value="CHANGE_PRIMARY_ROLE">Primary Role Changes</option>
              <option value="TOGGLE_ROLE_STATUS">Status Changes</option>
              <option value="DUPLICATE_ROLE">Role Cloning</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg transition shadow-xs"
            title="Download CSV audit log"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Export Log
          </button>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Permission Change History & Audit Trail ({filteredHistory.length} Events)
            </h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Append-only backend-audited governance log
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3 px-4 w-[170px]">Timestamp (IST)</th>
                <th className="py-3 px-4 w-[160px]">Actor</th>
                <th className="py-3 px-3 w-[150px]">Action Type</th>
                <th className="py-3 px-4 w-[200px]">Target</th>
                <th className="py-3 px-4">Modification Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No permission events recorded matching the criteria.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => {
                  const dateObj = new Date(item.timestamp);
                  const formattedDate = dateObj.toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  });
                  const formattedTime = dateObj.toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition">
                      {/* Timestamp */}
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{formattedDate}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {formattedTime}
                        </div>
                      </td>

                      {/* Actor */}
                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-900">{item.actorName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{item.actorId}</div>
                      </td>

                      {/* Action Type Badge */}
                      <td className="py-3 px-3 align-top">
                        {(() => {
                          const actionType = item.actionType || item.action.toUpperCase().replace(/\s+/g, '_');
                          return (
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                                ACTION_COLORS[actionType] || 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {actionType.replace(/_/g, ' ')}
                            </span>
                          );
                        })()}
                      </td>

                      {/* Target */}
                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-900">{item.targetName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{item.targetId}</div>
                      </td>

                      {/* Details */}
                      <td className="py-3 px-4 align-top">
                        <p className="text-slate-700 leading-relaxed">{item.details || item.description}</p>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
