import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, ArrowDownRight, TrendingUp, Users, Calendar, CheckSquare, MessageSquare, Award, FolderKanban, UserCheck, Contact, Briefcase, FileSpreadsheet, Receipt, CreditCard, DollarSign, IndianRupee, AlertCircle, ShieldAlert } from 'lucide-react';
import { DashboardKpi } from '@/mocks/dashboard';
import { Card } from '@/components/ui/Card';

interface DashboardKpiCardProps {
  kpi: DashboardKpi;
}

export function DashboardKpiCard({ kpi }: DashboardKpiCardProps) {
  // Dynamic icon resolver
  const renderIcon = (name: string) => {
    const props = { className: 'w-5 h-5 text-indigo-600' };
    switch (name) {
      case 'Users': return <Users {...props} />;
      case 'Calendar': return <Calendar {...props} />;
      case 'CheckSquare': return <CheckSquare {...props} />;
      case 'MessageSquare': return <MessageSquare {...props} />;
      case 'TrendingUp': return <TrendingUp {...props} />;
      case 'Award': return <Award {...props} />;
      case 'FolderKanban': return <FolderKanban {...props} />;
      case 'UserCheck': return <UserCheck {...props} />;
      case 'Contact': return <Contact {...props} />;
      case 'Briefcase': return <Briefcase {...props} />;
      case 'FileSpreadsheet': return <FileSpreadsheet {...props} />;
      case 'Receipt': return <Receipt {...props} />;
      case 'CreditCard': return <CreditCard {...props} />;
      case 'IndianRupee': return <IndianRupee {...props} />;
      case 'DollarSign': return <IndianRupee {...props} />; // Fallback alias
      case 'AlertCircle': return <AlertCircle {...props} />;
      case 'ShieldAlert': return <ShieldAlert {...props} />;
      default: return <TrendingUp {...props} />;
    }
  };

  return (
    <Link href={kpi.href} className="block group transition-transform active:scale-[0.99] focus:outline-none">
      <Card className="p-5 hover:border-indigo-300 hover:shadow-md transition-all duration-150 relative">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider truncate block">
              {kpi.title}
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight group-hover:text-indigo-600 transition-colors">
              {kpi.value}
            </div>
          </div>

          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
            {renderIcon(kpi.iconName)}
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1 font-medium">
            {kpi.change.isPositive ? (
              <span className="inline-flex items-center text-emerald-600 font-semibold gap-0.5">
                <ArrowUpRight className="w-3.5 h-3.5" />
                {kpi.change.value}
              </span>
            ) : (
              <span className="inline-flex items-center text-amber-600 font-semibold gap-0.5">
                <ArrowDownRight className="w-3.5 h-3.5" />
                {kpi.change.value}
              </span>
            )}
            <span className="text-slate-400 font-normal">({kpi.change.periodLabel})</span>
          </div>

          {kpi.badgeLabel && (
            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
              {kpi.badgeLabel}
            </span>
          )}
        </div>
      </Card>
    </Link>
  );
}
