import React from 'react';
import Link from 'next/link';
import { ArrowRight, Activity } from 'lucide-react';
import { DashboardActivity } from '@/mocks/dashboard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';

interface DashboardActivityFeedProps {
  activities: DashboardActivity[];
}

export function DashboardActivityFeed({ activities }: DashboardActivityFeedProps) {
  const getModuleBadge = (moduleName: DashboardActivity['module']) => {
    switch (moduleName) {
      case 'Leads':
        return <Badge variant="info" size="sm">Leads</Badge>;
      case 'Deals':
        return <Badge variant="purple" size="sm">Deals</Badge>;
      case 'Projects':
        return <Badge variant="success" size="sm">Projects</Badge>;
      case 'Finance':
        return <Badge variant="warning" size="sm">Finance</Badge>;
      case 'HR':
        return <Badge variant="purple" size="sm">HR</Badge>;
      default:
        return <Badge variant="default" size="sm">{moduleName}</Badge>;
    }
  };

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div className="space-y-0.5">
          <CardTitle className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-600" />
            <span>Recent Company Activity</span>
          </CardTitle>
          <p className="text-xs text-slate-500">Live operational updates and team action stream</p>
        </div>
      </CardHeader>

      <CardContent className="p-0 flex-1">
        <div className="divide-y divide-slate-100">
          {activities.map((act) => (
            <div key={act.id} className="p-4 hover:bg-slate-50/70 transition-colors flex items-start gap-3">
              <Avatar name={act.actor.name} size="sm" />

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-navy-900">{act.actor.name}</span>
                    <span className="text-[11px] text-slate-400 font-normal">({act.actor.role})</span>
                    {getModuleBadge(act.module)}
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">{act.timestamp}</span>
                </div>

                <p className="text-xs text-slate-700 leading-normal">
                  {act.action}
                </p>

                <div className="pt-0.5">
                  <Link
                    href={act.target.href}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
                  >
                    <span>{act.target.label}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
