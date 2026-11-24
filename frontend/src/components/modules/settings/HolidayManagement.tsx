/**
 * Dream Byte Solutions — Holiday Calendar Management
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React, { useState } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { AttendanceHoliday } from '@/types/attendance';
import { Calendar, Plus, Edit2, Trash2, AlertCircle, X, Check, ShieldCheck } from 'lucide-react';

export const HolidayManagement: React.FC = () => {
  const { holidays, addHoliday, updateHoliday, removeHoliday, canEditCategory } = useSettings();
  const isEditable = canEditCategory('working_schedule');

  // Modal State
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [isMandatory, setIsMandatory] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Deletion confirm
  const [deletingHoliday, setDeletingHoliday] = useState<AttendanceHoliday | null>(null);

  const openAddModal = () => {
    setName('');
    setDate('');
    setIsMandatory(true);
    setError(null);
    setEditingDate(null);
    setModalMode('add');
  };

  const openEditModal = (holiday: AttendanceHoliday) => {
    setName(holiday.name);
    setDate(holiday.date);
    setIsMandatory(Boolean(holiday.isMandatory));
    setError(null);
    setEditingDate(holiday.date);
    setModalMode('edit');
  };

  const closeModal = () => {
    setModalMode(null);
    setError(null);
    setEditingDate(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (modalMode === 'add') {
      const res = addHoliday({
        date,
        name,
        isMandatory,
      });
      if (!res.success) {
        setError(res.error || 'Failed to add holiday.');
        return;
      }
      closeModal();
    } else if (modalMode === 'edit' && editingDate) {
      const res = updateHoliday(editingDate, {
        date,
        name,
        isMandatory,
      });
      if (!res.success) {
        setError(res.error || 'Failed to update holiday.');
        return;
      }
      closeModal();
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingHoliday) return;
    removeHoliday(deletingHoliday.date);
    setDeletingHoliday(null);
  };

  return (
    <div className="space-y-6">
      {/* Category Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-indigo-600" />
              Company Holiday Calendar
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Official company holidays for 2026. Holidays are automatically excluded from working day denominators in attendance calculations.
            </p>
          </div>

          {isEditable && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 self-end sm:self-center"
            >
              <Plus className="h-4 w-4" />
              Add Holiday
            </button>
          )}
        </div>
      </div>

      {/* Holiday Table Card */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 bg-slate-50/50 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Scheduled Holidays ({holidays.length} Total)
          </span>
          <span className="text-[11px] text-slate-500">
            Mandatory: <strong className="text-slate-800">{holidays.filter((h) => h.isMandatory).length}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-600">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Holiday Name</th>
                <th className="py-2.5 px-4">Classification</th>
                <th className="py-2.5 px-4">Day of Week</th>
                {isEditable && <th className="py-2.5 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {holidays.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No company holidays scheduled. Click &quot;Add Holiday&quot; to configure.
                  </td>
                </tr>
              ) : (
                holidays.map((h) => {
                  const dObj = new Date(h.date);
                  const dayName = dObj.toLocaleDateString('en-IN', { weekday: 'long' });

                  return (
                    <tr key={h.date} className="hover:bg-slate-50/50 transition">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {h.date}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">
                        {h.name}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            h.isMandatory
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {h.isMandatory ? 'Mandatory Gazetted' : 'Company Foundation'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-medium">{dayName}</td>
                      {isEditable && (
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(h)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                              title="Edit Holiday"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingHoliday(h)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Remove Holiday"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Holiday Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-indigo-600" />
                {modalMode === 'add' ? 'Schedule New Holiday' : 'Edit Company Holiday'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Holiday Name / Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  placeholder="e.g. Diwali (Deepavali)"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Holiday Date (YYYY-MM-DD) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="holiday-mandatory-checkbox"
                  checked={isMandatory}
                  onChange={(e) => setIsMandatory(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="holiday-mandatory-checkbox" className="text-xs font-medium text-slate-700">
                  Mandatory Organization Gazetted Holiday
                </label>
              </div>

              {error && (
                <div className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mt-5 flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                >
                  {modalMode === 'add' ? 'Add Holiday' : 'Update Holiday'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingHoliday && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50">
                <Trash2 className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Remove Holiday?</h3>
            </div>
            <p className="mt-2.5 text-xs text-slate-600">
              Are you sure you want to remove <strong className="text-slate-900">{deletingHoliday.name}</strong> ({deletingHoliday.date}) from the company calendar?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingHoliday(null)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
