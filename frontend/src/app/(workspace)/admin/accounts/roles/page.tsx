'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell,
} from '@/components/ui/Table';
import { AccountsTabs } from '@/components/modules/accounts/AccountsTabs';
import { fetchRolesDirectory, BackendRoleRecord } from '@/lib/rolesApi';
import { fetchAdminAccountsSummary } from '@/lib/accountsApi';
import { fetchAccessRequestSummary } from '@/lib/accessRequestsApi';
import { cn } from '@/lib/utils';
import { RolesPermissionsWorkspace } from '@/components/modules/permissions/RolesPermissionsWorkspace';
import {
  AlertTriangle,
  CheckSquare,
  Copy,
  Crown,
  Eye,
  Filter,
  Info,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  UserCheck,
  KeyRound,
  X,
} from 'lucide-react';

type RoleTab = 'permissions' | 'users' | 'details';

const MODULE_ICONS: Record<string, string> = {
  Leads: '🎯',
  Contacts: '👤',
  Deals: '🏆',
  Tasks: '✅',
  Reports: '📊',
  Settings: '⚙️',
};

function LegacyRolesPermissionsPage() {
  const router = useRouter();
  const [roles, setRoles] = useState<BackendRoleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selected, setSelected] = useState<BackendRoleRecord | null>(null);
  const [detailTab, setDetailTab] = useState<RoleTab>('permissions');
  const [activeSubTab, setActiveSubTab] = useState<'roles' | 'templates' | 'assignment'>('roles');
  const [accountsSummary, setAccountsSummary] = useState<{ total: number; deactivated: number } | null>(null);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [openMenuRoleId, setOpenMenuRoleId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [roleList, accSum, reqSum] = await Promise.all([
        fetchRolesDirectory(),
        fetchAdminAccountsSummary().catch(() => null),
        fetchAccessRequestSummary().catch(() => null),
      ]);
      setRoles(roleList);
      if (accSum) setAccountsSummary({ total: accSum.total, deactivated: accSum.deactivated });
      if (reqSum) setPendingRequests(reqSum.pending);
      if (roleList.length > 0) setSelected(roleList[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load roles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!openMenuRoleId) return;
    const handleClickOutside = () => setOpenMenuRoleId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [openMenuRoleId]);

  const filteredRoles = roles.filter((r) => {
    const q = searchInput.trim().toLowerCase();
    const matchesSearch = !q || r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q);
    const matchesType = typeFilter === 'ALL' || (typeFilter === 'System' ? r.isSystem : !r.isSystem);
    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  const totalRoles = roles.length;
  const assignedUsers = roles.reduce((sum, r) => sum + r.assignedCount, 0);
  const systemRoles = roles.filter((r) => r.isSystem).length;
  const customRoles = roles.filter((r) => !r.isSystem).length;

  const getModulePermissions = (role: BackendRoleRecord) => {
    return Object.entries(role.permissions).map(([module, perms]) => ({
      module,
      view: perms.actions.includes('view' as never),
      create: perms.actions.includes('create' as never),
      edit: perms.actions.includes('edit' as never),
      delete: perms.actions.includes('delete' as never),
      manage: perms.actions.includes('manage' as never),
    }));
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm shadow-blue-500/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[22px] font-bold text-[#202844] leading-tight dark:text-slate-100">
                Roles & Permissions
              </h1>
              <p className="mt-0.5 text-sm text-[#64718A] dark:text-slate-400">
                Create and manage CRM roles, configure module-level permissions, and control user access across the platform.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 dark:border-indigo-900/50 dark:bg-indigo-950/30 lg:flex">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <p className="text-xs text-indigo-800 dark:text-indigo-300">
                Permissions inherit from the existing RBAC system. Changes here update role privileges across the CRM.
              </p>
            </div>
            <Button size="md" onClick={() => router.push('/admin/permissions')}>
              <Plus className="h-4 w-4" /> Create Role
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <AccountsTabs
          tabs={[
            { href: '/admin/accounts', label: 'Users', count: accountsSummary?.total },
            { href: '/admin/accounts/roles', label: 'Roles & Permissions' },
            { href: '/admin/accounts/requests', label: 'Access Requests', count: pendingRequests },
            { href: '/admin/accounts/deactivated', label: 'Deactivated', count: accountsSummary?.deactivated },
          ]}
        />

        {/* Sub-tabs */}
        <div className="flex gap-2">
          {[
            { id: 'roles' as const, label: `Roles (${totalRoles})` },
            { id: 'templates' as const, label: 'Permission Templates' },
            { id: 'assignment' as const, label: 'Role Assignment' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm font-medium transition-all',
                activeSubTab === tab.id
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Total Roles', value: totalRoles, icon: <Layers className="h-6 w-6" />, color: 'blue', onClick: () => setActiveSubTab('roles') },
            { label: 'Assigned Users', value: assignedUsers, icon: <UserCheck className="h-6 w-6" />, color: 'emerald', onClick: () => router.push('/admin/accounts') },
            { label: 'System Roles', value: systemRoles, icon: <KeyRound className="h-6 w-6" />, color: 'amber', onClick: () => setTypeFilter('System') },
            { label: 'Custom Roles', value: customRoles, icon: <Crown className="h-6 w-6" />, color: 'purple', onClick: () => setTypeFilter('Custom') },
          ].map((kpi) => (
            <button
              key={kpi.label}
              onClick={kpi.onClick}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-blue-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
            >
              <div className={cn(
                'flex h-12 w-12 shrink-0 items-center justify-center rounded-full',
                kpi.color === 'blue' && 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
                kpi.color === 'emerald' && 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
                kpi.color === 'amber' && 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
                kpi.color === 'purple' && 'bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400',
              )}>
                {kpi.icon}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{kpi.value}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search roles by name or description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Role Type: All Roles</option>
            <option value="System">System Roles</option>
            <option value="Custom">Custom Roles</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Status: All</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <Button variant="outline" size="md">
            <Filter className="h-4 w-4" />
          </Button>
        </div>

        {/* Table + Detail Panel */}
        {activeSubTab === 'roles' && (
          <div className="flex gap-6">
          <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {loading ? (
              <div className="space-y-3 p-6">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
            ) : error ? (
              <EmptyState icon={AlertTriangle} title="Failed to load" description={error} action={{ label: 'Retry', onClick: () => void load() }} />
            ) : filteredRoles.length === 0 ? (
              <EmptyState icon={ShieldCheck} title="No roles found" description="Try adjusting your search or filters." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Role Name ↑</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Users</TableHead>
                    <TableHead>Permissions (Modules)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRoles.map((role) => (
                    <TableRow
                      key={role.id}
                      className={cn('cursor-pointer', selected?.id === role.id && 'bg-sky-50/50 dark:bg-sky-950/20')}
                      onClick={() => { setSelected(role); setDetailTab('permissions'); }}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {role.isSystem ? <Crown className="h-4 w-4 text-amber-500" /> : <ShieldCheck className="h-4 w-4" />}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">{role.name}</p>
                            <Badge variant={role.isSystem ? 'warning' : 'default'} size="sm" className="mt-0.5">
                              {role.isSystem ? 'System' : 'Custom'}
                            </Badge>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-60 text-sm text-slate-600 dark:text-slate-400">{role.description}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                          <Users className="h-3.5 w-3.5" /> {role.assignedCount}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {Object.keys(role.permissions).slice(0, 4).map((mod) => (
                            <Badge key={mod} variant="info" size="sm">{mod}</Badge>
                          ))}
                          {Object.keys(role.permissions).length > 4 && (
                            <span className="text-xs text-slate-500">+{Object.keys(role.permissions).length - 4} more</span>
                          )}
                          {Object.keys(role.permissions).length === 7 && (
                            <Badge variant="purple" size="sm">All Modules ({Object.keys(role.permissions).length})</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="success">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active
                        </Badge>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="relative">
                          <button
                            onClick={() => setOpenMenuRoleId(openMenuRoleId === role.id ? null : role.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <MoreHorizontal className="h-4 w-4 text-slate-500" />
                          </button>
                          {openMenuRoleId === role.id && (
                            <div className="absolute right-0 top-9 z-20 w-48 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800">
                              <button
                                onClick={() => { setSelected(role); setDetailTab('permissions'); setOpenMenuRoleId(null); }}
                                className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                              >
                                <Eye className="h-4 w-4" /> View Details
                              </button>
                              <button
                                onClick={() => { router.push('/admin/permissions'); setOpenMenuRoleId(null); }}
                                className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                              >
                                <Pencil className="h-4 w-4" /> Edit Role
                              </button>
                              <button
                                onClick={() => { router.push('/admin/permissions'); setOpenMenuRoleId(null); }}
                                className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                              >
                                <Copy className="h-4 w-4" /> Duplicate
                              </button>
                              <button
                                onClick={() => { router.push('/admin/permissions'); setOpenMenuRoleId(null); }}
                                disabled={role.isSystem || role.isProtected}
                                className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-400 dark:hover:bg-rose-950/30"
                              >
                                <Trash2 className="h-4 w-4" /> Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Detail Panel */}
          {selected && (
            <div className="hidden w-96 shrink-0 rounded-2xl border border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between px-5 pt-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {selected.isSystem ? <Crown className="h-5 w-5 text-amber-500" /> : <ShieldCheck className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{selected.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{selected.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="success">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active
                  </Badge>
                  <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="px-5 pt-4">
                <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
                  {(['permissions', 'users', 'details'] as RoleTab[]).map((t) => (
                    <button
                      key={t}
                      onClick={() => setDetailTab(t)}
                      className={cn(
                        'px-3 py-2 text-sm font-medium',
                        detailTab === t
                          ? 'border-b-2 border-blue-600 text-blue-600 dark:text-cyan-400'
                          : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                      )}
                    >
                      {t === 'permissions' ? 'Permissions' : t === 'users' ? `Users (${selected.assignedCount})` : 'Details'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="px-5 py-4">
                {detailTab === 'permissions' && (
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">Module Permissions</h4>
                      <Button variant="outline" size="sm">
                        <CheckSquare className="h-3.5 w-3.5" /> View as Matrix
                      </Button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800">
                            <th className="py-2 text-left font-medium text-slate-500 dark:text-slate-400">CRM Module</th>
                            <th className="px-2 py-2 text-center text-slate-500">👁</th>
                            <th className="px-2 py-2 text-center text-slate-500">+</th>
                            <th className="px-2 py-2 text-center text-slate-500">✏</th>
                            <th className="px-2 py-2 text-center text-slate-500">🗑</th>
                            <th className="px-2 py-2 text-center text-slate-500">⚙</th>
                          </tr>
                        </thead>
                        <tbody>
                          {getModulePermissions(selected).map((row) => (
                            <tr key={row.module} className="border-b border-slate-100 dark:border-slate-800/50">
                              <td className="py-2.5">
                                <div className="flex items-center gap-2">
                                  <span>{MODULE_ICONS[row.module] || '📁'}</span>
                                  <span className="font-medium text-slate-700 dark:text-slate-300">{row.module}</span>
                                </div>
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                {row.view ? <CheckSquare className="mx-auto h-4 w-4 text-blue-600" /> : <div className="mx-auto h-4 w-4 rounded border border-slate-300 dark:border-slate-600" />}
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                {row.create ? <CheckSquare className="mx-auto h-4 w-4 text-blue-600" /> : <div className="mx-auto h-4 w-4 rounded border border-slate-300 dark:border-slate-600" />}
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                {row.edit ? <CheckSquare className="mx-auto h-4 w-4 text-blue-600" /> : <div className="mx-auto h-4 w-4 rounded border border-slate-300 dark:border-slate-600" />}
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                {row.delete ? <CheckSquare className="mx-auto h-4 w-4 text-blue-600" /> : <div className="mx-auto h-4 w-4 rounded border border-slate-300 dark:border-slate-600" />}
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                {row.manage ? <CheckSquare className="mx-auto h-4 w-4 text-blue-600" /> : <div className="mx-auto h-4 w-4 rounded border border-slate-300 dark:border-slate-600" />}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        These permissions are governed by the existing RBAC (Role-Based Access Control) system. Any changes will update access for all users assigned to this role.
                      </p>
                    </div>
                  </div>
                )}

                {detailTab === 'users' && (
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    <p>{selected.assignedCount} user(s) assigned to this role.</p>
                  </div>
                )}

                {detailTab === 'details' && (
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Type</span><Badge variant={selected.isSystem ? 'warning' : 'default'}>{selected.isSystem ? 'System' : 'Custom'}</Badge></div>
                    <div className="flex justify-between"><span className="text-slate-500">Category</span><span className="font-medium">{selected.category}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Modules</span><span className="font-medium">{Object.keys(selected.permissions).length}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Protected</span><span className="font-medium">{selected.isProtected ? 'Yes' : 'No'}</span></div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
                <Button variant="outline" className="flex-1" size="md" onClick={() => router.push('/admin/permissions')}>
                  <Pencil className="h-4 w-4" /> Edit Role
                </Button>
                <Button variant="outline" className="flex-1" size="md" onClick={() => router.push('/admin/permissions')}>
                  <Copy className="h-4 w-4" /> Duplicate
                </Button>
                <Button variant="danger" className="flex-1" size="md" disabled={selected.isSystem || selected.isProtected} title={selected.isSystem || selected.isProtected ? 'System roles cannot be deleted' : 'Delete role'}>
                  <Trash2 className="h-4 w-4" /> Delete
                </Button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Permission Templates Tab */}
        {activeSubTab === 'templates' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Permission Templates</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Pre-configured permission sets that can be applied when creating new roles.
                </p>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {roles.filter((r) => r.isSystem).map((role) => (
                <div key={role.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Crown className="h-4 w-4 text-amber-500" />
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100">{role.name}</h4>
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{role.description}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <Badge variant="info" size="sm">{Object.keys(role.permissions).length} modules</Badge>
                    <Button variant="outline" size="sm" onClick={() => router.push('/admin/permissions')}>
                      Use Template
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Role Assignment Tab */}
        {activeSubTab === 'assignment' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Role Assignment</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Manage which users are assigned to which roles.
                </p>
              </div>
            </div>
            <div className="mt-6 space-y-4">
              {roles.map((role) => (
                <div key={role.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {role.isSystem ? <Crown className="h-4 w-4 text-amber-500" /> : <ShieldCheck className="h-4 w-4" />}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{role.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{role.assignedCount} user(s) assigned</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => router.push('/admin/permissions')}>
                    Manage
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
}

export default function RolesPermissionsPage() {
  return <RolesPermissionsWorkspace />;
}
