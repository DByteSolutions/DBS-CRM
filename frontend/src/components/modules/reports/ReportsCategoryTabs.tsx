'use client';

import React from 'react';
import {
  LayoutDashboard,
  UserCheck,
  Database,
  TrendingUp,
  Briefcase,
  FolderKanban,
  CheckSquare,
  Users,
} from 'lucide-react';
import { ReportCategory, REPORT_CATEGORIES } from '@/types/reports';

interface ReportsCategoryTabsProps {
  activeCategory: ReportCategory;
  onSelectCategory: (category: ReportCategory) => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  overview: <LayoutDashboard className="h-4 w-4" />,
  leads: <UserCheck className="h-4 w-4" />,
  data_collection: <Database className="h-4 w-4" />,
  sales: <TrendingUp className="h-4 w-4" />,
  clients: <Briefcase className="h-4 w-4" />,
  projects: <FolderKanban className="h-4 w-4" />,
  tasks: <CheckSquare className="h-4 w-4" />,
  team: <Users className="h-4 w-4" />,
};

export const ReportsCategoryTabs: React.FC<ReportsCategoryTabsProps> = ({
  activeCategory,
  onSelectCategory,
}) => {
  return (
    <div className="border-b border-slate-200 bg-white px-4 sm:px-6">
      <nav className="flex space-x-1 sm:space-x-2 overflow-x-auto py-2.5 scrollbar-none" aria-label="Report Categories">
        {REPORT_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className={isActive ? 'text-white' : 'text-slate-400'}>
                {CATEGORY_ICONS[cat.id]}
              </span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
