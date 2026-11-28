'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home } from 'lucide-react';
import { getBreadcrumbTrail } from '@/lib/navigation';

export function Breadcrumbs() {
  const pathname = usePathname();

  // Custom route breadcrumbs matching the approved CRM designs
  const getCrumbs = () => {
    if (pathname === '/clients') {
      return [
        { label: 'Client Management', href: '/clients' },
        { label: 'Accounts', href: '/clients', isCurrent: true },
      ];
    }
    if (pathname.startsWith('/clients/')) {
      return [
        { label: 'Client Management', href: '/clients' },
        { label: 'Accounts', href: '/clients' },
        { label: 'Account Details', href: pathname, isCurrent: true },
      ];
    }
    if (pathname === '/deals') {
      return [
        { label: 'Sales Pipeline', href: '/deals' },
        { label: 'Opportunities', href: '/deals', isCurrent: true },
      ];
    }
    if (pathname.startsWith('/deals/')) {
      return [
        { label: 'Sales Pipeline', href: '/deals' },
        { label: 'Opportunities', href: '/deals' },
        { label: 'Opportunity Details', href: pathname, isCurrent: true },
      ];
    }
    if (pathname === '/leads') {
      return [
        { label: 'Lead Management', href: '/leads' },
        { label: 'Leads', href: '/leads', isCurrent: true },
      ];
    }
    if (pathname.startsWith('/leads/')) {
      return [
        { label: 'Lead Management', href: '/leads' },
        { label: 'Lead Profile', href: pathname, isCurrent: true },
      ];
    }
    if (pathname === '/data-collection') {
      return [
        { label: 'Data Collection', href: '/data-collection' },
        { label: 'Core Intake', href: '/data-collection', isCurrent: true },
      ];
    }
    if (pathname === '/dashboard') {
      return [{ label: 'Dashboard', href: '/dashboard', isCurrent: true }];
    }

    // Default fallback from navigation
    const trail = getBreadcrumbTrail(pathname).filter((c) => c.label !== 'Home');
    return trail.map((crumb, idx) => ({
      label: crumb.label,
      href: crumb.href,
      isCurrent: idx === trail.length - 1,
    }));
  };

  const crumbs = getCrumbs();

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs">
      <Link
        href="/dashboard"
        className="text-blue-600 hover:text-blue-700 transition-colors flex items-center"
        title="Home Dashboard"
      >
        <Home className="w-4 h-4 stroke-[2.25]" />
      </Link>

      <div className="flex items-center gap-1.5 text-xs">
        {crumbs.map((crumb, index) => (
          <React.Fragment key={index}>
            {index > 0 && <span className="text-slate-400 font-normal">/</span>}
            {crumb.isCurrent ? (
              <span className="font-bold text-navy-900 tracking-tight">
                {crumb.label}
              </span>
            ) : (
              <Link
                href={crumb.href}
                className="text-slate-600 hover:text-blue-600 transition-colors font-medium"
              >
                {crumb.label}
              </Link>
            )}
          </React.Fragment>
        ))}
      </div>
    </nav>
  );
}
