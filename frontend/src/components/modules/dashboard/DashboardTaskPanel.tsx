import React from 'react';
import Link from 'next/link';
import { Clock, AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { DashboardTask } from '@/mocks/dashboard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

interface DashboardTaskPanelProps {
  tasks: DashboardTask[];
}

export function DashboardTaskPanel({ tasks }: DashboardTaskPanelProps) {
  const getPriorityBadge = (priority: DashboardTask['priority']) => {
    switch (priority) {
      case 'Urgent':
        return <Badge variant="danger" size="sm">Urgent</Badge>;
      case 'High':
        return <Badge variant="warning" size="sm">High</Badge>;
      case 'Medium':
        return <Badge variant="info" size="sm">Medium</Badge>;
      default:
        return <Badge variant="default" size="sm">Low</Badge>;
    }
  };

  const getStatusBadge = (status: DashboardTask['status']) => {
    switch (status) {
      case 'Overdue':
        return <Badge variant="danger" size="sm">Overdue</Badge>;
      case 'In Progress':
        return <Badge variant="info" size="sm">In Progress</Badge>;
      case 'Under Review':
        return <Badge variant="purple" size="sm">In Review</Badge>;
      case 'Completed':
        return <Badge variant="success" size="sm">Completed</Badge>;
      default:
        return <Badge variant="default" size="sm">To Do</Badge>;
    }
  };

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div className="space-y-0.5">
          <CardTitle className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
            <span>Today&apos;s Priority Tasks</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-bold">
              {tasks.length}
            </span>
          </CardTitle>
          <p className="text-xs text-slate-500">Urgent and time-sensitive action items requiring attention</p>
        </div>

        <Link
          href="/tasks"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors flex-shrink-0"
        >
          <span>View All Tasks</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </CardHeader>

      <CardContent className="p-0 flex-1">
        {tasks.length === 0 ? (
          <div className="py-12 text-center text-slate-500 space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">All caught up!</p>
            <p className="text-[11px] text-slate-400">No pending priority tasks for your role.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {tasks.map((task) => (
              <div
                key={task.id}
                className="p-4 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-400 font-semibold">
                      {task.taskCode}
                    </span>
                    {getPriorityBadge(task.priority)}
                    {getStatusBadge(task.status)}
                    <Link
                      href={task.entity.href}
                      className="text-[11px] font-medium text-indigo-600 hover:underline truncate max-w-[200px]"
                    >
                      {task.entity.type}: {task.entity.name}
                    </Link>
                  </div>

                  <Link
                    href={task.href}
                    className="text-xs sm:text-sm font-semibold text-navy-900 group-hover:text-indigo-600 transition-colors block line-clamp-2"
                  >
                    {task.title}
                  </Link>
                </div>

                <div className="flex items-center gap-3 self-start sm:self-center flex-shrink-0 text-xs">
                  <div className={`flex items-center gap-1 font-medium ${
                    task.isOverdue ? 'text-red-600' : 'text-slate-500'
                  }`}>
                    {task.isOverdue ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    <span>{task.dueDate}</span>
                  </div>

                  <Link
                    href={task.href}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                    title="Open Task"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
