'use client';

import React from 'react';
import {
  CalendarCheck,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Users,
  MessageSquarePlus,
  Info,
  Building,
  Phone,
  Eye,
} from 'lucide-react';
import Link from 'next/link';
import { Lead, DailyEmployeeSummary } from '@/types/leads';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { useRolePreview } from '@/context/RolePreviewContext';
import { getFormattedISTNow } from '@/context/LeadContext';

interface DailyUpdatesPanelProps {
  leads: Lead[];
  dailySummaries: DailyEmployeeSummary[];
  onOpenDailyUpdate: (lead: Lead) => void;
}

export function DailyUpdatesPanel({
  leads,
  dailySummaries,
  onOpenDailyUpdate,
}: DailyUpdatesPanelProps) {
  const { role, mockUser } = useRolePreview();
  const isManager = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER';

  // Filter leads assigned to current user
  const myLeads = leads.filter(
    (l) => l.assignedTo.name === mockUser.name || l.assignedTo.email === mockUser.email
  );
  const myUpdatedTodayCount = myLeads.filter((l) => l.hasUpdatedToday).length;
  const myPendingTodayCount = myLeads.length - myUpdatedTodayCount;
  const myFollowUpsDueToday = myLeads.filter((l) => l.nextFollowUpStatus === 'Due Today').length;

  return (
    <div className="space-y-5">
      {/* Timezone & Operational Clarification Banner */}
      <div className="p-4 bg-slate-50 border border-slate-200/90 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 flex-shrink-0">
            <CalendarCheck className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-navy-900 text-sm">Daily Team Updates Tracker</h4>
            <p className="text-slate-500">
              Operational log of sales touchpoints, calls, and follow-ups. All records timestamped in <strong>India Standard Time (IST)</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-mono text-[11px]">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Current IST: {getFormattedISTNow()}</span>
        </div>
      </div>

      {/* Disclaimers Box */}
      <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-lg flex items-start gap-2 text-xs text-blue-900">
        <Info className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
        <p>
          <strong>Operational Note:</strong> "No lead activity recorded today" indicates that no client call or update was logged for assigned prospects yet today. It does not infer attendance status, work hours, or misconduct.
        </p>
      </div>

      {/* SECTION 1: Personal Employee Activity View */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            <span>My Daily Lead Activity ({mockUser.name})</span>
          </h3>
          <span className="text-xs text-slate-500">
            {myUpdatedTodayCount} of {myLeads.length} leads updated today
          </span>
        </div>

        {/* Employee Summary Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="p-3.5 border-l-4 border-l-blue-600">
            <span className="text-[11px] font-bold text-slate-500 uppercase">My Assigned Leads</span>
            <div className="text-xl font-extrabold text-navy-900 mt-1">{myLeads.length}</div>
          </Card>

          <Card className="p-3.5 border-l-4 border-l-emerald-600">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Updated Today</span>
            <div className="text-xl font-extrabold text-emerald-600 mt-1">{myUpdatedTodayCount}</div>
          </Card>

          <Card className="p-3.5 border-l-4 border-l-amber-500">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Pending Update Today</span>
            <div className="text-xl font-extrabold text-amber-600 mt-1">{myPendingTodayCount}</div>
          </Card>

          <Card className="p-3.5 border-l-4 border-l-purple-600">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Follow-ups Due Today</span>
            <div className="text-xl font-extrabold text-purple-600 mt-1">{myFollowUpsDueToday}</div>
          </Card>
        </div>

        {/* Table of My Assigned Leads with Quick Update Action */}
        <div className="bg-white rounded-xl border border-surface-border overflow-hidden">
          <div className="p-3 bg-slate-50/70 border-b border-surface-border text-xs font-bold text-slate-600">
            My Assigned Prospects & Daily Touchpoints
          </div>
          <div className="divide-y divide-slate-100">
            {myLeads.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                You have no leads assigned currently. Contact your Sales Manager or add a new lead.
              </div>
            ) : (
              myLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="p-3.5 hover:bg-slate-50/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="font-bold text-navy-900 hover:text-indigo-600 transition-colors"
                      >
                        {lead.companyName}
                      </Link>
                      <span className="font-mono text-slate-400 text-[11px]">{lead.leadCode}</span>
                      <Badge variant="default" size="sm">{lead.status}</Badge>
                    </div>

                    <div className="flex items-center gap-3 text-slate-500 text-[11px] flex-wrap">
                      <span>Contact: <strong>{lead.contactPerson.name}</strong></span>
                      {lead.contactPerson.phone && <span>Tel: {lead.contactPerson.phone}</span>}
                      <span>Service: {lead.serviceRequirement}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-auto flex-shrink-0">
                    <div className="text-right">
                      <div className="flex items-center gap-1.5 justify-end">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            lead.hasUpdatedToday ? 'bg-emerald-500' : 'bg-amber-400'
                          }`}
                        />
                        <span className="font-bold text-slate-800 text-xs">
                          {lead.hasUpdatedToday ? 'Update Logged' : 'Needs Daily Update'}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        Last activity: {lead.lastActivityAt || lead.createdAt}
                      </span>
                    </div>

                    <Button
                      variant={lead.hasUpdatedToday ? 'outline' : 'primary'}
                      size="sm"
                      onClick={() => onOpenDailyUpdate(lead)}
                      className="text-xs font-semibold gap-1.5 h-8"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5" />
                      <span>{lead.hasUpdatedToday ? '+ Log Again' : 'Add Update'}</span>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: Manager & Super Admin Team Breakdown Table */}
      {isManager && (
        <div className="space-y-3 pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-600" />
                <span>Sales Team Daily Activity Monitor (Management View)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Track assigned lead volumes, today's call completion, and pending team follow-ups.
              </p>
            </div>
            <Badge variant="purple" size="sm">Manager Access</Badge>
          </div>

          <div className="bg-white rounded-xl border border-surface-border overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-surface-border text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Sales Representative</th>
                    <th className="py-3 px-4 text-center">Total Assigned</th>
                    <th className="py-3 px-4 text-center">Updated Today</th>
                    <th className="py-3 px-4 text-center">No Activity Today</th>
                    <th className="py-3 px-4 text-center">Pending Follow-ups</th>
                    <th className="py-3 px-4 text-center">Overdue</th>
                    <th className="py-3 px-4 text-right">Latest Recorded Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailySummaries.map((summary) => (
                    <tr key={summary.employee.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={summary.employee.name} size="sm" />
                          <div>
                            <div className="font-bold text-navy-900 text-xs">
                              {summary.employee.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {summary.employee.role}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center font-bold text-navy-900">
                        {summary.totalAssigned}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-600 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{summary.updatedToday}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {summary.notUpdatedToday > 0 ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200">
                            <Clock className="w-3 h-3" />
                            <span>{summary.notUpdatedToday}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">0</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                        {summary.pendingFollowUps}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {summary.overdueFollowUps > 0 ? (
                          <span className="inline-flex items-center gap-1 font-bold text-red-600 px-2 py-0.5 rounded-full bg-red-50 border border-red-200">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{summary.overdueFollowUps}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">0</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right text-slate-500 font-mono text-[11px]">
                        {summary.latestActivityTime || 'No activity today'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
