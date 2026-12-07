/**
 * Dream Byte Solutions — Settings Category Navigation
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React from 'react';
import { useSettings } from '@/context/SettingsContext';
import { SETTINGS_CATEGORIES, SettingsCategory } from '@/types/settings';
import {
  Building2,
  Palette,
  CalendarClock,
  Sliders,
  ReceiptText,
  Bell,
  ShieldCheck,
  History,
  Wifi,
} from 'lucide-react';

const iconMap: Record<string, React.ReactNode> = {
  Building2: <Building2 className="h-4 w-4" />,
  Palette: <Palette className="h-4 w-4" />,
  CalendarClock: <CalendarClock className="h-4 w-4" />,
  Sliders: <Sliders className="h-4 w-4" />,
  ReceiptText: <ReceiptText className="h-4 w-4" />,
  Bell: <Bell className="h-4 w-4" />,
  ShieldCheck: <ShieldCheck className="h-4 w-4" />,
  History: <History className="h-4 w-4" />,
  Wifi: <Wifi className="h-4 w-4" />,
};

export const SettingsCategoryNavigation: React.FC = () => {
  const { activeCategory, setActiveCategory, canEditCategory } = useSettings();

  return (
    <div>
      {/* Mobile Category Dropdown (375px) */}
      <div className="block lg:hidden mb-4">
        <label htmlFor="settings-category-select" className="sr-only">
          Select Settings Category
        </label>
        <select
          id="settings-category-select"
          value={activeCategory}
          onChange={(e) => setActiveCategory(e.target.value as SettingsCategory)}
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 px-3 text-sm font-medium text-slate-800 shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
        >
          {SETTINGS_CATEGORIES.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label} {!canEditCategory(cat.id) ? '(View Only)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Desktop Vertical Nav (1440px / 768px) */}
      <nav aria-label="Settings Categories" className="space-y-1">
        {SETTINGS_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          const isEditable = canEditCategory(cat.id);

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left transition-all ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200/80 shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`shrink-0 transition-colors ${
                    isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                  }`}
                >
                  {iconMap[cat.iconName]}
                </span>
                <span className="truncate text-xs sm:text-sm">{cat.shortLabel}</span>
              </div>

              {!isEditable && (
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                  Read Only
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
