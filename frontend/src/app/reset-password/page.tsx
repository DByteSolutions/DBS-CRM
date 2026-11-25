'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      title="Reset Password"
      subtitle="Self-service token password reset"
    >
      <div className="space-y-4">
        <div
          className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5"
          role="status"
        >
          <ShieldAlert
            className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-semibold">Password Reset Delivery Pending</p>
            <p>
              Self-service password reset is disabled until secure outbound email
              delivery is configured for this environment. Please contact your Dream Byte
              Solutions administrator to issue a new account setup token.
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Return to Sign In</span>
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
