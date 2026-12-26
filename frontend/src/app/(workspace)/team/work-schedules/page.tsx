'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  CalendarDays,
  Plus,
  ArrowLeft,
  Pencil,
  Check,
  X,
  Clock,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  fetchWorkdayTemplates,
  createWorkdayTemplate,
  updateWorkdayTemplate,
  fetchHolidayCalendars,
  createHolidayCalendar,
  updateHolidayCalendar,
  WorkdayTemplate,
  HolidayCalendar,
} from '@/lib/teamsApi';
import { fetchSystemSettings, BackendHoliday } from '@/lib/settingsApi';
import { useAuth } from '@/context/AuthContext';
import { hasModuleActionPermission } from '@/lib/authNavigation';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// The list endpoint returns holidayIds populated as objects; normalize to ids.
function normalizeHolidayIds(cal: HolidayCalendar): string[] {
  const raw = (cal as unknown as { holidayIds?: Array<string | { _id?: string }> }).holidayIds || [];
  return raw
    .map((h) => (typeof h === 'string' ? h : h?._id))
    .filter((x): x is string => Boolean(x));
}

export default function WorkSchedulesPage() {
  const { effectiveGrants } = useAuth();
  const canEditTeam = hasModuleActionPermission(effectiveGrants, 'teams', 'edit');
  const [workdays, setWorkdays] = useState<WorkdayTemplate[]>([]);
  const [calendars, setCalendars] = useState<HolidayCalendar[]>([]);
  const [holidays, setHolidays] = useState<BackendHoliday[]>([]);
  const [tab, setTab] = useState<'workday' | 'holiday'>('workday');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<WorkdayTemplate | null>(null);
  const [editingCal, setEditingCal] = useState<HolidayCalendar | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [w, h, s] = await Promise.all([
        fetchWorkdayTemplates(),
        fetchHolidayCalendars(),
        // Holiday master data lives under the 'settings' module — only HR/Admin
        // can read it, and it's only needed to edit holiday calendars.
        canEditTeam
          ? fetchSystemSettings().catch(() => null)
          : Promise.resolve(null),
      ]);
      setWorkdays(w);
      setCalendars(h);
      setHolidays(s?.holidays ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEditTeam]);

  const handleSaveWorkday = async (tpl: WorkdayTemplate) => {
    setSaving(true);
    try {
      if (tpl._id || tpl.id) {
        await updateWorkdayTemplate((tpl._id || tpl.id)!, tpl);
      } else {
        await createWorkdayTemplate(tpl);
      }
      setEditing(null);
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCalendar = async (cal: HolidayCalendar) => {
    setSaving(true);
    try {
      if (cal._id || cal.id) {
        await updateHolidayCalendar((cal._id || cal.id)!, cal);
      } else {
        await createHolidayCalendar(cal);
      }
      setEditingCal(null);
      load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer>
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Link href="/team" className="hover:text-slate-700 flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> Team Management
          </Link>
          <span>/</span>
          <span className="text-slate-700">Work Schedules</span>
        </div>

        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
              <CalendarClock className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Work Schedules</h1>
              <p className="text-sm text-slate-500">Manage workday templates and holiday calendars for your teams.</p>
            </div>
          </div>
          {canEditTeam && (
            <Button onClick={() => setEditing({ name: '', timezone: 'Asia/Kolkata', workingDays: [1, 2, 3, 4, 5], weeklyOffDays: [0, 6], workdayStart: '09:30', workdayEnd: '18:30', breakDurationMinutes: 60, description: '', isActive: true })}>
              <Plus className="w-4 h-4 mr-1.5" /> New Workday Template
            </Button>
          )}
        </div>

        <div className="flex gap-1 border-b border-slate-200">
          {[
            { key: 'teams', label: 'Teams', href: '/team' },
            { key: 'config', label: 'Team Configuration', href: '/team/configuration' },
            { key: 'work', label: 'Work Schedules', href: '/team/work-schedules', active: true },
          ].map((t) => (
            <Link key={t.key} href={t.href} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${t.active ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
              {t.label}
            </Link>
          ))}
        </div>

        <div className="flex gap-1">
          <button onClick={() => setTab('workday')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'workday' ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}>
            Workday Templates
          </button>
          <button onClick={() => setTab('holiday')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'holiday' ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}>
            Holiday Calendars
          </button>
        </div>

        {tab === 'workday' && (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Name</th>
                    <th className="text-left px-4 py-3 font-semibold">Timezone</th>
                    <th className="text-left px-4 py-3 font-semibold">Working Days</th>
                    <th className="text-left px-4 py-3 font-semibold">Hours</th>
                    <th className="text-left px-4 py-3 font-semibold">Status</th>
                    {canEditTeam && <th className="text-left px-4 py-3 font-semibold">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {loading && <tr><td colSpan={canEditTeam ? 6 : 5} className="px-4 py-8 text-center text-slate-400">Loading…</td></tr>}
                  {!loading && workdays.length === 0 && <tr><td colSpan={canEditTeam ? 6 : 5} className="px-4 py-8 text-center text-slate-400">No workday templates.</td></tr>}
                  {!loading && workdays.map((w) => (
                    <tr key={w._id || w.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{w.name}</td>
                      <td className="px-4 py-3 text-slate-600">{w.timezone}</td>
                      <td className="px-4 py-3 text-slate-600">{w.workingDays.map((d) => DAYS[d]).join(', ')}</td>
                      <td className="px-4 py-3 text-slate-600">{w.workdayStart} – {w.workdayEnd}</td>
                      <td className="px-4 py-3"><Badge variant={w.isActive ? 'success' : 'default'}>{w.isActive ? 'Active' : 'Inactive'}</Badge></td>
                      {canEditTeam && (
                        <td className="px-4 py-3">
                          <Button variant="ghost" size="sm" onClick={() => setEditing({ ...w })}><Pencil className="w-4 h-4" /></Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {tab === 'holiday' && (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {canEditTeam && (
              <Button variant="outline" onClick={() => setEditingCal({ name: '', year: new Date().getFullYear(), holidayIds: [], description: '', isActive: true })}>
                <Plus className="w-4 h-4 mr-1.5" /> New Holiday Calendar
              </Button>
            )}
            {calendars.map((c) => (
              <Card key={c._id || c.id}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-bold text-slate-800">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.year} • {c.holidayIds.length} holidays</div>
                    </div>
                    {canEditTeam && (
                      <Button variant="ghost" size="sm" onClick={() => setEditingCal({ ...c, holidayIds: normalizeHolidayIds(c) })}><Pencil className="w-4 h-4" /></Button>
                    )}
                  </div>
                  {c.description && <p className="text-sm text-slate-500 mt-2">{c.description}</p>}
                  <Badge variant={c.isActive ? 'success' : 'default'} className="mt-3">{c.isActive ? 'Active' : 'Inactive'}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Workday Template Editor */}
      {editing && (
        <WorkdayTemplateEditor
          template={editing}
          saving={saving}
          onCancel={() => setEditing(null)}
          onSave={handleSaveWorkday}
        />
      )}

      {/* Holiday Calendar Editor */}
      {editingCal && (
        <HolidayCalendarEditor
          calendar={editingCal}
          holidays={holidays}
          saving={saving}
          onCancel={() => setEditingCal(null)}
          onSave={handleSaveCalendar}
        />
      )}
    </PageContainer>
  );
}

function WorkdayTemplateEditor({
  template,
  saving,
  onCancel,
  onSave,
}: {
  template: WorkdayTemplate;
  saving: boolean;
  onCancel: () => void;
  onSave: (t: WorkdayTemplate) => void;
}) {
  const [t, setT] = useState<WorkdayTemplate>(template);
  const toggleDay = (day: number) => {
    setT((prev) => {
      const working = prev.workingDays.includes(day) ? prev.workingDays.filter((d) => d !== day) : [...prev.workingDays, day];
      const weeklyOff = [0, 1, 2, 3, 4, 5, 6].filter((d) => !working.includes(d));
      return { ...prev, workingDays: working.sort(), weeklyOffDays: weeklyOff };
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onCancel} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-800">{t._id || t.id ? 'Edit' : 'New'} Workday Template</h3>
          <button onClick={onCancel}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1 block">Name</label>
            <Input value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} placeholder="Standard (Mon–Fri)" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Timezone</label>
              <Input value={t.timezone} onChange={(e) => setT({ ...t, timezone: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Break (min)</label>
              <Input type="number" value={t.breakDurationMinutes} onChange={(e) => setT({ ...t, breakDurationMinutes: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1 block">Working Days</label>
            <div className="flex gap-2 flex-wrap">
              {DAYS.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(i)}
                  className={`px-3 py-1.5 rounded-lg text-sm border ${t.workingDays.includes(i) ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-300'}`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block flex items-center gap-1"><Clock className="w-4 h-4" /> Workday Start</label>
              <Input type="time" value={t.workdayStart} onChange={(e) => setT({ ...t, workdayStart: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block flex items-center gap-1"><Clock className="w-4 h-4" /> Workday End</label>
              <Input type="time" value={t.workdayEnd} onChange={(e) => setT({ ...t, workdayEnd: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1 block">Description</label>
            <Textarea value={t.description || ''} onChange={(e) => setT({ ...t, description: e.target.value })} rows={2} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={t.isActive} onChange={(e) => setT({ ...t, isActive: e.target.checked })} />
            Active
          </label>
        </div>
        <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={() => onSave(t)} isLoading={saving}><Check className="w-4 h-4 mr-1.5" /> Save</Button>
        </div>
      </div>
    </div>
  );
}

function HolidayCalendarEditor({
  calendar,
  holidays,
  saving,
  onCancel,
  onSave,
}: {
  calendar: HolidayCalendar;
  holidays: BackendHoliday[];
  saving: boolean;
  onCancel: () => void;
  onSave: (c: HolidayCalendar) => void;
}) {
  const [c, setC] = useState<HolidayCalendar>(calendar);
  const yearHolidays = holidays.filter((h) => h.year === c.year);
  const toggleHoliday = (id: string) =>
    setC((prev) => ({
      ...prev,
      holidayIds: prev.holidayIds.includes(id)
        ? prev.holidayIds.filter((x) => x !== id)
        : [...prev.holidayIds, id],
    }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onCancel} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-lg">
        <div className="flex items-center justify-between p-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-800">{c._id || c.id ? 'Edit' : 'New'} Holiday Calendar</h3>
          <button onClick={onCancel}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1 block">Name</label>
            <Input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="India Public Holidays" />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1 block">Year</label>
            <Input type="number" value={c.year} onChange={(e) => setC({ ...c, year: Number(e.target.value) })} />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1 block">
              Holidays ({c.holidayIds.length} selected)
            </label>
            <div className="border border-slate-200 rounded-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
              {yearHolidays.length === 0 && (
                <p className="p-3 text-xs text-slate-400">No holidays defined for {c.year}. Add holidays in System Settings.</p>
              )}
              {yearHolidays.map((h) => (
                <label key={h.id} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer">
                  <input type="checkbox" checked={c.holidayIds.includes(h.id)} onChange={() => toggleHoliday(h.id)} />
                  <span className="font-medium text-slate-700">{h.name}</span>
                  {h.isMandatory && <Badge variant="info" size="sm">Mandatory</Badge>}
                  <span className="text-xs text-slate-400 ml-auto">{h.date}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1 block">Description</label>
            <Textarea value={c.description || ''} onChange={(e) => setC({ ...c, description: e.target.value })} rows={2} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={c.isActive} onChange={(e) => setC({ ...c, isActive: e.target.checked })} />
            Active
          </label>
        </div>
        <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={() => onSave(c)} isLoading={saving}><Check className="w-4 h-4 mr-1.5" /> Save</Button>
        </div>
      </div>
    </div>
  );
}
