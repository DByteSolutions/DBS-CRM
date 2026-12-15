'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  KeyRound,
  MapPin,
  Power,
  Save,
  Shield,
  Trash2,
  User,
  Briefcase,
  AlertCircle,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import {
  EmployeeAdminProfile,
  fetchEmployeeAdminProfile,
  removeEmployeeAvatar,
  resolveAvatarSrc,
  updateEmployeeAdminProfile,
  uploadEmployeeAvatar,
} from '@/lib/employeeAdminApi';
import { fetchEmployeeDirectory } from '@/lib/accountsApi';
import { getMergedCatalog } from '@/lib/employeeCatalogs';

type EditTab = 'personal' | 'employment' | 'access' | 'documents' | 'activity';

const DEPARTMENTS = [
  'Development',
  'Sales & Business Development',
  'Design',
  'Project Operations',
  'Human Resources',
  'Finance',
] as const;

const STATUSES = ['Active', 'Probation', 'Notice Period', 'Inactive', 'Exited'] as const;
const ARRANGEMENTS = ['In Office', 'Remote', 'Hybrid'] as const;
const EMPLOYMENT_TYPES = [
  'Full-time Permanent',
  'Contract',
  'Intern',
  'Consultant',
] as const;

export default function EditEmployeePage() {
  const params = useParams();
  const router = useRouter();
  const employeeId = String(params?.id || '');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [profile, setProfile] = useState<EmployeeAdminProfile | null>(null);
  const [managers, setManagers] = useState<
    Array<{ id: string; fullName: string; employeeCode: string; designation: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<EditTab>('personal');
  const [dirty, setDirty] = useState(false);

  // Form state
  const [fullName, setFullName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [workPhone, setWorkPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [country, setCountry] = useState('India');
  const [department, setDepartment] = useState<string>('Project Operations');
  const [designation, setDesignation] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState<string>('Active');
  const [workArrangement, setWorkArrangement] = useState<string>('In Office');
  const [employmentType, setEmploymentType] = useState<string>('Full-time Permanent');
  const [location, setLocation] = useState('Gurugram');
  const [joinDate, setJoinDate] = useState('');
  const [reportingManagerId, setReportingManagerId] = useState<string>('');
  const [skillsText, setSkillsText] = useState('');

  const hydrateForm = useCallback((data: EmployeeAdminProfile) => {
    const e = data.employee;
    setFullName(e.fullName);
    setWorkEmail(e.workEmail);
    setWorkPhone(e.workPhone);
    setAlternatePhone(e.alternatePhone);
    setDateOfBirth(e.dateOfBirth);
    setGender(e.gender);
    setLine1(e.address?.line1 ?? '');
    setLine2(e.address?.line2 ?? '');
    setCity(e.address?.city ?? '');
    setStateName(e.address?.state ?? '');
    setPinCode(e.address?.pinCode ?? '');
    setCountry(e.address?.country ?? 'India');
    setDepartment(e.department);
    setDesignation(e.designation);
    setEmploymentStatus(e.employmentStatus);
    setWorkArrangement(e.workArrangement);
    setEmploymentType(e.employmentType);
    setLocation(e.location);
    setJoinDate(e.joinDate);
    setReportingManagerId(e.reportingManager?.id ?? '');
    setSkillsText((e.skills ?? []).join(', '));
    setDirty(false);
  }, []);

  const loadData = useCallback(async () => {
    if (!employeeId) return;
    try {
      setLoading(true);
      setError(null);
      const [data, dir] = await Promise.all([
        fetchEmployeeAdminProfile(employeeId),
        fetchEmployeeDirectory({ limit: 100 }).catch(() => ({ items: [] })),
      ]);
      setProfile(data);
      hydrateForm(data);
      const managerList = Array.isArray(dir) ? dir : dir?.items ?? [];
      setManagers(managerList.filter((m) => m.id !== employeeId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employee.');
    } finally {
      setLoading(false);
    }
  }, [employeeId, hydrateForm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !workEmail.trim()) {
      setError('Full name and official work email are required.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      setSuccessMsg(null);
      const updated = await updateEmployeeAdminProfile(employeeId, {
        fullName: fullName.trim(),
        workEmail: workEmail.trim(),
        workPhone: workPhone.trim(),
        alternatePhone: alternatePhone.trim(),
        dateOfBirth: dateOfBirth.trim(),
        gender: gender.trim(),
        address: {
          line1: line1.trim(),
          line2: line2.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
          country: country.trim(),
        },
        department,
        designation: designation.trim(),
        employmentStatus,
        workArrangement,
        employmentType,
        location: location.trim(),
        joinDate: joinDate.trim(),
        reportingManagerId: reportingManagerId || null,
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setProfile(updated);
      hydrateForm(updated);
      setSuccessMsg('Employee profile changes saved to MongoDB.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Avatar image must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setUploadingAvatar(true);
        setError(null);
        const result = await uploadEmployeeAvatar(employeeId, {
          fileName: file.name,
          mimeType: file.type,
          fileBase64: String(reader.result || ''),
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                employee: { ...prev.employee, avatarUrl: result.avatarUrl },
              }
            : prev
        );
        setSuccessMsg('Profile photo updated.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to upload avatar.');
      } finally {
        setUploadingAvatar(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = async () => {
    try {
      setUploadingAvatar(true);
      await removeEmployeeAvatar(employeeId);
      setProfile((prev) =>
        prev ? { ...prev, employee: { ...prev.employee, avatarUrl: '' } } : prev
      );
      setSuccessMsg('Profile photo removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove avatar.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  if (loading || !profile) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#E6E9F5] animate-pulse space-y-4">
          <div className="h-6 w-48 bg-[#EDF1FA] rounded" />
          <div className="h-64 bg-[#F5F7FD] rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  const { employee, permissions, documents, activityHistory } = profile;
  const avatarSrc = resolveAvatarSrc(employee.avatarUrl);
  const moduleSummaryList = [
    { label: 'Access CRM', allowed: Boolean(permissions.effectiveModules.dashboard) },
    { label: 'Manage Projects', allowed: Boolean(permissions.effectiveModules.projects) },
    { label: 'Create & Edit Tasks', allowed: Boolean(permissions.effectiveModules.tasks) },
    { label: 'View Finance', allowed: Boolean(permissions.effectiveModules.finance) },
    { label: 'Manage Users', allowed: Boolean(permissions.effectiveModules.super_admin) },
  ];

  return (
    <PageContainer>
      <form onSubmit={handleSave} className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#64718A] mb-1.5">
              <Link href="/admin/employees" className="hover:text-[#3546F3]">
                Employee Management
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <Link href="/admin/employees" className="hover:text-[#3546F3]">
                Employee Directory
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#202844]">Edit Employee</span>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href={`/admin/employees/${employee.id}`}
                className="w-9 h-9 rounded-xl border border-[#DCE3FA] bg-white flex items-center justify-center text-[#202844] hover:bg-[#F7F8FF]"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <div>
                <h1 className="text-xl font-bold text-[#202844]">Edit Employee</h1>
                <p className="text-xs text-[#64718A]">
                  Update employee details, role, and access permissions.
                </p>
              </div>
            </div>
          </div>
          {dirty && (
            <span className="px-3 py-1 rounded-full bg-[#FEF3C7] text-[#D97706] text-xs font-semibold">
              Unsaved changes
            </span>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FBCFE8] text-xs text-[#DC526A] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-xl bg-[#E5F8F3] border border-[#B6EDE1] text-xs text-[#0CA58A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
          </div>
        )}

        {/* Top Identity Banner */}
        <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative">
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
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarSelected}
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                title="Upload / Replace Photo"
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white border border-[#DCE3FA] shadow-sm flex items-center justify-center text-[#3546F3] hover:bg-[#EAF0FF] cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              {avatarSrc && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={handleRemoveAvatar}
                  title="Remove Photo"
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-white border border-[#FBCFE8] shadow-sm flex items-center justify-center text-[#DC526A] hover:bg-[#FFEAF0] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[#202844]">{employee.fullName}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E5F8F3] text-[#0CA58A]">
                  {employee.employmentStatus}
                </span>
              </div>
              <p className="text-xs text-[#64718A]">
                {employee.employeeCode} · {employee.designation} · {employee.department}
              </p>
              <p className="text-xs text-[#64718A]">
                {employee.workEmail} {employee.workPhone ? `· ${employee.workPhone}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/admin/employees/${employee.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE3FA] text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
            >
              <Eye className="w-3.5 h-3.5" /> View Profile
            </Link>
            <Link
              href={`/admin/employees/${employee.id}/reset-password`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE3FA] text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#D97706]" /> Reset Password
            </Link>
            <Link
              href={`/admin/employees/${employee.id}/deactivate`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#FBCFE8] text-xs font-semibold text-[#DC526A] hover:bg-[#FFEAF0]"
            >
              <Power className="w-3.5 h-3.5" /> Deactivate
            </Link>
          </div>
        </div>

        {/* 2-Column Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 space-y-4">
            {/* Section Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'personal', label: 'Personal Details', icon: User },
                  { id: 'employment', label: 'Employment Details', icon: Briefcase },
                  { id: 'access', label: 'Access & Permissions', icon: Shield },
                  { id: 'documents', label: 'Documents', icon: FileText },
                  { id: 'activity', label: 'Activity History', icon: Clock },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      activeTab === t.id
                        ? 'bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white shadow-sm'
                        : 'bg-white border border-[#E6E9F5] text-[#202844] hover:bg-[#F7F8FF]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'personal' && (
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-6">
                <div>
                  <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#F1F3FA]">
                    <User className="w-4 h-4 text-[#3546F3]" />
                    <div>
                      <h3 className="text-sm font-bold text-[#202844]">Personal Information</h3>
                      <p className="text-[11px] text-[#64718A]">
                        Basic personal and contact details of the employee.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={workEmail}
                        onChange={(e) => {
                          setWorkEmail(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={workPhone}
                        onChange={(e) => {
                          setWorkPhone(e.target.value);
                          setDirty(true);
                        }}
                        placeholder="+91 98765 43210"
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">
                        Alternate Phone
                      </label>
                      <input
                        type="text"
                        value={alternatePhone}
                        onChange={(e) => {
                          setAlternatePhone(e.target.value);
                          setDirty(true);
                        }}
                        placeholder="+91 91234 56789"
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">
                        Date of Birth
                      </label>
                      <input
                        type="date"
                        value={dateOfBirth}
                        onChange={(e) => {
                          setDateOfBirth(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">Gender</label>
                      <select
                        value={gender}
                        onChange={(e) => {
                          setGender(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white focus:outline-none focus:border-[#3546F3]"
                      >
                        <option value="">Select gender</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Non-binary">Non-binary</option>
                        <option value="Prefer not to say">Prefer not to say</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#F1F3FA]">
                    <MapPin className="w-4 h-4 text-[#3546F3]" />
                    <div>
                      <h3 className="text-sm font-bold text-[#202844]">Address Information</h3>
                      <p className="text-[11px] text-[#64718A]">Residential address details.</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">
                        Address Line 1
                      </label>
                      <input
                        type="text"
                        value={line1}
                        onChange={(e) => {
                          setLine1(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">
                        Address Line 2
                      </label>
                      <input
                        type="text"
                        value={line2}
                        onChange={(e) => {
                          setLine2(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">City</label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">State</label>
                      <input
                        type="text"
                        value={stateName}
                        onChange={(e) => {
                          setStateName(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">PIN Code</label>
                      <input
                        type="text"
                        value={pinCode}
                        onChange={(e) => {
                          setPinCode(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#202844] mb-1">Country</label>
                      <input
                        type="text"
                        value={country}
                        onChange={(e) => {
                          setCountry(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'employment' && (
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-[#F1F3FA]">
                  <Briefcase className="w-4 h-4 text-[#3546F3]" />
                  <h3 className="text-sm font-bold text-[#202844]">Employment Details</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">
                      Department *
                    </label>
                    <select
                      value={department}
                      onChange={(e) => {
                        setDepartment(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                    >
                      {getMergedCatalog('departments', [department]).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">
                      Designation *
                    </label>
                    <input
                      type="text"
                      required
                      value={designation}
                      onChange={(e) => {
                        setDesignation(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">
                      Employment Status
                    </label>
                    <select
                      value={employmentStatus}
                      onChange={(e) => {
                        setEmploymentStatus(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">
                      Work Arrangement
                    </label>
                    <select
                      value={workArrangement}
                      onChange={(e) => {
                        setWorkArrangement(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                    >
                      {ARRANGEMENTS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">
                      Employment Type
                    </label>
                    <select
                      value={employmentType}
                      onChange={(e) => {
                        setEmploymentType(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                    >
                      {EMPLOYMENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">
                      Office Location
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => {
                        setLocation(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">
                      Joining Date
                    </label>
                    <input
                      type="date"
                      value={joinDate}
                      onChange={(e) => {
                        setJoinDate(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">
                      Reporting Manager
                    </label>
                    <select
                      value={reportingManagerId}
                      onChange={(e) => {
                        setReportingManagerId(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                    >
                      <option value="">Unassigned</option>
                      {managers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} ({m.employeeCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block font-semibold text-[#202844] mb-1">
                      Skills (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={skillsText}
                      onChange={(e) => {
                        setSkillsText(e.target.value);
                        setDirty(true);
                      }}
                      placeholder="React, TypeScript, Project Delivery"
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'access' && (
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#F1F3FA]">
                  <h3 className="text-sm font-bold text-[#202844]">Access & Permissions</h3>
                  <Link
                    href={`/admin/employees/${employee.id}/permissions`}
                    className="px-3 py-1.5 rounded-xl bg-[#3546F3] text-white text-xs font-semibold"
                  >
                    Open Full Permissions Manager →
                  </Link>
                </div>
                <p className="text-xs text-[#64718A]">
                  Current primary role:{' '}
                  <span className="font-semibold text-[#202844]">
                    {permissions.assignedRoles[0]?.name || profile.account?.primaryRole || 'Unassigned'}
                  </span>
                </p>
              </div>
            )}

            {activeTab === 'documents' && (
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-[#202844]">Documents ({documents.length})</h3>
                {documents.length === 0 ? (
                  <p className="text-xs text-[#64718A]">No documents uploaded.</p>
                ) : (
                  documents.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between py-2 border-b border-[#F1F3FA] text-xs"
                    >
                      <span className="font-semibold text-[#202844]">{d.title || d.fileName}</span>
                      <span className="text-[#64718A]">{d.verificationStatus}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-[#202844]">Activity History</h3>
                {activityHistory.slice(0, 10).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-2 border-b border-[#F1F3FA] text-xs"
                  >
                    <span className="font-semibold text-[#202844]">{a.action}</span>
                    <span className="text-[#64718A]">
                      {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => router.push(`/admin/employees/${employee.id}`)}
                className="px-4 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#202844] pb-2 border-b border-[#F1F3FA]">
                Quick Info
              </h3>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Employee ID</span>
                <span className="px-2 py-0.5 rounded bg-[#EEF2FF] text-[#3546F3] font-semibold">
                  {employee.employeeCode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Designation</span>
                <span className="font-semibold text-[#202844]">{designation}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Department</span>
                <span className="font-semibold text-[#202844]">{department}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Joining Date</span>
                <span className="font-semibold text-[#202844]">{joinDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Employment Status</span>
                <span className="px-2 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] font-semibold">
                  {employmentStatus}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Work Arrangement</span>
                <span className="font-semibold text-[#202844]">{workArrangement}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-[#F1F3FA]">
                <h3 className="text-sm font-bold text-[#202844]">Permissions Overview</h3>
                <Link
                  href={`/admin/employees/${employee.id}/permissions`}
                  className="text-xs font-semibold text-[#3546F3] hover:underline"
                >
                  Manage →
                </Link>
              </div>
              <div className="space-y-2.5">
                {moduleSummaryList.map((item) => (
                  <div key={item.label} className="flex items-center justify-between">
                    <span className="text-[#202844] font-medium">{item.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        item.allowed
                          ? 'bg-[#E5F8F3] text-[#0CA58A]'
                          : 'bg-[#F1F3FA] text-[#64718A]'
                      }`}
                    >
                      {item.allowed ? 'Allowed' : 'Not Allowed'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </form>
    </PageContainer>
  );
}
