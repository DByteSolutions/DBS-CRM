'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Users,
  CheckSquare,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Filter,
  UserCheck,
  Building2,
  ExternalLink,
  Info,
} from 'lucide-react';
import { Task } from '@/types/tasks';
import { Employee, Team } from '@/types/team';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { isTaskOverdue, isTaskDueToday } from '@/lib/taskSelectors';

interface TeamTasksPanelProps {
  tasks: Task[];
  employees: Employee[];
  teams: Team[];
  onSelectEmployeeFilter: (employeeId: string) => void;
  onOpenCreateTaskForEmployee: (employeeId: string) => void;
}

export function TeamTasksPanel({
  tasks,
  employees,
  teams,
  onSelectEmployeeFilter,
  onOpenCreateTaskForEmployee,
}: TeamTasksPanelProps) {
  const [selectedDepartment, setSelectedDepartment] = useState<string>('All');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('All');

  // Filter employees
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (selectedDepartment !== 'All' && emp.department !== selectedDepartment) return false;
      if (selectedTeamId !== 'All' && !emp.teamIds.includes(selectedTeamId)) return false;
      return true;
    });
  }, [employees, selectedDepartment, selectedTeamId]);

  // Aggregate stats per employee
  const employeeWorkload = useMemo(() => {
    return filteredEmployees.map((emp) => {
      const empTasks = tasks.filter((t) => t.assignedEmployeeId === emp.id);
      const total = empTasks.length;
      const completed = empTasks.filter((t) => t.status === 'Completed').length;
      const inProgress = empTasks.filter((t) => t.status === 'In Progress').length;
      const pending = empTasks.filter(
        (t) => t.status === 'To Do' || t.status === 'In Progress' || t.status === 'In Review'
      ).length;
      const dueToday = empTasks.filter((t) => isTaskDueToday(t)).length;
      const overdue = empTasks.filter((t) => isTaskOverdue(t)).length;

      return {
        employee: emp,
        total,
        completed,
        inProgress,
        pending,
        dueToday,
        overdue,
      };
    });
  }, [filteredEmployees, tasks]);

  return (
    <div className="space-y-4">
      {/* Filter and Overview Header */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Team Workload & Assignment Distribution</span>
            </h3>
            <p className="text-xs text-slate-500">
              Monitor team task completion, pending queues, and overdue deliverables across operational departments.
            </p>
          </div>

          {/* Department & Team Squad Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={selectedDepartment}
              onChange={(e) => {
                setSelectedDepartment(e.target.value);
                setSelectedTeamId('All');
              }}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Departments</option>
              <option value="Management">Management</option>
              <option value="Sales & Business Development">Sales & BD</option>
              <option value="Engineering & Technology">Engineering</option>
              <option value="Operations & Delivery">Operations</option>
              <option value="Design & Creative">Design</option>
              <option value="Human Resources">HR</option>
            </select>

            <select
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Squads</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Conduct & Privacy Notice */}
        <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-500">
          <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span>
            Task metrics reflect operational CRM workflow deliverables, not attendance, compensation, or disciplinary records.
          </span>
        </div>
      </div>

      {/* Employee Workload Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th scope="col" className="py-3 px-4">Employee</th>
                <th scope="col" className="py-3 px-3">Department</th>
                <th scope="col" className="py-3 px-3 text-center">Assigned</th>
                <th scope="col" className="py-3 px-3 text-center">Pending</th>
                <th scope="col" className="py-3 px-3 text-center">Due Today</th>
                <th scope="col" className="py-3 px-3 text-center">Overdue</th>
                <th scope="col" className="py-3 px-3 text-center">Completed</th>
                <th scope="col" className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employeeWorkload.map(({ employee, total, pending, dueToday, overdue, completed }) => (
                <tr key={employee.id} className="hover:bg-slate-50/70 transition-colors">
                  {/* Name & Avatar */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                        {employee.fullName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)}
                      </div>
                      <div>
                        <Link
                          href={`/team/${employee.id}`}
                          className="font-semibold text-navy-900 hover:text-indigo-600 transition-colors block text-xs"
                        >
                          {employee.fullName}
                        </Link>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {employee.employeeCode} • {employee.designation}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Department */}
                  <td className="py-3 px-3">
                    <span className="text-slate-700 font-medium block truncate max-w-[130px]">
                      {employee.department}
                    </span>
                  </td>

                  {/* Assigned Total */}
                  <td className="py-3 px-3 text-center font-bold text-slate-800">
                    {total}
                  </td>

                  {/* Pending */}
                  <td className="py-3 px-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full font-bold text-xs ${
                      pending > 0 ? 'bg-blue-50 text-blue-700' : 'text-slate-400'
                    }`}>
                      {pending}
                    </span>
                  </td>

                  {/* Due Today */}
                  <td className="py-3 px-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full font-bold text-xs ${
                      dueToday > 0 ? 'bg-amber-50 text-amber-700 font-bold' : 'text-slate-400'
                    }`}>
                      {dueToday}
                    </span>
                  </td>

                  {/* Overdue */}
                  <td className="py-3 px-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full font-bold text-xs ${
                      overdue > 0 ? 'bg-red-50 text-red-700 font-bold' : 'text-slate-400'
                    }`}>
                      {overdue}
                    </span>
                  </td>

                  {/* Completed */}
                  <td className="py-3 px-3 text-center">
                    <span className="text-emerald-600 font-semibold text-xs">
                      {completed}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onSelectEmployeeFilter(employee.id)}
                        className="text-[11px] py-1 px-2.5 h-auto text-indigo-700 hover:bg-indigo-50"
                      >
                        View Tasks
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onOpenCreateTaskForEmployee(employee.id)}
                        className="text-[11px] py-1 px-2.5 h-auto"
                      >
                        + Assign
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
