'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Users,
  Building2,
  Crown,
  CalendarClock,
  CalendarDays,
  LayoutDashboard,
  Layers,
  Plus,
  ArrowLeft,
  MoreHorizontal,
  Trash2,
  UserCog,
  Search,
  X,
  RefreshCw,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { fetchEmployeesList } from '@/lib/leadsApi';
import {
  fetchTeamById,
  fetchTeamMembers,
  addTeamMembers,
  removeTeamMember,
  transferTeamMember,
  setTeamLead,
  archiveTeam,
  fetchTeams,
  TeamRecord,
  TeamMember,
} from '@/lib/teamsApi';
import { useAuth } from '@/context/AuthContext';
import { hasModuleActionPermission } from '@/lib/authNavigation';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_COLORS = [
  'bg-blue-600', 'bg-emerald-600', 'bg-violet-600', 'bg-amber-600',
  'bg-rose-600', 'bg-cyan-600', 'bg-indigo-600', 'bg-pink-600',
];
function colorFor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function TeamDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const teamId = params.id;
  const { effectiveGrants } = useAuth();
  const canEditTeam = hasModuleActionPermission(effectiveGrants, 'teams', 'edit');

  const [team, setTeam] = useState<TeamRecord | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [employees, setEmployees] = useState<Array<{ _id: string; fullName: string; designation?: string }>>([]);
  const [allTeams, setAllTeams] = useState<Array<{ id: string; name: string }>>([]);
  const [tab, setTab] = useState<'overview' | 'members' | 'settings'>('members');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [addOpen, setAddOpen] = useState(false);
  const [newMemberIds, setNewMemberIds] = useState<string[]>([]);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [transferOpen, setTransferOpen] = useState<string | null>(null);
  const [transferToTeamId, setTransferToTeamId] = useState('');
  const [leadOpen, setLeadOpen] = useState(false);
  const [newLeadId, setNewLeadId] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [t, m, emps, teamList] = await Promise.all([
        fetchTeamById(teamId),
        fetchTeamMembers(teamId),
        fetchEmployeesList(),
        fetchTeams({ page: 1, limit: 100 }),
      ]);
      setTeam(t);
      setMembers(m);
      setEmployees(emps.map((e) => ({ ...e, _id: e._id || (e as any).id })));
      setAllTeams(teamList.items.map((x) => ({ id: x.id, name: x.name })));
    } catch (e: any) {
      setError(e?.message || 'Failed to load team.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId]);

  const filteredMembers = useMemo(
    () => members.filter((m) =>
      m.fullName.toLowerCase().includes(search.toLowerCase()) &&
      (statusFilter === 'All' || m.employmentStatus === statusFilter)
    ),
    [members, search, statusFilter]
  );

  const handleAddMembers = async () => {
    if (newMemberIds.length === 0) return;
    await addTeamMembers(teamId, newMemberIds);
    setAddOpen(false);
    setNewMemberIds([]);
    load();
  };

  const handleRemove = async (employeeId: string) => {
    await removeTeamMember(teamId, employeeId);
    load();
  };

  const handleTransfer = async (employeeId: string) => {
    if (!transferToTeamId) return;
    await transferTeamMember(employeeId, teamId, transferToTeamId);
    setTransferOpen(null);
    setTransferToTeamId('');
    load();
  };

  const handleSetLead = async () => {
    if (!newLeadId) return;
    const t = await setTeamLead(teamId, newLeadId);
    setTeam(t);
    setLeadOpen(false);
    load();
  };

  const handleArchive = async () => {
    try {
      await archiveTeam(teamId);
      router.push('/team');
    } catch (e: any) {
      setError(e?.message || 'Cannot archive team. It may still have subteams or members.');
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div className="p-10 text-center text-slate-400">Loading team…</div>
      </PageContainer>
    );
  }

  if (error || !team) {
    return (
      <PageContainer>
        <div className="p-10 text-center">
          <p className="text-red-500">{error || 'Team not found.'}</p>
          <Link href="/team"><Button variant="outline" className="mt-4">Back to Teams</Button></Link>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Link href="/team" className="hover:text-slate-700 flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> Team Management
          </Link>
          <span>/</span>
          <span className="text-slate-700">{team.name}</span>
        </div>

        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-800">{team.name}</h1>
                <Badge variant={team.isActive ? 'success' : 'default'}>{team.isActive ? 'Active' : 'Inactive'}</Badge>
              </div>
              <p className="text-sm text-slate-500">{team.description || 'Team details and members'}</p>
            </div>
          </div>
          <div className="flex gap-2">
            {canEditTeam && (
              <>
                <Button variant="outline" onClick={() => setConfirmArchive(true)}>
                  <Trash2 className="w-4 h-4 mr-1.5" /> Archive
                </Button>
                <Link href={`/team/configuration?teamId=${team.id}`}>
                  <Button><UserCog className="w-4 h-4 mr-1.5" /> Edit Configuration</Button>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-200">
          {(['overview', 'members', 'settings'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2.5 text-sm font-medium capitalize border-b-2 -mb-px ${
                tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="grid grid-cols-12 gap-5">
            <Card className="col-span-12 lg:col-span-8">
              <CardHeader><CardTitle className="text-base">Team Information</CardTitle></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div><dt className="text-slate-500">Team Code</dt><dd className="font-medium text-slate-800">{team.code || team.teamCode}</dd></div>
                  <div><dt className="text-slate-500">Department</dt><dd className="font-medium text-slate-800">{team.department}</dd></div>
                  <div><dt className="text-slate-500">Parent Team</dt><dd className="font-medium text-slate-800">{team.parentTeam?.name || '—'}</dd></div>
                  <div><dt className="text-slate-500">Team Lead</dt><dd className="font-medium text-slate-800">{team.teamLead?.fullName || '—'}</dd></div>
                  <div><dt className="text-slate-500">Direct Members</dt><dd className="font-medium text-slate-800">{team.directMembersCount}</dd></div>
                  <div><dt className="text-slate-500">Cumulative Members</dt><dd className="font-medium text-slate-800">{team.cumulativeMembersCount}</dd></div>
                </dl>
              </CardContent>
            </Card>
            <div className="col-span-12 lg:col-span-4 space-y-4">
              <Card>
                <CardContent className="space-y-3 py-4">
                  <div className="flex items-center gap-2"><CalendarClock className="w-4 h-4 text-blue-600" /><span className="text-sm">Workday: Standard (Mon–Fri)</span></div>
                  <div className="flex items-center gap-2"><CalendarDays className="w-4 h-4 text-amber-600" /><span className="text-sm">Holiday: India (Corporate)</span></div>
                  <div className="flex items-center gap-2"><LayoutDashboard className="w-4 h-4 text-emerald-600" /><span className="text-sm">Dashboard: Default</span></div>
                  <div className="flex items-center gap-2"><Layers className="w-4 h-4 text-violet-600" /><span className="text-sm">Smart Views: {team.smartViewIds?.length || 0}</span></div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {tab === 'members' && (
          <Card>
            <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input placeholder="Search members…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm">
                <option>All</option>
                <option>Active</option>
                <option>Inactive</option>
              </select>
              {canEditTeam && <Button onClick={() => setAddOpen(true)}><Plus className="w-4 h-4 mr-1.5" /> Add Members</Button>}
              <Button variant="outline" size="sm" onClick={load}><RefreshCw className="w-4 h-4" /></Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Employee</th>
                    <th className="text-left px-4 py-3 font-semibold">Role in Team</th>
                    <th className="text-left px-4 py-3 font-semibold">Designation</th>
                    <th className="text-left px-4 py-3 font-semibold">Status</th>
                    {canEditTeam && <th className="text-left px-4 py-3 font-semibold">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.length === 0 && (
                    <tr><td colSpan={canEditTeam ? 5 : 4} className="px-4 py-8 text-center text-slate-400">No members.</td></tr>
                  )}
                  {filteredMembers.map((m) => (
                    <tr key={m.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-full ${colorFor(m.fullName)} text-white flex items-center justify-center text-xs font-semibold`}>
                            {getInitials(m.fullName)}
                          </div>
                          <div>
                            <div className="font-medium text-slate-800">{m.fullName}</div>
                            <div className="text-xs text-slate-400">{m.workEmail}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3"><Badge variant={m.roleInTeam === 'Lead' ? 'info' : 'default'}>{m.roleInTeam}</Badge></td>
                      <td className="px-4 py-3 text-slate-600">{m.designation}</td>
                      <td className="px-4 py-3"><Badge variant={m.employmentStatus === 'Active' ? 'success' : 'default'}>{m.employmentStatus}</Badge></td>
                      {canEditTeam && (
                        <td className="px-4 py-3">
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => { setTransferOpen(m.id); setTransferToTeamId(''); }}>Transfer</Button>
                            <Button variant="ghost" size="sm" onClick={() => handleRemove(m.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-slate-100 text-sm text-slate-500">
              Showing {filteredMembers.length} of {members.length} members
            </div>
          </Card>
        )}

        {tab === 'settings' && (
          <Card>
            <CardContent className="space-y-4 py-6">
              <div className="flex items-center justify-between p-3 border border-slate-200 rounded-lg">
                <div>
                  <div className="font-medium text-slate-800">Team Lead</div>
                  <div className="text-sm text-slate-500">{team.teamLead?.fullName || 'No lead assigned'}</div>
                </div>
                {canEditTeam && (
                  <Button variant="outline" onClick={() => { setNewLeadId(team.leadEmployeeId || ''); setLeadOpen(true); }}>
                    <Crown className="w-4 h-4 mr-1.5" /> Change Lead
                  </Button>
                )}
              </div>
              <p className="text-sm text-slate-500">{canEditTeam ? 'Edit work schedules, holiday calendars, dashboards, and smart views in Team Configuration.' : 'Work schedules, holiday calendars, dashboards, and smart views are managed in Team Configuration by HR or administrators.'}</p>
              <Link href={`/team/configuration?teamId=${team.id}`}>
                <Button variant={canEditTeam ? 'primary' : 'outline'}><UserCog className="w-4 h-4 mr-1.5" /> {canEditTeam ? 'Open Team Configuration' : 'View Team Configuration'}</Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Add Members Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setAddOpen(false)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-800">Add Members</h3>
              <button onClick={() => setAddOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-4 max-h-80 overflow-y-auto">
              {(() => {
                const available = employees.filter((e) => !members.find((m) => m.employeeId === e._id));
                const allSelected = available.length > 0 && available.every((e) => newMemberIds.includes(e._id));
                return (
                  <>
                    {available.length > 0 && (
                      <label className="flex items-center gap-2 py-2 px-2 rounded border-b border-slate-100 cursor-pointer hover:bg-slate-50">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={() =>
                            setNewMemberIds(allSelected ? [] : available.map((e) => e._id))
                          }
                        />
                        <span className="text-sm font-medium text-slate-700">Select All</span>
                        <span className="text-xs text-slate-400">({available.length})</span>
                      </label>
                    )}
                    {available.map((e) => (
                      <label key={e._id} className="flex items-center gap-2 py-2 hover:bg-slate-50 px-2 rounded cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newMemberIds.includes(e._id)}
                          onChange={() =>
                            setNewMemberIds((p) =>
                              p.includes(e._id) ? p.filter((x) => x !== e._id) : [...p, e._id]
                            )
                          }
                        />
                        <span className="text-sm">{e.fullName}</span>
                        {e.designation && <span className="text-xs text-slate-400">— {e.designation}</span>}
                      </label>
                    ))}
                  </>
                );
              })()}
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button onClick={handleAddMembers}>Add {newMemberIds.length} Members</Button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {transferOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setTransferOpen(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="p-4 border-b border-slate-200"><h3 className="font-bold text-slate-800">Transfer Member</h3></div>
            <div className="p-4 space-y-3">
              <label className="text-sm font-medium text-slate-700">Transfer to Team</label>
              <select value={transferToTeamId} onChange={(e) => setTransferToTeamId(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                <option value="">— Select team —</option>
                {allTeams.filter((x) => x.id !== teamId).map((x) => (
                  <option key={x.id} value={x.id}>{x.name}</option>
                ))}
              </select>
              <p className="text-xs text-slate-400">The member will be moved from this team to the selected team.</p>
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTransferOpen(null)}>Cancel</Button>
              <Button onClick={() => handleTransfer(transferOpen)} disabled={!transferToTeamId}>Transfer</Button>
            </div>
          </div>
        </div>
      )}

      {/* Change Lead Modal */}
      {leadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setLeadOpen(false)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="p-4 border-b border-slate-200"><h3 className="font-bold text-slate-800">Set Team Lead</h3></div>
            <div className="p-4">
              <select value={newLeadId} onChange={(e) => setNewLeadId(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                <option value="">— Select lead —</option>
                {members.map((m) => (
                  <option key={m.id} value={m.employeeId}>{m.fullName}</option>
                ))}
              </select>
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setLeadOpen(false)}>Cancel</Button>
              <Button onClick={handleSetLead}>Set Lead</Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmArchive}
        title="Archive Team?"
        message={`Are you sure you want to archive "${team.name}"? This action cannot be undone. A team with subteams or members cannot be archived.`}
        confirmLabel="Archive"
        isDestructive
        onConfirm={handleArchive}
        onClose={() => setConfirmArchive(false)}
      />
    </PageContainer>
  );
}
