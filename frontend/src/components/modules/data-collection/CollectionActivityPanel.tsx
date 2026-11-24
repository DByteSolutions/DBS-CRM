'use client';

import React from 'react';
import Link from 'next/link';
import {
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRightCircle,
  Database,
  Building,
  Info,
  CalendarCheck,
} from 'lucide-react';
import { Prospect, EmployeeCollectionSummary } from '@/types/prospects';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { useRolePreview } from '@/context/RolePreviewContext';
import { getFormattedISTNow } from '@/context/LeadContext';

interface CollectionActivityPanelProps {
  prospects: Prospect[];
  employeeSummaries: EmployeeCollectionSummary[];
  onOpenVerify: (prospect: Prospect) => void;
}

export function CollectionActivityPanel({
  prospects,
  employeeSummaries,
  onOpenVerify,
}: CollectionActivityPanelProps) {
  const { role, mockUser } = useRolePreview();
  const isManager = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER';

  // Filter prospects harvested or assigned to current user
  const myProspects = prospects.filter(
    (p) => p.collectedBy.name === mockUser.name || p.assignedTo.name === mockUser.name
  );
  const myCollectedTodayCount = myProspects.filter((p) => p.isAddedToday).length;
  const myPendingReviewCount = myProspects.filter(
    (p) => p.verificationStatus === 'Collected' || p.verificationStatus === 'Under Review'
  ).length;
  const myVerifiedCount = myProspects.filter((p) => p.verificationStatus === 'Verified').length;
  const myConvertedCount = myProspects.filter((p) => p.verificationStatus === 'Converted to Lead').length;
  const myDuplicateReviewCount = myProspects.filter(
    (p) => p.verificationStatus === 'Potential Duplicate' || Boolean(p.potentialDuplicates?.length)
  ).length;

  return (
    <div className="space-y-5">
      {/* Timezone & Operational Note Banner */}
      <div className="p-4 bg-slate-50 border border-slate-200/90 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 flex-shrink-0">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-navy-900 text-sm">Prospect Research & Intake Monitor</h4>
            <p className="text-slate-500">
              Operational intake staging buffer. All records timestamped in <strong>India Standard Time (IST)</strong>.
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
          <strong>Operational Note:</strong> A lack of prospect collection does not indicate absence from duty or lack of work. Prospect intake volume fluctuates depending on marketing campaign cycles and outbound research assignments.
        </p>
      </div>

      {/* SECTION 1: Personal Employee Activity View */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            <span>My Research Pool ({mockUser.name})</span>
          </h3>
          <span className="text-xs text-slate-500">
            {myCollectedTodayCount} records ingested today
          </span>
        </div>

        {/* Employee Summary Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <Card className="p-3.5 border-l-4 border-l-blue-600">
            <span className="text-[10px] font-bold text-slate-500 uppercase">My Prospects</span>
            <div className="text-xl font-extrabold text-navy-900 mt-1">{myProspects.length}</div>
          </Card>

          <Card className="p-3.5 border-l-4 border-l-indigo-600">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Added Today</span>
            <div className="text-xl font-extrabold text-indigo-600 mt-1">{myCollectedTodayCount}</div>
          </Card>

          <Card className="p-3.5 border-l-4 border-l-amber-500">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Pending Review</span>
            <div className="text-xl font-extrabold text-amber-600 mt-1">{myPendingReviewCount}</div>
          </Card>

          <Card className="p-3.5 border-l-4 border-l-emerald-600">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Verified Ready</span>
            <div className="text-xl font-extrabold text-emerald-600 mt-1">{myVerifiedCount}</div>
          </Card>

          <Card className="p-3.5 border-l-4 border-l-purple-600">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Converted to Leads</span>
            <div className="text-xl font-extrabold text-purple-600 mt-1">{myConvertedCount}</div>
          </Card>
        </div>

        {/* Recent Ingestion Stream for Employee */}
        <div className="bg-white rounded-xl border border-surface-border overflow-hidden">
          <div className="p-3 bg-slate-50/70 border-b border-surface-border text-xs font-bold text-slate-600">
            My Harvested Prospects & Verification Status
          </div>
          <div className="divide-y divide-slate-100">
            {myProspects.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                You have no prospect records assigned or harvested yet. Click &quot;Add Prospect&quot; to begin.
              </div>
            ) : (
              myProspects.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 hover:bg-slate-50/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/data-collection/${p.id}`}
                        className="font-bold text-navy-900 hover:text-indigo-600 transition-colors"
                      >
                        {p.companyName}
                      </Link>
                      <span className="font-mono text-slate-400 text-[11px]">{p.prospectCode}</span>
                      <Badge variant="default" size="sm">{p.verificationStatus}</Badge>
                    </div>

                    <div className="flex items-center gap-3 text-slate-500 text-[11px] flex-wrap">
                      <span>Contact: <strong>{p.contactPerson.name || 'Not identified'}</strong></span>
                      {p.contactPerson.phone && <span>Tel: {p.contactPerson.phone}</span>}
                      <span>Industry: {p.industry}</span>
                      <span>Source: {p.source}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto flex-shrink-0">
                    <span className="text-[10px] text-slate-400 font-mono">{p.collectionDate}</span>
                    <Link
                      href={`/data-collection/${p.id}`}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                    >
                      Inspect
                    </Link>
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
                <span>Team Data Collection Velocity (Manager Overview)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Monitor prospect research volume, verification queue, and lead promotion throughput across reps.
              </p>
            </div>
            <Badge variant="purple" size="sm">Manager Access</Badge>
          </div>

          <div className="bg-white rounded-xl border border-surface-border overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-surface-border text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Sales / Research Staff</th>
                    <th className="py-3 px-4 text-center">Total Ingested</th>
                    <th className="py-3 px-4 text-center">Added Today</th>
                    <th className="py-3 px-4 text-center">Pending Review</th>
                    <th className="py-3 px-4 text-center">Verified Ready</th>
                    <th className="py-3 px-4 text-center">Converted to Leads</th>
                    <th className="py-3 px-4 text-center">Duplicate Review</th>
                    <th className="py-3 px-4 text-right">Latest Collection Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employeeSummaries.map((summary) => (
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
                        {summary.totalCollected}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                          {summary.collectedToday}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {summary.pendingReview > 0 ? (
                          <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            {summary.pendingReview}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          {summary.verifiedCount}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                          {summary.convertedCount}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {summary.correctionsRequired > 0 ? (
                          <span className="font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                            {summary.correctionsRequired}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right text-slate-500 font-mono text-[11px]">
                        {summary.latestActivityTime || 'No recent activity'}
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
