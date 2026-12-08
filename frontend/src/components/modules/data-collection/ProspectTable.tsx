'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Eye,
  CheckCircle2,
  ArrowRightCircle,
  Edit,
  ExternalLink,
  Phone,
  Mail,
  Building,
  ArrowUpDown,
  AlertTriangle,
  Globe,
  AlertCircle,
} from 'lucide-react';
import { Prospect, ProspectStatus } from '@/types/prospects';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { ActionDropdown } from '@/components/ui/ActionDropdown';
import { formatINR } from '@/lib/currency';
import { useRolePreview } from '@/context/RolePreviewContext';

interface ProspectTableProps {
  prospects: Prospect[];
  onOpenVerify: (prospect: Prospect) => void;
  onOpenConvert: (prospect: Prospect) => void;
  onOpenEdit: (prospect: Prospect) => void;
  onResetFilters: () => void;
}

type SortField = 'company' | 'status' | 'industry' | 'date';
type SortOrder = 'asc' | 'desc';

export function ProspectTable({
  prospects,
  onOpenVerify,
  onOpenConvert,
  onOpenEdit,
  onResetFilters,
}: ProspectTableProps) {
  const { role } = useRolePreview();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const sortedProspects = [...prospects].sort((a, b) => {
    let comparison = 0;
    if (sortField === 'company') {
      comparison = a.companyName.localeCompare(b.companyName);
    } else if (sortField === 'status') {
      comparison = a.verificationStatus.localeCompare(b.verificationStatus);
    } else if (sortField === 'industry') {
      comparison = a.industry.localeCompare(b.industry);
    } else {
      comparison = (b.collectionDate || '').localeCompare(a.collectionDate || '');
    }
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const totalPages = Math.max(1, Math.ceil(sortedProspects.length / pageSize));
  const paginatedProspects = sortedProspects.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Status Badge Resolver
  const renderStatusBadge = (status: ProspectStatus, hasDuplicates?: boolean) => {
    if (hasDuplicates || status === 'Potential Duplicate') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
          <AlertTriangle className="w-3 h-3" />
          <span>Duplicate Review</span>
        </span>
      );
    }
    switch (status) {
      case 'Collected':
        return <Badge variant="default" size="sm">Collected</Badge>;
      case 'Under Review':
        return <Badge variant="warning" size="sm">Under Review</Badge>;
      case 'Verified':
        return <Badge variant="success" size="sm">Verified</Badge>;
      case 'Converted to Lead':
        return <Badge variant="purple" size="sm">Converted to Lead</Badge>;
      case 'Rejected':
        return <Badge variant="danger" size="sm">Rejected</Badge>;
      case 'Archived':
        return <Badge variant="default" size="sm">Archived</Badge>;
      default:
        return <Badge variant="default" size="sm">{status}</Badge>;
    }
  };

  const canVerify = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER' || role === 'EMPLOYEE';
  const canConvert = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER' || role === 'EMPLOYEE';

  if (prospects.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-surface-border p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
          <AlertCircle className="w-6 h-6 stroke-1.5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-navy-900">No prospects match these filters</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Try adjusting your search query, clearing status or industry filters, or resetting filters.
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
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 border-b border-surface-border text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th
                  onClick={() => handleSort('company')}
                  className="py-3.5 px-4 cursor-pointer hover:text-navy-900 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Company / Prospect</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4">Contact Person</th>
                <th className="py-3.5 px-4">Contact Coordinates</th>
                <th
                  onClick={() => handleSort('industry')}
                  className="py-3.5 px-4 cursor-pointer hover:text-navy-900 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Industry & Service</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4">Assigned Staff</th>
                <th
                  onClick={() => handleSort('status')}
                  className="py-3.5 px-4 cursor-pointer hover:text-navy-900 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Verification Status</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('date')}
                  className="py-3.5 px-4 cursor-pointer hover:text-navy-900 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Collected Date</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedProspects.map((p, index) => {
                const isConverted = p.verificationStatus === 'Converted to Lead' && p.convertedLeadId;
                const isEligibleToConvert = p.verificationStatus === 'Verified' && !isConverted;
                const hasDuplicates = Boolean(p.potentialDuplicates && p.potentialDuplicates.length > 0);
                // Force upwards for last 3 rows of the current page
                const isLastThreeRows = index >= paginatedProspects.length - 3;

                return (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors group">
                    {/* Company / Prospect */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <Link
                          href={`/data-collection/${p.id}`}
                          className="font-bold text-navy-900 hover:text-indigo-600 transition-colors block text-sm group-hover:underline"
                        >
                          {p.companyName}
                        </Link>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="font-mono">{p.prospectCode}</span>
                          {p.source && (
                            <>
                              <span>•</span>
                              <span className="text-slate-600 truncate max-w-[120px]">{p.source}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Contact Person */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-slate-800 block">
                          {p.contactPerson.name || 'Not yet identified'}
                        </span>
                        {p.contactPerson.designation && (
                          <span className="text-[11px] text-slate-400">{p.contactPerson.designation}</span>
                        )}
                      </div>
                    </td>

                    {/* Contact Coordinates */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-1 text-slate-600">
                        {p.contactPerson.phone && (
                          <div className="flex items-center gap-1.5 font-medium">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{p.contactPerson.phone}</span>
                          </div>
                        )}
                        {p.contactPerson.email && (
                          <div className="flex items-center gap-1.5 text-slate-500 truncate max-w-[170px]">
                            <Mail className="w-3 h-3 text-slate-400 flex-shrink-0" />
                            <span className="truncate">{p.contactPerson.email}</span>
                          </div>
                        )}
                        {p.website && (
                          <div className="flex items-center gap-1.5 text-[11px] text-indigo-600">
                            <Globe className="w-3 h-3 flex-shrink-0" />
                            <a
                              href={p.website.startsWith('http') ? p.website : `https://${p.website}`}
                              target="_blank"
                              rel="noreferrer"
                              className="truncate max-w-[160px] hover:underline"
                            >
                              {p.website.replace(/^https?:\/\//, '')}
                            </a>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Industry & Service */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-slate-800 block">{p.industry}</span>
                        <span className="text-[11px] text-slate-500 truncate max-w-[150px] block">
                          {p.serviceRequirement || 'General Inquiry'}
                        </span>
                        {p.estimatedBudgetRupees && (
                          <span className="text-[11px] font-bold text-indigo-700">
                            {formatINR(p.estimatedBudgetRupees)}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Assigned Staff */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <Avatar name={p.assignedTo.name} size="sm" />
                        <div>
                          <span className="font-bold text-slate-800 block text-xs">{p.assignedTo.name}</span>
                          <span className="text-[10px] text-slate-400">By: {p.collectedBy.name.split(' ')[0]}</span>
                        </div>
                      </div>
                    </td>

                    {/* Verification Status */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        {renderStatusBadge(p.verificationStatus, hasDuplicates)}
                        {isConverted && (
                          <Link
                            href={`/leads/${p.convertedLeadId}`}
                            className="text-[10px] font-bold text-indigo-600 hover:underline block"
                          >
                            → View Lead ({p.convertedLeadCode})
                          </Link>
                        )}
                      </div>
                    </td>

                    {/* Collected Date */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5 text-slate-500">
                        <span className="font-medium text-slate-700 block">{p.collectionDate}</span>
                        {p.isAddedToday && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded inline-block">
                            New Today
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right align-top">
                      <ActionDropdown
                        items={[
                          {
                            label: 'View Details',
                            icon: <Eye className="w-4 h-4" />,
                            onClick: () => {
                              // Navigate to prospect detail page
                              window.location.href = `/data-collection/${p.id}`;
                            },
                          },
                          {
                            label: 'Edit Prospect',
                            icon: <Edit className="w-4 h-4" />,
                            onClick: () => onOpenEdit(p),
                          },
                          ...(isEligibleToConvert && canConvert
                            ? [
                                {
                                  label: 'Convert to Lead',
                                  icon: <ArrowRightCircle className="w-4 h-4" />,
                                  onClick: () => onOpenConvert(p),
                                },
                              ]
                            : []),
                          ...(isConverted
                            ? [
                                {
                                  label: 'View Lead',
                                  icon: <ExternalLink className="w-4 h-4" />,
                                  onClick: () => {
                                    // Navigate to lead detail page
                                    window.location.href = `/leads/${p.convertedLeadId}`;
                                  },
                                },
                              ]
                            : []),
                          ...(!isConverted && canVerify
                            ? [
                                {
                                  label: 'Verify Record',
                                  icon: <CheckCircle2 className="w-4 h-4" />,
                                  onClick: () => onOpenVerify(p),
                                },
                              ]
                            : []),
                        ]}
                        forceUpwards={isLastThreeRows}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Stacked Card View (< lg screens) */}
      <div className="lg:hidden space-y-3">
        {paginatedProspects.map((p, index) => {
          const isConverted = p.verificationStatus === 'Converted to Lead' && p.convertedLeadId;
          const isEligibleToConvert = p.verificationStatus === 'Verified' && !isConverted;
          const isLastThreeRows = index >= paginatedProspects.length - 3;

          return (
            <div
              key={p.id}
              className="bg-white p-4 rounded-xl border border-surface-border shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <Link
                    href={`/data-collection/${p.id}`}
                    className="font-bold text-navy-900 text-sm hover:text-indigo-600 transition-colors block truncate"
                  >
                    {p.companyName}
                  </Link>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono text-slate-400">{p.prospectCode}</span>
                    <span>•</span>
                    <span className="font-medium text-slate-700">
                      {p.contactPerson.name || 'No Contact'}
                    </span>
                  </div>
                </div>

                <div className="flex-shrink-0">
                  {renderStatusBadge(p.verificationStatus, Boolean(p.potentialDuplicates?.length))}
                </div>
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Industry & Source</span>
                  <p className="font-semibold text-slate-800 truncate">{p.industry}</p>
                  <p className="text-[11px] text-slate-500 truncate">{p.source}</p>
                </div>

                <div className="space-y-0.5">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Assigned Staff</span>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <Avatar name={p.assignedTo.name} size="sm" />
                    <span className="font-bold text-slate-800 truncate">{p.assignedTo.name}</span>
                  </div>
                </div>
              </div>

              {/* Mobile Actions */}
              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                {isEligibleToConvert && canConvert && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onOpenConvert(p)}
                    className="flex-1 text-xs font-bold gap-1.5 justify-center py-2 bg-gradient-to-r from-purple-600 to-indigo-600"
                  >
                    <ArrowRightCircle className="w-3.5 h-3.5" />
                    <span>Convert to Lead</span>
                  </Button>
                )}

                {isConverted && (
                  <Link
                    href={`/leads/${p.convertedLeadId}`}
                    className="flex-1 py-2 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border border-purple-200"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Converted Lead</span>
                  </Link>
                )}

                <ActionDropdown
                  items={[
                    {
                      label: 'View Details',
                      icon: <Eye className="w-4 h-4" />,
                      onClick: () => {
                        window.location.href = `/data-collection/${p.id}`;
                      },
                    },
                    {
                      label: 'Edit Prospect',
                      icon: <Edit className="w-4 h-4" />,
                      onClick: () => onOpenEdit(p),
                    },
                    ...(isEligibleToConvert && canConvert
                      ? [
                          {
                            label: 'Convert to Lead',
                            icon: <ArrowRightCircle className="w-4 h-4" />,
                            onClick: () => onOpenConvert(p),
                          },
                        ]
                      : []),
                    ...(isConverted
                      ? [
                          {
                            label: 'View Lead',
                            icon: <ExternalLink className="w-4 h-4" />,
                            onClick: () => {
                              window.location.href = `/leads/${p.convertedLeadId}`;
                            },
                          },
                        ]
                      : []),
                    ...(!isConverted && canVerify
                      ? [
                          {
                            label: 'Verify Record',
                            icon: <CheckCircle2 className="w-4 h-4" />,
                            onClick: () => onOpenVerify(p),
                          },
                        ]
                      : []),
                  ]}
                  forceUpwards={isLastThreeRows}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Footer */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        totalItems={sortedProspects.length}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}
