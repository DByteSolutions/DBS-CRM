'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Settings,
  Building2,
  CalendarClock,
  CalendarDays,
  LayoutDashboard,
  Layers,
  UserCog,
  Bell,
  Check,
  ArrowLeft,
  Save,
  RotateCcw,
  Info,
  Search,
  Clock,
  ListFilter,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { fetchTeams, fetchWorkdayTemplates, fetchHolidayCalendars, updateTeam, TeamRecord } from '@/lib/teamsApi';
import { useAuth } from '@/context/AuthContext';
import { hasModuleActionPermission } from '@/lib/authNavigation';

type SectionKey = 'general' | 'work-schedule' | 'holiday-calendar' | 'dashboards' | 'smart-views' | 'access' | 'notifications';

const SECTIONS: { key: SectionKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'general', label: 'General Settings', icon: Settings },
  { key: 'work-schedule', label: 'Work Schedule', icon: CalendarClock },
  { key: 'holiday-calendar', label: 'Holiday Calendar', icon: CalendarDays },
  { key: 'dashboards', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'smart-views', label: 'Smart Views', icon: Layers },
  { key: 'access', label: 'Access & Visibility', icon: UserCog },
  { key: 'notifications', label: 'Notifications', icon: Bell },
];

export default function TeamConfigurationPage() {
  const { effectiveGrants } = useAuth();
  const canEditTeam = hasModuleActionPermission(effectiveGrants, 'teams', 'edit');
  const searchParams = useSearchParams();
  const initialTeamId = searchParams.get('teamId') || '';

  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState(initialTeamId);
  const [workdays, setWorkdays] = useState<Array<{ _id?: string; id?: string; name: string }>>([]);
  const [calendars, setCalendars] = useState<Array<{ _id?: string; id?: string; name: string; year: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [workdayTemplateId, setWorkdayTemplateId] = useState('');
  const [holidayCalendarId, setHolidayCalendarId] = useState('');
  const [defaultDashboardId, setDefaultDashboardId] = useState('');
  const [smartViewIds, setSmartViewIds] = useState<string[]>([]);
  const [allowPersonalViews, setAllowPersonalViews] = useState(true);
  const [showTeamDashboard, setShowTeamDashboard] = useState(true);
  const [notifyMembers, setNotifyMembers] = useState(true);
  const [teamSearch, setTeamSearch] = useState('');

  const selectedTeam = teams.find((t) => t.id === selectedTeamId);

  useEffect(() => {
    Promise.all([fetchTeams({ limit: 100 }), fetchWorkdayTemplates(), fetchHolidayCalendars()]).then(
      ([t, w, h]) => {
        setTeams(t.items);
        setWorkdays(w);
        setCalendars(h);
        if (!selectedTeamId && t.items.length > 0) setSelectedTeamId(t.items[0].id);
        setLoading(false);
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedTeam) {
      setWorkdayTemplateId(selectedTeam.workdayTemplateId || '');
      setHolidayCalendarId(selectedTeam.holidayCalendarId || '');
      setDefaultDashboardId(selectedTeam.defaultDashboardId || '');
      setSmartViewIds(selectedTeam.smartViewIds || []);
    }
  }, [selectedTeamId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    if (!selectedTeam) return;
    setSaving(true);
    try {
      await updateTeam(selectedTeam.id, {
        workdayTemplateId: workdayTemplateId || undefined,
        holidayCalendarId: holidayCalendarId || undefined,
        defaultDashboardId: defaultDashboardId || undefined,
        smartViewIds,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (selectedTeam) {
      setWorkdayTemplateId(selectedTeam.workdayTemplateId || '');
      setHolidayCalendarId(selectedTeam.holidayCalendarId || '');
      setDefaultDashboardId(selectedTeam.defaultDashboardId || '');
      setSmartViewIds(selectedTeam.smartViewIds || []);
      setAllowPersonalViews(true);
      setShowTeamDashboard(true);
      setNotifyMembers(true);
    }
  };

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const toggleSmartView = (id: string) => {
    setSmartViewIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  return (
    <PageContainer>
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Link href="/team" className="hover:text-slate-700 flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> Team Management
          </Link>
          <span>/</span>
          <span className="text-slate-700">Team Configuration</span>
        </div>

        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
              <Settings className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Team Configuration</h1>
              <p className="text-sm text-slate-500">Configure team settings, work schedules, views and operational preferences.</p>
            </div>
          </div>
          {canEditTeam && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleReset}><RotateCcw className="w-4 h-4 mr-1.5" /> Reset</Button>
              <Button onClick={handleSave} isLoading={saving}>
                {saved ? <><Check className="w-4 h-4 mr-1.5" /> Saved</> : <><Save className="w-4 h-4 mr-1.5" /> Save Changes</>}
              </Button>
            </div>
          )}
        </div>

        <div className="flex gap-1 border-b border-slate-200">
          {[
            { key: 'teams', label: 'Teams', href: '/team' },
            { key: 'config', label: 'Team Configuration', href: '/team/configuration', active: true },
            { key: 'work', label: 'Work Schedules', href: '/team/work-schedules' },
          ].map((t) => (
            <Link key={t.key} href={t.href} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${t.active ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
              {t.label}
            </Link>
          ))}
        </div>

        {loading ? (
          <p className="text-sm text-slate-400 text-center py-10">Loading configuration…</p>
        ) : (
          <div className="grid grid-cols-12 gap-5">
            {/* Team selector */}
            <Card className="col-span-12 lg:col-span-3">
              <CardContent className="p-0">
                <div className="p-4 border-b border-slate-100 space-y-2">
                  <h3 className="text-sm font-semibold text-slate-800">Teams ({teams.length})</h3>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      placeholder="Search teams…"
                      className="pl-8"
                      value={teamSearch}
                      onChange={(e) => setTeamSearch(e.target.value)}
                    />
                  </div>
                </div>
                <div className="p-2 max-h-[480px] overflow-y-auto">
                  <button
                    onClick={() => { if (teams[0]) setSelectedTeamId(teams[0].id); }}
                    className={`w-full text-left px-3 py-2 rounded-md text-sm flex items-center justify-between ${!selectedTeamId ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-50 text-slate-700'}`}
                  >
                    <span>All Teams</span>
                    <span className="text-xs text-slate-400 ml-2">{teams.length}</span>
                  </button>
                  {teams
                    .filter((t) => t.name.toLowerCase().includes(teamSearch.toLowerCase()))
                    .map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setSelectedTeamId(t.id)}
                        className={`w-full text-left px-3 py-2 rounded-md text-sm flex items-center justify-between ${selectedTeamId === t.id ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-50 text-slate-700'}`}
                      >
                        <span className="truncate">{t.name}</span>
                        <span className="text-xs text-slate-400 ml-2">{t.directMembersCount}</span>
                      </button>
                    ))}
                </div>
              </CardContent>
            </Card>

            {/* Config sections */}
            <div className="col-span-12 lg:col-span-9 space-y-5">
              {selectedTeam && (
                <Card>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-800">{selectedTeam.name}</div>
                        <div className="text-xs text-slate-500">{selectedTeam.department} • Lead: {selectedTeam.teamLead?.fullName || '—'}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="flex items-center gap-1"><UserCog className="w-4 h-4 text-slate-400" /> {selectedTeam.directMembersCount} members</span>
                      <span className="flex items-center gap-1"><Building2 className="w-4 h-4 text-slate-400" /> {selectedTeam.parentTeam?.name || 'Top-level'}</span>
                    </div>
                  </CardContent>
                </Card>
              )}

              {!canEditTeam && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800 flex gap-2">
                  <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <p>You have view-only access. Team configuration changes can only be made by HR or administrators.</p>
                </div>
              )}

              <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-sm text-blue-700 flex gap-2">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>These settings define how the team is organized, its work schedules, dashboards and default views. <strong>Confidential lead, client, and project access still requires explicit permissions</strong> assigned by the Super Admin.</p>
              </div>

              {/* Config Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Work Schedules */}
                <Card>
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-slate-800 flex items-center gap-2"><CalendarClock className="w-5 h-5 text-blue-600" /> Work Schedules</h3>
                        <p className="text-sm text-slate-500 mt-1">Set working days and hours for the team.</p>
                      </div>
                      <Link href="/team/work-schedules"><Button variant="outline" size="sm"><Settings className="w-3.5 h-3.5 mr-1" /> Configure</Button></Link>
                    </div>
                    <div className="mt-3 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-sm text-slate-700">
                      {workdays.find((w) => (w._id || w.id) === workdayTemplateId)?.name || 'Monday – Friday, 9:30 AM – 6:30 PM'}
                    </div>
                  </CardContent>
                </Card>

                {/* Holiday Calendars */}
                <Card>
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-slate-800 flex items-center gap-2"><CalendarDays className="w-5 h-5 text-violet-600" /> Holiday Calendars</h3>
                        <p className="text-sm text-slate-500 mt-1">Apply organization or regional holidays.</p>
                      </div>
                      <Link href="/team/work-schedules"><Button variant="outline" size="sm"><Settings className="w-3.5 h-3.5 mr-1" /> Configure</Button></Link>
                    </div>
                    <div className="mt-3 bg-violet-50 border border-violet-100 rounded-lg px-3 py-2 text-sm text-slate-700">
                      {calendars.find((c) => (c._id || c.id) === holidayCalendarId)?.name || 'India Public Holidays (14 holidays)'}
                    </div>
                  </CardContent>
                </Card>

                {/* Dashboards */}
                <Card id="dashboards-card">
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-slate-800 flex items-center gap-2"><LayoutDashboard className="w-5 h-5 text-emerald-600" /> Dashboards</h3>
                        <p className="text-sm text-slate-500 mt-1">Assign the default dashboard for team members.</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => scrollTo('dashboards-card')}><Settings className="w-3.5 h-3.5 mr-1" /> Configure</Button>
                    </div>
                    <select
                      value={defaultDashboardId}
                      onChange={(e) => setDefaultDashboardId(e.target.value)}
                      disabled={!canEditTeam}
                      className="mt-3 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-500"
                    >
                      <option value="">— None —</option>
                      <option value="default">Default Dashboard</option>
                      <option value="sales">Sales Performance Dashboard</option>
                      <option value="dev">Development Dashboard</option>
                      <option value="hr">HR & Operations Dashboard</option>
                    </select>
                  </CardContent>
                </Card>

                {/* Smart Views */}
                <Card id="smart-views-card">
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-slate-800 flex items-center gap-2"><Layers className="w-5 h-5 text-blue-600" /> Smart Views</h3>
                        <p className="text-sm text-slate-500 mt-1">Manage team-specific lead, client and opportunity views.</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => scrollTo('smart-views-card')}><Settings className="w-3.5 h-3.5 mr-1" /> Configure</Button>
                    </div>
                    <div className="mt-3 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        {['my-leads', 'active-opportunities', 'this-month-deals', 'my-team-tasks', 'active-clients', 'due-this-week'].map((v) => {
                          const on = smartViewIds.includes(v);
                          return (
                            <button
                              key={v}
                              type="button"
                              disabled={!canEditTeam}
                              onClick={() => toggleSmartView(v)}
                              className={`px-3 py-1 rounded-full text-xs border disabled:opacity-60 disabled:cursor-not-allowed ${on ? 'bg-blue-100 text-blue-700 border-blue-300' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}
                            >
                              {on && <Check className="w-3 h-3 inline mr-1" />}
                              {v.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Attendance Settings */}
                <Card id="attendance-card">
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-slate-800 flex items-center gap-2"><Clock className="w-5 h-5 text-amber-600" /> Attendance Settings</h3>
                        <p className="text-sm text-slate-500 mt-1">Configure attendance, check-in and leave rules.</p>
                      </div>
                      <Link href="/settings"><Button variant="outline" size="sm"><Settings className="w-3.5 h-3.5 mr-1" /> Configure</Button></Link>
                    </div>
                    <div className="mt-3 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 text-sm text-slate-700">
                      Biometric / Web Check-in • Overtime: Enabled • Leave: Team Policy
                    </div>
                  </CardContent>
                </Card>

                {/* Default Team Views */}
                <Card id="default-views-card">
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-slate-800 flex items-center gap-2"><ListFilter className="w-5 h-5 text-rose-600" /> Default Team Views</h3>
                        <p className="text-sm text-slate-500 mt-1">Set the landing and default list views for team members.</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => scrollTo('smart-views-card')}><Settings className="w-3.5 h-3.5 mr-1" /> Configure</Button>
                    </div>
                    <div className="mt-3 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2 text-sm text-slate-700">
                      My Team Opportunities (Default) • Team Leads • Active Clients
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Access & Notifications */}
              <Card>
                <CardContent className="py-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-800">Allow members to create personal views</div>
                      <div className="text-sm text-slate-500">Let team members save their own filtered views.</div>
                    </div>
                    <Toggle checked={allowPersonalViews} onChange={setAllowPersonalViews} disabled={!canEditTeam} />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-800">Show team dashboard by default</div>
                      <div className="text-sm text-slate-500">Land on the team dashboard on login.</div>
                    </div>
                    <Toggle checked={showTeamDashboard} onChange={setShowTeamDashboard} disabled={!canEditTeam} />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-800">Send team-level notifications</div>
                      <div className="text-sm text-slate-500">Notify members of team-wide updates.</div>
                    </div>
                    <Toggle checked={notifyMembers} onChange={setNotifyMembers} disabled={!canEditTeam} />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
}

function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full transition disabled:opacity-50 disabled:cursor-not-allowed ${checked ? 'bg-blue-600' : 'bg-slate-300'}`}
    >
      <div className={`w-5 h-5 bg-white rounded-full shadow transition ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  );
}
