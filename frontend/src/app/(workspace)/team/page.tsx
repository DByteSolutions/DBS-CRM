'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  UserCheck,
  Network,
  GitBranch,
  CalendarDays,
  Plus,
  Download,
  MoreHorizontal,
  Search,
  Filter,
  Columns,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Settings,
  CalendarClock,
  LayoutDashboard,
  Layers,
  Building2,
  Crown,
  ArrowRight,
  X,
  Trash2,
  UserCog,
  RefreshCw,
  Eye,
  Pencil,
  Archive,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import {
  TeamRecord,
  TeamHierarchyNode,
  TeamSummary,
  fetchTeams,
  fetchTeamHierarchy,
  fetchTeamSummary,
  archiveTeam,
} from '@/lib/teamsApi';
import { useAuth } from '@/context/AuthContext';
import { hasModuleActionPermission } from '@/lib/authNavigation';

type TabKey = 'teams' | 'users';

interface TabDef {
  key: string;
  label: string;
  href?: string;
}

const TABS: TabDef[] = [
  { key: 'teams', label: 'Teams' },
  { key: 'users', label: 'Users' },
  { key: 'reporting', label: 'Reporting Hierarchy', href: '/team/hierarchy' },
  { key: 'config', label: 'Team Configuration', href: '/team/configuration' },
  { key: 'work-schedules', label: 'Work Schedules', href: '/team/work-schedules' },
];

const ALL_COLUMNS: { key: string; label: string }[] = [
  { key: 'name', label: 'Team Name' },
  { key: 'code', label: 'Team Code' },
  { key: 'parent', label: 'Parent Team' },
  { key: 'direct', label: 'Direct Users' },
  { key: 'cumulative', label: 'Cumulative Users' },
  { key: 'lead', label: 'Team Lead' },
  { key: 'workday', label: 'Workday Template' },
  { key: 'status', label: 'Status' },
];

interface TeamUserRow {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  workEmail: string;
  designation: string;
  employmentStatus: string;
  roleInTeam: string;
  teamId: string;
  teamName: string;
}

function getInitials(name: string): string {
  if (!name) return 'DB';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_COLORS = [
  'bg-blue-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-cyan-600',
  'bg-indigo-600',
  'bg-pink-600',
];

function colorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function KpiCard({
  icon: Icon,
  label,
  value,
  accent,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  accent: string;
  onClick?: () => void;
}) {
  return (
    <Card
      className={`flex-1 min-w-[140px] ${onClick ? 'cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5' : ''}`}
      onClick={onClick}
    >
      <CardContent className="flex items-center gap-3 py-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${accent}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="text-xs text-slate-500">{label}</div>
          <div className="text-xl font-bold text-slate-800">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function HierarchyTree({
  nodes,
  selectedId,
  onSelect,
}: {
  nodes: TeamHierarchyNode[];
  selectedId?: string;
  onSelect: (n: TeamHierarchyNode) => void;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const renderNode = (node: TeamHierarchyNode, depth: number) => {
    const isOpen = expanded[node.id] ?? depth < 2;
    const hasChildren = node.children.length > 0;
    const selected = selectedId === node.id;
    return (
      <div key={node.id}>
        <div
          className={`flex items-center gap-1.5 py-1 px-2 rounded-md cursor-pointer text-sm ${
            selected ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
          }`}
          style={{ paddingLeft: depth * 14 + 8 }}
          onClick={() => onSelect(node)}
        >
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((s) => ({ ...s, [node.id]: !isOpen }));
              }}
              className="text-slate-400 hover:text-slate-600"
            >
              {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          ) : (
            <span className="w-3.5" />
          )}
          <Building2 className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-medium truncate">{node.name}</span>
          <span className="text-xs text-slate-400 ml-auto">({node.memberCount})</span>
        </div>
        {hasChildren && isOpen && node.children.map((c) => renderNode(c, depth + 1))}
      </div>
    );
  };

  return (
    <div className="space-y-0.5">
      {nodes.map((n) => renderNode(n, 0))}
    </div>
  );
}

function MemberAvatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' }) {
  const sz = size === 'sm' ? 'w-6 h-6 text-[10px]' : 'w-8 h-8 text-xs';
  return (
    <div className={`${sz} rounded-full ${colorFor(name)} text-white flex items-center justify-center font-semibold flex-shrink-0`}>
      {getInitials(name)}
    </div>
  );
}

