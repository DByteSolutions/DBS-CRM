'use client';

import React, { useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { TeamHeader } from '@/components/modules/team/TeamHeader';
import { TeamKpiCards } from '@/components/modules/team/TeamKpiCards';
import { EmployeeDirectory } from '@/components/modules/team/EmployeeDirectory';
import { DepartmentTeamView } from '@/components/modules/team/DepartmentTeamView';
import { TeamActivityPanel } from '@/components/modules/team/TeamActivityPanel';
import { TeamFormModal } from '@/components/modules/team/TeamFormModal';
import { TeamMembershipModal } from '@/components/modules/team/TeamMembershipModal';
import { TeamDetailModal } from '@/components/modules/team/TeamDetailModal';
import { useTeam } from '@/context/TeamContext';
import { Team } from '@/types/team';

export default function TeamPage() {
  const { employees, teams, kpis, resetFilters } = useTeam();

  const [activeTab, setActiveTab] = useState<'directory' | 'departments' | 'activity'>('directory');
  const [isCreateTeamModalOpen, setIsCreateTeamModalOpen] = useState(false);
  const [isMembershipModalOpen, setIsMembershipModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [selectedTeamDetail, setSelectedTeamDetail] = useState<Team | null>(null);
  const [membershipDefaultTeam, setMembershipDefaultTeam] = useState<Team | null>(null);

  const handleOpenCreateTeamModal = () => {
    setEditingTeam(null);
    setIsCreateTeamModalOpen(true);
  };

  const handleOpenEditTeamModal = (team: Team) => {
    setEditingTeam(team);
    setIsCreateTeamModalOpen(true);
  };

  const handleOpenMembershipModal = (team?: Team) => {
    setMembershipDefaultTeam(team || null);
    setIsMembershipModalOpen(true);
  };

  const handleSelectTeamDetail = (team: Team) => {
    setSelectedTeamDetail(team);
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Module Header & View Tabs */}
        <TeamHeader
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onOpenCreateTeamModal={handleOpenCreateTeamModal}
          onOpenMembershipModal={() => handleOpenMembershipModal()}
          totalEmployeesCount={employees.length}
          totalTeamsCount={teams.length}
        />

        {/* Operational KPI Metric Cards */}
        <TeamKpiCards kpis={kpis} />

        {/* Tab Views */}
        {activeTab === 'directory' && (
          <EmployeeDirectory
            employees={employees}
            teams={teams}
            onResetFilters={resetFilters}
            hasActiveFilters={false}
          />
        )}

        {activeTab === 'departments' && (
          <DepartmentTeamView
            teams={teams}
            employees={employees}
            onOpenCreateTeamModal={handleOpenCreateTeamModal}
            onOpenEditTeamModal={handleOpenEditTeamModal}
            onOpenMembershipModal={handleOpenMembershipModal}
            onSelectTeamDetail={handleSelectTeamDetail}
          />
        )}

        {activeTab === 'activity' && (
          <TeamActivityPanel
            employees={employees}
            teams={teams}
          />
        )}
      </div>

      {/* Team Create / Edit Modal */}
      <TeamFormModal
        isOpen={isCreateTeamModalOpen}
        onClose={() => {
          setIsCreateTeamModalOpen(false);
          setEditingTeam(null);
        }}
        teamToEdit={editingTeam}
      />

      {/* Team Membership Management Modal */}
      <TeamMembershipModal
        isOpen={isMembershipModalOpen}
        onClose={() => {
          setIsMembershipModalOpen(false);
          setMembershipDefaultTeam(null);
        }}
        defaultTeam={membershipDefaultTeam}
      />

      {/* Team Details & Responsibilities Modal */}
      <TeamDetailModal
        isOpen={!!selectedTeamDetail}
        onClose={() => setSelectedTeamDetail(null)}
        team={selectedTeamDetail}
        employees={employees}
        onOpenManageMembers={(team) => {
          setSelectedTeamDetail(null);
          handleOpenMembershipModal(team);
        }}
        onOpenEditTeam={(team) => {
          setSelectedTeamDetail(null);
          handleOpenEditTeamModal(team);
        }}
      />
    </PageContainer>
  );
}
