'use client';

import { useCallback, useEffect, useState } from 'react';
import { Lock, RefreshCw, ShieldCheck, Unlock } from 'lucide-react';
import {
  BlockedLoginEmployee,
  fetchBlockedLogins,
  unblockEmployeeLogin,
} from '@/lib/attendanceApi';
import { ApiClientError } from '@/lib/apiClient';

interface BlockedLoginsTabProps {
  canEdit: boolean;
}

const AVATAR_TONES = [
  'bg-[#EAF0FF] text-[#4655F5]',
  'bg-[#E5F8F3] text-[#0CA58A]',
  'bg-[#FFF4E0] text-[#D98218]',
  'bg-[#FFEAF0] text-[#DC526A]',
  'bg-[#F3E8FF] text-[#8B5CF6]',
];

function formatBlockedAt(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function initialsOf(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

export function BlockedLoginsTab({ canEdit }: BlockedLoginsTabProps) {
  const [items, setItems] = useState<BlockedLoginEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBlockedLogins();
      setItems(res.items ?? []);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to load blocked logins.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUnblock = async (emp: BlockedLoginEmployee) => {
    setBusyId(emp.employeeId);
    setBanner(null);
    try {
      await unblockEmployeeLogin(emp.employeeId);
      setItems((prev) => prev.filter((i) => i.employeeId !== emp.employeeId));
      setBanner({
        kind: 'success',
        message: `Login access restored for ${emp.fullName}.`,
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        message:
          err instanceof ApiClientError
            ? err.message
            : 'Failed to unblock employee login.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="crm-glass-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[#E6E9F5] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#FFEAF0] text-[#DC526A] flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[15px] font-bold text-[#202844]">Blocked Logins</h2>
            <p className="text-[11px] text-[#64718A]">
              Employees whose CRM login was blocked due to consecutive missed attendance.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {banner && (
        <div
          className={`mx-4 mt-4 px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
            banner.kind === 'success'
              ? 'bg-[#E5F8F3] border-[#BFE9DC] text-[#0B7A66]'
              : 'bg-[#FFEAF0] border-[#F5C9D3] text-[#B23A55]'
          }`}
        >
          {banner.message}
        </div>
      )}

      {/* Body */}
      {error ? (
        <div className="p-8 text-center text-xs text-[#DC526A]">{error}</div>
      ) : loading && items.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#64718A]">Loading blocked logins...</div>
      ) : items.length === 0 ? (
        <div className="p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#E5F8F3] text-[#0CA58A] flex items-center justify-center mx-auto mb-3">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-[#202844]">No blocked logins</p>
          <p className="text-xs text-[#64718A] mt-1">
            Employees blocked for consecutive missed attendance will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF]/80 text-[11px] font-semibold text-[#64718A]">
                <th className="py-3 pl-4 pr-2">Employee</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Blocked At</th>
                <th className="py-3 px-3">Reason</th>
                <th className="py-3 pr-4 pl-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1FA] text-xs">
              {items.map((emp, idx) => (
                <tr key={emp.employeeId} className="hover:bg-[#F7F8FF]">
                  <td className="py-3 pl-4 pr-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 ${
                          AVATAR_TONES[idx % AVATAR_TONES.length]
                        }`}
                      >
                        {initialsOf(emp.fullName)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-[#202844] truncate">
                          {emp.fullName}
                        </div>
                        <span className="text-[11px] text-[#7C879B] font-mono">
                          {emp.employeeCode}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-[#202844]">{emp.department}</div>
                    <div className="text-[11px] text-[#64718A]">{emp.designation}</div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-[#202844]">
                    {formatBlockedAt(emp.blockedAt)}
                  </td>
                  <td className="py-3 px-3 max-w-[260px]">
                    <span className="text-[#64718A] line-clamp-2" title={emp.reason ?? ''}>
                      {emp.reason || '—'}
                    </span>
                  </td>
                  <td className="py-3 pr-4 pl-2 text-right">
                    {canEdit && (
                      <button
                        type="button"
                        disabled={busyId === emp.employeeId}
                        onClick={() => void handleUnblock(emp)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EAF0FF] text-[#4655F5] hover:bg-[#DCE6FF] text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        {busyId === emp.employeeId ? 'Unblocking...' : 'Unblock'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
