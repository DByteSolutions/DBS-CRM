'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Kanban,
  Plus,
  Calendar,
  Building,
  User,
  MoreVertical,
  CheckCircle,
  XCircle,
  Clock,
  Filter,
  Search,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { DealRecord, fetchDeals, changeDealStage } from '@/lib/dealsApi';
import {
  CreateOpportunityModal,
  ChangeStageModal,
  MarkWonModal,
  MarkLostModal,
} from './OpportunityModals';

const KANBAN_STAGES = [
  {
    key: 'Qualification',
    label: 'Qualification',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
    headerBg: 'bg-blue-50/70',
    dotColor: 'bg-blue-500',
  },
  {
    key: 'Discovery',
    label: 'Discovery',
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    headerBg: 'bg-indigo-50/70',
    dotColor: 'bg-indigo-500',
  },
  {
    key: 'Proposal Sent',
    label: 'Proposal Sent',
    color: 'bg-purple-50 text-purple-700 border-purple-200',
    headerBg: 'bg-purple-50/70',
    dotColor: 'bg-purple-500',
  },
  {
    key: 'Negotiation',
    label: 'Negotiation',
    color: 'bg-amber-50 text-amber-700 border-amber-200',
    headerBg: 'bg-amber-50/70',
    dotColor: 'bg-amber-500',
  },
  {
    key: 'Closed Won',
    label: 'Closed Won',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    headerBg: 'bg-emerald-50/70',
    dotColor: 'bg-emerald-500',
  },
  {
    key: 'Closed Lost',
    label: 'Closed Lost',
    color: 'bg-rose-50 text-rose-700 border-rose-200',
    headerBg: 'bg-rose-50/70',
    dotColor: 'bg-rose-500',
  },
];

const SERVICE_TYPES = [
  'All Types',
  'Web Development',
  'Mobile Applications',
  'CRM/SaaS',
  'IT Consulting',
  'Digital Marketing',
  'Others',
];

