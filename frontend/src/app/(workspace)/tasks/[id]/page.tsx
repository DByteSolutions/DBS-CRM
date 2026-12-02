'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { TaskDetailView } from '@/components/modules/tasks/TaskDetailView';
import { useTasks } from '@/context/TaskContext';
import { Button } from '@/components/ui/Button';
import { fetchTaskById, Task as ApiTask } from '@/lib/tasksApi';
import { Task as UiTask } from '@/types/tasks';

interface TaskDetailPageProps {
  params: { id: string };
}

function mapApiTaskToUiTask(t: ApiTask): UiTask {
  return {
    id: t._id,
    taskCode: t.taskCode,
    title: t.title,
    description: t.description || '',
    category: t.category,
    priority: t.priority,
    status: t.status,
    dueDate: t.dueDate,
    dueTime: t.dueTime,
    startDate: t.startDate,
    assignedEmployeeId: t.assignedTo,
    assignedEmployeeName: t.assignedToName || 'Unassigned',
    createdByEmployeeId: t.createdByEmployeeId,
    createdByEmployeeName: t.createdByEmployeeName || 'System',
    relatedEntity: t.relatedEntity
      ? {
          type: t.relatedEntity.entityType,
          id: t.relatedEntity.entityId || undefined,
          name: t.relatedEntity.label || t.relatedEntity.entityType,
        }
      : undefined,
    reminderPreference: t.reminder?.enabled
      ? t.reminder.minutesBefore === 15
        ? '15_min_before'
        : t.reminder.minutesBefore === 60
        ? '1_hour_before'
        : t.reminder.minutesBefore === 1440
        ? '1_day_before'
        : '15_min_before'
      : 'None',
    comments: [],
    activities: [],
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    completedAt: t.completedAt || undefined,
  };
}

export default function TaskDetailPage({ params }: TaskDetailPageProps) {
  const { getTaskById } = useTasks();
  const contextTask = getTaskById(params.id);
  const [apiTask, setApiTask] = useState<UiTask | null>(contextTask || null);
  const [loading, setLoading] = useState(!contextTask);

  useEffect(() => {
    if (contextTask) {
      setApiTask(contextTask);
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const res = await fetchTaskById(params.id);
        if (!cancelled && res?.task) {
          setApiTask(mapApiTaskToUiTask(res.task));
        }
      } catch (err) {
        console.error('Failed to load task details:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [params.id, contextTask]);

  if (loading) {
    return (
      <PageContainer>
        <div className="py-20 text-center text-sm text-slate-500">Loading task details...</div>
      </PageContainer>
    );
  }

  if (!apiTask) {
    return (
      <PageContainer>
        <div className="max-w-xl mx-auto py-16 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-500">
            <AlertCircle className="w-7 h-7 stroke-2" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-navy-900">Task Deliverable Not Found</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              The task identifier <strong className="font-mono text-slate-700">&apos;{params.id}&apos;</strong> does not match any active task in this CRM session. It may have been reassigned, removed, or has a different code.
            </p>
          </div>

          <div className="pt-2">
            <Link href="/tasks">
              <Button variant="primary" size="md" className="gap-2 font-semibold text-xs shadow-xs">
                <ArrowLeft className="w-4 h-4" />
                <span>Return to All Tasks</span>
              </Button>
            </Link>
          </div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <TaskDetailView task={apiTask} />
    </PageContainer>
  );
}
