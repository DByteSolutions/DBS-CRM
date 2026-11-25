'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Info, Mail } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <AuthLayout
      title="Password Recovery"
      subtitle="Reset access to your Dream Byte Solutions CRM account"
    >
      <div className="space-y-4">
        <div
          className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5"
          role="status"
        >
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Automated Email Delivery Not Yet Configured</p>
            <p>
              Self-service password reset emails are currently unavailable because
              outbound mail delivery has not been enabled. Contact your Super Admin or
              HR operator for an account recovery token.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="recovery-email"
              className="block text-xs font-semibold text-navy-900 mb-1.5"
            >
              Work Email
            </label>
            <input
              id="recovery-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@dreambytesolutions.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {submitted && (
            <div
              className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 text-xs"
              role="status"
            >
              Outbound reset email delivery is disabled in this environment. No email was
              dispatched; please contact your CRM Administrator for assistance.
            </div>
          )}

          <button
            type="submit"
            disabled
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-200 text-slate-500 text-sm font-semibold cursor-not-allowed"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>Email Reset Unavailable</span>
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
