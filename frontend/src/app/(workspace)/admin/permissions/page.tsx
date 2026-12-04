/**
 * Dream Byte Solutions — Roles & Permissions Management Page
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 * Route: /admin/permissions
 */

'use client';

import React, { useEffect, useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { usePermissions } from '@/context/PermissionContext';
import { PermissionsAccessRestricted } from '@/components/modules/permissions/PermissionsAccessRestricted';
import { PermissionsHeader, PermissionsTab } from '@/components/modules/permissions/PermissionsHeader';
import { PermissionsKpiCards } from '@/components/modules/permissions/PermissionsKpiCards';
import { RolesDirectory } from '@/components/modules/permissions/RolesDirectory';
import { PermissionMatrix } from '@/components/modules/permissions/PermissionMatrix';
import { EmployeeRoleDirectory } from '@/components/modules/permissions/EmployeeRoleDirectory';
import { EmployeeAccessPreview } from '@/components/modules/permissions/EmployeeAccessPreview';
import { PermissionsHistory } from '@/components/modules/permissions/PermissionsHistory';
import { RoleFormModal } from '@/components/modules/permissions/RoleFormModal';
import { AssignRoleModal } from '@/components/modules/permissions/AssignRoleModal';
import { CRMRole } from '@/types/permissions';
import { RolesPermissionsWorkspace } from '@/components/modules/permissions/RolesPermissionsWorkspace';

function LegacyAdminPermissionsPage() {
  const { canManagePermissions, roles, assignments } = usePermissions();

  const [activeTab, setActiveTab] = useState<PermissionsTab>('roles');
  const [selectedRoleIdForMatrix, setSelectedRoleIdForMatrix] = useState<string>('SUPER_ADMIN');
  const [selectedEmployeeIdForPreview, setSelectedEmployeeIdForPreview] = useState<string>('');

  // Role Form Modal State (Create, Edit, Duplicate)
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [roleModalMode, setRoleModalMode] = useState<'create' | 'edit' | 'duplicate'>('create');
  const [targetRoleForModal, setTargetRoleForModal] = useState<CRMRole | undefined>(undefined);

  // Assign Role Modal State
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [targetEmployeeIdForAssign, setTargetEmployeeIdForAssign] = useState<string>('');

  useEffect(() => {
    if (assignments.length > 0) {
      if (
        !selectedEmployeeIdForPreview ||
        !assignments.some((a) => a.employeeId === selectedEmployeeIdForPreview)
      ) {
        setSelectedEmployeeIdForPreview(assignments[0].employeeId);
      }
      if (
        !targetEmployeeIdForAssign ||
        !assignments.some((a) => a.employeeId === targetEmployeeIdForAssign)
      ) {
        setTargetEmployeeIdForAssign(assignments[0].employeeId);
      }
    }
  }, [assignments, selectedEmployeeIdForPreview, targetEmployeeIdForAssign]);

  // If user role preview is not SUPER_ADMIN, show restricted access gate
  if (!canManagePermissions) {
    return (
      <PageContainer>
        <PermissionsAccessRestricted />
      </PageContainer>
    );
  }

  // Handlers for switching tabs and opening modals
  const handleOpenCreateRole = () => {
    setRoleModalMode('create');
    setTargetRoleForModal(undefined);
    setIsRoleModalOpen(true);
  };

  const handleOpenEditRole = (role: CRMRole) => {
    setRoleModalMode('edit');
    setTargetRoleForModal(role);
    setIsRoleModalOpen(true);
  };

  const handleOpenDuplicateRole = (role: CRMRole) => {
    setRoleModalMode('duplicate');
    setTargetRoleForModal(role);
    setIsRoleModalOpen(true);
  };

  const handleSelectRoleForMatrix = (roleId: string) => {
    setSelectedRoleIdForMatrix(roleId);
    setActiveTab('matrix');
  };

  const handleOpenAssignModalForRole = (roleId: string) => {
    // Find an employee with this role or default to first
    const match = assignments.find((a) => a.assignedRoles.some((r) => r.roleId === roleId));
    setTargetEmployeeIdForAssign(match ? match.employeeId : assignments[0]?.employeeId || 'emp-aditya');
    setIsAssignModalOpen(true);
  };

  const handleOpenAssignModalForEmployee = (employeeId: string) => {
    setTargetEmployeeIdForAssign(employeeId);
    setIsAssignModalOpen(true);
  };

  const handleInspectEmployee = (employeeId: string) => {
    setSelectedEmployeeIdForPreview(employeeId);
    setActiveTab('preview');
  };

  const handleKpiCardClick = (
    target: 'roles' | 'custom_roles' | 'assignments' | 'unassigned' | 'active_roles' | 'history'
  ) => {
    switch (target) {
      case 'roles':
      case 'custom_roles':
      case 'active_roles':
        setActiveTab('roles');
        break;
      case 'assignments':
      case 'unassigned':
        setActiveTab('assignments');
        break;
      case 'history':
        setActiveTab('history');
        break;
      default:
        setActiveTab('roles');
    }
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header & Navigation Tabs */}
        <PermissionsHeader
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onCreateRoleClick={handleOpenCreateRole}
          onAssignRoleClick={() => {
            setTargetEmployeeIdForAssign(assignments[0]?.employeeId || 'emp-aditya');
            setIsAssignModalOpen(true);
          }}
        />

        {/* 6 Data-driven KPI Summary Cards */}
        <PermissionsKpiCards onCardClick={handleKpiCardClick} />

        {/* Tab Content Panes */}
        {activeTab === 'roles' && (
          <RolesDirectory
            onSelectRoleForMatrix={handleSelectRoleForMatrix}
            onEditRoleClick={handleOpenEditRole}
            onDuplicateRoleClick={handleOpenDuplicateRole}
            onAssignRoleClick={handleOpenAssignModalForRole}
          />
        )}

        {activeTab === 'matrix' && (
          <PermissionMatrix initialRoleId={selectedRoleIdForMatrix} />
        )}

        {activeTab === 'assignments' && (
          <EmployeeRoleDirectory onInspectEmployee={handleInspectEmployee} />
        )}

        {activeTab === 'preview' && (
          <EmployeeAccessPreview
            initialEmployeeId={selectedEmployeeIdForPreview}
            onOpenManageRoles={handleOpenAssignModalForEmployee}
          />
        )}

        {activeTab === 'history' && <PermissionsHistory />}

        {/* Modals */}
        {isRoleModalOpen && (
          <RoleFormModal
            isOpen={isRoleModalOpen}
            onClose={() => setIsRoleModalOpen(false)}
            mode={roleModalMode}
            targetRole={targetRoleForModal}
            onSuccess={(newRoleId) => {
              setSelectedRoleIdForMatrix(newRoleId);
              setActiveTab('matrix');
            }}
          />
        )}

        {isAssignModalOpen && (
          <AssignRoleModal
            isOpen={isAssignModalOpen}
            onClose={() => setIsAssignModalOpen(false)}
            employeeId={targetEmployeeIdForAssign}
          />
        )}
      </div>
    </PageContainer>
  );
}

export default function AdminPermissionsPage() {
  return <RolesPermissionsWorkspace />;
}
