'use client';

import React from 'react';
import Link from 'next/link';
import { Check, UserPlus, FileText, KeyRound, ShieldCheck, ArrowRight } from 'lucide-react';
import { EmployeeDirectoryRecord } from '@/lib/accountsApi';

interface OnboardingProgressPanelProps {
  selectedEmployee: EmployeeDirectoryRecord | null;
  onCreateEmployee: () => void;
  onEnrollHr: (employeeId?: string) => void;
}

export function OnboardingProgressPanel({
  selectedEmployee,
  onCreateEmployee,
  onEnrollHr,
}: OnboardingProgressPanelProps) {
  const ob = selectedEmployee?.onboarding;

  const steps = [
    {
      num: 1,
      title: 'Create Employee',
      description: selectedEmployee
        ? `${selectedEmployee.fullName} (${selectedEmployee.employeeCode})`
        : 'Add basic employee details',
      done: ob ? ob.step1Employee : true,
      actionLabel: selectedEmployee ? null : 'Create Employee',
      onClick: onCreateEmployee,
      href: null as string | null,
      icon: UserPlus,
    },
    {
      num: 2,
      title: 'Enroll HR Record',
      description: 'Complete HR enrollment (Employee & compliance)',
      done: ob ? ob.step2Hr : false,
      actionLabel: selectedEmployee && !ob?.step2Hr ? 'Enroll Now' : null,
      onClick: () => onEnrollHr(selectedEmployee?.id),
      href: null as string | null,
      icon: FileText,
    },
    {
      num: 3,
      title: 'Provision CRM Account',
      description: 'Create and invite CRM user account',
      done: ob ? ob.step3Account : false,
      actionLabel: selectedEmployee && !ob?.step3Account ? 'Provision Account' : null,
      onClick: null,
      href: '/admin/accounts',
      icon: KeyRound,
    },
    {
      num: 4,
      title: 'Assign Permissions',
      description: 'Set role, access and module permissions',
      done: ob ? ob.step4Permissions : false,
      actionLabel: selectedEmployee && ob?.step3Account && !ob?.step4Permissions ? 'Assign Role' : null,
      onClick: null,
      href: '/admin/permissions',
      icon: ShieldCheck,
    },
  ];

  return (
    <aside className="crm-glass-card rounded-2xl p-5 flex flex-col justify-between h-full">
      <div>
        <div className="mb-4">
          <h2 className="text-[15px] font-bold text-[#202844]">Onboarding Progress</h2>
          <p className="text-[11px] text-[#64718A] mt-0.5">
            {selectedEmployee
              ? `Tracking ${selectedEmployee.fullName}`
              : 'Standard employee onboarding flow'}
          </p>
        </div>

        <div className="relative space-y-5 pl-1">
          {/* Vertical connector line */}
          <div className="absolute left-[17px] top-4 bottom-4 w-0.5 bg-[#E6E9F5]" />

          {steps.map((step) => {
            return (
              <div key={step.num} className="relative flex items-start gap-3">
                <div
                  className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border transition-colors ${
                    step.done
                      ? 'bg-[#4655F5] border-[#4655F5] text-white shadow-xs'
                      : 'bg-white border-[#D9DEF0] text-[#64718A]'
                  }`}
                >
                  {step.done ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : step.num}
                </div>

                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#202844]">{step.title}</span>
                    {selectedEmployee && (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                          step.done
                            ? 'bg-[#E5F8F3] text-[#0CA58A]'
                            : 'bg-[#F4F6FC] text-[#7C879B]'
                        }`}
                      >
                        {step.done ? 'Complete' : 'Pending'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64718A] leading-snug mt-0.5">
                    {step.description}
                  </p>

                  {step.actionLabel && step.href && (
                    <Link
                      href={step.href}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4655F5] hover:underline mt-1.5"
                    >
                      <span>{step.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}

                  {step.actionLabel && !step.href && step.onClick && (
                    <button
                      type="button"
                      onClick={step.onClick}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4655F5] hover:underline mt-1.5 cursor-pointer"
                    >
                      <span>{step.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedEmployee?.account?.status === 'INVITED' && (
        <div className="mt-5 p-3 rounded-xl bg-[#EAF0FF]/70 border border-[#D5E0FF] text-[11px] text-[#202844]">
          <span className="font-semibold text-[#4655F5]">Account Activation Pending:</span>{' '}
          CRM account is in <code className="font-mono">INVITED</code> state awaiting user password setup.
        </div>
      )}
    </aside>
  );
}
