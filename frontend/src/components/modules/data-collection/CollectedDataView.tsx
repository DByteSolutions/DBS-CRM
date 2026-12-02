'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportCsvTextAsFormat, exportTabularData } from '@/lib/exportUtils';
import {
  Search,
  Filter,
  Columns,
  ArrowUpDown,
  Download,
  Eye,
  Edit,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  X,
  UserPlus,
  FileText,
  UploadCloud,
  CheckCircle2,
  Clock,
  AlertTriangle,
  AlertCircle,
  Building,
  Mail,
  Phone,
  Globe,
  Share2,
  Layers,
  Sparkles,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import {
  ProspectRecord,
  fetchProspects,
  fetchProspectById,
  verifyProspect,
  resolveDuplicate,
  addProspectNote,
  convertProspectToLead,
} from '@/lib/dataCollectionApi';
import { AddProspectModal, EditProspectModal } from './DataCollectionModals';

interface CollectedDataViewProps {
  onNavigateTab: (tab: 'collected-data' | 'forms' | 'import-data' | 'capture-sources') => void;
}

export function CollectedDataView({ onNavigateTab }: CollectedDataViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlProspectId = searchParams.get('prospectId');

  // Data states
  const [prospects, setProspects] = useState<ProspectRecord[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [statusCounts, setStatusCounts] = useState({
    all: 0,
    pending: 0,
    verified: 0,
    duplicates: 0,
    converted: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [activeStatusTab, setActiveStatusTab] = useState<'all' | 'pending' | 'verified' | 'duplicates' | 'converted'>('all');
  const [filterVerification, setFilterVerification] = useState('All');
  const [filterSource, setFilterSource] = useState('All');
  const [filterOwner, setFilterOwner] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Drawer / Selection states
  const [selectedProspectId, setSelectedProspectId] = useState<string | null>(urlProspectId || null);
  const [activeProspect, setActiveProspect] = useState<ProspectRecord | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [prospectToEdit, setProspectToEdit] = useState<ProspectRecord | null>(null);
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const [actionMenuOpenId, setActionMenuOpenId] = useState<string | null>(null);

  useEffect(() => {
    const handleGlobalClick = () => {
      setActionMenuOpenId(null);
      setIsSortDropdownOpen(false);
    };
    if (actionMenuOpenId || isSortDropdownOpen) {
      document.addEventListener('click', handleGlobalClick);
      return () => document.removeEventListener('click', handleGlobalClick);
    }
  }, [actionMenuOpenId, isSortDropdownOpen]);

  const sortOptions: Array<{ field: string; order: 'asc' | 'desc'; label: string }> = [
    { field: 'createdAt', order: 'desc', label: 'Recently Collected' },
    { field: 'createdAt', order: 'asc', label: 'Oldest Collected' },
    { field: 'name', order: 'asc', label: 'Prospect Name (A – Z)' },
    { field: 'name', order: 'desc', label: 'Prospect Name (Z – A)' },
    { field: 'companyName', order: 'asc', label: 'Company Name (A – Z)' },
    { field: 'companyName', order: 'desc', label: 'Company Name (Z – A)' },
    { field: 'verificationStatus', order: 'asc', label: 'Verification Status' },
  ];

  // Fetch prospects list from backend
  const loadProspects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchProspects({
        page: currentPage,
        limit: pageSize,
        search: searchQuery.trim() || undefined,
        statusTab: activeStatusTab,
        verification: filterVerification !== 'All' ? filterVerification : undefined,
        source: filterSource !== 'All' ? filterSource : undefined,
        ownerId: filterOwner !== 'All' ? filterOwner : undefined,
        sortBy: sortField,
        sortOrder,
      });

      setProspects(res.prospects);
      setTotalCount(res.total);
      setStatusCounts(res.statusCounts);
    } catch (err: any) {
      setError(err?.message || 'Failed to load prospect records.');
    } finally {
      setLoading(false);
    }
  }, [
    currentPage,
    pageSize,
    searchQuery,
    activeStatusTab,
    filterVerification,
    filterSource,
    filterOwner,
    sortField,
    sortOrder,
    selectedProspectId,
  ]);

  useEffect(() => {
    loadProspects();
  }, [loadProspects]);

  // Load prospect details for drawer
  useEffect(() => {
    if (!selectedProspectId) {
      setActiveProspect(null);
      return;
    }

    let isMounted = true;
    const fetchDetails = async () => {
      try {
        setDrawerLoading(true);
        const res = await fetchProspectById(selectedProspectId);
        if (isMounted) {
          setActiveProspect(res.prospect);
        }
      } catch (err) {
        console.error('Failed to load prospect details:', err);
      } finally {
        if (isMounted) setDrawerLoading(false);
      }
    };

    fetchDetails();
    return () => {
      isMounted = false;
    };
  }, [selectedProspectId]);

  // Handle Verify & Convert
  const handleVerifyAndConvert = async () => {
    if (!activeProspect) return;
    try {
      setActionLoading(true);
      // 1. If not verified, verify first
      if (activeProspect.verificationStatus !== 'Verified') {
        const verifyRes = await verifyProspect(activeProspect._id, 'Verified', 'Verified prior to conversion');
        setActiveProspect(verifyRes.prospect);
      }
      // 2. Convert to lead
      const convRes = await convertProspectToLead(activeProspect._id);
      setActiveProspect(convRes.prospect);
      await loadProspects();
    } catch (err: any) {
      alert(err?.message || 'Failed to convert prospect to lead.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Mark Unique
  const handleMarkUnique = async () => {
    if (!activeProspect) return;
    try {
      setActionLoading(true);
      const res = await resolveDuplicate(activeProspect._id, 'mark_unique', 'Marked unique by reviewer');
      setActiveProspect(res.prospect);
      await loadProspects();
    } catch (err: any) {
      alert(err?.message || 'Failed to resolve duplicate.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Add Note
  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProspect || !noteInput.trim()) return;
    try {
      setActionLoading(true);
      const res = await addProspectNote(activeProspect._id, noteInput.trim());
      setActiveProspect(res.prospect);
      setNoteInput('');
    } catch (err: any) {
      alert(err?.message || 'Failed to add note.');
    } finally {
      setActionLoading(false);
    }
  };

  // Helper for source badge colors
  const getSourceBadgeClass = (source: string) => {
    switch (source) {
      case 'Website':
      case 'Website Forms':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'LinkedIn':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'CSV Import':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'Referral':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Campaign':
        return 'bg-pink-50 text-pink-700 border-pink-200';
      case 'QR Code':
        return 'bg-cyan-50 text-cyan-700 border-cyan-200';
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200';
    }
  };

  // Helper for verification badge colors
  const getVerificationBadgeClass = (status: string) => {
    switch (status) {
      case 'Verified':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Pending':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Converted to Lead':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      default:
        return 'bg-red-50 text-red-700 border-red-200';
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="flex flex-col lg:flex-row flex-1 min-w-0 overflow-hidden bg-slate-50/50">
      {/* LEFT/CENTER: Prospects Table and Controls */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto p-5 space-y-4">
        {/* Search & Filters Row */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search by name, company, phone, email..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
              />
            </div>

            {/* Quick Filter Selects */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <select
                  value={filterVerification}
                  onChange={(e) => {
                    setFilterVerification(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 focus:outline-none cursor-pointer"
                >
                  <option value="All">Verification: All</option>
                  <option value="Pending">Pending</option>
                  <option value="Verified">Verified</option>
                  <option value="Converted to Lead">Converted</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>

              <div className="relative">
                <select
                  value={filterSource}
                  onChange={(e) => {
                    setFilterSource(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 focus:outline-none cursor-pointer"
                >
                  <option value="All">Source: All</option>
                  <option value="Website">Website</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="CSV Import">CSV Import</option>
                  <option value="Referral">Referral</option>
                  <option value="Campaign">Campaign</option>
                  <option value="Manual Entry">Manual Entry</option>
                </select>
              </div>

              <div className="relative">
                <select
                  value={filterOwner}
                  onChange={(e) => {
                    setFilterOwner(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 focus:outline-none cursor-pointer"
                >
                  <option value="All">Owner: All</option>
                  <option value="Aman S.">Aman S.</option>
                  <option value="Neha R.">Neha R.</option>
                  <option value="Rohan K.">Rohan K.</option>
                </select>
              </div>
            </div>
          </div>

          {/* Status Tabs Row */}
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setActiveStatusTab('all');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeStatusTab === 'all'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              All ({statusCounts.all})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveStatusTab('pending');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeStatusTab === 'pending'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              Pending ({statusCounts.pending})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveStatusTab('verified');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeStatusTab === 'verified'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              Verified ({statusCounts.verified})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveStatusTab('duplicates');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeStatusTab === 'duplicates'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              Duplicates ({statusCounts.duplicates})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveStatusTab('converted');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeStatusTab === 'converted'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              Converted ({statusCounts.converted})
            </button>
          </div>
        </div>

        {/* Prospects Table Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden flex flex-col">
          {/* Table Header Bar */}
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/40">
            <h2 className="text-sm font-bold text-navy-900 tracking-tight">
              Prospects ({totalCount})
            </h2>

            <div className="flex items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsSortDropdownOpen((prev) => !prev);
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-1.5 shadow-2xs"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                  <span>Sort</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {isSortDropdownOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-8 z-30 w-52 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 text-left text-xs animate-in fade-in-50 zoom-in-95 duration-100"
                  >
                    <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 mb-1">
                      Sort Prospects By
                    </div>
                    {sortOptions.map((opt) => {
                      const isActive = sortField === opt.field && sortOrder === opt.order;
                      return (
                        <button
                          key={`${opt.field}-${opt.order}`}
                          type="button"
                          onClick={() => {
                            setSortField(opt.field);
                            setSortOrder(opt.order);
                            setCurrentPage(1);
                            setIsSortDropdownOpen(false);
                          }}
                          className={`w-full px-3 py-1.5 text-left flex items-center justify-between text-xs transition-colors ${
                            isActive
                              ? 'bg-blue-50 text-blue-700 font-bold'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {isActive && <Check className="w-3.5 h-3.5 text-blue-600" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <ExportDropdown
                onExport={async (format: ExportFormat) => {
                  try {
                    const res = await fetch('/api/v1/data-collection/prospects/export', {
                      credentials: 'include',
                    });
                    if (res.ok) {
                      const csvText = await res.text();
                      if (csvText.trim()) {
                        exportCsvTextAsFormat(csvText, 'collected-prospects', 'Collected Prospects Export', format);
                        return;
                      }
                    }
                  } catch {}
                  exportTabularData({
                    filenamePrefix: 'collected-prospects',
                    title: 'Collected Prospects Export',
                    headers: ['Company / Name', 'Email', 'Phone', 'Source', 'Status'],
                    rows: prospects.map((p: any) => [
                      p.companyName || p.fullName || '—',
                      p.email || '—',
                      p.phone || '—',
                      p.source || '—',
                      p.status || '—',
                    ]),
                    format,
                  });
                }}
              />
            </div>
          </div>

          {/* Table Element */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/30">
                  <th className="py-3 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedRowIds.size > 0 && selectedRowIds.size === prospects.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedRowIds(new Set(prospects.map((p) => p._id)));
                        } else {
                          setSelectedRowIds(new Set());
                        }
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="py-3 px-4 font-semibold text-slate-600">Prospect Name</th>
                  <th className="py-3 px-4 font-semibold text-slate-600">Company</th>
                  <th className="py-3 px-4 font-semibold text-slate-600">Source</th>
                  <th className="py-3 px-4 font-semibold text-slate-600">Verification</th>
                  <th className="py-3 px-4 font-semibold text-slate-600 text-center">Duplicate</th>
                  <th className="py-3 px-4 font-semibold text-slate-600">Collected On</th>
                  <th className="py-3 px-4 font-semibold text-slate-600">Owner</th>
                  <th className="py-3 px-4 text-center font-semibold text-slate-600 w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400">
                      Loading prospects...
                    </td>
                  </tr>
                ) : prospects.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                          <Search className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-semibold text-slate-700">No prospect records found</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Try adjusting your filters or search terms</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  prospects.map((p) => {
                    const isSelected = selectedProspectId === p._id;
                    const initials = (p.assignedOwnerName || 'Aman S.')
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();

                    return (
                      <tr
                        key={p._id}
                        onClick={() => {
                          if (selectedProspectId === p._id) {
                            setSelectedProspectId(null);
                            setSelectedRowIds(new Set());
                          } else {
                            setSelectedProspectId(p._id);
                            setSelectedRowIds(new Set([p._id]));
                          }
                        }}
                        className={`hover:bg-blue-50/40 cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50/70 border-l-4 border-l-blue-600' : ''
                        }`}
                      >
                        <td
                          className="py-3.5 px-4 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected || selectedRowIds.has(p._id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedProspectId(p._id);
                                setSelectedRowIds(new Set([p._id]));
                              } else {
                                if (selectedProspectId === p._id) {
                                  setSelectedProspectId(null);
                                }
                                const next = new Set(selectedRowIds);
                                next.delete(p._id);
                                setSelectedRowIds(next);
                              }
                            }}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-navy-900">
                          {p.contactPerson?.name || p.companyName}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-[160px] truncate">
                          {p.companyName}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${getSourceBadgeClass(
                              p.source
                            )}`}
                          >
                            {p.source}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${getVerificationBadgeClass(
                              p.verificationStatus
                            )}`}
                          >
                            {p.verificationStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {p.isDuplicate || ['Possible', 'Confirmed'].includes(p.duplicateStatus) ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
                              Yes
                            </span>
                          ) : (
                            <span className="text-slate-400">No</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                          {p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Jan 27, 2025'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold text-[9px] flex items-center justify-center">
                              {initials}
                            </span>
                            <span className="text-slate-700 text-xs font-medium">
                              {p.assignedOwnerName || 'Aman S.'}
                            </span>
                          </div>
                        </td>
                        <td
                          className="py-3.5 px-4 text-center whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-center gap-1 relative">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProspectId(p._id);
                                setSelectedRowIds(new Set([p._id]));
                              }}
                              className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-slate-100 transition-colors"
                              title="View Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setProspectToEdit(p)}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                              title="Edit Prospect"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActionMenuOpenId((prev) => (prev === p._id ? null : p._id))
                              }
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                              title="More Actions"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>

                            {/* Dropdown Menu for 3 dots */}
                            {actionMenuOpenId === p._id && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 top-8 z-30 w-44 bg-white rounded-xl shadow-lg border border-slate-200 py-1 text-left text-xs animate-in fade-in-50 zoom-in-95 duration-100"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedProspectId(p._id);
                                    setSelectedRowIds(new Set([p._id]));
                                    setActionMenuOpenId(null);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                >
                                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                                  <span>View Details</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProspectToEdit(p);
                                    setActionMenuOpenId(null);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                >
                                  <Edit className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Edit Prospect</span>
                                </button>
                                {p.verificationStatus !== 'Verified' && p.verificationStatus !== 'Converted to Lead' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setActionMenuOpenId(null);
                                      await verifyProspect(p._id, 'Verified');
                                      loadProspects();
                                    }}
                                    className="w-full px-3 py-1.5 hover:bg-emerald-50 text-emerald-700 flex items-center gap-2"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Mark Verified</span>
                                  </button>
                                )}
                                {p.verificationStatus !== 'Converted to Lead' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setActionMenuOpenId(null);
                                      await convertProspectToLead(p._id);
                                      loadProspects();
                                    }}
                                    className="w-full px-3 py-1.5 hover:bg-blue-50 text-blue-700 flex items-center gap-2"
                                  >
                                    <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
                                    <span>Convert to Lead</span>
                                  </button>
                                )}
                                {p.isDuplicate && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setActionMenuOpenId(null);
                                      await resolveDuplicate(p._id, 'mark_unique');
                                      loadProspects();
                                    }}
                                    className="w-full px-3 py-1.5 hover:bg-amber-50 text-amber-700 flex items-center gap-2"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Mark Unique</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 bg-slate-50/20">
            <div>
              Showing {totalCount > 0 ? (currentPage - 1) * pageSize + 1 : 0} –{' '}
              {Math.min(currentPage * pageSize, totalCount)} of {totalCount} records
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span>Rows per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white font-medium focus:outline-none"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 font-semibold text-slate-700">
                  {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT SIDE: PROSPECT DETAILS DRAWER (Matching Reference 1 exactly!) */}
      {activeProspect && (
        <div className="w-full lg:w-96 bg-white border-l border-slate-200 flex flex-col h-full overflow-hidden shadow-lg animate-in slide-in-from-right duration-200">
          {/* Drawer Header */}
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-navy-900">Prospect Details</h3>
                <span className="text-[11px] font-mono text-slate-400">
                  Record: {activeProspect.prospectCode}
                </span>
              </div>
              <span
                className={`mt-1 inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getVerificationBadgeClass(
                  activeProspect.verificationStatus
                )}`}
              >
                {activeProspect.verificationStatus === 'Pending' ? 'Pending Verification' : activeProspect.verificationStatus}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedProspectId(null);
                setSelectedRowIds(new Set());
              }}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Prospect Avatar & Name */}
            <div className="flex items-center gap-3 pb-2 border-b border-slate-100">
              <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-bold text-base flex items-center justify-center shadow-xs">
                {(activeProspect.contactPerson?.name || activeProspect.companyName)
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-navy-900 truncate">
                  {activeProspect.contactPerson?.name || 'Contact Person'}
                </h4>
                <p className="text-xs text-slate-500 font-medium truncate">
                  {activeProspect.companyName}
                </p>
              </div>
            </div>

            {/* Contact Details List */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2.5 text-slate-600">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">Email:</span>
                <span className="font-semibold text-blue-600 truncate">
                  {activeProspect.contactPerson?.email || '—'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-slate-600">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">Phone:</span>
                <span className="font-semibold text-slate-800">
                  {activeProspect.contactPerson?.phone || '—'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-slate-600">
                <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">Company:</span>
                <span className="font-semibold text-navy-900">
                  {activeProspect.companyName}
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-slate-600">
                <Share2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">Source:</span>
                <span className="font-semibold text-slate-800">
                  {activeProspect.source}
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-slate-600">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">Collected On:</span>
                <span className="font-semibold text-slate-800">
                  {activeProspect.createdAt ? new Date(activeProspect.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Jan 27, 2025 at 10:24 AM'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-slate-600">
                <UserPlus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">Owner:</span>
                <span className="font-semibold text-slate-800">
                  {activeProspect.assignedOwnerName || 'Aman S.'}
                </span>
              </div>
            </div>

            {/* DUPLICATE CHECK CARD (Matches Layout 1) */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Duplicate Check</span>
                </h5>
                {activeProspect.isDuplicate && (
                  <button
                    type="button"
                    onClick={handleMarkUnique}
                    disabled={actionLoading}
                    className="text-[10px] font-bold text-blue-600 hover:underline"
                  >
                    Mark Unique
                  </button>
                )}
              </div>

              {activeProspect.isDuplicate ? (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-red-600">Possible duplicate found</p>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {activeProspect.duplicateDetails?.reason || 'Record matches an existing contact or lead.'}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-semibold text-emerald-700">No duplicates found</p>
                  <p className="text-[11px] text-slate-500">This prospect is unique in the system.</p>
                </div>
              )}
            </div>

            {/* VERIFICATION HISTORY TIMELINE (Matches Layout 1) */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-3">
              <h5 className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>Verification History</span>
              </h5>

              <div className="relative pl-5 space-y-3.5 border-l-2 border-slate-200 text-xs">
                {activeProspect.verificationHistory && activeProspect.verificationHistory.length > 0 ? (
                  activeProspect.verificationHistory.map((item, idx) => (
                    <div key={idx} className="relative">
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600 absolute -left-[26px] top-1 border-2 border-white" />
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy-900">{item.action}</span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(item.performedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.details}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-slate-400">No history events recorded yet.</p>
                )}
              </div>
            </div>

            {/* INTERNAL NOTES */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-3">
              <h5 className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-purple-600" />
                <span>Internal Notes</span>
              </h5>

              {activeProspect.notes && activeProspect.notes.length > 0 && (
                <div className="space-y-2 max-h-36 overflow-y-auto">
                  {activeProspect.notes.map((n, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-slate-50 text-xs text-slate-700">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                        <span className="font-semibold">{n.authorName}</span>
                        <span>{new Date(n.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="leading-relaxed">{n.text}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddNote} className="flex gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add a note..."
                  className="flex-1 px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  disabled={actionLoading || !noteInput.trim()}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
                >
                  Post
                </button>
              </form>
            </div>
          </div>

          {/* BOTTOM DRAWER ACTION (Verify & Convert to Lead) */}
          <div className="p-4 border-t border-slate-200 bg-slate-50/70">
            {activeProspect.status === 'Converted to Lead' || activeProspect.convertedLeadId ? (
              <div className="space-y-2">
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Converted to Lead</span>
                </div>
                {activeProspect.convertedLeadId && (
                  <Link
                    href={`/leads/${activeProspect.convertedLeadId}`}
                    className="w-full py-2 px-3 text-xs font-bold text-center text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>View Linked Lead</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleVerifyAndConvert}
                disabled={actionLoading}
                className="w-full py-2.5 px-4 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>{actionLoading ? 'Processing...' : 'Verify & Convert to Lead'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODALS */}
      <AddProspectModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={(newP) => {
          loadProspects();
          setSelectedProspectId(newP._id);
        }}
      />

      <EditProspectModal
        isOpen={!!prospectToEdit}
        prospect={prospectToEdit}
        onClose={() => setProspectToEdit(null)}
        onSuccess={() => {
          loadProspects();
        }}
      />
    </div>
  );
}
