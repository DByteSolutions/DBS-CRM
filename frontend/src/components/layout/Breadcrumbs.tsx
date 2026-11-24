'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Home } from 'lucide-react';
import { getBreadcrumbTrail } from '@/lib/navigation';

export function Breadcrumbs() {
  const pathname = usePathname();
  const trail = getBreadcrumbTrail(pathname);

  return (
    <nav aria-label="Breadcrumb" className="flex items-center text-xs text-slate-500">
      <ol className="flex items-center space-x-1.5 flex-wrap">
        {trail.map((crumb, index) => {
          const isLast = index === trail.length - 1;
          const isHome = index === 0;

          return (
            <li key={crumb.href} className="flex items-center space-x-1.5">
              {index > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />}

              {isLast ? (
                <span className="font-semibold text-slate-800 tracking-tight" aria-current="page">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="hover:text-indigo-600 transition-colors flex items-center gap-1"
                >
                  {isHome && <Home className="w-3 h-3 text-slate-400" />}
                  <span>{crumb.label}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
