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

  const isActive =
    pathname === item.href ||
    (item.href !== '/dashboard' && item.href !== '/admin' && pathname.startsWith(`${item.href}/`));

  return (
    <li className="relative group">
      <Link
        href={item.href}
        onClick={onNavigate}
        className={cn(
          'flex items-center gap-2.5 px-2.5 py-2 rounded-[11px] text-[13px] font-medium transition-all duration-150',
          isActive
            ? 'crm-active-gradient text-white font-semibold'
            : 'text-[#3B4664] hover:text-[#202844] hover:bg-[#EAF0FF]/75 dark:text-[#CBD5E1] dark:hover:text-[#F8FAFC] dark:hover:bg-[#1F2937]'
        )}
      >
        <NavIcon
          name={item.iconName}
          className={cn(
            'w-[17px] h-[17px] flex-shrink-0 transition-colors',
            isActive ? 'text-white' : 'text-[#64718A] group-hover:text-[#4655F5] dark:text-[#94A3B8] dark:group-hover:text-[#F8FAFC]'
          )}
        />

        {!isCollapsed && (
          <div className="flex items-center justify-between flex-1 min-w-0">
            <span className="truncate leading-tight" title={item.label}>
              {item.label}
            </span>
            {item.badge && (
              <span
                className={cn(
                  'ml-1.5 px-1.5 py-0.5 text-[9px] uppercase font-bold tracking-wider rounded-md flex-shrink-0',
                  isActive
                    ? 'bg-white/25 text-white'
                    : 'bg-[#EAF0FF] text-[#4655F5] border border-[#D9DEF0] dark:bg-[#6366F1]/20 dark:text-[#A5B4FC] dark:border-[#6366F1]/30'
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
        <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 bg-white text-[#202844] text-xs font-medium rounded-xl shadow-xl border border-[#E6E9F5] whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
          <div className="font-bold">{item.label}</div>
          <div className="text-[10px] text-[#64718A] font-normal">{item.description}</div>
        </div>
      )}
    </li>
  );
}
