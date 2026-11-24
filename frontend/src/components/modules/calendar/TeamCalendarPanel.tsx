'use client';

import React, { useState, useMemo } from 'react';
import {
  Users,
  Calendar,
  Clock,
  Video,
  CheckCircle2,
  Filter,
  UserCheck,
  Building2,
  Plus,
} from 'lucide-react';
import { UnifiedCalendarItem } from '@/types/calendar';
import { Employee, Team } from '@/types/team';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatDisplayDate } from '@/lib/taskSelectors';
import { CANONICAL_TODAY_STR } from '@/lib/calendarSelectors';

interface TeamCalendarPanelProps {
  items: UnifiedCalendarItem[];
  employees: Employee[];
  teams: Team[];
  onSelectEmployee: (empId: string) => void;
  onOpenScheduleForEmployee: (empId: string) => void;
  onItemClick: (item: UnifiedCalendarItem) => void;
}

export function TeamCalendarPanel({
  items,
  employees,
  teams,
  onSelectEmployee,
  onOpenScheduleForEmployee,
  onItemClick,
}: TeamCalendarPanelProps) {
  const [selectedTeamId, setSelectedTeamId] = useState<string>('All');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('All');

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (selectedDepartment !== 'All' && emp.department !== selectedDepartment) return false;
      if (selectedTeamId !== 'All' && !emp.teamIds.includes(selectedTeamId)) return false;
      return true;
    });
  }, [employees, selectedDepartment, selectedTeamId]);

  // Aggregate schedule statistics per employee
  const employeeScheduleSummary = useMemo(() => {
    const todayStr = CANONICAL_TODAY_STR;

    return filteredEmployees.map((emp) => {
      const empItems = items.filter(
        (it) =>
          it.organizerOrAssigneeId === emp.id ||
          it.participants.includes(emp.fullName)
      );

      const todayCount = empItems.filter(
        (it) => it.date === todayStr && it.status !== 'Cancelled'
      ).length;

      const upcomingCount = empItems.filter(
        (it) => it.date >= todayStr && it.status === 'Scheduled'
      ).length;

      const overdueCount = empItems.filter(
        (it) => it.date < todayStr && it.status !== 'Completed' && it.status !== 'Cancelled'
      ).length;

      return {
        employee: emp,
        empItems,
        todayCount,
        upcomingCount,
        overdueCount,
      };
    });
  }, [filteredEmployees, items]);

  return (
    <div className="space-y-4">
      {/* Filters and Notice Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Team Schedule & Roster Overview</span>
            </h3>
            <p className="text-xs text-slate-500">
              Review team meetings, scheduled client discussions, and deliverable commitments across squads.
            </p>
          </div>

          {/* Department & Squad Selectors */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Departments</option>
              <option value="Sales & Business Development">Sales & BD</option>
              <option value="Engineering & Technology">Engineering</option>
              <option value="Operations & Delivery">Operations</option>
              <option value="Design & Creative">Design</option>
              <option value="Human Resources">Human Resources</option>
            </select>

            <select
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Squads</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Roster Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {employeeScheduleSummary.map(({ employee, empItems, todayCount, upcomingCount, overdueCount }) => (
          <div
            key={employee.id}
            className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-2.5">
              {/* Header: Name, Designation & Action */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                    {employee.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div>
                    <h4 className="font-bold text-xs sm:text-sm text-navy-900 leading-tight">
                      {employee.fullName}
                    </h4>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {employee.designation}
                    </span>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenScheduleForEmployee(employee.id)}
                  className="text-[10px] px-2 py-0.5 h-auto text-indigo-700 hover:bg-indigo-50 font-semibold"
                >
                  + Schedule
                </Button>
              </div>

              {/* Counters Row */}
              <div className="grid grid-cols-3 gap-1.5 p-2 bg-slate-50 rounded-lg border border-slate-100 text-center text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">Today</span>
                  <span className={`font-bold ${todayCount > 0 ? 'text-indigo-600' : 'text-slate-600'}`}>
                    {todayCount}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">Upcoming</span>
                  <span className="font-bold text-slate-700">{upcomingCount}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">Overdue</span>
                  <span className={`font-bold ${overdueCount > 0 ? 'text-red-600' : 'text-slate-400'}`}>
                    {overdueCount}
                  </span>
                </div>
              </div>

              {/* Next Events Preview */}
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Upcoming Commitments
                </span>
                {empItems.slice(0, 2).map((evt) => (
                  <div
                    key={evt.id}
                    onClick={() => onItemClick(evt)}
                    className="p-1.5 rounded-lg bg-white border border-slate-200/70 hover:border-indigo-300 text-[11px] cursor-pointer transition-colors space-y-0.5"
                  >
                    <div className="flex items-center justify-between font-bold text-slate-800">
                      <span className="truncate">{evt.title}</span>
                      <span className="text-[10px] text-indigo-600 font-mono shrink-0 ml-1">
                        {evt.startTime || 'All Day'}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 block">
                      {formatDisplayDate(evt.date)} • {evt.type}
                    </span>
                  </div>
                ))}
                {empItems.length === 0 && (
                  <p className="text-[11px] text-slate-400 italic py-1">
                    No scheduled commitments
                  </p>
                )}
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onSelectEmployee(employee.id)}
              className="w-full text-xs font-semibold py-1 h-auto hover:bg-indigo-50 text-indigo-700 border-indigo-200"
            >
              Filter Calendar by {employee.fullName.split(' ')[0]}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
