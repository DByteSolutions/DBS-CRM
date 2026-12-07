'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab?: string;
  onChange?: (tabId: string) => void;
  className?: string;
}

export function Tabs({ tabs, activeTab: controlledTab, onChange, className }: TabsProps) {
  const [internalTab, setInternalTab] = useState(tabs[0]?.id || '');
  const activeTab = controlledTab !== undefined ? controlledTab : internalTab;

  const handleSelect = (id: string) => {
    setInternalTab(id);
    onChange?.(id);
  };

  return (
    <div className={cn('border-b border-slate-200', className)}>
      <nav className="-mb-px flex space-x-6 overflow-x-auto" aria-label="Tabs">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              onClick={() => handleSelect(tab.id)}
              className={cn(
                'whitespace-nowrap py-3 px-1 border-b-2 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 focus:outline-none',
                isActive
                  ? 'border-indigo-600 text-indigo-600 dark:border-[#6366F1] dark:text-[#818CF8]'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] dark:hover:border-[#475569]'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    'px-1.5 py-0.2 text-[10px] font-bold rounded-full',
                    isActive
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-[#6366F1]/20 dark:text-[#A5B4FC]'
                      : 'bg-slate-100 text-slate-600 dark:bg-[#1F2937] dark:text-[#CBD5E1]'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
