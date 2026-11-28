'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NavItem } from '@/types/navigation';
import { NavIcon } from './NavIcon';
import { cn } from '@/lib/utils';

interface SidebarNavItemProps {
  item: NavItem;
  isCollapsed: boolean;
  onNavigate?: () => void;
}

export function SidebarNavItem({ item, isCollapsed, onNavigate }: SidebarNavItemProps) {
  const pathname = usePathname();

  // Active if exact match or if current route starts with item.href (for detail subpages)
  const isActive =
    pathname === item.href ||
    (item.href !== '/dashboard' && item.href !== '/admin' && pathname.startsWith(`${item.href}/`));

  return (
    <li className="relative group">
      <Link
        href={item.href}
        onClick={onNavigate}
        className={cn(
          'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
          isActive
            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-indigo-900/30 font-semibold'
            : 'text-slate-300 hover:text-white hover:bg-navy-800/80 active:bg-navy-700/80'
        )}
      >
        <NavIcon
          name={item.iconName}
          className={cn(
            'w-5 h-5 flex-shrink-0 transition-colors',
            isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
          )}
        />

        {!isCollapsed && (
          <div className="flex items-center justify-between flex-1 min-w-0">
            <span className="truncate text-[13px] leading-tight" title={item.label}>
              {item.label}
            </span>
            {item.badge && (
              <span
                className={cn(
                  'ml-2 px-1.5 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded flex-shrink-0',
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-indigo-950 text-indigo-300 border border-indigo-800/60'
                )}
              >
                {item.badge}
              </span>
            )}
          </div>
        )}
      </Link>

      {/* Tooltip displayed on desktop when sidebar is collapsed */}
      {isCollapsed && (
        <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1.5 bg-navy-950 text-white text-xs font-medium rounded-md shadow-xl border border-slate-700 whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
          <div className="font-semibold">{item.label}</div>
          <div className="text-[10px] text-slate-400 font-normal">{item.description}</div>
        </div>
      )}
    </li>
  );
}
