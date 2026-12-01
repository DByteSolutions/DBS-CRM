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

  const navigateMonth = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate);
    if (direction === 'prev') {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setMonth(newDate.getMonth() + 1);
    }
    setCurrentDate(newDate);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const days = getDaysInMonth(currentDate);
  const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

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
              onClick={() => navigateMonth('prev')}
              className="p-2 hover:bg-slate-100 rounded-lg"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={goToToday}
              className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Today
            </button>
            <button
              onClick={() => navigateMonth('next')}
              className="p-2 hover:bg-slate-100 rounded-lg"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="text-lg font-semibold text-slate-800">{monthName}</div>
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
          <div className="text-center text-slate-500 py-8">
            Week view coming soon...
          </div>
        )}

        {viewMode === 'day' && (
          <div className="text-center text-slate-500 py-8">
            Day view coming soon...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
