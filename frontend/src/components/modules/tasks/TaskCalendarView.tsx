'use client';

import React, { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, User } from 'lucide-react';
import { Task } from '@/lib/tasksApi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

interface TaskCalendarViewProps {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
}

export function TaskCalendarView({ tasks, onTaskClick }: TaskCalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }
    return days;
  };

  const getTasksForDate = (date: Date) => {
    return tasks.filter(task => {
      const taskDate = new Date(task.dueDate);
      return taskDate.toDateString() === date.toDateString();
    });
  };

  const navigatePeriod = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate);
    const delta = direction === 'prev' ? -1 : 1;
    if (viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() + delta);
    } else if (viewMode === 'week') {
      newDate.setDate(newDate.getDate() + delta * 7);
    } else {
      newDate.setDate(newDate.getDate() + delta);
    }
    setCurrentDate(newDate);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const getWeekDays = (date: Date) => {
    const start = new Date(date);
    start.setDate(date.getDate() - date.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  };

  const days = getDaysInMonth(currentDate);
  const weekDays = getWeekDays(currentDate);
  const periodTitle =
    viewMode === 'month'
      ? currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : viewMode === 'week'
      ? `${weekDays[0].toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${weekDays[6].toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
      : currentDate.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CalendarIcon className="w-5 h-5" />
            Task Calendar
          </CardTitle>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigatePeriod('prev')}
              className="p-2 hover:bg-slate-100 rounded-lg cursor-pointer"
              title="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={goToToday}
              className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
            >
              Today
            </button>
            <button
              onClick={() => navigatePeriod('next')}
              className="p-2 hover:bg-slate-100 rounded-lg cursor-pointer"
              title="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="text-lg font-semibold text-slate-800">{periodTitle}</div>
      </CardHeader>
      <CardContent>
        {/* View Mode Selector */}
        <div className="flex gap-2 mb-4">
          {(['month', 'week', 'day'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`px-3 py-1 text-sm rounded-lg capitalize ${
                viewMode === mode
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Calendar Grid */}
        {viewMode === 'month' && (
          <div className="grid grid-cols-7 gap-1">
            {/* Day headers */}
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="text-center text-xs font-medium text-slate-500 py-2">
                {day}
              </div>
            ))}
            {/* Calendar days */}
            {days.map((day, index) => (
              <div
                key={index}
                className={`min-h-[80px] p-1 border border-slate-200 rounded-lg ${
                  day ? 'bg-white' : 'bg-slate-50'
                } ${day && day.toDateString() === new Date().toDateString() ? 'bg-blue-50 border-blue-300' : ''}`}
              >
                {day && (
                  <>
                    <div className="text-xs font-medium text-slate-700 mb-1">
                      {day.getDate()}
                    </div>
                    <div className="space-y-1">
                      {getTasksForDate(day).slice(0, 2).map((task) => (
                        <button
                          key={task._id}
                          onClick={() => onTaskClick(task)}
                          className="w-full text-left text-xs px-1 py-0.5 rounded bg-blue-100 text-blue-700 hover:bg-blue-200 truncate"
                        >
                          {task.title}
                        </button>
                      ))}
                      {getTasksForDate(day).length > 2 && (
                        <div className="text-xs text-slate-500">
                          +{getTasksForDate(day).length - 2} more
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        {viewMode === 'week' && (
          <div className="grid grid-cols-7 gap-2">
            {weekDays.map((day) => {
              const dayTasks = getTasksForDate(day);
              const isToday = day.toDateString() === new Date().toDateString();
              return (
                <div
                  key={day.toISOString()}
                  className={`min-h-[220px] p-2 border rounded-lg ${
                    isToday ? 'bg-blue-50/70 border-blue-300' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-700 mb-2 flex items-center justify-between">
                    <span>{day.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                    <span className={`px-1.5 py-0.5 rounded ${isToday ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>
                      {day.getDate()}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {dayTasks.length === 0 ? (
                      <div className="text-[11px] text-slate-400 italic">No tasks</div>
                    ) : (
                      dayTasks.map((task) => (
                        <button
                          key={task._id}
                          onClick={() => onTaskClick(task)}
                          className="w-full text-left text-xs p-1.5 rounded bg-blue-50 border border-blue-200 text-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
                        >
                          <div className="font-medium truncate">{task.title}</div>
                          {task.dueTime && (
                            <div className="text-[10px] text-blue-600 flex items-center gap-1 mt-0.5">
                              <Clock className="w-2.5 h-2.5" />
                              {task.dueTime}
                            </div>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {viewMode === 'day' && (
          <div className="space-y-2">
            {getTasksForDate(currentDate).length === 0 ? (
              <div className="text-center text-slate-500 py-10 border border-dashed border-slate-200 rounded-xl">
                No tasks scheduled for {currentDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.
              </div>
            ) : (
              getTasksForDate(currentDate).map((task) => (
                <button
                  key={task._id}
                  onClick={() => onTaskClick(task)}
                  className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">{task.title}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-3 mt-1">
                      <span>{task.taskCode}</span>
                      <span>• {task.taskType}</span>
                      {task.assignedToName && (
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {task.assignedToName}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-blue-100 text-blue-700">
                      {task.status}
                    </span>
                    {task.dueTime && (
                      <div className="text-xs text-slate-500 mt-1 flex items-center justify-end gap-1">
                        <Clock className="w-3 h-3" />
                        {task.dueTime}
                      </div>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
