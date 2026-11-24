import React from 'react';
import Link from 'next/link';
import { ArrowRight, Users, CheckSquare, Database, MessageSquare, TrendingUp, Calendar, BarChart3, FolderKanban, UserCheck, FileSpreadsheet, Contact, Receipt, FileCheck, CreditCard, ShieldAlert } from 'lucide-react';
import { DashboardQuickAction } from '@/mocks/dashboard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

interface DashboardQuickActionsProps {
  actions: DashboardQuickAction[];
}

export function DashboardQuickActions({ actions }: DashboardQuickActionsProps) {
  const renderIcon = (name: string) => {
    const props = { className: 'w-4 h-4 text-white' };
    switch (name) {
      case 'Users': return <Users {...props} />;
      case 'CheckSquare': return <CheckSquare {...props} />;
      case 'Database': return <Database {...props} />;
      case 'MessageSquare': return <MessageSquare {...props} />;
      case 'TrendingUp': return <TrendingUp {...props} />;
      case 'Calendar': return <Calendar {...props} />;
      case 'BarChart3': return <BarChart3 {...props} />;
      case 'FolderKanban': return <FolderKanban {...props} />;
      case 'UserCheck': return <UserCheck {...props} />;
      case 'FileSpreadsheet': return <FileSpreadsheet {...props} />;
      case 'Contact': return <Contact {...props} />;
      case 'Receipt': return <Receipt {...props} />;
      case 'FileCheck': return <FileCheck {...props} />;
      case 'CreditCard': return <CreditCard {...props} />;
      case 'ShieldAlert': return <ShieldAlert {...props} />;
      default: return <ArrowRight {...props} />;
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-500">
          Quick Actions & Shortcuts
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {actions.map((act) => (
            <Link
              key={act.id}
              href={act.href}
              className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-indigo-300 hover:shadow-sm transition-all group"
            >
              <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform shadow-xs">
                {renderIcon(act.iconName)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-navy-900 group-hover:text-indigo-600 transition-colors truncate">
                  {act.label}
                </div>
                <div className="text-[11px] text-slate-500 truncate leading-tight">
                  {act.description}
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
