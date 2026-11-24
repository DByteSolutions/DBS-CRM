'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckSquare, AlertCircle } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { TaskDetailView } from '@/components/modules/tasks/TaskDetailView';
import { useTasks } from '@/context/TaskContext';
import { Button } from '@/components/ui/Button';

interface TaskDetailPageProps {
  params: { id: string };
}

export default function TaskDetailPage({ params }: TaskDetailPageProps) {
  const { getTaskById } = useTasks();
  const task = getTaskById(params.id);

  if (!task) {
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
      <TaskDetailView task={task} />
    </PageContainer>
  );
}
