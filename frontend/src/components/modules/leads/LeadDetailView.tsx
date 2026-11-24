'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Building,
  User,
  Phone,
  Mail,
  IndianRupee,
  Briefcase,
  Calendar,
  Clock,
  MessageSquarePlus,
  Edit,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  History,
  FileText,
  Share2,
  CalendarCheck,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import { Lead, LeadStatus, LeadPriority, ContactActivityType } from '@/types/leads';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { formatINR } from '@/lib/currency';
import { DailyUpdateModal } from './DailyUpdateModal';
import { LeadFormModal } from './LeadFormModal';
import { LeadAssignmentModal } from './LeadAssignmentModal';
import { useLeads } from '@/context/LeadContext';
import { useRolePreview } from '@/context/RolePreviewContext';

interface LeadDetailViewProps {
  lead: Lead;
}

export function LeadDetailView({ lead }: LeadDetailViewProps) {
  const { addDailyUpdate, updateLead, reassignLead, completeFollowUp } = useLeads();
  const { role } = useRolePreview();

  const [activeTab, setActiveTab] = useState<'updates' | 'followups' | 'timeline' | 'deal'>('updates');
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);

  const canReassign = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER';

  // Activity Icon Resolver
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'Phone Call': return <Phone className="w-3.5 h-3.5 text-blue-600" />;
      case 'WhatsApp': return <MessageSquarePlus className="w-3.5 h-3.5 text-emerald-600" />;
      case 'Email': return <Mail className="w-3.5 h-3.5 text-purple-600" />;
      case 'Meeting': return <Briefcase className="w-3.5 h-3.5 text-indigo-600" />;
      case 'Lead Created': return <User className="w-3.5 h-3.5 text-slate-600" />;
      case 'Lead Reassigned': return <UserCheck className="w-3.5 h-3.5 text-amber-600" />;
      default: return <FileText className="w-3.5 h-3.5 text-slate-600" />;
    }
  };

  return (
    <div className="space-y-5">
      {/* Back Link & Breadcrumb Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            href="/leads"
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-navy-900 hover:bg-slate-50 transition-colors shadow-xs"
            title="Back to All Leads"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {lead.leadCode}
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-navy-900 tracking-tight">
                {lead.companyName}
              </h1>
              <Badge variant="purple" size="sm">{lead.status}</Badge>
            </div>
            <p className="text-xs text-slate-500">
              Primary Contact: <strong className="text-slate-800 font-semibold">{lead.contactPerson.name}</strong>
              {lead.contactPerson.designation && ` (${lead.contactPerson.designation})`} • Source: {lead.source}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsUpdateModalOpen(true)}
            className="gap-1.5 font-bold text-xs shadow-xs"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>+ Add Daily Update</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsEditModalOpen(true)}
            className="gap-1.5 text-xs font-semibold"
          >
            <Edit className="w-3.5 h-3.5 text-slate-500" />
            <span>Edit</span>
          </Button>

          {canReassign && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReassignModalOpen(true)}
              className="gap-1.5 text-xs font-semibold text-slate-700 hover:text-indigo-600"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Reassign</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main Grid: Left Column Overview vs Right Column Workspace Tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* LEFT COLUMN: Lead Overview & Quick Contact Card */}
        <div className="space-y-4">
          <Card className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Prospect Profile
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                Priority: {lead.priority}
              </span>
            </div>

            {/* Contact Details */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2.5 text-slate-700">
                <User className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span className="font-semibold text-navy-900">{lead.contactPerson.name}</span>
                {lead.contactPerson.designation && (
                  <span className="text-slate-400">({lead.contactPerson.designation})</span>
                )}
              </div>

              {lead.contactPerson.phone && (
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <a
                    href={`tel:${lead.contactPerson.phone}`}
                    className="font-medium text-indigo-600 hover:underline"
                  >
                    {lead.contactPerson.phone}
                  </a>
                </div>
              )}

              {lead.contactPerson.email && (
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <a
                    href={`mailto:${lead.contactPerson.email}`}
                    className="font-medium text-indigo-600 hover:underline truncate"
                  >
                    {lead.contactPerson.email}
                  </a>
                </div>
              )}

              <div className="flex items-center gap-2.5 text-slate-700">
                <Building className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span>{lead.companyName}</span>
              </div>
            </div>

            {/* Requirement & Budget (INR) */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Requirement & Budget
              </span>
              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 space-y-1">
                <span className="text-xs font-bold text-navy-900 block">{lead.serviceRequirement}</span>
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-indigo-700">
                  <span>Estimated Budget:</span>
                  <span>{lead.estimatedBudgetRupees ? formatINR(lead.estimatedBudgetRupees) : 'To be estimated'}</span>
                </div>
              </div>
            </div>

            {/* Assignment & Timestamps */}
            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Representative & Timeline
              </span>
              <div className="flex items-center gap-2">
                <Avatar name={lead.assignedTo.name} size="sm" />
                <div>
                  <span className="font-bold text-navy-900 block">{lead.assignedTo.name}</span>
                  <span className="text-[10px] text-slate-400">{lead.assignedTo.role}</span>
                </div>
              </div>

              <div className="space-y-1 pt-1 text-slate-500 text-[11px]">
                <div className="flex justify-between">
                  <span>Created:</span>
                  <span className="font-medium text-slate-700">{lead.createdAt}</span>
                </div>
                <div className="flex justify-between">
                  <span>Last Activity:</span>
                  <span className="font-medium text-slate-700">{lead.lastActivityAt || lead.createdAt}</span>
                </div>
              </div>
            </div>

            {/* Scheduled Next Follow-up */}
            <div className="pt-3 border-t border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                Next Follow-up
              </span>
              {lead.nextFollowUpDate ? (
                <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <div>
                      <span className="font-bold text-amber-900 block">{lead.nextFollowUpDate}</span>
                      <span className="text-[10px] text-amber-700 font-semibold">{lead.nextFollowUpStatus}</span>
                    </div>
                  </div>
                  <Link
                    href="/calendar"
                    className="text-[11px] font-bold text-indigo-700 hover:underline"
                  >
                    Calendar →
                  </Link>
                </div>
              ) : (
                <p className="text-xs text-slate-400">No scheduled touchpoint pending.</p>
              )}
            </div>

            {/* Deal Readiness Planning (Step 2.5) */}
            {lead.dealTitle && (
              <div className="pt-3 border-t border-slate-100 space-y-1.5">
                <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Linked Pipeline Opportunity</span>
                </span>
                <div className="p-3 bg-purple-50/70 rounded-xl border border-purple-100 text-xs space-y-1">
                  <div className="font-bold text-navy-900">{lead.dealTitle}</div>
                  <div className="flex items-center justify-between text-[11px] text-purple-800">
                    <span>Stage: Negotiation</span>
                    <Link
                      href={`/deals/${lead.dealId || 'sample-deal'}`}
                      className="font-bold underline hover:text-purple-900"
                    >
                      View Deal Record →
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT COLUMN: Tabbed Workspace */}
        <div className="lg:col-span-2 space-y-4">
          {/* Tab Navigation */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('updates')}
              className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'updates'
                  ? 'bg-white text-navy-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-indigo-600" />
              <span>Daily Updates ({lead.activities.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('followups')}
              className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'followups'
                  ? 'bg-white text-navy-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Follow-ups ({lead.followUps.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('timeline')}
              className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'timeline'
                  ? 'bg-white text-navy-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <History className="w-3.5 h-3.5 text-slate-600" />
              <span>Activity Timeline</span>
            </button>
          </div>

          {/* TAB 1: Daily Updates Stream (Chronological) */}
          {activeTab === 'updates' && (
            <Card className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-navy-900">Chronological Daily Updates</h3>
                  <p className="text-xs text-slate-500">
                    Complete immutable log of call notes, WhatsApp messages, emails, and meetings.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsUpdateModalOpen(true)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Add Update</span>
                </Button>
              </div>

              {lead.activities.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No updates recorded for this lead yet. Click &quot;Add Update&quot; to log your first call or note.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {lead.activities.map((act) => (
                    <div
                      key={act.id}
                      className="p-3.5 bg-slate-50/70 border border-slate-200/80 rounded-xl space-y-2 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                            {getActivityIcon(act.activityType)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-navy-900 text-xs">{act.activityType}</span>
                              {act.outcome && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  {act.outcome}
                                </span>
                              )}
                              {act.newStatus && (
                                <span className="text-[10px] font-medium text-slate-500">
                                  → Status: <strong>{act.newStatus}</strong>
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">
                              Logged by <strong>{act.author.name}</strong> ({act.author.role})
                            </span>
                          </div>
                        </div>

                        <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                          {act.timestamp}
                        </span>
                      </div>

                      {act.detailedNotes && (
                        <p className="text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-slate-100 leading-relaxed">
                          {act.detailedNotes}
                        </p>
                      )}

                      {act.scheduledFollowUpDate && (
                        <div className="flex items-center gap-1.5 text-[11px] text-amber-700 font-semibold pt-0.5">
                          <Calendar className="w-3 h-3" />
                          <span>Scheduled follow-up for: {act.scheduledFollowUpDate}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* TAB 2: Scheduled Follow-ups */}
          {activeTab === 'followups' && (
            <Card className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-navy-900">Follow-up Action Items</h3>
                  <p className="text-xs text-slate-500">
                    Track upcoming touchpoints, overdue items, and completed history for this prospect.
                  </p>
                </div>
              </div>

              {lead.followUps.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No follow-ups recorded yet. Log a daily update to schedule a new touchpoint.
                </div>
              ) : (
                <div className="space-y-3">
                  {lead.followUps.map((fu) => (
                    <div
                      key={fu.id}
                      className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 text-xs transition-colors ${
                        fu.status === 'Completed'
                          ? 'bg-slate-50/60 border-slate-200 opacity-70'
                          : fu.status === 'Overdue'
                          ? 'bg-red-50/60 border-red-200'
                          : fu.status === 'Due Today'
                          ? 'bg-amber-50/60 border-amber-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-navy-900 text-xs sm:text-sm">{fu.title}</span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                              fu.status === 'Completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : fu.status === 'Overdue'
                                ? 'bg-red-100 text-red-800'
                                : fu.status === 'Due Today'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {fu.status}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-slate-500 text-[11px]">
                          <span className="flex items-center gap-1 font-semibold text-slate-700">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {fu.dueDate} {fu.time && `at ${fu.time}`}
                          </span>
                          <span>Assigned: <strong>{fu.assignedTo.name}</strong></span>
                        </div>

                        {fu.notes && (
                          <p className="text-slate-600 pt-0.5 leading-normal">{fu.notes}</p>
                        )}

                        {fu.completedAt && (
                          <span className="text-[10px] text-emerald-700 font-semibold block pt-0.5">
                            ✓ Completed on {fu.completedAt}
                          </span>
                        )}
                      </div>

                      {fu.status !== 'Completed' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => completeFollowUp(lead.id, fu.id)}
                          className="text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300 gap-1 h-8 flex-shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Mark Done</span>
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* TAB 3: Activity Timeline Stream */}
          {activeTab === 'timeline' && (
            <Card className="p-4 sm:p-5 space-y-4">
              <div className="space-y-0.5 pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold text-navy-900">Lead Audit History & Milestone Events</h3>
                <p className="text-xs text-slate-500">
                  Full lifecycle timeline recording creation, stage progressions, and ownership transitions.
                </p>
              </div>

              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {lead.activities.map((act) => (
                  <div key={act.id} className="relative space-y-1">
                    <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-white border-2 border-indigo-600 flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-navy-900">{act.summary}</span>
                      <span className="text-[10px] font-mono text-slate-400">{act.timestamp}</span>
                    </div>

                    <p className="text-xs text-slate-600">{act.detailedNotes}</p>
                    <span className="text-[11px] text-slate-400">
                      Attributed to: <strong>{act.author.name}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Modals */}
      <DailyUpdateModal
        isOpen={isUpdateModalOpen}
        onClose={() => setIsUpdateModalOpen(false)}
        lead={lead}
        onSave={(leadId, data) => addDailyUpdate(leadId, data)}
      />

      <LeadFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        leadToEdit={lead}
        onSave={(data) => updateLead(lead.id, data)}
      />

      <LeadAssignmentModal
        isOpen={isReassignModalOpen}
        onClose={() => setIsReassignModalOpen(false)}
        lead={lead}
        onReassign={(leadId, newEmpId) => reassignLead(leadId, newEmpId)}
      />
    </div>
  );
}
