'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  PlayCircle,
  AlertCircle,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import { TaskStatus, TASK_STATUSES } from '@/types/tasks';
import { Badge } from '@/components/ui/Badge';

interface TaskStatusControlProps {
  status: TaskStatus;
  taskId: string;
  onStatusChange: (newStatus: TaskStatus) => void;
  size?: 'sm' | 'md';
  disabled?: boolean;
}

export function TaskStatusControl({
  status,
  taskId,
  onStatusChange,
  size = 'md',
  disabled = false,
}: TaskStatusControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  const getStatusBadge = (s: TaskStatus) => {
    switch (s) {
      case 'Completed':
        return <Badge variant="success" size={size === 'sm' ? 'sm' : 'md'}>Completed</Badge>;
      case 'In Progress':
        return <Badge variant="info" size={size === 'sm' ? 'sm' : 'md'}>In Progress</Badge>;
      case 'In Review':
        return <Badge variant="purple" size={size === 'sm' ? 'sm' : 'md'}>In Review</Badge>;
      case 'Cancelled':
        return <Badge variant="default" size={size === 'sm' ? 'sm' : 'md'}>Cancelled</Badge>;
      case 'To Do':
      default:
        return <Badge variant="default" size={size === 'sm' ? 'sm' : 'md'}>To Do</Badge>;
    }
  };

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label={`Change task status. Current: ${status}`}
        className={`group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold transition-all hover:bg-slate-100/80 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
          disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        {getStatusBadge(status)}
        {!disabled && (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform" />
        )}
      </button>

      {isOpen && !disabled && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute z-30 mt-1 min-w-[140px] origin-top-left rounded-xl bg-white p-1.5 shadow-lg border border-slate-200 focus:outline-none animate-in fade-in-50 zoom-in-95 duration-100"
        >
          <div className="text-[10px] font-semibold text-slate-400 uppercase px-2 py-1 tracking-wider">
            Update Status
          </div>
          {TASK_STATUSES.map((option) => (
            <button
              key={option}
              type="button"
              role="menuitem"
              onClick={() => {
                onStatusChange(option);
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors text-left ${
                status === option
                  ? 'bg-indigo-50 text-indigo-700 font-bold'
                  : 'text-slate-700 hover:bg-slate-50 hover:text-navy-900 font-medium'
              }`}
            >
              <span>{option}</span>
              {status === option && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
