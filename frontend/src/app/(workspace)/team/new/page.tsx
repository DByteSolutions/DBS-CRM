'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Users,
  Building2,
  Crown,
  CalendarClock,
  CalendarDays,
  LayoutDashboard,
  Layers,
  ChevronDown,
  ChevronRight,
  Shield,
  Plus,
  X,
  Network,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { fetchEmployeesList } from '@/lib/leadsApi';
import {
  createTeam,
  fetchTeamHierarchy,
  fetchWorkdayTemplates,
  fetchHolidayCalendars,
  TeamHierarchyNode,
  WorkdayTemplate,
  HolidayCalendar,
} from '@/lib/teamsApi';
import { useAuth } from '@/context/AuthContext';
import { hasModuleActionPermission } from '@/lib/authNavigation';
import { ShieldAlert } from 'lucide-react';

const DEPARTMENTS = [
  'Development',
  'Sales & Business Development',
  'Design',
  'Project Operations',
  'Human Resources',
  'Finance',
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function CreateTeamPage() {
  const router = useRouter();
  const { effectiveGrants } = useAuth();
  const canCreateTeam = hasModuleActionPermission(effectiveGrants, 'teams', 'create');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [parentTeamId, setParentTeamId] = useState('');
  const [leadEmployeeId, setLeadEmployeeId] = useState('');
  const [description, setDescription] = useState('');
  const [memberEmployeeIds, setMemberEmployeeIds] = useState<string[]>([]);
  const [workdayTemplateId, setWorkdayTemplateId] = useState('');
  const [holidayCalendarId, setHolidayCalendarId] = useState('');
  const [defaultDashboardId, setDefaultDashboardId] = useState('');
  const [smartViewIds, setSmartViewIds] = useState<string[]>([]);
  const [membersOpen, setMembersOpen] = useState(false);

  const [employees, setEmployees] = useState<Array<{ _id: string; fullName: string; designation?: string }>>([]);
  const [hierarchy, setHierarchy] = useState<TeamHierarchyNode[]>([]);
  const [workdays, setWorkdays] = useState<WorkdayTemplate[]>([]);
  const [calendars, setCalendars] = useState<HolidayCalendar[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canCreateTeam) return;
    Promise.all([fetchEmployeesList(), fetchTeamHierarchy(), fetchWorkdayTemplates(), fetchHolidayCalendars()]).then(
      ([emps, hier, wd, hc]) => {
        setEmployees(emps.map((e) => ({ ...e, _id: e._id || (e as any).id })));
        setHierarchy(hier);
        setWorkdays(wd);
        setCalendars(hc);
      }
    );
  }, [canCreateTeam]);

  const selectedEmployees = useMemo(
    () => employees.filter((e) => memberEmployeeIds.includes(e._id)),
    [employees, memberEmployeeIds]
  );

  const toggleMember = (id: string) => {
    setMemberEmployeeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const parentTeam = useMemo(() => {
    const find = (nodes: TeamHierarchyNode[]): TeamHierarchyNode | null => {
      for (const n of nodes) {
        if (n.id === parentTeamId) return n;
        const c = find(n.children);
        if (c) return c;
      }
      return null;
    };
    return find(hierarchy);
  }, [hierarchy, parentTeamId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Team name is required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const team = await createTeam({
        name: name.trim(),
        code: code.trim() || undefined,
        department,
        parentTeamId: parentTeamId || undefined,
        leadEmployeeId: leadEmployeeId || undefined,
        description: description.trim() || undefined,
        memberEmployeeIds,
        workdayTemplateId: workdayTemplateId || undefined,
        holidayCalendarId: holidayCalendarId || undefined,
        defaultDashboardId: defaultDashboardId || undefined,
        smartViewIds,
      });
      router.push(`/team/${team.id}`);
    } catch (err: any) {
      setError(err?.message || 'Failed to create team.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!canCreateTeam) {
    return (
      <PageContainer>
        <div className="p-10 text-center">
          <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-slate-800">Access Restricted</h1>
          <p className="text-sm text-slate-500 mt-1">
            Only HR or administrators can create teams. Contact your HR team if you need a new team.
          </p>
          <Link href="/team">
            <Button variant="outline" className="mt-4">Back to Teams</Button>
          </Link>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Create Team</h1>
              <p className="text-sm text-slate-500">Create a new team, assign a lead, members and configure team settings.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/team">
              <Button type="button" variant="outline">Cancel</Button>
            </Link>
            <Button type="submit" isLoading={submitting}>
              <Plus className="w-4 h-4 mr-1.5" /> Create Team
            </Button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
        )}

        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-12 lg:col-span-8 space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" /> Team Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Team Name *</label>
                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Sales Team" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Parent Team *</label>
                    <select
                      value={parentTeamId}
                      onChange={(e) => setParentTeamId(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    >
                      <option value="">— None (Top-level) —</option>
                      {hierarchy.map((n) => (
                        <option key={n.id} value={n.id}>{n.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Team Lead *</label>
                  <select
                    value={leadEmployeeId}
                    onChange={(e) => setLeadEmployeeId(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">— Select Lead —</option>
                    {employees.map((e) => (
                      <option key={e._id} value={e._id}>{e.fullName}{e.designation ? ` — ${e.designation}` : ''}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Description</label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    maxLength={250}
                    placeholder="Describe the team's purpose…"
                  />
                  <div className="text-xs text-slate-400 text-right mt-1">{description.length} / 250</div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" /> Team Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Team Code</label>
                    <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Auto-generated" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Department</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Members *</label>
                  <div className="relative">
                    <div className="border border-slate-300 rounded-lg px-3 py-2 min-h-[42px] flex flex-wrap items-center gap-1.5 cursor-pointer" onClick={() => setMembersOpen(!membersOpen)}>
                      {selectedEmployees.length === 0 && <span className="text-slate-400 text-sm">Select members…</span>}
                      {selectedEmployees.map((e) => (
                        <span key={e._id} className="inline-flex items-center gap-1 bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs">
                          {getInitials(e.fullName)} {e.fullName}
                          <button type="button" onClick={(ev) => { ev.stopPropagation(); toggleMember(e._id); }}>
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      <ChevronDown className={`w-4 h-4 text-slate-400 ml-auto transition ${membersOpen ? 'rotate-180' : ''}`} />
                    </div>
                    {membersOpen && (
                      <div className="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-56 overflow-y-auto">
                        {employees.map((e) => (
                          <label
                            key={e._id}
                            className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer text-sm"
                          >
                            <input
                              type="checkbox"
                              checked={memberEmployeeIds.includes(e._id)}
                              onChange={() => toggleMember(e._id)}
                            />
                            <span>{e.fullName}</span>
                            {e.designation && <span className="text-slate-400 text-xs">— {e.designation}</span>}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Work Schedule</label>
                    <select
                      value={workdayTemplateId}
                      onChange={(e) => setWorkdayTemplateId(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    >
                      <option value="">— Default —</option>
                      {workdays.map((w) => (
                        <option key={w._id || w.id} value={w._id || w.id}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">Holiday Calendar</label>
                    <select
                      value={holidayCalendarId}
                      onChange={(e) => setHolidayCalendarId(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    >
                      <option value="">— Default —</option>
                      {calendars.map((c) => (
                        <option key={c._id || c.id} value={c._id || c.id}>{c.name} ({c.year})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Dashboard</label>
                  <select
                    value={defaultDashboardId}
                    onChange={(e) => setDefaultDashboardId(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">— None —</option>
                    <option value="default">Default Dashboard</option>
                    <option value="sales">Sales Performance Dashboard</option>
                    <option value="dev">Development Dashboard</option>
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Smart Views</label>
                  <div className="flex flex-wrap gap-1.5">
                    {['My Leads', 'Active Opportunities', "This Month's Deals", 'My Team Tasks'].map((v) => {
                      const id = v.toLowerCase().replace(/[^a-z]/g, '-');
                      const selected = smartViewIds.includes(id);
                      return (
                        <button
                          type="button"
                          key={id}
                          onClick={() =>
                            setSmartViewIds((prev) =>
                              selected ? prev.filter((x) => x !== id) : [...prev, id]
                            )
                          }
                          className={`px-3 py-1 rounded-full text-xs border ${
                            selected
                              ? 'bg-blue-100 text-blue-700 border-blue-300'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {v}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Preview */}
          <div className="col-span-12 lg:col-span-4 space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Preview</CardTitle>
                <p className="text-xs text-slate-500">Review how the team will be created.</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-800 mb-2 flex items-center gap-1.5">
                    <Network className="w-4 h-4" /> Team Hierarchy (After Creation)
                  </h4>
                  <div className="bg-slate-50 rounded-lg p-3 text-sm space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-700">Dream Byte Solutions</span>
                    </div>
                    {parentTeam && (
                      <div className="flex items-center gap-1.5 pl-4">
                        <ChevronRight className="w-3 h-3 text-slate-300" />
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-slate-700">{parentTeam.name}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 pl-8">
                      <ChevronRight className="w-3 h-3 text-blue-400" />
                      <span className="text-blue-700 font-medium bg-blue-100 px-1.5 rounded">{name || 'New Team'}</span>
                      <span className="text-[10px] bg-blue-600 text-white px-1.5 rounded">New</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="border border-slate-200 rounded-lg p-2">
                    <div className="text-xs text-slate-400">Team Name</div>
                    <div className="font-semibold text-slate-800 truncate">{name || '—'}</div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-2">
                    <div className="text-xs text-slate-400">Parent Team</div>
                    <div className="font-semibold text-slate-800 truncate">{parentTeam?.name || 'Top-level'}</div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-2">
                    <div className="text-xs text-slate-400">Team Lead</div>
                    <div className="font-semibold text-slate-800 truncate">
                      {employees.find((e) => e._id === leadEmployeeId)?.fullName || '—'}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-2">
                    <div className="text-xs text-slate-400">Members</div>
                    <div className="font-semibold text-slate-800">{memberEmployeeIds.length} Members</div>
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <div className="flex items-start gap-2">
                    <Shield className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-amber-800">Permissions Notice</div>
                      <p className="text-xs text-amber-700 mt-1">
                        Team membership does not automatically grant access to confidential leads, clients, or projects.
                        Access is controlled by role-based permissions configured by the Super Admin.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </PageContainer>
  );
}
