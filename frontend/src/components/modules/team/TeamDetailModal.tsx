'use client';

import React from 'react';
import Link from 'next/link';
import {
  Layers,
  Users,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  ArrowRight,
  User,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Team, Employee } from '@/types/team';

interface TeamDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  team: Team | null;
  employees: Employee[];
  onOpenManageMembers: (team: Team) => void;
  onOpenEditTeam: (team: Team) => void;
}

export function TeamDetailModal({
  isOpen,
  onClose,
  team,
  employees,
  onOpenManageMembers,
  onOpenEditTeam,
}: TeamDetailModalProps) {
  if (!team) return null;

  const lead = employees.find((e) => e.id === team.leadEmployeeId);
  const members = team.memberEmployeeIds
    .map((id) => employees.find((e) => e.id === id))
    .filter(Boolean) as Employee[];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={team.name}
      description={`${team.department} Department • Created ${team.createdAt}`}
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-between w-full">
          <Link
            href={`/chat?team=${team.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors"
          >
            <span>Team Chat Channel</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onOpenEditTeam(team);
              }}
            >
              Edit Team
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onClose();
                onOpenManageMembers(team);
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              Manage Members
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Description Banner */}
        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Team Purpose & Operational Charter:
          </span>
          <p className="text-xs text-slate-700 leading-relaxed">
            {team.description}
          </p>
        </div>

        {/* Team Lead Card */}
        <div className="p-3 bg-white rounded-xl border border-indigo-100 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
              {lead ? lead.initials : 'TL'}
            </div>
            <div>
              <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider block">
                Designated Team Lead
              </span>
              <h4 className="font-bold text-sm text-navy-900">
                {team.leadEmployeeName}
              </h4>
              <span className="text-[11px] text-slate-500">
                {lead ? lead.designation : 'Lead'}
              </span>
            </div>
          </div>
          {lead && (
            <Link
              href={`/team/${lead.id}`}
              className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline font-semibold"
            >
              <span>View Profile</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          )}
        </div>

        {/* Responsibilities */}
        {team.responsibilities.length > 0 && (
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-700 block uppercase tracking-wider">
              Key Responsibilities:
            </span>
            <ul className="space-y-1.5 text-xs text-slate-600">
              {team.responsibilities.map((r, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Member Roster List */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <span className="text-xs font-bold text-slate-700 block uppercase tracking-wider">
            Assigned Squad Roster ({members.length}):
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
            {members.map((m) => (
              <Link
                key={m.id}
                href={`/team/${m.id}`}
                className="p-2.5 bg-slate-50 hover:bg-indigo-50/50 rounded-lg border border-slate-200 transition-colors flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                    {m.initials}
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 block truncate">
                      {m.fullName}
                    </span>
                    <span className="text-[10px] text-slate-400 block truncate">
                      {m.designation}
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
