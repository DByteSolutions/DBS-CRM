'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import {
  Network,
  UserCog,
  Download,
  MoreHorizontal,
  ChevronDown,
  ChevronRight,
  Search,
  Filter,
  RotateCcw,
  Mail,
  Phone,
  Users,
  UserCheck,
  UserX,
  Shield,
  ArrowLeft,
  X,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import {
  fetchReportingHierarchy,
  setReportingManager,
  fetchTeams,
  ReportingNode,
} from '@/lib/teamsApi';
import { fetchEmployeesList } from '@/lib/leadsApi';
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

function countDirect(node: ReportingNode): number {
  return node.directReports.length;
}
function countTotal(node: ReportingNode): number {
  return 1 + node.directReports.reduce((s, c) => s + countTotal(c), 0);
}
function countActive(node: ReportingNode): number {
  return (node.employmentStatus === 'Active' ? 1 : 0) + node.directReports.reduce((s, c) => s + countActive(c), 0);
}
function countInactive(node: ReportingNode): number {
  return (node.employmentStatus !== 'Active' ? 1 : 0) + node.directReports.reduce((s, c) => s + countInactive(c), 0);
}

export default function ReportingHierarchyPage() {
  const { effectiveGrants } = useAuth();
  const canEditTeam = hasModuleActionPermission(effectiveGrants, 'teams', 'edit');
  const [hierarchy, setHierarchy] = useState<ReportingNode[]>([]);
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [employees, setEmployees] = useState<Array<{ _id: string; fullName: string; designation?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [view, setView] = useState<'chart' | 'list'>('chart');
  const [selected, setSelected] = useState<ReportingNode | null>(null);
  const [setManagerOpen, setSetManagerOpen] = useState<ReportingNode | null>(null);
  const [newManagerId, setNewManagerId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  const flattenNodes = (nodes: ReportingNode[], acc: ReportingNode[] = []): ReportingNode[] => {
    nodes.forEach((n) => {
      acc.push(n);
      flattenNodes(n.directReports, acc);
    });
    return acc;
  };

  const exportHierarchy = (format: ExportFormat = 'csv') => {
    exportTabularData({
      filenamePrefix: 'reporting-hierarchy',
      title: 'Reporting Hierarchy Export',
      headers: ['Name', 'Designation', 'Department', 'Direct Reports', 'Status'],
      rows: flattenNodes(hierarchy).map((n) => [
        n.fullName,
        n.designation || '—',
        n.department || '—',
        n.directReports.length,
        n.employmentStatus,
      ]),
      format,
    });
  };

  const load = async () => {
    setLoading(true);
    try {
      const [h, t, emps] = await Promise.all([
        fetchReportingHierarchy({ teamId: teamFilter || undefined, search: search || undefined }),
        fetchTeams({ limit: 100 }),
        fetchEmployeesList(),
      ]);
      setHierarchy(h);
      setTeams(t.items.map((x) => ({ id: x.id, name: x.name })));
      setEmployees(emps);
    } catch (e: any) {
      setError(e?.message || 'Failed to load hierarchy.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamFilter, search]);

  const totalMembers = useMemo(() => hierarchy.reduce((s, n) => s + countTotal(n), 0), [hierarchy]);
  const managers = useMemo(() => hierarchy.filter((n) => n.directReports.length > 0).length, [hierarchy]);
  const directReports = useMemo(() => hierarchy.reduce((s, n) => s + countDirect(n), 0), [hierarchy]);
  const activeCount = useMemo(() => hierarchy.reduce((s, n) => s + countActive(n), 0), [hierarchy]);
  const inactiveCount = useMemo(() => hierarchy.reduce((s, n) => s + countInactive(n), 0), [hierarchy]);

  const handleSetManager = async () => {
    if (!setManagerOpen || !newManagerId) return;
    try {
      await setReportingManager(setManagerOpen.id, newManagerId);
      setSetManagerOpen(null);
      load();
    } catch (e: any) {
      setError(e?.message || 'Failed to update reporting manager.');
    }
  };

  const renderChartNode = (node: ReportingNode) => {
    const hasReports = node.directReports.length > 0;
    return (
      <div key={node.id} className="flex flex-col items-center">
        <div
          className={`bg-white border-2 ${selected?.id === node.id ? 'border-blue-500' : 'border-slate-200'} rounded-xl p-3 shadow-sm cursor-pointer hover:shadow-md min-w-[180px]`}
          onClick={() => setSelected(node)}
        >
          <div className="flex items-center gap-2">
            <div className={`w-10 h-10 rounded-full ${colorFor(node.fullName)} text-white flex items-center justify-center text-sm font-semibold`}>
              {getInitials(node.fullName)}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-800 text-sm truncate">{node.fullName}</div>
              <div className="text-xs text-slate-500 truncate">{node.designation}</div>
            </div>
            <Badge variant={node.employmentStatus === 'Active' ? 'success' : 'default'} className="ml-auto">
              {node.employmentStatus}
            </Badge>
          </div>
          <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
            <Users className="w-3 h-3" /> Reports to: {node.directReports.length} direct
          </div>
        </div>
        {hasReports && (
          <>
            <div className="w-px h-4 bg-slate-300" />
            <div className="flex gap-4 relative">
              {node.directReports.length > 1 && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 h-px bg-slate-300" style={{ width: `calc(100% - 180px)` }} />
              )}
              {node.directReports.map((c) => (
                <div key={c.id} className="flex flex-col items-center">
                  <div className="w-px h-4 bg-slate-300" />
                  {renderChartNode(c)}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderListNode = (node: ReportingNode, depth: number) => (
    <div key={node.id}>
      <div
        className={`flex items-center gap-2 py-2 px-3 rounded-md cursor-pointer ${selected?.id === node.id ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
        style={{ paddingLeft: depth * 20 + 12 }}
        onClick={() => setSelected(node)}
      >
        <div className={`w-8 h-8 rounded-full ${colorFor(node.fullName)} text-white flex items-center justify-center text-xs font-semibold`}>
          {getInitials(node.fullName)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-slate-800">{node.fullName}</div>
          <div className="text-xs text-slate-500">{node.designation}</div>
        </div>
        <Badge variant="default">{node.directReports.length} reports</Badge>
      </div>
      {node.directReports.map((c) => renderListNode(c, depth + 1))}
    </div>
  );

  return (
    <PageContainer>
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Link href="/team" className="hover:text-slate-700 flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> Team Management
          </Link>
          <span>/</span>
          <span className="text-slate-700">Reporting Hierarchy</span>
        </div>

        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
              <Network className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Reporting Hierarchy</h1>
              <p className="text-sm text-slate-500">Define and visualize the reporting structure for employees across teams.</p>
            </div>
          </div>
          <div className="flex gap-2">
            {canEditTeam && (
              <Button onClick={() => { if (hierarchy[0]) setSetManagerOpen(hierarchy[0]); }}>
                <UserCog className="w-4 h-4 mr-1.5" /> Set Reporting Manager
              </Button>
            )}
            <ExportDropdown onExport={exportHierarchy} />
            <div className="relative">
              <Button data-action-dropdown-trigger aria-expanded={moreOpen} aria-label="More actions" variant="outline" onClick={() => setMoreOpen((s) => !s)}><MoreHorizontal className="w-4 h-4" /></Button>
              {moreOpen && (
                <ActionDropdownPanel
                  onDismiss={() => setMoreOpen(false)}
                  className="w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-1"
                >
                  <button onClick={() => { exportHierarchy('csv'); setMoreOpen(false); }} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex items-center gap-2"><Download className="w-4 h-4 text-slate-400" /> Export CSV</button>
                  <button onClick={() => { load(); setMoreOpen(false); }} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex items-center gap-2"><RotateCcw className="w-4 h-4 text-slate-400" /> Refresh</button>
                </ActionDropdownPanel>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-200">
          {[
            { key: 'teams', label: 'Teams', href: '/team' },
            { key: 'users', label: 'Users', href: '/team?tab=users' },
            { key: 'reporting', label: 'Reporting Hierarchy', href: '/team/hierarchy' },
            { key: 'config', label: 'Team Configuration', href: '/team/configuration' },
            { key: 'work', label: 'Work Schedules', href: '/team/work-schedules' },
          ].map((t) => (
            <Link
              key={t.key}
              href={t.href}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${
                t.key === 'reporting' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t.label}
            </Link>
          ))}
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}

        <div className="grid grid-cols-12 gap-5">
          {/* Filters */}
          <Card className="col-span-12 lg:col-span-3">
            <CardHeader><CardTitle className="text-sm flex items-center gap-1.5"><Filter className="w-4 h-4" /> Filter Hierarchy</CardTitle></CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Team</label>
                <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                  <option value="">All Teams</option>
                  {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Role</label>
                <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                  <option value="">All Roles</option>
                  <option value="SUPER_ADMIN">Super Admin</option>
                  <option value="SALES_MANAGER">Sales Manager</option>
                  <option value="PROJECT_MANAGER">Project Manager</option>
                  <option value="HR">HR</option>
                  <option value="FINANCE">Finance</option>
                  <option value="EMPLOYEE">Employee</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Status</label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                  <option value="">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Search Employee</label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input placeholder="Search by name, email or code…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Button variant="primary" className="w-full" onClick={load}><Filter className="w-4 h-4 mr-1.5" /> Apply Filters</Button>
                <Button variant="outline" className="w-full" onClick={() => { setTeamFilter(''); setRoleFilter(''); setStatusFilter(''); setSearch(''); setTimeout(load, 0); }}><RotateCcw className="w-4 h-4 mr-1.5" /> Reset</Button>
              </div>
            </CardContent>
          </Card>

          {/* Chart */}
          <div className="col-span-12 lg:col-span-6 space-y-4">
            <Card>
              <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <CardTitle className="text-sm">Organization Chart</CardTitle>
                <div className="flex gap-1">
                  <Button size="sm" variant={view === 'chart' ? 'primary' : 'outline'} onClick={() => setView('chart')}>Chart View</Button>
                  <Button size="sm" variant={view === 'list' ? 'primary' : 'outline'} onClick={() => setView('list')}>List View</Button>
                </div>
              </div>
              <CardContent>
                {loading ? (
                  <p className="text-sm text-slate-400 text-center py-10">Loading hierarchy…</p>
                ) : hierarchy.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-10">No reporting hierarchy found.</p>
                ) : view === 'chart' ? (
                  <div className="overflow-x-auto">
                    <div className="flex justify-center min-w-max">{hierarchy.map((n) => renderChartNode(n))}</div>
                  </div>
                ) : (
                  <div className="space-y-0.5">{hierarchy.map((n) => renderListNode(n, 0))}</div>
                )}
              </CardContent>
            </Card>

            {/* Summary */}
            <Card>
              <CardContent className="flex flex-wrap gap-6 py-4">
                <div className="flex items-center gap-2"><Users className="w-5 h-5 text-blue-600" /><div><div className="text-xs text-slate-500">Manager</div><div className="font-bold text-slate-800">{managers}</div></div></div>
                <div className="flex items-center gap-2"><UserCheck className="w-5 h-5 text-emerald-600" /><div><div className="text-xs text-slate-500">Direct Reports</div><div className="font-bold text-slate-800">{directReports}</div></div></div>
                <div className="flex items-center gap-2"><Network className="w-5 h-5 text-violet-600" /><div><div className="text-xs text-slate-500">Total Members</div><div className="font-bold text-slate-800">{totalMembers}</div></div></div>
                <div className="flex items-center gap-2"><UserCheck className="w-5 h-5 text-green-600" /><div><div className="text-xs text-slate-500">Active</div><div className="font-bold text-slate-800">{activeCount}</div></div></div>
                <div className="flex items-center gap-2"><UserX className="w-5 h-5 text-slate-400" /><div><div className="text-xs text-slate-500">Inactive</div><div className="font-bold text-slate-800">{inactiveCount}</div></div></div>
              </CardContent>
            </Card>
          </div>

          {/* Employee Details */}
          <Card className="col-span-12 lg:col-span-3">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Employee Details</CardTitle>
                {selected && <button onClick={() => setSelected(null)}><X className="w-4 h-4 text-slate-400" /></button>}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {!selected ? (
                <p className="text-sm text-slate-400">Select an employee to view details.</p>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full ${colorFor(selected.fullName)} text-white flex items-center justify-center font-bold`}>
                      {getInitials(selected.fullName)}
                    </div>
                    <div>
                      <div className="font-bold text-slate-800">{selected.fullName}</div>
                      <div className="text-xs text-slate-500">{selected.designation}</div>
                    </div>
                    <Badge variant={selected.employmentStatus === 'Active' ? 'success' : 'default'} className="ml-auto">{selected.employmentStatus}</Badge>
                  </div>
                  {selected.workEmail && <div className="text-sm text-slate-600 flex items-center gap-2"><Mail className="w-4 h-4 text-slate-400" /> {selected.workEmail}</div>}
                  {selected.workPhone && <div className="text-sm text-slate-600 flex items-center gap-2"><Phone className="w-4 h-4 text-slate-400" /> {selected.workPhone}</div>}

                  <div className="space-y-2 text-sm border-t border-slate-100 pt-3">
                    <div className="flex justify-between"><span className="text-slate-500">Reports To</span><span className="font-medium text-slate-800">—</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Direct Reports</span><span className="font-medium text-slate-800">{selected.directReports.length}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Department</span><span className="font-medium text-slate-800">{selected.department}</span></div>
                  </div>

                  <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs text-blue-700">
                    <div className="flex items-center gap-1.5 font-semibold mb-1"><Shield className="w-3.5 h-3.5" /> CRM Access (Role-based)</div>
                    Access is controlled by role-based permissions set by Super Admin.
                  </div>

                  {canEditTeam && (
                    <Button variant="outline" className="w-full" onClick={() => setSetManagerOpen(selected)}>
                      <UserCog className="w-4 h-4 mr-1.5" /> Set Reporting Manager
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Set Reporting Manager Modal */}
      {setManagerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setSetManagerOpen(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-800">Set Reporting Manager</h3>
              <p className="text-xs text-slate-500 mt-1">For {setManagerOpen.fullName}</p>
            </div>
            <div className="p-4 space-y-3">
              <label className="text-sm font-medium text-slate-700">Reporting Manager</label>
              <select value={newManagerId} onChange={(e) => setNewManagerId(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                <option value="">— No Manager (Top of hierarchy) —</option>
                {employees.filter((e) => e._id !== setManagerOpen.id).map((e) => (
                  <option key={e._id} value={e._id}>{e.fullName}{e.designation ? ` — ${e.designation}` : ''}</option>
                ))}
              </select>
              <p className="text-xs text-slate-400">Cycles are prevented automatically.</p>
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSetManagerOpen(null)}>Cancel</Button>
              <Button onClick={handleSetManager}>Save</Button>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
