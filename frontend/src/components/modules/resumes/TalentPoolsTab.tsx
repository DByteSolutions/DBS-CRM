'use client';

import React from 'react';
import { Layers, Plus, Users } from 'lucide-react';
import { TalentPoolItem } from '@/lib/candidatesApi';

export function TalentPoolsTab({
  pools,
  canCreate,
  onCreatePool,
  onSelectPool,
}: {
  pools: TalentPoolItem[];
  canCreate: boolean;
  onCreatePool: () => void;
  onSelectPool: (poolId: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="crm-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#202844]">Talent Pools</h2>
          <p className="text-xs text-[#64718A]">
            Group canonical candidates by role, skills, or hiring campaign without duplicating records.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={onCreatePool}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Talent Pool</span>
          </button>
        )}
      </div>

      {pools.length === 0 ? (
        <div className="crm-glass-card rounded-2xl p-8 text-center text-xs text-[#64718A]">
          No talent pools created yet. Create a pool to organize shortlisted candidates.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pools.map((pool) => (
            <div key={pool.id} className="crm-glass-card rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EAF0FF] text-[#4655F5] flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#202844]">{pool.name}</div>
                    <div className="text-[11px] text-[#64718A]">{pool.roleFocus || 'General'}</div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#F4F6FC] text-[#64718A] text-[10px] font-semibold">
                  {pool.visibility}
                </span>
              </div>

              {pool.skills.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {pool.skills.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-md bg-[#F4F6FC] text-[#202844] text-[10px] font-medium"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-[#E6E9F5] flex items-center justify-between text-xs">
                <span className="text-[#64718A] inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {pool.candidateCount} candidate(s)
                </span>
                <button
                  type="button"
                  onClick={() => onSelectPool(pool.id)}
                  className="text-xs font-semibold text-[#4655F5] hover:underline cursor-pointer"
                >
                  View Candidates →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
