'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { GitBranch, Users, Building2, ArrowUpRight, UserCheck } from 'lucide-react';
import { fetchTeams, TeamRecord } from '@/lib/teamsApi';

export function TeamsReportingTab() {
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const res = await fetchTeams({ limit: 50, status: 'Active' });
        if (active) setTeams(res.items || []);
      } catch (err: any) {
        if (active) setError(err?.message || 'Unable to load teams.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="crm-glass-card rounded-2xl p-8 text-center text-xs text-[#64718A]">
        Loading teams and reporting structure...
      </div>
    );
  }

  if (error) {
    return (
      <div className="crm-glass-card rounded-2xl p-6 text-center text-xs text-[#DC526A]">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="crm-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#202844]">Teams &amp; Reporting Structure</h2>
          <p className="text-xs text-[#64718A]">
            Organizational team memberships and reporting hierarchy (RBAC grants remain separate).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/team/hierarchy"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844]"
          >
            <GitBranch className="w-3.5 h-3.5 text-[#4655F5]" />
            <span>Open Reporting Hierarchy</span>
          </Link>
          <Link
            href="/team"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4655F5] hover:bg-[#3546E8] text-xs font-semibold text-white"
          >
            <span>Manage Teams</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {teams.length === 0 ? (
        <div className="crm-glass-card rounded-2xl p-8 text-center text-xs text-[#64718A]">
          No active teams found. Create a team in Team Management to organize members.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {teams.map((team) => (
            <div key={team.id} className="crm-glass-card rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[#202844]">{team.name}</div>
                  <div className="text-[11px] text-[#64718A] font-mono">{team.code}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[10px] font-semibold">
                  {team.directMembersCount} members
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-[#64718A]">
                <div className="flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5 text-[#7C879B]" />
                  <span>{team.department}</span>
                </div>
                <div className="flex items-center gap-2">
                  <UserCheck className="w-3.5 h-3.5 text-[#0CA58A]" />
                  <span>
                    Lead:{' '}
                    <strong className="text-[#202844]">
                      {team.teamLead?.fullName || 'Unassigned'}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6E9F5] flex items-center justify-between">
                <span className="text-[11px] text-[#7C879B] flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {team.cumulativeMembersCount} total in branch
                </span>
                <Link
                  href={`/team/${team.id}`}
                  className="text-xs font-semibold text-[#4655F5] hover:underline"
                >
                  View Team →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
