'use client';

import React from 'react';
import Link from 'next/link';
import { Shield, Calendar, ChevronRight } from 'lucide-react';
import { getNowInIST } from '@/lib/reportDateUtils';

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface HRHeaderProps {
  title: string;
  description: string;
  badge?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
}

export const HRHeader: React.FC<HRHeaderProps> = ({
  title,
  description,
  badge = 'Confidential HR Records',
  breadcrumbs,
  actions,
}) => {
  const nowIST = getNowInIST();
  const dateStr = nowIST.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="border-b border-slate-200 bg-white p-4 sm:p-6">
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="mb-3 flex items-center gap-1.5 text-xs text-slate-400">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={crumb.label}>
                {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-400" />}
                {isLast || !crumb.href ? (
                  <span className="font-medium text-slate-700">{crumb.label}</span>
                ) : (
                  <Link
                    href={crumb.href}
                    className="hover:text-indigo-600 transition-colors"
                  >
                    {crumb.label}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Title & Description */}
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {title}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-semibold text-rose-700 shadow-2xs">
              <Shield className="h-3 w-3" />
              <span>{badge}</span>
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-3xl">
            {description}
          </p>
        </div>

        {/* Date & Actions */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700 shadow-2xs font-medium">
            <Calendar className="h-3.5 w-3.5 text-slate-500" />
            <span>{dateStr} (IST)</span>
          </div>

          {actions}
        </div>
      </div>
    </div>
  );
};