export function PipelineKanbanView() {
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState('All Types');
  const [search, setSearch] = useState('');

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createStage, setCreateStage] = useState('Qualification');
  const [selectedDeal, setSelectedDeal] = useState<DealRecord | null>(null);
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [isWonModalOpen, setIsWonModalOpen] = useState(false);
  const [isLostModalOpen, setIsLostModalOpen] = useState(false);

  // Drag and drop state
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);

  const loadDeals = async () => {
    try {
      setLoading(true);
      const res = await fetchDeals({ limit: 100 });
      setDeals(res.deals || []);
    } catch (err) {
      console.error('Failed to load deals for kanban', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeals();
  }, []);

  const filteredDeals = deals.filter((deal) => {
    if (selectedType !== 'All Types' && deal.serviceType !== selectedType) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchTitle = deal.title.toLowerCase().includes(q);
      const matchCompany = deal.companyName.toLowerCase().includes(q);
      const matchOwner = deal.ownerName?.toLowerCase().includes(q);
      if (!matchTitle && !matchCompany && !matchOwner) return false;
    }
    return true;
  });

  const getStageDeals = (stageKey: string) => {
    return filteredDeals.filter((d) => {
      if (stageKey === 'Proposal Sent') {
        return d.stage === 'Proposal Sent' || d.stage === 'Proposal';
      }
      if (stageKey === 'Closed Won') {
        return d.stage === 'Closed Won' || d.stage === 'Won';
      }
      if (stageKey === 'Closed Lost') {
        return d.stage === 'Closed Lost' || d.stage === 'Lost';
      }
      return d.stage === stageKey;
    });
  };

  const getStageTotal = (stageDeals: DealRecord[]) => {
    return stageDeals.reduce((sum, d) => sum + (d.dealValueRupees || 0), 0);
  };

  const handleDragStart = (e: React.DragEvent, dealId: string) => {
    e.dataTransfer.setData('text/plain', dealId);
    setDraggedDealId(dealId);
  };

  const handleDragOver = (e: React.DragEvent, stageKey: string) => {
    e.preventDefault();
    setDragOverStage(stageKey);
  };

  const handleDragLeave = (stageKey: string) => {
    if (dragOverStage === stageKey) {
      setDragOverStage(null);
    }
  };

  const handleDrop = async (e: React.DragEvent, stageKey: string) => {
    e.preventDefault();
    setDragOverStage(null);
    const dealId = e.dataTransfer.getData('text/plain') || draggedDealId;
    if (!dealId) return;

    const targetDeal = deals.find((d) => d._id === dealId);
    if (!targetDeal || targetDeal.stage === stageKey) return;

    // Optimistic update
    setDeals((prev) =>
      prev.map((d) => (d._id === dealId ? { ...d, stage: stageKey } : d))
    );

    try {
      await changeDealStage(dealId, { stage: stageKey });
      loadDeals();
    } catch (err) {
      console.error('Failed to change stage on drop', err);
      loadDeals(); // revert
    } finally {
      setDraggedDealId(null);
    }
  };

  const formatLakhCrore = (num: number) => {
    if (num >= 10000000) {
      return `₹ ${(num / 10000000).toFixed(2)} Cr`;
    }
    if (num >= 100000) {
      return `₹ ${(num / 100000).toFixed(2)} L`;
    }
    return `₹ ${num.toLocaleString('en-IN')}`;
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 mb-1">
            <span>Sales Pipeline</span>
            <span>/</span>
            <span>Pipeline Board</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Pipeline Board</h1>
          <p className="text-xs text-slate-500 mt-1">
            Visual view of opportunities across your sales stages. Drag and drop cards to update stages.
          </p>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search deals..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 w-44 md:w-56"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Service:</span>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {SERVICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => {
              setCreateStage('Qualification');
              setIsCreateOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm hover:shadow transition"
          >
            <Plus className="w-4 h-4" />
            <span>Create Opportunity</span>
          </button>
        </div>
      </div>

      {/* Kanban Board Columns Container */}
      <div className="flex gap-4 overflow-x-auto pb-6 scrollbar-thin scrollbar-thumb-slate-200">
        {KANBAN_STAGES.map((col) => {
          const colDeals = getStageDeals(col.key);
          const colTotal = getStageTotal(colDeals);
          const isOver = dragOverStage === col.key;

          return (
            <div
              key={col.key}
              onDragOver={(e) => handleDragOver(e, col.key)}
              onDragLeave={() => handleDragLeave(col.key)}
              onDrop={(e) => handleDrop(e, col.key)}
              className={`flex-shrink-0 w-72 md:w-80 bg-slate-50/70 rounded-2xl border ${
                isOver ? 'border-blue-500 ring-2 ring-blue-200 bg-blue-50/20' : 'border-slate-200/80'
              } flex flex-col transition-all duration-150`}
            >
              {/* Column Header */}
              <div className="p-3.5 border-b border-slate-200/70 bg-white rounded-t-2xl">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                    <h3 className="text-xs font-bold text-slate-800">{col.label}</h3>
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-slate-100 text-slate-600 rounded-md">
                      {colDeals.length}
                    </span>
                  </div>
                </div>
                <div className="text-[11px] font-bold text-slate-700 tracking-tight">
                  {formatLakhCrore(colTotal)}
                </div>
              </div>

              {/* Column Cards List */}
              <div className="p-3 flex-1 space-y-3 overflow-y-auto max-h-[calc(100vh-320px)] min-h-[300px]">
                {colDeals.length === 0 ? (
                  <div className="h-32 flex flex-col items-center justify-center text-slate-400 border border-dashed border-slate-200 rounded-xl text-center p-3">
                    <p className="text-xs font-medium">No opportunities</p>
                    <p className="text-[10px] text-slate-400">Drag deals here or add new</p>
                  </div>
                ) : (
                  colDeals.map((deal) => {
                    const initials = deal.ownerName
                      ? deal.ownerName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .toUpperCase()
                          .slice(0, 2)
                      : 'DB';

                    return (
                      <div
                        key={deal._id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, deal._id)}
                        className="bg-white p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 shadow-sm hover:shadow-md transition-all cursor-grab active:cursor-grabbing group relative"
                      >
                        {/* Title and Action */}
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <Link
                            href={`/deals/${deal._id}`}
                            className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition line-clamp-2"
                          >
                            {deal.title}
                          </Link>
                          <button
                            onClick={() => {
                              setSelectedDeal(deal);
                              setIsStageModalOpen(true);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-slate-600 rounded hover:bg-slate-100 transition"
                            title="Change stage"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Amount */}
                        <div className="text-sm font-bold text-slate-900 mb-2">
                          ₹ {deal.dealValueRupees.toLocaleString('en-IN')}
                        </div>

                        {/* Company / Client */}
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-2 truncate">
                          <Building className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{deal.companyName}</span>
                        </div>

                        {/* Service Type Pill */}
                        <div className="mb-3">
                          <span className="inline-block px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-600 rounded-md">
                            {deal.serviceType}
                          </span>
                        </div>

                        {/* Footer: Date & Owner Avatar */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[10px] text-slate-400">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            <span>
                              {deal.expectedCloseDate
                                ? new Date(deal.expectedCloseDate).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  })
                                : 'No date'}
                            </span>
                          </div>

                          <div
                            title={deal.ownerName || 'Unassigned'}
                            className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-[10px] flex items-center justify-center shadow-xs"
                          >
                            {initials}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add Opportunity Footer */}
              <div className="p-2 border-t border-slate-200/70 bg-white/70 rounded-b-2xl">
                <button
                  onClick={() => {
                    setCreateStage(col.key);
                    setIsCreateOpen(true);
                  }}
                  className="w-full py-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 hover:bg-blue-50/70 rounded-xl transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Opportunity</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modals */}
      <CreateOpportunityModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={loadDeals}
        initialStage={createStage}
      />

      <ChangeStageModal
        deal={selectedDeal}
        isOpen={isStageModalOpen}
        onClose={() => {
          setIsStageModalOpen(false);
          setSelectedDeal(null);
        }}
        onSuccess={loadDeals}
      />

      <MarkWonModal
        deal={selectedDeal}
        isOpen={isWonModalOpen}
        onClose={() => {
          setIsWonModalOpen(false);
          setSelectedDeal(null);
        }}
        onSuccess={loadDeals}
      />

      <MarkLostModal
        deal={selectedDeal}
        isOpen={isLostModalOpen}
        onClose={() => {
          setIsLostModalOpen(false);
          setSelectedDeal(null);
        }}
        onSuccess={loadDeals}
      />
    </div>
  );
}
