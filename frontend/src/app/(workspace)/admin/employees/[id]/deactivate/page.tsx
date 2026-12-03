'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Mail,
  Phone,
  Power,
  RefreshCw,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import {
  deactivateEmployeeAccountAdmin,
  EmployeeAdminProfile,
  fetchEmployeeAdminProfile,
  reactivateEmployeeAccountAdmin,
  resolveAvatarSrc,
} from '@/lib/employeeAdminApi';

const DEACTIVATION_REASONS = [
  'Resignation / Voluntary Exit',
  'Contract Completed',
  'Role Transition / Leave of Absence',
  'Policy / Security Suspension',
  'Other Administrative Reason',
];

export default function DeactivateEmployeePage() {
  const params = useParams();
  const router = useRouter();
  const employeeId = String(params?.id || '');

  const [profile, setProfile] = useState<EmployeeAdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [reason, setReason] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!employeeId) return;
    try {
      setLoading(true);
      const data = await fetchEmployeeAdminProfile(employeeId);
      setProfile(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employee.');
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleDeactivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || !confirmed) return;
    try {
      setSubmitting(true);
      setError(null);
      setSuccessMsg(null);
      const res = await deactivateEmployeeAccountAdmin(employeeId, {
        reason: reason.trim(),
        effectiveDate: effectiveDate || undefined,
        notes: notes.trim() || undefined,
        employmentStatus: 'Inactive',
      });
      await loadProfile();
      setSuccessMsg(
        `Employee deactivated (${res.employmentStatus}). Revoked ${res.revokedSessionCount} active session(s).`
      );
      setConfirmed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deactivate employee.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReactivate = async () => {
    try {
      setSubmitting(true);
      setError(null);
      setSuccessMsg(null);
      await reactivateEmployeeAccountAdmin(employeeId, {
        reason: 'Reactivated from Employee Administration page',
      });
      await loadProfile();
      setSuccessMsg('Employee and CRM account reactivated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reactivate employee.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !profile) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#E6E9F5] animate-pulse space-y-4">
          <div className="h-6 w-48 bg-[#EDF1FA] rounded" />
          <div className="h-64 bg-[#F5F7FD] rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  const { employee, account } = profile;
  const avatarSrc = resolveAvatarSrc(employee.avatarUrl);
  const isAlreadyInactive =
    employee.employmentStatus === 'Inactive' ||
    employee.employmentStatus === 'Exited' ||
    account?.status === 'DEACTIVATED';

  return (
    <PageContainer>
      <div className="space-y-5 max-w-5xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#64718A] mb-1.5">
              <Link href="/admin/employees" className="hover:text-[#3546F3]">
                Employee Management
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#202844]">Deactivate Employee</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFEAF0] text-[#DC526A] flex items-center justify-center">
                <Power className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#202844]">
                  {isAlreadyInactive ? 'Employee Account Deactivated' : 'Deactivate Employee'}
                </h1>
                <p className="text-xs text-[#64718A]">
                  Disable an employee&apos;s account access while keeping all HR and employment
                  records safe.
                </p>
              </div>
            </div>
          </div>

          <Link
            href="/admin/employees"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Employee Directory
          </Link>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FBCFE8] text-xs text-[#DC526A] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-xl bg-[#E5F8F3] border border-[#B6EDE1] text-xs text-[#0CA58A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
          </div>
        )}

        {/* Employee Summary Banner */}
        <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs flex items-center gap-4">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={employee.fullName}
              className="w-16 h-16 rounded-2xl object-cover border border-[#E6E9F5]"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#3546F3] to-[#0CA58A] text-white flex items-center justify-center text-xl font-bold">
              {employee.initials}
            </div>
          )}
          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#202844]">{employee.fullName}</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  isAlreadyInactive
                    ? 'bg-[#FFEAF0] text-[#DC526A]'
                    : 'bg-[#E5F8F3] text-[#0CA58A]'
                }`}
              >
                {employee.employmentStatus}
              </span>
            </div>
            <p className="text-[#64718A]">
              {employee.employeeCode} · {employee.designation}
            </p>
            <div className="flex flex-wrap gap-4 text-[#64718A]">
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-[#3546F3]" /> {employee.workEmail}
              </span>
              {employee.workPhone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#0CA58A]" /> {employee.workPhone}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> {employee.department}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Joined {employee.joinDate}
              </span>
            </div>
          </div>
        </div>

        {isAlreadyInactive ? (
          <div className="bg-white rounded-2xl border border-[#E6E9F5] p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#202844]">
              <CheckCircle2 className="w-5 h-5 text-[#0CA58A]" />
              This employee&apos;s CRM access is currently deactivated.
            </div>
            <p className="text-xs text-[#64718A]">
              All HR records, documents, attendance logs, projects, and historical audit entries
              have been preserved. You can reactivate this employee at any time.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={handleReactivate}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />{' '}
                {submitting ? 'Reactivating...' : 'Reactivate Employee'}
              </button>
              <Link
                href={`/admin/employees/${employee.id}`}
                className="px-4 py-2.5 rounded-xl border border-[#DCE3FA] text-xs font-semibold text-[#202844]"
              >
                View Employee Profile
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleDeactivate} className="space-y-4">
            {/* Warning Banner */}
            <div className="rounded-2xl border border-[#FBCFE8] bg-[#FFF1F2] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#9F1239]">
                <AlertTriangle className="w-5 h-5 text-[#E11D48]" />
                Confirm Employee Deactivation
              </div>
              <p className="text-xs text-[#4C1D24]">
                You are about to deactivate <strong>{employee.fullName}&apos;s</strong> account.
                This action will:
              </p>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-[#9F1239]">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>
                    Remove their login access to the CRM (they will no longer be able to sign in).
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#065F46]">
                  <CheckCircle2 className="w-4 h-4 text-[#0CA58A] shrink-0" />
                  <span>
                    Keep all employee records, history, projects, tasks, attendance, documents, and
                    reports intact.
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#065F46]">
                  <CheckCircle2 className="w-4 h-4 text-[#0CA58A] shrink-0" />
                  <span>You can reactivate the account later if needed.</span>
                </div>
              </div>
            </div>

            {/* Form Card */}
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Reason for Deactivation *
                  </label>
                  <select
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3FA] bg-white"
                  >
                    <option value="">Select or enter the reason for deactivation...</option>
                    {DEACTIVATION_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Effective Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#202844] mb-1">
                  Additional Notes (Optional)
                </label>
                <textarea
                  rows={4}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add any relevant details, such as exit information, remarks, or references..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3FA]"
                />
                <div className="text-right text-[11px] text-[#64718A] mt-1">
                  {notes.length} / 500
                </div>
              </div>

              <div className="pt-2 border-t border-[#F1F3FA] flex flex-wrap items-center justify-between gap-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-0.5 rounded border-[#DCE3FA]"
                  />
                  <span>
                    <span className="block font-bold text-[#202844]">
                      I confirm that I want to deactivate {employee.fullName}&apos;s account.
                    </span>
                    <span className="text-[11px] text-[#64718A]">
                      This will revoke their login access, and they will not be able to use the CRM
                      until the account is reactivated.
                    </span>
                  </span>
                </label>

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => router.push('/admin/employees')}
                    className="px-4 py-2.5 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !confirmed || !reason.trim()}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#E11D48] text-white text-xs font-semibold shadow-sm hover:bg-[#BE123C] disabled:opacity-50 cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />{' '}
                    {submitting ? 'Deactivating...' : 'Deactivate Employee'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </PageContainer>
  );
}
