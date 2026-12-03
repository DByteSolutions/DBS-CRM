'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, MailWarning, ShieldAlert } from 'lucide-react';
import { EmployeeDirectoryRecord, EmployeeDirectorySummary } from '@/lib/accountsApi';

interface OnboardingTabProps {
  employees: EmployeeDirectoryRecord[];
  summary: EmployeeDirectorySummary | null;
  onEnrollHr: (employeeId: string) => void;
}

export function OnboardingTab({ employees, summary, onEnrollHr }: OnboardingTabProps) {
  const pendingList = employees.filter((e) => !e.onboarding?.isComplete);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="crm-glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-[#64718A]">Pending Onboarding</div>
          <div className="text-2xl font-bold text-[#202844] mt-1">
            {summary?.pendingOnboarding ?? pendingList.length}
          </div>
        </div>
        <div className="crm-glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-[#64718A]">HR Enrollment Pending</div>
          <div className="text-2xl font-bold text-[#DC526A] mt-1">
            {summary?.hrPending ?? 0}
          </div>
        </div>
        <div className="crm-glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-[#64718A]">CRM Account Pending</div>
          <div className="text-2xl font-bold text-[#4655F5] mt-1">
            {summary?.accountPending ?? 0}
          </div>
        </div>
        <div className="crm-glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-[#64718A]">Permissions Pending</div>
          <div className="text-2xl font-bold text-[#8556F6] mt-1">
            {summary?.permissionsPending ?? 0}
          </div>
        </div>
        <div className="crm-glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-[#64718A]">Activation Pending</div>
          <div className="text-2xl font-bold text-[#E8A23D] mt-1">
            {summary?.activationPending ?? 0}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#EAF0FF]/70 border border-[#D5E0FF] text-xs text-[#202844]">
        <MailWarning className="w-4 h-4 text-[#4655F5] shrink-0" />
        <span>
          CRM accounts are created in <code className="font-mono font-semibold">INVITED</code> status.
          Outbound invitation email delivery is not configured in this environment; account activation
          is tracked separately from account creation.
        </span>
      </div>

      <div className="crm-glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A] uppercase">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">HR Enrollment</th>
                <th className="py-3 px-4">CRM Account</th>
                <th className="py-3 px-4">Permissions</th>
                <th className="py-3 px-4">Activation</th>
                <th className="py-3 px-4">Progress</th>
                <th className="py-3 px-4 text-right">Next Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E9F5] text-xs">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#64718A]">
                    No employees found.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => {
                  const ob = emp.onboarding;
                  const pct = ob ? Math.round((ob.completedSteps / 4) * 100) : 25;
                  return (
                    <tr key={emp.id} className="hover:bg-[#F7F8FF]">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#202844]">{emp.fullName}</div>
                        <div className="text-[11px] text-[#64718A] font-mono">
                          {emp.employeeCode}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#64718A]">{emp.department}</td>
                      <td className="py-3 px-4">
                        {ob?.step2Hr ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[11px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Enrolled
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFEAF0] text-[#DC526A] text-[11px] font-semibold">
                            <Clock className="w-3 h-3" /> Pending
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {ob?.step3Account ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[11px] font-semibold">
                            {emp.account?.status || 'Provisioned'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[#64718A] text-[11px] font-semibold">
                            Not Provisioned
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {ob?.step4Permissions ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[11px] font-semibold">
                            {emp.roleCodes.join(', ')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF4E0] text-[#D98218] text-[11px] font-semibold">
                            <ShieldAlert className="w-3 h-3" /> Pending
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {ob?.accountActivated ? (
                          <span className="text-[#0CA58A] font-semibold">Activated</span>
                        ) : emp.account?.status === 'INVITED' ? (
                          <span className="text-[#4655F5] font-semibold">Awaiting Setup</span>
                        ) : (
                          <span className="text-[#7C879B]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-[#E6E9F5] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#4655F5]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-[#202844]">{pct}%</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {!ob?.step2Hr ? (
                          <button
                            type="button"
                            onClick={() => onEnrollHr(emp.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#EAF0FF] text-[#4655F5] hover:bg-[#DCE6FF] text-[11px] font-semibold cursor-pointer"
                          >
                            Enroll HR Record
                          </button>
                        ) : !ob?.step3Account ? (
                          <Link
                            href="/admin/accounts"
                            className="px-2.5 py-1 rounded-lg bg-[#EAF0FF] text-[#4655F5] hover:bg-[#DCE6FF] text-[11px] font-semibold"
                          >
                            Provision Account
                          </Link>
                        ) : !ob?.step4Permissions ? (
                          <Link
                            href="/admin/permissions"
                            className="px-2.5 py-1 rounded-lg bg-[#F2EDFF] text-[#8556F6] hover:bg-[#E7DEFF] text-[11px] font-semibold"
                          >
                            Assign Permissions
                          </Link>
                        ) : (
                          <Link
                            href={`/admin/employees/${emp.id}`}
                            className="text-xs font-semibold text-[#64718A] hover:text-[#202844]"
                          >
                            View Profile →
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
