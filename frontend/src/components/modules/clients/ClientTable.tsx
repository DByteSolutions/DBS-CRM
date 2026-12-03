'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Building2,
  ExternalLink,
  Phone,
  Mail,
  User,
  FolderGit2,
  Calendar,
  MoreVertical,
  Edit3,
  FileText,
  AlertTriangle,
  ArrowUpDown,
  ChevronRight,
  Eye,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Client, ClientStatus } from '@/types/clients';
import { Badge } from '@/components/ui/Badge';
import { Pagination } from '@/components/ui/Pagination';

interface ClientTableProps {
  clients: Client[];
  onEditClient: (client: Client) => void;
  onAddNote: (client: Client) => void;
  onChangeStatus: (client: Client) => void;
  onOpenAddModal: () => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

type SortField = 'companyName' | 'lastActivity' | 'createdAt' | 'status' | 'projectsCount';
type SortOrder = 'asc' | 'desc';

export function ClientTable({
  clients,
  onEditClient,
  onAddNote,
  onChangeStatus,
  onOpenAddModal,
  onResetFilters,
  hasActiveFilters,
}: ClientTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<SortField>('lastActivity');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Handle Sort Toggle
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  // Sorted Clients
  const sortedClients = useMemo(() => {
    return [...clients].sort((a, b) => {
      let comparison = 0;
      if (sortField === 'companyName') {
        comparison = a.companyName.localeCompare(b.companyName);
      } else if (sortField === 'status') {
        comparison = a.status.localeCompare(b.status);
      } else if (sortField === 'projectsCount') {
        comparison = a.projects.length - b.projects.length;
      } else if (sortField === 'createdAt') {
        comparison = a.createdAt.localeCompare(b.createdAt);
      } else {
        comparison = a.lastActivity.localeCompare(b.lastActivity);
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [clients, sortField, sortOrder]);

  // Paginated Clients
  const totalPages = Math.ceil(sortedClients.length / pageSize) || 1;
  const paginatedClients = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedClients.slice(start, start + pageSize);
  }, [sortedClients, currentPage, pageSize]);

  // Status Badge Component
  const renderStatusBadge = (status: ClientStatus, needsAttention?: boolean) => {
    switch (status) {
      case 'Active':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Active
          </span>
        );
      case 'Onboarding':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            Onboarding
          </span>
        );
      case 'On Hold':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            On Hold
          </span>
        );
      case 'Inactive':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            Inactive
          </span>
        );
      case 'Archived':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 text-slate-700 border border-slate-300">
            Archived
          </span>
        );
      default:
        return <Badge size="sm">{status}</Badge>;
    }
  };

  // Empty State
  if (clients.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-12 text-center space-y-4 shadow-xs">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
          <Building2 className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="text-base sm:text-lg font-bold text-navy-900">
            No Client Records Found
          </h3>
          <p className="text-xs sm:text-sm text-slate-500">
            {hasActiveFilters
              ? 'No client accounts match your active search and filter criteria. Try resetting your filters to see all clients.'
              : 'Your client directory is currently empty. Get started by onboarding your first corporate account.'}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-2">
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="px-4 py-2 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
            >
              Reset Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAddModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors"
            >
              + Add First Client
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* =========================================================================
          Desktop View: Responsive Table (Hidden on small screens)
          ========================================================================= */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th
                  onClick={() => handleSort('companyName')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Client / Company</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4">Primary Contact</th>
                <th className="py-3 px-4">Phone / Email</th>
                <th className="py-3 px-4">Service Category</th>
                <th className="py-3 px-4">Account Manager</th>
                <th
                  onClick={() => handleSort('status')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Status</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('projectsCount')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>Active Projects</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('lastActivity')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Last Activity</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {paginatedClients.map((client) => {
                const activeProjectsCount = client.projects.filter(
                  (p) => p.status === 'In Progress' || p.status === 'In Planning'
                ).length;

                return (
                  <tr
                    key={client.id}
                    className="hover:bg-indigo-50/30 transition-colors group"
                  >
                    {/* Client / Company */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-start gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                          {client.companyName.substring(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/clients/${client.id}`}
                            className="font-bold text-navy-900 hover:text-indigo-600 transition-colors block truncate max-w-[200px]"
                            title={client.companyName}
                          >
                            {client.companyName}
                          </Link>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                              {client.clientCode}
                            </span>
                            {client.website && (
                              <a
                                href={client.website}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] text-indigo-500 hover:underline flex items-center gap-0.5 truncate max-w-[120px]"
                                title={client.website}
                              >
                                <span>{client.domain || 'website'}</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Primary Contact */}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800 truncate max-w-[150px]">
                        {client.primaryContact.fullName}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[150px]">
                        {client.primaryContact.designation}
                      </div>
                    </td>

                    {/* Phone / Email */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        {client.primaryContact.phone && (
                          <a
                            href={`tel:${client.primaryContact.phone}`}
                            className="text-slate-600 hover:text-indigo-600 flex items-center gap-1 text-[11px] transition-colors"
                          >
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{client.primaryContact.phone}</span>
                          </a>
                        )}
                        {client.primaryContact.email && (
                          <a
                            href={`mailto:${client.primaryContact.email}`}
                            className="text-slate-500 hover:text-indigo-600 flex items-center gap-1 text-[11px] truncate max-w-[160px] transition-colors"
                            title={client.primaryContact.email}
                          >
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{client.primaryContact.email}</span>
                          </a>
                        )}
                      </div>
                    </td>

                    {/* Service Category */}
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200/80 truncate max-w-[180px]">
                        {client.serviceCategory}
                      </span>
                    </td>

                    {/* Account Manager */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                          {client.accountManager.name.substring(0, 1)}
                        </div>
                        <span className="text-xs text-slate-700 font-medium truncate max-w-[120px]">
                          {client.accountManager.name}
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        {renderStatusBadge(client.status)}
                        {client.needsAttention && (
                          <div
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200/80 max-w-[130px] truncate"
                            title={client.attentionReason || 'Requires attention'}
                          >
                            <AlertTriangle className="w-2.5 h-2.5 shrink-0 text-amber-600" />
                            <span className="truncate">Needs Attention</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Active Projects */}
                    <td className="py-3.5 px-4 text-center">
                      <Link
                        href={`/clients/${client.id}#projects`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold transition-colors border border-indigo-200/60"
                        title="View client deliverables"
                      >
                        <FolderGit2 className="w-3 h-3" />
                        <span>{activeProjectsCount} Active</span>
                      </Link>
                    </td>

                    {/* Last Activity */}
                    <td className="py-3.5 px-4">
                      <div className="text-[11px] text-slate-600 font-medium whitespace-nowrap">
                        {client.lastActivity}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {/* Quick View Profile */}
                        <Link
                          href={`/clients/${client.id}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="View complete client profile"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>

                        {/* Add Note */}
                        <button
                          type="button"
                          onClick={() => onAddNote(client)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Record note / communication"
                        >
                          <FileText className="w-4 h-4" />
                        </button>

                        {/* Edit Details */}
                        <button
                          type="button"
                          onClick={() => onEditClient(client)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Edit client details"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* =========================================================================
          Mobile View: Clean Stacked Cards (Visible on screens < 768px)
          Prevents horizontal table scrolling on mobile screens
          ========================================================================= */}
      <div className="md:hidden space-y-3">
        {paginatedClients.map((client) => {
          const activeProjectsCount = client.projects.filter(
            (p) => p.status === 'In Progress' || p.status === 'In Planning'
          ).length;

          return (
            <div
              key={client.id}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3"
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm shrink-0">
                    {client.companyName.substring(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <Link
                      href={`/clients/${client.id}`}
                      className="font-bold text-navy-900 hover:text-indigo-600 text-sm leading-tight block"
                    >
                      {client.companyName}
                    </Link>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                        {client.clientCode}
                      </span>
                      <span className="text-[11px] text-slate-400 truncate">
                        {client.industry}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status Badge */}
                <div className="shrink-0">{renderStatusBadge(client.status)}</div>
              </div>

              {/* Attention notice on mobile if applicable */}
              {client.needsAttention && (
                <div className="flex items-start gap-1.5 p-2 bg-amber-50 rounded-lg border border-amber-200 text-[11px] text-amber-800">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{client.attentionReason || 'Requires immediate follow-up.'}</span>
                </div>
              )}

              {/* Primary Contact Details */}
              <div className="p-2.5 bg-slate-50 rounded-lg text-xs space-y-1">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-semibold">{client.primaryContact.fullName}</span>
                  <span className="text-[11px] text-slate-500">{client.primaryContact.designation}</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60">
                  {client.primaryContact.phone && (
                    <a
                      href={`tel:${client.primaryContact.phone}`}
                      className="text-indigo-600 flex items-center gap-1 text-[11px]"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{client.primaryContact.phone}</span>
                    </a>
                  )}
                  {client.primaryContact.email && (
                    <a
                      href={`mailto:${client.primaryContact.email}`}
                      className="text-indigo-600 flex items-center gap-1 text-[11px] truncate max-w-[160px]"
                    >
                      <Mail className="w-3 h-3" />
                      <span className="truncate">{client.primaryContact.email}</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Meta Row: Manager & Projects */}
              <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Manager:</span>
                  <span className="font-medium text-slate-700">{client.accountManager.name}</span>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold text-[11px]">
                  <FolderGit2 className="w-3 h-3" />
                  {activeProjectsCount} Projects
                </span>
              </div>

              {/* Action Buttons Bar */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                <Link
                  href={`/clients/${client.id}`}
                  className="py-1.5 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold text-center transition-colors flex items-center justify-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View</span>
                </Link>
                <button
                  type="button"
                  onClick={() => onAddNote(client)}
                  className="py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium text-center transition-colors flex items-center justify-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Note</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEditClient(client)}
                  className="py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium text-center transition-colors flex items-center justify-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Footer */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3 shadow-xs">
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={sortedClients.length}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
}