function TeamDetailDrawer({
  team,
  canEdit,
  onClose,
}: {
  team: TeamRecord | null;
  canEdit: boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'overview' | 'members' | 'settings'>('overview');

  if (!team) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white shadow-xl h-full overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-4 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-slate-800">{team.name}</h3>
              <Badge variant={team.isActive ? 'success' : 'default'}>{team.isActive ? 'Active' : 'Inactive'}</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{team.description || 'No description'}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 px-5">
          {(['overview', 'members', 'settings'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-3 text-sm font-medium capitalize border-b-2 -mb-px ${
                tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-5">
          {tab === 'overview' && (
            <>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Parent Team</dt>
                  <dd className="font-medium text-slate-800">{team.parentTeam?.name || '—'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Team Code</dt>
                  <dd className="font-medium text-slate-800">{team.code || team.teamCode}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="font-medium text-slate-800">{team.department}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Team Lead</dt>
                  <dd className="font-medium text-slate-800">{team.teamLead?.fullName || '—'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Assigned Employees</dt>
                  <dd className="font-medium text-slate-800">{team.directMembersCount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Cumulative Members</dt>
                  <dd className="font-medium text-slate-800">{team.cumulativeMembersCount}</dd>
                </div>
              </dl>

              <div className="grid grid-cols-2 gap-3">
                <div className="border border-slate-200 rounded-lg p-3">
                  <CalendarClock className="w-4 h-4 text-blue-600 mb-1" />
                  <div className="text-xs text-slate-500">Workday Template</div>
                  <div className="text-sm font-semibold text-slate-800">Standard (Mon–Fri)</div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3">
                  <CalendarDays className="w-4 h-4 text-amber-600 mb-1" />
                  <div className="text-xs text-slate-500">Holiday Calendar</div>
                  <div className="text-sm font-semibold text-slate-800">India (Corporate)</div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3">
                  <LayoutDashboard className="w-4 h-4 text-emerald-600 mb-1" />
                  <div className="text-xs text-slate-500">Homepage</div>
                  <div className="text-sm font-semibold text-slate-800">Custom Dashboard</div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3">
                  <Layers className="w-4 h-4 text-violet-600 mb-1" />
                  <div className="text-xs text-slate-500">Smart Views</div>
                  <div className="text-sm font-semibold text-slate-800">{team.smartViewIds?.length || 0} Views</div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-800 mb-2">Team Features</h4>
                <div className="space-y-1">
                  {[
                    { icon: CalendarClock, label: 'Apply Workday Template', desc: 'Set working days and hours', href: `/team/configuration?teamId=${team.id}` },
                    { icon: CalendarDays, label: 'Apply Holiday Calendar', desc: 'Assign holiday list', href: `/team/configuration?teamId=${team.id}` },
                    { icon: LayoutDashboard, label: 'Configure Homepage', desc: 'Set team dashboard', href: `/team/configuration?teamId=${team.id}` },
                    { icon: Layers, label: 'Apply Smart View', desc: 'Configure default views', href: `/team/configuration?teamId=${team.id}` },
                  ].map((f) => (
                    <Link key={f.label} href={f.href} className="flex items-center gap-3 p-2.5 rounded-md hover:bg-slate-50 cursor-pointer">
                      <f.icon className="w-4 h-4 text-slate-400" />
                      <div className="flex-1">
                        <div className="text-sm font-medium text-slate-700">{f.label}</div>
                        <div className="text-xs text-slate-400">{f.desc}</div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-300" />
                    </Link>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'members' && (
            <div className="space-y-2">
              {team.members.length === 0 && <p className="text-sm text-slate-400">No members yet.</p>}
              {team.members.map((m) => (
                <div key={m.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-slate-50">
                  <MemberAvatar name={m.fullName} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-800">{m.fullName}</div>
                    <div className="text-xs text-slate-400">{m.designation}</div>
                  </div>
                  <Badge variant="default">{m.roleInTeam}</Badge>
                </div>
              ))}
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-3 text-sm text-slate-600">
              <p>Configure this team&apos;s work schedule, holiday calendar, dashboard, and smart views in Team Configuration.</p>
              <Link href={`/team/configuration?teamId=${team.id}`}>
                <Button variant="outline" className="w-full">
                  <Settings className="w-4 h-4 mr-1.5" /> Open Team Configuration
                </Button>
              </Link>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-white border-t border-slate-200 p-4 flex gap-2">
          {canEdit && (
            <>
              <Link href={`/team/${team.id}`} className="flex-1">
                <Button variant="outline" className="w-full">
                  <Users className="w-4 h-4 mr-1.5" /> Add Member
                </Button>
              </Link>
              <Link href={`/team/configuration?teamId=${team.id}`} className="flex-1">
                <Button className="w-full">
                  <Settings className="w-4 h-4 mr-1.5" /> Edit Team
                </Button>
              </Link>
            </>
          )}
          {!canEdit && (
            <Link href={`/team/${team.id}`} className="flex-1">
              <Button variant="outline" className="w-full">
                <Eye className="w-4 h-4 mr-1.5" /> View Team
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TeamManagementPage() {
  const { effectiveGrants } = useAuth();
  const canCreateTeam = hasModuleActionPermission(effectiveGrants, 'teams', 'create');
  const canEditTeam = hasModuleActionPermission(effectiveGrants, 'teams', 'edit');
  const [activeTab, setActiveTab] = useState<TabKey>('teams');
  const [summary, setSummary] = useState<TeamSummary | null>(null);
  const [hierarchy, setHierarchy] = useState<TeamHierarchyNode[]>([]);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalCount: 0, totalPages: 1 });
  const [selectedTeam, setSelectedTeam] = useState<TeamRecord | null>(null);
  const [search, setSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [hierarchyFilter, setHierarchyFilter] = useState<'all' | 'parent' | 'subteam'>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showColumns, setShowColumns] = useState(false);
  const [moreActions, setMoreActions] = useState(false);
  const [rowActionFor, setRowActionFor] = useState<string | null>(null);
  const [visibleColumns, setVisibleColumns] = useState<string[]>(ALL_COLUMNS.map((c) => c.key));
  const [users, setUsers] = useState<TeamUserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [sortBy, setSortBy] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, h, t] = await Promise.all([
        fetchTeamSummary(),
        fetchTeamHierarchy(),
        fetchTeams({
          page,
          limit,
          search: search || undefined,
          status: status === 'All' ? undefined : (status as 'Active' | 'Inactive'),
          sortBy: (sortBy as 'name' | 'code' | 'department' | 'createdAt' | 'updatedAt') || undefined,
          sortOrder,
        }),
      ]);
      setSummary(s);
      setHierarchy(h);
      setTeams(t.items);
      setPagination(t.pagination);
    } catch (e: any) {
      setError(e?.message || 'Failed to load team data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status, page, limit, sortBy, sortOrder]);

  useEffect(() => {
    setPage(1);
  }, [search, status, sortBy, sortOrder]);

  const toggleSort = (key: string) => {
    if (sortBy === key) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortOrder('asc');
    }
  };

  const sortIcon = (key: string) => {
    if (sortBy !== key) return <ChevronDown className="w-3 h-3 text-slate-300" />;
    return sortOrder === 'asc' ? <ChevronUp className="w-3 h-3 text-blue-600" /> : <ChevronDown className="w-3 h-3 text-blue-600" />;
  };

  const loadUsers = async () => {
    setUsersLoading(true);
    setError(null);
    try {
      const all = await fetchTeams({ page: 1, limit: 100 });
      const rows: TeamUserRow[] = [];
      all.items.forEach((team) => {
        team.members.forEach((m) => {
          rows.push({
            employeeId: m.employeeId,
            employeeCode: m.employeeCode,
            fullName: m.fullName,
            workEmail: m.workEmail,
            designation: m.designation,
            employmentStatus: m.employmentStatus,
            roleInTeam: m.roleInTeam,
            teamId: team.id,
            teamName: team.name,
          });
        });
      });
      setUsers(rows);
    } catch (e: any) {
      setError(e?.message || 'Failed to load team users.');
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'users') loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const filteredUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          u.fullName.toLowerCase().includes(userSearch.toLowerCase()) ||
          u.workEmail.toLowerCase().includes(userSearch.toLowerCase()) ||
          u.teamName.toLowerCase().includes(userSearch.toLowerCase())
      ),
    [users, userSearch]
  );

  const flatTeams = useMemo(() => {
    const out: TeamHierarchyNode[] = [];
    const walk = (nodes: TeamHierarchyNode[]) => {
      nodes.forEach((n) => {
        out.push(n);
        walk(n.children);
      });
    };
    walk(hierarchy);
    return out;
  }, [hierarchy]);

  const selectedTeamRecord = teams.find((t) => t.id === selectedTeam?.id) || selectedTeam;

  // Apply hierarchy filter (parent / subteam) on top of the fetched teams
  const filteredTeams = useMemo(() => {
    if (hierarchyFilter === 'parent') {
      return teams.filter((t) => !t.parentTeamId && !t.parentTeam);
    }
    if (hierarchyFilter === 'subteam') {
      return teams.filter((t) => !!t.parentTeamId || !!t.parentTeam);
    }
    return teams;
  }, [teams, hierarchyFilter]);

  const col = (key: string) => visibleColumns.includes(key);

  const toggleColumn = (key: string) =>
    setVisibleColumns((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const exportTeams = (format: ExportFormat = 'csv') => {
    exportTabularData({
      filenamePrefix: 'teams-export',
      title: 'Team Management Export',
      headers: ['Team Name', 'Team Code', 'Parent Team', 'Direct Users', 'Cumulative Users', 'Team Lead', 'Status'],
      rows: teams.map((t) => [
        t.name,
        t.code || t.teamCode,
        t.parentTeam?.name || '—',
        String(t.directMembersCount),
        String(t.cumulativeMembersCount),
        t.teamLead?.fullName || '—',
        t.isActive ? 'Active' : 'Inactive',
      ]),
      format,
    });
  };

  const handleArchive = async (teamId: string) => {
    if (!confirm('Archive this team? Teams with subteams or members cannot be archived.')) return;
    try {
      await archiveTeam(teamId);
      setRowActionFor(null);
      loadData();
    } catch (e: any) {
      alert(e?.message || 'Could not archive team.');
    }
  };

  const start = filteredTeams.length === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const end = (pagination.page - 1) * pagination.limit + filteredTeams.length;

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Team Management</h1>
              <p className="text-sm text-slate-500">Organize departments, manage members and configure team settings.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canCreateTeam && (
              <Link href="/team/new">
                <Button>
                  <Plus className="w-4 h-4 mr-1.5" /> Create Team
                </Button>
              </Link>
            )}
            <ExportDropdown onExport={exportTeams} />
            <div className="relative">
              <Button data-action-dropdown-trigger aria-expanded={moreActions} variant="outline" onClick={() => setMoreActions((s) => !s)}>
                <MoreHorizontal className="w-4 h-4 mr-1" /> More Actions
              </Button>
              {moreActions && (
                <ActionDropdownPanel
                  onDismiss={() => setMoreActions(false)}
                  className="w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-1"
                >
                  <button onClick={() => { exportTeams('csv'); setMoreActions(false); }} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex items-center gap-2"><Download className="w-4 h-4 text-slate-400" /> Export as CSV</button>
                  <button onClick={() => { loadData(); setMoreActions(false); }} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex items-center gap-2"><RefreshCw className="w-4 h-4 text-slate-400" /> Refresh</button>
                </ActionDropdownPanel>
              )}
            </div>
          </div>
        </div>

        {/* KPIs */}
        <div className="flex flex-wrap gap-3">
          <KpiCard
            icon={Layers}
            label="Total Teams"
            value={summary?.totalTeams ?? 0}
            accent="bg-blue-600"
            onClick={() => {
              setActiveTab('teams');
              setStatus('All');
              setHierarchyFilter('all');
            }}
          />
          <KpiCard
            icon={UserCheck}
            label="Active Members"
            value={summary?.activeMembers ?? 0}
            accent="bg-emerald-600"
            onClick={() => setActiveTab('users')}
          />
          <KpiCard
            icon={Network}
            label="Parent Teams"
            value={summary?.parentTeams ?? 0}
            accent="bg-violet-600"
            onClick={() => {
              setActiveTab('teams');
              setStatus('All');
              setHierarchyFilter('parent');
            }}
          />
          <KpiCard
            icon={GitBranch}
            label="Subteams"
            value={summary?.subteams ?? 0}
            accent="bg-amber-600"
            onClick={() => {
              setActiveTab('teams');
              setStatus('All');
              setHierarchyFilter('subteam');
            }}
          />
          <KpiCard
            icon={CalendarDays}
            label="On Leave"
            value={summary?.onLeave ?? 0}
            accent="bg-rose-600"
            onClick={() => setActiveTab('users')}
          />
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-slate-200">
          {TABS.map((t) =>
            t.href ? (
              <Link
                key={t.key}
                href={t.href}
                className="px-4 py-2.5 text-sm font-medium border-b-2 -mb-px border-transparent text-slate-500 hover:text-slate-700"
              >
                {t.label}
              </Link>
            ) : (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key as TabKey)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${
                  activeTab === t.key
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {t.label}
              </button>
            )
          )}
        </div>

        {activeTab === 'users' && (
          <Card>
            <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Search users by name, email or team…"
                  className="pl-9"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
              <span className="text-sm text-slate-500">{filteredUsers.length} users</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Employee</th>
                    <th className="text-left px-4 py-3 font-semibold">Employee Code</th>
                    <th className="text-left px-4 py-3 font-semibold">Designation</th>
                    <th className="text-left px-4 py-3 font-semibold">Team</th>
                    <th className="text-left px-4 py-3 font-semibold">Role in Team</th>
                    <th className="text-left px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {usersLoading && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading users…</td>
                    </tr>
                  )}
                  {!usersLoading && filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">No users assigned to teams.</td>
                    </tr>
                  )}
                  {!usersLoading && filteredUsers.map((u) => (
                    <tr key={`${u.teamId}-${u.employeeId}`} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <MemberAvatar name={u.fullName} />
                          <div>
                            <div className="font-medium text-slate-800">{u.fullName}</div>
                            <div className="text-xs text-slate-400">{u.workEmail}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{u.employeeCode}</td>
                      <td className="px-4 py-3 text-slate-600">{u.designation}</td>
                      <td className="px-4 py-3">
                        <Link href={`/team/${u.teamId}`} className="text-blue-600 hover:underline">{u.teamName}</Link>
                      </td>
                      <td className="px-4 py-3"><Badge variant={u.roleInTeam === 'Lead' ? 'info' : 'default'}>{u.roleInTeam}</Badge></td>
                      <td className="px-4 py-3"><Badge variant={u.employmentStatus === 'Active' ? 'success' : 'default'}>{u.employmentStatus}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {activeTab === 'teams' && (
          <div className="grid grid-cols-12 gap-5">
            {/* Hierarchy sidebar */}
            <Card className="col-span-12 lg:col-span-3">
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Network className="w-4 h-4" /> Team Hierarchy
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {loading ? (
                  <p className="text-sm text-slate-400">Loading…</p>
                ) : error ? (
                  <p className="text-sm text-red-500">{error}</p>
                ) : (
                  <HierarchyTree
                    nodes={hierarchy}
                    selectedId={selectedTeam?.id}
                    onSelect={(n) => {
                      const t = teams.find((x) => x.id === n.id);
                      setSelectedTeam(t || { id: n.id, name: n.name, code: n.code } as any);
                    }}
                  />
                )}
              </CardContent>
            </Card>

            {/* Teams table */}
            <Card className="col-span-12 lg:col-span-9">
              <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    placeholder="Search teams by name, code or lead…"
                    className="pl-9"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option>All</option>
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
                <div className="relative">
                  <Button variant="outline" size="sm" onClick={() => setShowColumns((s) => !s)}>
                    <Columns className="w-4 h-4 mr-1" /> Manage Columns
                  </Button>
                  {showColumns && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setShowColumns(false)} />
                      <div className="absolute right-0 mt-1 w-52 bg-white border border-slate-200 rounded-lg shadow-lg z-20 p-2">
                        {ALL_COLUMNS.map((c) => (
                          <label key={c.key} className="flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-slate-50 rounded cursor-pointer">
                            <input type="checkbox" checked={col(c.key)} onChange={() => toggleColumn(c.key)} />
                            {c.label}
                          </label>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <tr>
                      {col('name') && <th className="text-left px-4 py-3 font-semibold"><button onClick={() => toggleSort('name')} className="flex items-center gap-1 hover:text-slate-700">Team Name {sortIcon('name')}</button></th>}
                      {col('code') && <th className="text-left px-4 py-3 font-semibold"><button onClick={() => toggleSort('code')} className="flex items-center gap-1 hover:text-slate-700">Team Code {sortIcon('code')}</button></th>}
                      {col('parent') && <th className="text-left px-4 py-3 font-semibold">Parent Team</th>}
                      {col('direct') && <th className="text-left px-4 py-3 font-semibold"><span className="flex items-center gap-1">Direct Users <ChevronDown className="w-3 h-3 text-slate-300" /></span></th>}
                      {col('cumulative') && <th className="text-left px-4 py-3 font-semibold"><span className="flex items-center gap-1">Cumulative Users <ChevronDown className="w-3 h-3 text-slate-300" /></span></th>}
                      {col('lead') && <th className="text-left px-4 py-3 font-semibold"><span className="flex items-center gap-1">Team Lead <ChevronDown className="w-3 h-3 text-slate-300" /></span></th>}
                      {col('workday') && <th className="text-left px-4 py-3 font-semibold">Workday Template</th>}
                      {col('status') && <th className="text-left px-4 py-3 font-semibold"><span className="flex items-center gap-1">Status <ChevronDown className="w-3 h-3 text-slate-300" /></span></th>}
                      <th className="text-left px-4 py-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && (
                      <tr>
                        <td colSpan={visibleColumns.length + 1} className="px-4 py-8 text-center text-slate-400">Loading teams…</td>
                      </tr>
                    )}
                    {!loading && filteredTeams.length === 0 && (
                      <tr>
                        <td colSpan={visibleColumns.length + 1} className="px-4 py-8 text-center text-slate-400">No teams found.</td>
                      </tr>
                    )}
                    {!loading && filteredTeams.map((t) => (
                      <tr
                        key={t.id}
                        className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer"
                        onClick={() => setSelectedTeam(t)}
                      >
                        {col('name') && (
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded bg-blue-100 text-blue-700 flex items-center justify-center">
                                <Building2 className="w-3.5 h-3.5" />
                              </div>
                              <span className="font-medium text-slate-800">{t.name}</span>
                            </div>
                          </td>
                        )}
                        {col('code') && <td className="px-4 py-3 text-slate-600">{t.code || t.teamCode}</td>}
                        {col('parent') && <td className="px-4 py-3 text-slate-600">{t.parentTeam?.name || '—'}</td>}
                        {col('direct') && <td className="px-4 py-3 text-slate-600">{t.directMembersCount}</td>}
                        {col('cumulative') && <td className="px-4 py-3 text-slate-600">{t.cumulativeMembersCount}</td>}
                        {col('lead') && (
                          <td className="px-4 py-3">
                            {t.teamLead ? (
                              <div className="flex items-center gap-2">
                                <MemberAvatar name={t.teamLead.fullName} />
                                <span className="text-slate-700">{t.teamLead.fullName}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        )}
                        {col('workday') && <td className="px-4 py-3 text-slate-600">Standard (Mon–Fri)</td>}
                        {col('status') && (
                          <td className="px-4 py-3">
                            <Badge variant={t.isActive ? 'success' : 'default'}>
                              {t.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <div className="relative">
                            <button
                              data-action-dropdown-trigger
                              aria-expanded={rowActionFor === t.id}
                              aria-label="More actions"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRowActionFor(rowActionFor === t.id ? null : t.id);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-600"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                            {rowActionFor === t.id && (
                              <ActionDropdownPanel
                                onDismiss={() => setRowActionFor(null)}
                                className="w-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1"
                              >
                                <Link href={`/team/${t.id}`} onClick={() => setRowActionFor(null)} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex items-center gap-2"><Eye className="w-4 h-4 text-slate-400" /> View</Link>
                                {canEditTeam && (
                                  <>
                                    <Link href={`/team/configuration?teamId=${t.id}`} onClick={() => setRowActionFor(null)} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex items-center gap-2"><Pencil className="w-4 h-4 text-slate-400" /> Edit</Link>
                                    <button onClick={() => handleArchive(t.id)} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex items-center gap-2 text-slate-600"><Archive className="w-4 h-4 text-slate-400" /> Archive</button>
                                  </>
                                )}
                              </ActionDropdownPanel>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 text-sm text-slate-500">
                <span>Showing {start}–{end} of {filteredTeams.length} teams</span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1">
                    Rows per page:
                    <select
                      value={limit}
                      onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                      className="border border-slate-300 rounded-md px-2 py-1 text-sm"
                    >
                      {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" disabled={pagination.page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹</Button>
                    <span className="px-1">{pagination.page} / {Math.max(1, pagination.totalPages)}</span>
                    <Button variant="outline" size="sm" disabled={pagination.page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>›</Button>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>

      <TeamDetailDrawer team={selectedTeamRecord} canEdit={canEditTeam} onClose={() => setSelectedTeam(null)} />
    </PageContainer>
  );
}
