'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  User,
  Briefcase,
  FileText,
  Clock,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Building2,
  ShieldCheck,
  KeyRound,
  DollarSign,
  Pencil,
  Power,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Users,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import {
  EmployeeAdminProfile,
  fetchEmployeeAdminProfile,
  resolveAvatarSrc,
} from '@/lib/employeeAdminApi';
import { SendEmailDialog } from '@/components/modules/email/SendEmailDialog';

type ProfileTab = 'overview' | 'documents' | 'activity';

function statusBadgeClass(status: string) {
  switch (status) {
    case 'Active':
      return 'bg-[#E5F8F3] text-[#0CA58A] border-[#B6EDE1]';
    case 'Probation':
      return 'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]';
    case 'Notice Period':
      return 'bg-[#FFEDD5] text-[#C2410C] border-[#FED7AA]';
    case 'Inactive':
    case 'Exited':
      return 'bg-[#FFEAF0] text-[#DC526A] border-[#FBCFE8]';
    default:
      return 'bg-[#EEF2FF] text-[#4655F5] border-[#DCE3FA]';
  }
}

export default function ViewEmployeeProfilePage() {
  const params = useParams();
  const employeeId = String(params?.id || '');

  const [profile, setProfile] = useState<EmployeeAdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [isSendEmailOpen, setIsSendEmailOpen] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!employeeId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await fetchEmployeeAdminProfile(employeeId);
      setProfile(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employee profile.');
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  if (loading) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#E6E9F5] animate-pulse space-y-4">
          <div className="h-6 w-48 bg-[#EDF1FA] rounded" />
          <div className="h-24 bg-[#F5F7FD] rounded-xl" />
          <div className="h-64 bg-[#F5F7FD] rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  if (error || !profile) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#FBCFE8] text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-[#DC526A] mx-auto" />
          <p className="text-sm font-semibold text-[#202844]">
            {error || 'Employee profile not found.'}
          </p>
          <Link
            href="/admin/employees"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3546F3] text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Employee Management
          </Link>
        </div>
      </PageContainer>
    );
  }

  const { employee, account, permissions, documents, activityHistory } = profile;
  const avatarSrc = resolveAvatarSrc(employee.avatarUrl);
  const primaryRoleName =
    permissions.assignedRoles[0]?.name || account?.primaryRole || 'Employee';
  const addressParts = [
    employee.address?.line1,
    employee.address?.line2,
    employee.address?.city,
    employee.address?.state,
    employee.address?.pinCode,
    employee.address?.country,
  ].filter(Boolean);

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Breadcrumb & Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#64718A] mb-1.5">
              <Link href="/admin/employees" className="hover:text-[#3546F3]">
                Employee Management
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#202844]">Employee Profile</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] text-[#3546F3] flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#202844]">Employee Profile</h1>
                <p className="text-xs text-[#64718A]">
                  View complete employee information, employment details, documents and activity.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/employees"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Employee Management
            </Link>
            <button
              type="button"
              onClick={() => setIsSendEmailOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
            >
              <Mail className="w-3.5 h-3.5" /> Send Email
            </button>
            <Link
              href={`/admin/employees/${employee.id}/edit`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white text-xs font-semibold shadow-sm hover:opacity-95"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit Employee
            </Link>
          </div>
        </div>

        {/* Main 2-column grid matching Approved Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left 2 Columns */}
          <div className="xl:col-span-2 space-y-4">
            {/* Employee Summary Banner */}
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={employee.fullName}
                    className="w-20 h-20 rounded-2xl object-cover border border-[#E6E9F5]"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#3546F3] to-[#0CA58A] text-white flex items-center justify-center text-2xl font-bold">
                    {employee.initials}
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-lg font-bold text-[#202844]">{employee.fullName}</h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadgeClass(
                        employee.employmentStatus
                      )}`}
                    >
                      {employee.employmentStatus}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64718A]">
                    <span className="font-semibold text-[#202844]">{employee.employeeCode}</span>
                    <span>{employee.designation}</span>
                    <span>{employee.department}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64718A]">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-[#3546F3]" /> {employee.workEmail}
                    </span>
                    {employee.workPhone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-[#0CA58A]" /> {employee.workPhone}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#64718A]" /> Joined {employee.joinDate}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/payroll/salary-setup/${employee.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
                >
                  <DollarSign className="w-3.5 h-3.5 text-[#3546F3]" /> Salary & Payroll
                </Link>
                <Link
                  href={`/admin/employees/${employee.id}/permissions`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0CA58A]" /> Permissions
                </Link>
                <Link
                  href={`/admin/employees/${employee.id}/reset-password`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#D97706]" /> Reset Password
                </Link>
                <Link
                  href={`/admin/employees/${employee.id}/deactivate`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FBCFE8] text-xs font-semibold text-[#DC526A] hover:bg-[#FFEAF0]"
                >
                  <Power className="w-3.5 h-3.5" />
                  {employee.employmentStatus === 'Inactive' ||
                  employee.employmentStatus === 'Exited'
                    ? 'Reactivate'
                    : 'Deactivate'}
                </Link>
              </div>
            </div>

            {/* Section Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white shadow-sm'
                    : 'bg-white border border-[#E6E9F5] text-[#202844] hover:bg-[#F7F8FF]'
                }`}
              >
                <User className="w-3.5 h-3.5" /> Profile Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('documents')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'documents'
                    ? 'bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white shadow-sm'
                    : 'bg-white border border-[#E6E9F5] text-[#202844] hover:bg-[#F7F8FF]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> Documents ({documents.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('activity')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'activity'
                    ? 'bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white shadow-sm'
                    : 'bg-white border border-[#E6E9F5] text-[#202844] hover:bg-[#F7F8FF]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" /> Activity History ({activityHistory.length})
              </button>
            </div>

            {activeTab === 'overview' && (
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-6">
                {/* Personal Details */}
                <div>
                  <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#F1F3FA]">
                    <User className="w-4 h-4 text-[#3546F3]" />
                    <h3 className="text-sm font-bold text-[#202844]">Personal Details</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Full Name</span>
                      <span className="font-semibold text-[#202844]">{employee.fullName}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Date of Birth</span>
                      <span className="font-semibold text-[#202844]">
                        {employee.dateOfBirth || 'Not recorded'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Email Address</span>
                      <span className="font-semibold text-[#202844] break-all">
                        {employee.workEmail}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Gender</span>
                      <span className="font-semibold text-[#202844]">
                        {employee.gender || 'Not specified'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Phone Number</span>
                      <span className="font-semibold text-[#202844]">
                        {employee.workPhone || 'Not provided'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Address</span>
                      <span className="font-semibold text-[#202844]">
                        {addressParts.length > 0 ? addressParts.join(', ') : 'Not recorded'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Alternate Phone</span>
                      <span className="font-semibold text-[#202844]">
                        {employee.alternatePhone || 'Not provided'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Employment Details */}
                <div>
                  <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#F1F3FA]">
                    <Briefcase className="w-4 h-4 text-[#3546F3]" />
                    <h3 className="text-sm font-bold text-[#202844]">Employment Details</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Employee ID</span>
                      <span className="font-semibold text-[#202844]">{employee.employeeCode}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Joining Date</span>
                      <span className="font-semibold text-[#202844]">{employee.joinDate}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Department</span>
                      <span className="font-semibold text-[#202844]">{employee.department}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Employment Status</span>
                      <span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadgeClass(
                            employee.employmentStatus
                          )}`}
                        >
                          {employee.employmentStatus}
                        </span>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Designation</span>
                      <span className="font-semibold text-[#202844]">{employee.designation}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Work Arrangement</span>
                      <span className="font-semibold text-[#202844]">
                        {employee.workArrangement}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Reporting Manager</span>
                      <span className="font-semibold text-[#202844]">
                        {employee.reportingManager?.fullName || 'Unassigned'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Office Location</span>
                      <span className="font-semibold text-[#202844]">{employee.location}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Employment Type</span>
                      <span className="font-semibold text-[#202844]">
                        {employee.employmentType}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-[#64718A]">Official Work Email</span>
                      <span className="font-semibold text-[#202844] break-all">
                        {employee.workEmail}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'documents' && (
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-[#F1F3FA]">
                  <h3 className="text-sm font-bold text-[#202844]">Employee Documents</h3>
                  <Link
                    href="/admin/documents"
                    className="text-xs font-semibold text-[#3546F3] hover:underline"
                  >
                    Open Document Vault →
                  </Link>
                </div>
                {documents.length === 0 ? (
                  <p className="text-xs text-[#64718A] py-6 text-center">
                    No documents uploaded for this employee yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1F3FA]">
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#202844]">{doc.title || doc.fileName}</p>
                          <p className="text-[11px] text-[#64718A]">
                            {doc.documentType} · {doc.fileName}
                          </p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EEF2FF] text-[#4655F5]">
                          {doc.verificationStatus}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-[#202844] pb-3 border-b border-[#F1F3FA]">
                  Recent Audit & Activity History
                </h3>
                {activityHistory.length === 0 ? (
                  <p className="text-xs text-[#64718A] py-6 text-center">
                    No administrative activity recorded for this employee yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1F3FA]">
                    {activityHistory.map((item) => (
                      <div key={item.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                        <div>
                          <p className="font-semibold text-[#202844]">{item.action}</p>
                          <p className="text-[11px] text-[#64718A]">
                            {item.reason || `${item.targetResource} (${item.actorRole})`}
                          </p>
                        </div>
                        <span className="text-[11px] text-[#64718A] shrink-0">
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Employment Summary + Reporting & Access */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#F1F3FA]">
                <Building2 className="w-4 h-4 text-[#3546F3]" />
                <h3 className="text-sm font-bold text-[#202844]">Employment Summary</h3>
              </div>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#64718A]">Employee ID</span>
                  <span className="font-semibold text-[#202844]">{employee.employeeCode}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64718A]">Designation</span>
                  <span className="font-semibold text-[#202844]">{employee.designation}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64718A]">Department</span>
                  <span className="font-semibold text-[#202844]">{employee.department}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64718A]">Joining Date</span>
                  <span className="font-semibold text-[#202844]">{employee.joinDate}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64718A]">Employment Status</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadgeClass(
                      employee.employmentStatus
                    )}`}
                  >
                    {employee.employmentStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64718A]">Work Arrangement</span>
                  <span className="font-semibold text-[#202844]">{employee.workArrangement}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64718A]">Location</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#202844]">
                    <MapPin className="w-3 h-3 text-[#64718A]" /> {employee.location}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#F1F3FA]">
                <ShieldCheck className="w-4 h-4 text-[#0CA58A]" />
                <h3 className="text-sm font-bold text-[#202844]">Reporting & Access</h3>
              </div>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64718A]">Reports To</span>
                  {employee.reportingManager ? (
                    <Link
                      href={`/admin/employees/${employee.reportingManager.id}`}
                      className="inline-flex items-center gap-2 font-semibold text-[#202844] hover:text-[#3546F3]"
                    >
                      <span className="w-6 h-6 rounded-full bg-[#EAF0FF] text-[#3546F3] flex items-center justify-center text-[10px] font-bold">
                        {employee.reportingManager.initials}
                      </span>
                      <span>{employee.reportingManager.fullName}</span>
                    </Link>
                  ) : (
                    <span className="text-[#64718A]">Unassigned</span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64718A]">System Role</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#4655F5] text-[11px] font-semibold">
                    {primaryRoleName}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64718A]">CRM Access</span>
                  {account ? (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        account.status === 'ACTIVE'
                          ? 'bg-[#E5F8F3] text-[#0CA58A]'
                          : 'bg-[#FFEAF0] text-[#DC526A]'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" /> {account.status}
                    </span>
                  ) : (
                    <span className="text-[#64718A]">Not Provisioned</span>
                  )}
                </div>
                {employee.team && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#64718A]">Assigned Team</span>
                    <span className="font-semibold text-[#202844]">{employee.team.name}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <SendEmailDialog
        isOpen={isSendEmailOpen}
        onClose={() => setIsSendEmailOpen(false)}
        relatedModule="employee"
        relatedRecordId={employee.id}
        defaultTo={employee.workEmail}
        recordLabel={`${employee.employeeCode} — ${employee.fullName}`}
        onSent={loadProfile}
      />
    </PageContainer>
  );
}
