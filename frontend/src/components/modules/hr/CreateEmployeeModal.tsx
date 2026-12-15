'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  X,
  UserPlus,
  CheckCircle2,
  Info,
  ArrowRight,
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Users,
  UserCheck,
  ShieldCheck,
} from 'lucide-react';
import {
  createCanonicalEmployee,
  CreateCanonicalEmployeeInput,
  EmployeeDirectoryRecord,
  fetchEmployeeDirectory,
} from '@/lib/accountsApi';
import { fetchTeams } from '@/lib/teamsApi';

const DEPARTMENTS: Array<CreateCanonicalEmployeeInput['department']> = [
  'Development',
  'Sales & Business Development',
  'Project Operations',
  'Human Resources',
  'Finance',
  'Design',
];

const DESIGNATIONS = [
  'Software Developer',
  'Senior Software Engineer',
  'Sales Executive',
  'Sales Manager',
  'Project Manager',
  'HR Executive',
  'Finance Executive',
  'UI/UX Designer',
  'QA Engineer',
  'Business Analyst',
];

const LOCATIONS = [
  'Gurugram',
  'Noida',
  'New Delhi',
  'Bengaluru',
  'Mumbai',
  'Hyderabad',
  'Pune',
  'Remote',
];

interface CreateEmployeeModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (employee: EmployeeDirectoryRecord) => void;
  onEnrollHrRecord: (employee: EmployeeDirectoryRecord) => void;
}

