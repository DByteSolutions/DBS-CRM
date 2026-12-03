'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Eye,
  MessageSquarePlus,
  UserCheck,
  Edit,
  Phone,
  Mail,
  Calendar,
  Clock,
  ArrowUpDown,
  Building,
  User,
  AlertCircle,
} from 'lucide-react';
import { Lead, LeadStatus, LeadPriority } from '@/types/leads';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { formatINR } from '@/lib/currency';
import { useRolePreview } from '@/context/RolePreviewContext';

interface LeadTableProps {
  leads: Lead[];
  onOpenDailyUpdate: (lead: Lead) => void;
  onOpenEdit: (lead: Lead) => void;
  onOpenReassign: (lead: Lead) => void;
  onResetFilters: () => void;
}

type SortField = 'company' | 'status' | 'priority' | 'followup' | 'lastUpdated';
type SortOrder = 'asc' | 'desc';

export function LeadTable({
  leads,
  onOpenDailyUpdate,
  onOpenEdit,
  onOpenReassign,
  onResetFilters,
}: LeadTableProps) {
  const { role } = useRolePreview();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [sortField, setSortField] = useState<SortField>('lastUpdated');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Sorting Handler
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const sortedLeads = [...leads].sort((a, b) => {
    let comparison = 0;
    if (sortField === 'company') {
      comparison = a.companyName.localeCompare(b.companyName);
    } else if (sortField === 'status') {
      comparison = a.status.localeCompare(b.status);
    } else if (sortField === 'priority') {
      const priorityOrder: Record<LeadPriority, number> = { Urgent: 4, High: 3, Medium: 2, Low: 1 };
      comparison = (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
    } else if (sortField === 'followup') {
      const aVal = a.nextFollowUpDate || '';
      const bVal = b.nextFollowUpDate || '';
      comparison = aVal.localeCompare(bVal);
    } else {
      comparison = (b.updatedAt || '').localeCompare(a.updatedAt || '');
    }
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const totalPages = Math.max(1, Math.ceil(sortedLeads.length / pageSize));
  const paginatedLeads = sortedLeads.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Status Badge Mapper
  const renderStatusBadge = (status: LeadStatus) => {
    switch (status) {
      case 'New':
        return <Badge variant="info" size="sm">New</Badge>;
      case 'Contacted':
        return <Badge variant="default" size="sm">Contacted</Badge>;
      case 'Interested':
        return <Badge variant="purple" size="sm">Interested</Badge>;
      case 'Follow-up':
        return <Badge variant="warning" size="sm">Follow-up</Badge>;
      case 'Negotiation':
        return <Badge variant="purple" size="sm">Negotiation</Badge>;
      case 'Won':
        return <Badge variant="success" size="sm">Won Deal</Badge>;
      case 'Lost':
        return <Badge variant="danger" size="sm">Lost</Badge>;
      default:
        return <Badge variant="default" size="sm">{status}</Badge>;
    }
  };

  // Priority Badge Mapper
  const renderPriorityBadge = (priority: LeadPriority) => {
    switch (priority) {
      case 'Urgent':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-100 text-red-700 border border-red-200">
            URGENT
          </span>
        );
      case 'High':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200">
            High
          </span>
        );
      case 'Medium':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-100">
            Medium
          </span>
        );
      case 'Low':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
            Low
          </span>
        );
    }
  };

  const canReassign = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER';

  // Empty State
  if (leads.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-surface-border p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
          <AlertCircle className="w-6 h-6 stroke-1.5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-navy-900">No leads match these filters</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Try adjusting your search criteria, clearing selected status filters, or resetting search keywords.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onResetFilters} className="font-semibold text-xs">
          Reset All Filters
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Desktop Responsive Table */}
      <div className="hidden lg:block bg-white rounded-xl border border-surface-border shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-surface-border text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th
                  onClick={() => handleSort('company')}
                  className="py-3.5 px-4 cursor-pointer hover:text-navy-900 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Lead / Company</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4">Contact Info</th>
                <th className="py-3.5 px-4">Service & Budget</th>
                <th className="py-3.5 px-4">Assigned Rep</th>
                <th
                  onClick={() => handleSort('status')}
                  className="py-3.5 px-4 cursor-pointer hover:text-navy-900 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Status</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('priority')}
                  className="py-3.5 px-4 cursor-pointer hover:text-navy-900 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Priority</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('followup')}
                  className="py-3.5 px-4 cursor-pointer hover:text-navy-900 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Next Follow-up</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('lastUpdated')}
                  className="py-3.5 px-4 cursor-pointer hover:text-navy-900 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Daily Activity</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedLeads.map((lead) => (
                <tr
                  key={lead.id}
                  className="hover:bg-slate-50/80 transition-colors group"
                >
                  {/* Lead / Company */}
                  <td className="py-3.5 px-4">
                    <div className="space-y-0.5">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="font-bold text-navy-900 hover:text-indigo-600 transition-colors block text-sm group-hover:underline"
                      >
                        {lead.companyName}
                      </Link>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-mono text-slate-400">{lead.leadCode}</span>
                        <span>•</span>
                        <span className="font-medium text-slate-700">{lead.contactPerson.name}</span>
                      </div>
                    </div>
                  </td>

                  {/* Contact Info */}
                  <td className="py-3.5 px-4">
                    <div className="space-y-1 text-slate-600">
                      {lead.contactPerson.phone && (
                        <div className="flex items-center gap-1.5 font-medium">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{lead.contactPerson.phone}</span>
                        </div>
                      )}
                      {lead.contactPerson.email && (
                        <div className="flex items-center gap-1.5 text-slate-500 truncate max-w-[180px]">
                          <Mail className="w-3 h-3 text-slate-400 flex-shrink-0" />
                          <span className="truncate">{lead.contactPerson.email}</span>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Service & Budget (INR) */}
                  <td className="py-3.5 px-4">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-800 truncate max-w-[170px]" title={lead.serviceRequirement}>
                        {lead.serviceRequirement}
                      </div>
                      <div className="text-[11px] font-bold text-indigo-700">
                        {lead.estimatedBudgetRupees ? formatINR(lead.estimatedBudgetRupees) : 'Budget TBD'}
                      </div>
                    </div>
                  </td>

                  {/* Assigned Rep */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <Avatar name={lead.assignedTo.name} size="sm" />
                      <div className="space-y-0">
                        <span className="font-bold text-slate-800 block text-xs">{lead.assignedTo.name}</span>
                        <span className="text-[10px] text-slate-400">{lead.assignedTo.role.split(' ')[0]}</span>
                      </div>
                    </div>
                  </td>

                  {/* Status */}
                  <td className="py-3.5 px-4">
                    {renderStatusBadge(lead.status)}
                  </td>

                  {/* Priority */}
                  <td className="py-3.5 px-4">
                    {renderPriorityBadge(lead.priority)}
                  </td>

                  {/* Next Follow-up */}
                  <td className="py-3.5 px-4">
                    {lead.nextFollowUpDate ? (
                      <div className="space-y-0.5">
                        <div
                          className={`flex items-center gap-1 text-[11px] font-bold ${
                            lead.nextFollowUpStatus === 'Overdue'
                              ? 'text-red-600'
                              : lead.nextFollowUpStatus === 'Due Today'
                              ? 'text-amber-600'
                              : 'text-slate-700'
                          }`}
                        >
                          <Clock className="w-3 h-3 flex-shrink-0" />
                          <span>{lead.nextFollowUpDate}</span>
                        </div>
                        {lead.nextFollowUpStatus && (
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.2 rounded inline-block ${
                              lead.nextFollowUpStatus === 'Overdue'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : lead.nextFollowUpStatus === 'Due Today'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {lead.nextFollowUpStatus}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400 text-[11px]">No follow-up set</span>
                    )}
                  </td>

                  {/* Daily Activity Status */}
                  <td className="py-3.5 px-4">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full flex-shrink-0 ${
                            lead.hasUpdatedToday ? 'bg-emerald-500' : 'bg-amber-400'
                          }`}
                        />
                        <span className="text-[11px] font-semibold text-slate-700">
                          {lead.hasUpdatedToday ? 'Updated Today' : 'Pending Update'}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 block truncate max-w-[130px]">
                        {lead.lastActivityAt || lead.createdAt}
                      </span>
                    </div>
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {/* Add Daily Update (Primary Action) */}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenDailyUpdate(lead)}
                        className="h-7 px-2 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 hover:border-indigo-300 gap-1"
                        title="Log call or update on this lead"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Update</span>
                      </Button>

                      {/* View Detail Link */}
                      <Link
                        href={`/leads/${lead.id}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 transition-colors"
                        title="View Full Profile"
                      >
                        <Eye className="w-4 h-4" />
                      </Link>

                      {/* Edit Lead */}
                      <button
                        type="button"
                        onClick={() => onOpenEdit(lead)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 transition-colors"
                        title="Edit Lead Details"
                      >
                        <Edit className="w-4 h-4" />
                      </button>

                      {/* Reassign Lead (Authorized roles only) */}
                      {canReassign && (
                        <button
                          type="button"
                          onClick={() => onOpenReassign(lead)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Reassign Representative"
                        >
                          <UserCheck className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Stacked Card View (< lg screens) */}
      <div className="lg:hidden space-y-3">
        {paginatedLeads.map((lead) => (
          <div
            key={lead.id}
            className="bg-white p-4 rounded-xl border border-surface-border shadow-xs space-y-3"
          >
            {/* Header: Company, Code, Status & Priority */}
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <Link
                  href={`/leads/${lead.id}`}
                  className="font-bold text-navy-900 text-sm hover:text-indigo-600 transition-colors block truncate"
                >
                  {lead.companyName}
                </Link>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono text-slate-400">{lead.leadCode}</span>
                  <span>•</span>
                  <span className="font-medium text-slate-700">{lead.contactPerson.name}</span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1 flex-shrink-0">
                {renderStatusBadge(lead.status)}
                {renderPriorityBadge(lead.priority)}
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
              <div className="space-y-0.5">
                <span className="text-[10px] font-semibold text-slate-400 uppercase">Service & Budget</span>
                <p className="font-semibold text-slate-800 truncate">{lead.serviceRequirement}</p>
                <p className="text-[11px] font-bold text-indigo-700">
                  {lead.estimatedBudgetRupees ? formatINR(lead.estimatedBudgetRupees) : 'Budget TBD'}
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] font-semibold text-slate-400 uppercase">Assigned Rep</span>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <Avatar name={lead.assignedTo.name} size="sm" />
                  <span className="font-bold text-slate-800 truncate">{lead.assignedTo.name}</span>
                </div>
              </div>
            </div>

            {/* Follow-up & Daily Update status pill */}
            <div className="flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              <div className="space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Next Follow-up</span>
                <div className="flex items-center gap-1 font-semibold text-slate-800">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{lead.nextFollowUpDate || 'None scheduled'}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    lead.hasUpdatedToday ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                />
                <span className="text-[11px] font-semibold text-slate-700">
                  {lead.hasUpdatedToday ? 'Updated Today' : 'Pending'}
                </span>
              </div>
            </div>

            {/* Mobile Action Buttons */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="primary"
                size="sm"
                onClick={() => onOpenDailyUpdate(lead)}
                className="flex-1 text-xs font-semibold gap-1.5 justify-center py-2"
              >
                <MessageSquarePlus className="w-3.5 h-3.5 stroke-2" />
                <span>+ Daily Update</span>
              </Button>

              <Link
                href={`/leads/${lead.id}`}
                className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>View</span>
              </Link>

              <button
                type="button"
                onClick={() => onOpenEdit(lead)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
                title="Edit Lead"
              >
                <Edit className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination Footer */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        totalItems={sortedLeads.length}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}
