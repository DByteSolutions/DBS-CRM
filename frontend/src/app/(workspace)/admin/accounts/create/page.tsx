'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  fetchEmployeeDirectory,
  provisionEmployeeCrmAccount,
  AdminAccountRecord,
  EmployeeDirectoryRecord,
} from '@/lib/accountsApi';
import { fetchRolesDirectory, BackendRoleRecord } from '@/lib/rolesApi';
import { cn } from '@/lib/utils';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Info,
  Mail,
  ShieldCheck,
  UserPlus,
  Users,
  ClipboardList,
  KeyRound,
} from 'lucide-react';

export default function CreateCrmUserPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeDirectoryRecord[]>([]);
  const [roles, setRoles] = useState<BackendRoleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [provisioning, setProvisioning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    account: AdminAccountRecord;
    deliveryMessage: string;
    setupToken?: string;
    expiresAt?: string;
  } | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [empRes, roleList] = await Promise.all([
          fetchEmployeeDirectory({ limit: 100, hasAccount: 'false' }),
          fetchRolesDirectory(),
        ]);
        setEmployees(empRes.items);
        setRoles(roleList.filter((r) => r.status === 'Active'));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load data.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selectedEmployee = employees.find((e) => e.id === selectedEmployeeId) ?? null;
  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null;

  const canProvision = !!selectedEmployeeId && !!selectedRoleId;

  const handleProvision = async () => {
    if (!selectedEmployeeId || !selectedRole) return;
    setProvisioning(true);
    setError(null);
    try {
      const res = await provisionEmployeeCrmAccount({
        employeeId: selectedEmployeeId,
        primaryRole: selectedRole.code as 'EMPLOYEE' | 'HR' | 'FINANCE' | 'PROJECT_MANAGER' | 'SALES_MANAGER',
      });
      setResult({
        account: res.account,
        deliveryMessage: res.invitationDelivery.message,
        setupToken: res.invitationDelivery.setupToken,
        expiresAt: res.invitationDelivery.expiresAt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to provision account.');
    } finally {
      setProvisioning(false);
    }
  };

  if (result) {
    return (
      <PageContainer>
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/admin/accounts')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-[#4655F5] hover:bg-[#D5E0FF]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-[22px] font-bold text-[#202844] dark:text-slate-100">Create CRM User</h1>
              <p className="mt-0.5 text-sm text-[#64718A] dark:text-slate-400">
                Provision CRM access for an existing employee, assign a role, and send an account invitation.
              </p>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-900/50 dark:bg-emerald-950/30">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-lg font-bold">Account Provisioned Successfully</span>
            </div>
            <p className="text-sm text-emerald-700 dark:text-emerald-400">{result.deliveryMessage}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div><span className="text-slate-500 dark:text-slate-400">Employee:</span> <strong>{selectedEmployee?.fullName}</strong></div>
              <div><span className="text-slate-500 dark:text-slate-400">Login Email:</span> <strong>{result.account.email}</strong></div>
              <div><span className="text-slate-500 dark:text-slate-400">Role:</span> <strong>{selectedRole?.name}</strong></div>
              <div><span className="text-slate-500 dark:text-slate-400">Status:</span> <Badge variant="warning">Invited</Badge></div>
              {result.expiresAt && (
                <div className="sm:col-span-2"><span className="text-slate-500 dark:text-slate-400">Setup Link Expires:</span> <strong>{new Date(result.expiresAt).toLocaleString()}</strong></div>
              )}
            </div>
            {result.setupToken && (
              <div className="mt-4 rounded-xl bg-amber-50 p-4 dark:bg-amber-950/30">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
                  <Mail className="h-4 w-4" />
                  <span className="text-sm font-semibold">Secure Setup Token (single-use, shown once)</span>
                </div>
                <code className="mt-2 block break-all rounded bg-white/60 p-2 text-xs text-amber-900 dark:bg-slate-900/50 dark:text-amber-200">
                  {result.setupToken}
                </code>
                <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                  Email delivery is not configured. Share this token through an approved secure channel. The employee uses it to set their password within 48 hours.
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => router.push('/admin/accounts')}>Back to Accounts</Button>
            <Button onClick={() => setResult(null)}>
              <UserPlus className="h-4 w-4" /> Create Another
            </Button>
          </div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/admin/accounts')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-[#4655F5] hover:bg-[#D5E0FF]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-[22px] font-bold text-[#202844] leading-tight dark:text-slate-100">
                Create CRM User
              </h1>
              <p className="mt-0.5 text-sm text-[#64718A] dark:text-slate-400">
                Provision CRM access for an existing employee, assign a role, and send an account invitation.
              </p>
            </div>
          </div>
          <Badge variant="purple" className="shrink-0">
            <ShieldCheck className="h-3.5 w-3.5" /> Admin Only
          </Badge>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
            <AlertTriangle className="h-4 w-4" /> {error}
          </div>
        )}

        {/* Step 1: Select Employee */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <Users className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">STEP 1</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Select Employee</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Choose an existing employee to provision a CRM user account.
              </p>
            </div>
            <div className="hidden lg:block w-72 shrink-0">
              <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">No Duplicate Employee</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    A CRM user account is created for an existing employee from Employee Management. No new employee record will be created.
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4">
            <label className="mb-1.5 block text-sm font-semibold text-slate-900 dark:text-slate-100">
              Eligible Canonical Employee <span className="text-rose-500">*</span>
            </label>
            {loading ? (
              <Skeleton className="h-10 w-full" />
            ) : (
              <select
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">Select an employee (e.g. Aditya Sharma — EMP-DBS-001)</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode}) — {emp.department}
                  </option>
                ))}
              </select>
            )}
            {!loading && employees.length === 0 && (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">No eligible employees without CRM accounts.</p>
            )}
          </div>
        </div>

        {/* Step 2: Employee Information */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">STEP 2</span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Employee Information</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Employee details are auto-filled from the existing employee record.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Full Name', value: selectedEmployee?.fullName ?? '' },
              { label: 'Employee ID', value: selectedEmployee?.employeeCode ?? '' },
              { label: 'Email Address', value: selectedEmployee?.workEmail ?? '' },
              { label: 'Department', value: selectedEmployee?.department ?? '' },
            ].map((field) => (
              <div key={field.label}>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">{field.label}</label>
                <Input value={field.value} readOnly placeholder="—" className="bg-slate-50 dark:bg-slate-800/50" />
              </div>
            ))}
          </div>
        </div>

        {/* Step 3: Role & Access */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">STEP 3</span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Role & Access</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Assign an initial CRM role and review the access permissions for this user.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-900 dark:text-slate-100">
                Initial Account Role <span className="text-rose-500">*</span>
              </label>
              {loading ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <select
                  value={selectedRoleId}
                  onChange={(e) => setSelectedRoleId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">Select a role...</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Permission Summary</p>
                <Badge variant="success" size="sm">Based on Role</Badge>
              </div>
              <ul className="mt-3 space-y-1.5">
                {[
                  'Standard CRM access for assigned modules',
                  'View and manage own records',
                  'Access as defined in Roles & Permissions',
                  'Additional permissions can be updated later',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Step 4: Account Invitation */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <Mail className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">STEP 4</span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Account Invitation</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Create an invited account and enable the employee to set a secure password.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 dark:border-blue-900/50 dark:bg-blue-950/30">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
            <div>
              <p className="text-sm font-bold text-blue-900 dark:text-blue-200">Secure Password Setup & Account Activation</p>
              <p className="mt-1 text-sm text-blue-800 dark:text-blue-300">
                An invited CRM account will be created with a hashed 48-hour setup token. The employee will receive an invitation (once outbound email is configured) with a secure link to set their password and activate their CRM account.
              </p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3">
          <Button variant="outline" size="lg" onClick={() => router.push('/admin/accounts')}>
            Cancel
          </Button>
          <Button size="lg" onClick={() => void handleProvision()} disabled={provisioning || !canProvision}>
            <UserPlus className="h-4 w-4" />
            {provisioning ? 'Provisioning...' : 'Provision Account'}
          </Button>
        </div>
      </div>
    </PageContainer>
  );
}