export function CreateEmployeeModal({
  open,
  onClose,
  onCreated,
  onEnrollHrRecord,
}: CreateEmployeeModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Basic Information
  const [fullName, setFullName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobileNumber, setMobileNumber] = useState('');
  const [designation, setDesignation] = useState('');

  // Step 2: Organization Details
  const [department, setDepartment] =
    useState<CreateCanonicalEmployeeInput['department']>('Development');
  const [teamId, setTeamId] = useState('');
  const [reportingManagerId, setReportingManagerId] = useState('');
  const [location, setLocation] = useState('Gurugram');
  const [employmentStatus, setEmploymentStatus] =
    useState<CreateCanonicalEmployeeInput['employmentStatus']>('Active');

  // Step 3: Review & Confirm
  const [confirmed, setConfirmed] = useState(false);
  const [createAccount, setCreateAccount] = useState(true);

  // Catalogs & Status
  const [departmentsList, setDepartmentsList] = useState<string[]>(DEPARTMENTS);
  const [addingDepartment, setAddingDepartment] = useState(false);
  const [newDepartment, setNewDepartment] = useState('');
  const [designationsList, setDesignationsList] = useState<string[]>(DESIGNATIONS);
  const [addingDesignation, setAddingDesignation] = useState(false);
  const [newDesignation, setNewDesignation] = useState('');
  const [locationsList, setLocationsList] = useState<string[]>(LOCATIONS);
  const [addingLocation, setAddingLocation] = useState(false);
  const [newLocation, setNewLocation] = useState('');
  const [teams, setTeams] = useState<Array<{ _id: string; name: string }>>([]);
  const [managers, setManagers] = useState<EmployeeDirectoryRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdEmployee, setCreatedEmployee] = useState<EmployeeDirectoryRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setFullName('');
    setWorkEmail('');
    setCountryCode('+91');
    setMobileNumber('');
    setDesignation('');
    setDepartment('Development');
    setTeamId('');
    setReportingManagerId('');
    setLocation('Gurugram');
    setEmploymentStatus('Active');
    setConfirmed(false);
    setCreateAccount(true);
    setAddingDesignation(false);
    setNewDesignation('');
    setAddingDepartment(false);
    setNewDepartment('');
    setAddingLocation(false);
    setNewLocation('');
    setError(null);
    setCreatedEmployee(null);

    Promise.all([
      fetchTeams({ limit: 100 }).catch(() => ({ items: [] })),
      fetchEmployeeDirectory({ limit: 100 }).catch(() => ({ items: [] })),
    ]).then(([teamRes, empRes]) => {
      setTeams(teamRes.items);
      const emps = empRes.items || [];
      setManagers(emps);
      const extraDepts = emps
        .map((e) => e.department?.trim())
        .filter((d): d is string => Boolean(d));
      if (extraDepts.length > 0) {
        setDepartmentsList((prev) => Array.from(new Set([...prev, ...extraDepts])));
      }
    });
  }, [open]);

  if (!open) return null;

  const validateStep1 = (): boolean => {
    if (fullName.trim().length < 2) {
      setError('Full name is required (at least 2 characters).');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(workEmail.trim())) {
      setError('Please enter a valid work email address.');
      return false;
    }
    if (mobileNumber.trim().length > 0 && mobileNumber.trim().length < 7) {
      setError('Please enter a valid mobile number.');
      return false;
    }
    if (!designation.trim()) {
      setError('Please select a designation.');
      return false;
    }
    setError(null);
    return true;
  };

  const handleNext = () => {
    if (step === 1) {
      if (!validateStep1()) return;
      setStep(2);
    } else if (step === 2) {
      setError(null);
      setStep(3);
    }
  };

  const handleCreate = async () => {
    if (!confirmed) {
      setError('Please confirm that the employee information is correct.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const cleanPhone = mobileNumber.trim()
        ? `${countryCode} ${mobileNumber.trim()}`
        : undefined;
      const res = await createCanonicalEmployee({
        fullName: fullName.trim(),
        workEmail: workEmail.trim().toLowerCase(),
        workPhone: cleanPhone,
        designation: designation.trim(),
        department,
        teamId: teamId || null,
        reportingManagerId: reportingManagerId || null,
        location,
        employmentStatus,
        createAccount,
      });
      setCreatedEmployee(res.employee);
      onCreated(res.employee);
    } catch (err: any) {
      setError(err?.message || 'Unable to create employee.');
    } finally {
      setSaving(false);
    }
  };

  const selectedTeamName = teams.find((t) => t._id === teamId)?.name || 'Not assigned';
  const selectedManagerName =
    managers.find((m) => m.id === reportingManagerId)?.fullName || 'Not assigned';

  const initials = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'NE';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Create New Employee</h3>
              <p className="text-xs text-slate-500">
                Add a new employee to the Dream Byte Solutions employee directory.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Success Confirmation View */}
        {createdEmployee ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-emerald-900">
                  Employee Created Successfully
                </h4>
                <p className="text-xs text-emerald-800 mt-0.5">
                  {createAccount
                    ? 'The employee has been added and a CRM login account has been created. An activation email has been sent to their work email.'
                    : 'The employee has been added to the Dream Byte Solutions employee directory. No CRM login account was created.'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                  {createdEmployee.initials}
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">{createdEmployee.fullName}</div>
                  <div className="text-xs text-slate-600">
                    {createdEmployee.designation} • {createdEmployee.department}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-mono text-xs font-bold">
                {createdEmployee.employeeCode}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  const emp = createdEmployee;
                  onClose();
                  onEnrollHrRecord(emp);
                }}
                className="px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
              >
                Enroll HR Record
              </button>
              <Link
                href={`/admin/accounts?employeeId=${createdEmployee.id}`}
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Provision CRM Account</span>
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          /* 3-Step Form Body */
          <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] min-h-[340px]">
            {/* Left Stepper */}
            <div className="bg-slate-50/70 border-b sm:border-b-0 sm:border-r border-slate-100 p-4 space-y-1.5">
              {[
                { num: 1 as const, label: 'Basic Information' },
                { num: 2 as const, label: 'Organization Details' },
                { num: 3 as const, label: 'Review & Create' },
              ].map((s) => {
                const active = step === s.num;
                const done = step > s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => {
                      if (s.num < step) setStep(s.num);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-700 border border-blue-100'
                        : done
                        ? 'text-slate-700 hover:bg-slate-100 cursor-pointer'
                        : 'text-slate-400 cursor-default'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-blue-600 text-white'
                          : done
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {done ? '✓' : s.num}
                    </span>
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Right Step Content */}
            <div className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                {step === 1 && (
                  <>
                    <h4 className="text-xs font-bold text-slate-900">Basic Information</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter full name"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Work Email *
                        </label>
                        <input
                          type="email"
                          value={workEmail}
                          onChange={(e) => setWorkEmail(e.target.value)}
                          placeholder="name@dreambytesolutions.com"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Mobile Number
                        </label>
                        <div className="flex gap-1.5">
                          <select
                            value={countryCode}
                            onChange={(e) => setCountryCode(e.target.value)}
                            className="px-2 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none"
                          >
                            <option value="+91">+91</option>
                            <option value="+1">+1</option>
                            <option value="+44">+44</option>
                          </select>
                          <input
                            type="tel"
                            value={mobileNumber}
                            onChange={(e) => setMobileNumber(e.target.value)}
                            placeholder="98765 43210"
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-semibold text-slate-700">
                            Designation *
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingDesignation((p) => !p);
                              setNewDesignation('');
                            }}
                            className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                          >
                            {addingDesignation ? 'Cancel' : '+ Add New'}
                          </button>
                        </div>
                        {addingDesignation ? (
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={newDesignation}
                              onChange={(e) => setNewDesignation(e.target.value)}
                              placeholder="Enter new designation"
                              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-blue-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const trimmed = newDesignation.trim();
                                if (trimmed.length < 2) return;
                                if (!designationsList.includes(trimmed)) {
                                  setDesignationsList((prev) => [...prev, trimmed]);
                                }
                                setDesignation(trimmed);
                                setAddingDesignation(false);
                                setNewDesignation('');
                              }}
                              className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                        ) : (
                          <select
                            value={designation}
                            onChange={(e) => {
                              if (e.target.value === '__add_new__') {
                                setAddingDesignation(true);
                                return;
                              }
                              setDesignation(e.target.value);
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:border-blue-500"
                          >
                            <option value="">Select designation</option>
                            {designationsList.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                            <option value="__add_new__">+ Add new designation...</option>
                          </select>
                        )}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-blue-50/70 border border-blue-100 text-[11px] text-blue-800 flex items-center gap-2">
                      <Info className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>
                        An employee code will be generated automatically (e.g. EMP-DBS-016) after
                        successful creation.
                      </span>
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <h4 className="text-xs font-bold text-slate-900">Organization Details</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-semibold text-slate-700">
                            Department *
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingDepartment((p) => !p);
                              setNewDepartment('');
                            }}
                            className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                          >
                            {addingDepartment ? 'Cancel' : '+ Add New'}
                          </button>
                        </div>
                        {addingDepartment ? (
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={newDepartment}
                              onChange={(e) => setNewDepartment(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  const trimmed = newDepartment.trim();
                                  if (trimmed.length < 2) return;
                                  if (!departmentsList.includes(trimmed)) {
                                    setDepartmentsList((prev) => [...prev, trimmed]);
                                  }
                                  setDepartment(trimmed);
                                  setAddingDepartment(false);
                                  setNewDepartment('');
                                }
                              }}
                              placeholder="Enter new department"
                              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-blue-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const trimmed = newDepartment.trim();
                                if (trimmed.length < 2) return;
                                if (!departmentsList.includes(trimmed)) {
                                  setDepartmentsList((prev) => [...prev, trimmed]);
                                }
                                setDepartment(trimmed);
                                setAddingDepartment(false);
                                setNewDepartment('');
                              }}
                              className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                        ) : (
                          <select
                            value={department}
                            onChange={(e) => {
                              if (e.target.value === '__add_new__') {
                                setAddingDepartment(true);
                                return;
                              }
                              setDepartment(e.target.value);
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:border-blue-500"
                          >
                            {departmentsList.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                            <option value="__add_new__">+ Add new department...</option>
                          </select>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Team
                        </label>
                        <select
                          value={teamId}
                          onChange={(e) => setTeamId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:border-blue-500"
                        >
                          <option value="">Select team (optional)</option>
                          {teams.map((t) => (
                            <option key={t._id} value={t._id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Reporting Manager
                        </label>
                        <select
                          value={reportingManagerId}
                          onChange={(e) => setReportingManagerId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:border-blue-500"
                        >
                          <option value="">Select reporting manager</option>
                          {managers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.fullName} ({m.designation} • {m.department})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-semibold text-slate-700">
                            Work Location *
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingLocation((p) => !p);
                              setNewLocation('');
                            }}
                            className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                          >
                            {addingLocation ? 'Cancel' : '+ Add New'}
                          </button>
                        </div>
                        {addingLocation ? (
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={newLocation}
                              onChange={(e) => setNewLocation(e.target.value)}
                              placeholder="Enter new work location"
                              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-blue-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const trimmed = newLocation.trim();
                                if (trimmed.length < 2) return;
                                if (!locationsList.includes(trimmed)) {
                                  setLocationsList((prev) => [...prev, trimmed]);
                                }
                                setLocation(trimmed);
                                setAddingLocation(false);
                                setNewLocation('');
                              }}
                              className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                        ) : (
                          <select
                            value={location}
                            onChange={(e) => {
                              if (e.target.value === '__add_new__') {
                                setAddingLocation(true);
                                return;
                              }
                              setLocation(e.target.value);
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:border-blue-500"
                          >
                            {locationsList.map((loc) => (
                              <option key={loc} value={loc}>
                                {loc}
                              </option>
                            ))}
                            <option value="__add_new__">+ Add new location...</option>
                          </select>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Employee Status *
                        </label>
                        <select
                          value={employmentStatus}
                          onChange={(e) => setEmploymentStatus(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:border-blue-500"
                        >
                          <option value="Active">Active</option>
                          <option value="Probation">Probation</option>
                          <option value="Notice Period">Notice Period</option>
                          <option value="Inactive">Inactive</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <h4 className="text-xs font-bold text-slate-900">Review Employee Details</h4>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                      <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
                        <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">
                          {initials}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-900">{fullName}</div>
                          <div className="text-xs text-slate-500">
                            {designation} • {department}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="flex items-center gap-2 text-slate-700">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span className="truncate">{workEmail}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-700">
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[11px] font-semibold">
                            Code: Auto-generated
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-700">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{mobileNumber ? `${countryCode} ${mobileNumber}` : 'Not provided'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-700">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>Team: {selectedTeamName}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-700">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{location}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-700">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                          <span>Manager: {selectedManagerName}</span>
                        </div>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createAccount}
                        onChange={(e) => setCreateAccount(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span>Create CRM login account and send activation email</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span>I confirm that the above information is correct.</span>
                    </label>
                  </>
                )}

                {error && (
                  <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div>
                  {step > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setStep((s) => (s === 3 ? 2 : 1));
                      }}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  {step < 3 ? (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Next</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleCreate}
                      className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{saving ? 'Creating...' : 'Create Employee'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
