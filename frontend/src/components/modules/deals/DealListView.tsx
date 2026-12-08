'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Building2,
  Calendar,
  Clock,
  ArrowUpDown,
  Eye,
  FileText,
  RotateCcw,
  ExternalLink,
  Briefcase,
  AlertTriangle,
} from 'lucide-react';
import { Deal, DealStage, DEAL_STAGES } from '@/types/deals';
import { formatINR } from '@/lib/currency';
import { Badge } from '@/components/ui/Badge';
import { Pagination } from '@/components/ui/Pagination';
import { ActionDropdown } from '@/components/ui/ActionDropdown';

interface DealListViewProps {
  deals: Deal[];
  onOpenStageModal: (deal: Deal) => void;
  onOpenUpdateModal: (deal: Deal) => void;
  onOpenWonModal: (deal: Deal) => void;
  onOpenLostModal: (deal: Deal) => void;
  onOpenCreateModal: () => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

type SortField = 'title' | 'dealValueRupees' | 'stage' | 'expectedClosingDate' | 'lastActivity';
type SortOrder = 'asc' | 'desc';

export function DealListView({
  deals,
  onOpenStageModal,
  onOpenUpdateModal,
  onOpenWonModal,
  onOpenLostModal,
  onOpenCreateModal,
  onResetFilters,
  hasActiveFilters,
}: DealListViewProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<SortField>('lastActivity');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const sortedDeals = useMemo(() => {
    return [...deals].sort((a, b) => {
      let comparison = 0;
      if (sortField === 'title') {
        comparison = a.title.localeCompare(b.title);
      } else if (sortField === 'dealValueRupees') {
        comparison = (a.dealValueRupees || 0) - (b.dealValueRupees || 0);
      } else if (sortField === 'stage') {
        comparison = a.stage.localeCompare(b.stage);
      } else if (sortField === 'expectedClosingDate') {
        comparison = a.expectedClosingDate.localeCompare(b.expectedClosingDate);
      } else {
        comparison = a.lastActivity.localeCompare(b.lastActivity);
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [deals, sortField, sortOrder]);

  const totalPages = Math.ceil(sortedDeals.length / pageSize) || 1;
  const paginatedDeals = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedDeals.slice(start, start + pageSize);
  }, [sortedDeals, currentPage, pageSize]);

  const renderStageBadge = (stage: DealStage) => {
    switch (stage) {
      case 'Qualification':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">Qualification</span>;
      case 'Discovery':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">Discovery</span>;
      case 'Proposal':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">Proposal</span>;
      case 'Negotiation':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">Negotiation</span>;
      case 'Won':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">Closed Won</span>;
      case 'Lost':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200">Closed Lost</span>;
    }
  };

  if (deals.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-12 text-center space-y-4 shadow-xs">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
          <Briefcase className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="text-base sm:text-lg font-bold text-navy-900">
            No Deals Found
          </h3>
          <p className="text-xs sm:text-sm text-slate-500">
            {hasActiveFilters
              ? 'No sales opportunities match your current filter parameters. Try resetting your search filters.'
              : 'Your sales pipeline is empty. Initiate a new deal from a qualified lead to start tracking negotiations.'}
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
              onClick={onOpenCreateModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors"
            >
              + Create First Deal
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Desktop Table View */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th
                  onClick={() => handleSort('title')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Deal Title</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4">Company</th>
                <th className="py-3 px-4">Sales Owner</th>
                <th
                  onClick={() => handleSort('dealValueRupees')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Deal Value</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('stage')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Stage</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('expectedClosingDate')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Closing Date</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4">Probability</th>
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
              {paginatedDeals.map((deal, index) => {
                const isLastThreeRows = index >= paginatedDeals.length - 3;
                return (
                <tr
                  key={deal.id}
                  className="hover:bg-indigo-50/30 transition-colors group"
                >
                  {/* Deal Title */}
                  <td className="py-3.5 px-4">
                    <div className="min-w-0">
                      <Link
                        href={`/deals/${deal.id}`}
                        className="font-bold text-navy-900 hover:text-indigo-600 transition-colors block truncate max-w-[200px]"
                        title={deal.title}
                      >
                        {deal.title}
                      </Link>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded font-semibold">
                          {deal.dealCode}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate max-w-[120px]">
                          {deal.serviceCategory}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Company */}
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-slate-800 truncate max-w-[150px]">
                      {deal.companyName}
                    </div>
                    {deal.clientCode && (
                      <span className="text-[10px] font-mono text-indigo-600 bg-indigo-50 px-1 py-0.2 rounded">
                        {deal.clientCode}
                      </span>
                    )}
                  </td>

                  {/* Sales Owner */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-1.5">
                      <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                        {deal.salesOwner.name.substring(0, 1)}
                      </div>
                      <span className="text-xs text-slate-700 font-medium truncate max-w-[120px]">
                        {deal.salesOwner.name}
                      </span>
                    </div>
                  </td>

                  {/* Deal Value */}
                  <td className="py-3.5 px-4">
                    <span className="font-bold text-slate-900 text-sm">
                      {formatINR(deal.dealValueRupees)}
                    </span>
                  </td>

                  {/* Stage */}
                  <td className="py-3.5 px-4">
                    {renderStageBadge(deal.stage)}
                  </td>

                  {/* Expected Closing Date */}
                  <td className="py-3.5 px-4">
                    <span className="text-[11px] text-slate-600 font-medium whitespace-nowrap">
                      {deal.expectedClosingDate}
                    </span>
                  </td>

                  {/* Probability */}
                  <td className="py-3.5 px-4">
                    <div className="space-y-1 w-20">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-600">
                        <span>{deal.probabilityPercent}%</span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-indigo-600 h-1.5 rounded-full"
                          style={{ width: `${deal.probabilityPercent}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Last Activity */}
                  <td className="py-3.5 px-4">
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">
                      {deal.lastActivity}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-4 text-right align-top">
                    <ActionDropdown
                      items={[
                        {
                          label: 'View Details',
                          icon: <Eye className="w-4 h-4" />,
                          onClick: () => {
                            window.location.href = `/deals/${deal.id}`;
                          },
                        },
                        {
                          label: 'Add Activity Update',
                          icon: <FileText className="w-4 h-4" />,
                          onClick: () => onOpenUpdateModal(deal),
                        },
                        {
                          label: 'Change Stage',
                          icon: <RotateCcw className="w-4 h-4" />,
                          onClick: () => onOpenStageModal(deal),
                        },
                        ...(deal.stage !== 'Won' && deal.stage !== 'Lost'
                          ? [
                              {
                                label: 'Mark Won',
                                icon: <ExternalLink className="w-4 h-4" />,
                                onClick: () => onOpenWonModal(deal),
                              },
                              {
                                label: 'Mark Lost',
                                icon: <AlertTriangle className="w-4 h-4" />,
                                onClick: () => onOpenLostModal(deal),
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

      {/* Mobile Stacked Cards */}
      <div className="md:hidden space-y-3">
        {paginatedDeals.map((deal, index) => {
          const isLastThreeRows = index >= paginatedDeals.length - 3;
          return (
          <div
            key={deal.id}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <Link
                  href={`/deals/${deal.id}`}
                  className="font-bold text-navy-900 hover:text-indigo-600 text-sm leading-tight block"
                >
                  {deal.title}
                </Link>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded font-semibold">
                    {deal.dealCode}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    {deal.companyName}
                  </span>
                </div>
              </div>
              <div className="shrink-0">{renderStageBadge(deal.stage)}</div>
            </div>

            <div className="p-2.5 bg-slate-50 rounded-lg text-xs flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 block">Deal Value</span>
                <span className="font-bold text-slate-900 text-sm">
                  {formatINR(deal.dealValueRupees)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">Owner</span>
                <span className="font-medium text-slate-700">{deal.salesOwner.name}</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <span>Closing: {deal.expectedClosingDate}</span>
              <span>Win Prob: {deal.probabilityPercent}%</span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <ActionDropdown
                items={[
                  {
                    label: 'View Details',
                    icon: <Eye className="w-4 h-4" />,
                    onClick: () => {
                      window.location.href = `/deals/${deal.id}`;
                    },
                  },
                  {
                    label: 'Add Activity Update',
                    icon: <FileText className="w-4 h-4" />,
                    onClick: () => onOpenUpdateModal(deal),
                  },
                  {
                    label: 'Change Stage',
                    icon: <RotateCcw className="w-4 h-4" />,
                    onClick: () => onOpenStageModal(deal),
                  },
                  ...(deal.stage !== 'Won' && deal.stage !== 'Lost'
                    ? [
                        {
                          label: 'Mark Won',
                          icon: <ExternalLink className="w-4 h-4" />,
                          onClick: () => onOpenWonModal(deal),
                        },
                        {
                          label: 'Mark Lost',
                          icon: <AlertTriangle className="w-4 h-4" />,
                          onClick: () => onOpenLostModal(deal),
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

      {/* Pagination */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3 shadow-xs">
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={sortedDeals.length}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
}
