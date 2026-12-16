'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Search,
  Filter,
  Plus,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  MoreHorizontal,
  Eye,
  Edit3,
  Trash2,
  History,
  ChevronDown,
  Home,
  Building2,
  MapPin,
  Calendar,
  User,
  ChevronRight,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Avatar } from '@/components/ui/Avatar';
import { Pagination } from '@/components/ui/Pagination';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/shared/EmptyState';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { exportTabularData } from '@/lib/exportUtils';
import type { ExportFormat } from '@/lib/exportUtils';
import {
  listEmployeeRequests,
  getEmployeeRequestSummary,
  approveEmployeeRequest,
  rejectEmployeeRequest,
  cancelEmployeeRequest,
  getRequestHistory,
  createEmployeeRequest,
  updateEmployeeRequest,
  EmployeeRequest,
  EmployeeRequestStatus,
  EmployeeRequestType,
  RequestHistoryEntry,
  ListRequestsParams,
  CreateRequestParams,
  UpdateRequestParams,
} from '@/lib/employeeRequestsApi';

type TabType = 'mine' | 'pending-approval' | 'team' | 'all';

const REQUEST_TYPE_LABELS: Record<EmployeeRequestType, string> = {
  WFH: 'Work From Home',
  WFO: 'Work From Office',
  FIELD_WORK: 'Field Work / Client Visit',
  HYBRID_CHANGE: 'Hybrid Schedule',
  HALF_DAY: 'Half Day',
  LEAVE: 'Leave Application',
  SHORT_LEAVE: 'Short Leave / Early Departure',
  LATE_ARRIVAL: 'Late Arrival Permission',
  ATTENDANCE_REGULARIZATION: 'Attendance Regularization',
  COMP_OFF: 'Compensatory Off',
  OPTIONAL_HOLIDAY: 'Optional Holiday',
  WORK_ON_OFF_DAY: 'Work on Holiday / Weekly Off',
  OTHER: 'Other HR Request',
};

const REQUEST_TYPE_ICONS: Record<EmployeeRequestType, string> = {
  WFH: 'WFH',
  WFO: 'WFO',
  FIELD_WORK: 'FW',
  HYBRID_CHANGE: 'HY',
  HALF_DAY: 'HD',
  LEAVE: 'LV',
  SHORT_LEAVE: 'SL',
  LATE_ARRIVAL: 'LA',
  ATTENDANCE_REGULARIZATION: 'AR',
  COMP_OFF: 'CO',
  OPTIONAL_HOLIDAY: 'OH',
  WORK_ON_OFF_DAY: 'WH',
  OTHER: 'OT',
};

const STATUS_COLORS: Record<EmployeeRequestStatus, string> = {
  Pending: 'bg-amber-100 text-amber-800 border-amber-300',
  Approved: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Rejected: 'bg-rose-100 text-rose-800 border-rose-300',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-300',
  MoreInfoRequired: 'bg-blue-100 text-blue-800 border-blue-300',
};

export default function RequestsPage() {
  const router = useRouter();
  const { user } = useAuth();

  // Derive the correct initial tab from role synchronously — no useEffect race.
  const initialTab = (): TabType => {
    const role = user?.primaryRole;
    if (role === 'SUPER_ADMIN' || role === 'HR') return 'all';
    if (role === 'PROJECT_MANAGER' || role === 'SALES_MANAGER') return 'pending-approval';
    return 'mine';
  };

  const [requests, setRequests] = useState<EmployeeRequest[]>([]);
  const [summary, setSummary] = useState<{ total: number; pending: number; approved: number; rejected: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [requestTypeFilter, setRequestTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [pagination, setPagination] = useState<{ page: number; limit: number; totalCount: number; totalPages: number } | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<EmployeeRequest | null>(null);
  const [requestHistory, setRequestHistory] = useState<RequestHistoryEntry[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [newRequestModalOpen, setNewRequestModalOpen] = useState(false);
  const [editRequestModalOpen, setEditRequestModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<EmployeeRequest | null>(null);
  const [actionNotes, setActionNotes] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New Request form state
  const [requestForm, setRequestForm] = useState({
    requestType: 'WFH' as EmployeeRequestType,
    startDate: '',
    endDate: '',
    reason: '',
    // Type-specific fields
    workLocationDescription: '',
    clientProject: '',
    fieldWorkLocation: '',
    purpose: '',
    expectedSchedule: '',
    half: 'First Half' as 'First Half' | 'Second Half',
    leaveType: '',
    dayPart: 'Full Day' as 'Full Day' | 'Half Day',
    startTime: '',
    endTime: '',
    expectedDepartureTime: '',
    expectedArrivalTime: '',
    attendanceDate: '',
    issueType: '',
    requestedCorrection: '',
    requestedOffDate: '',
    relatedApprovedWorkDate: '',
    holidaySelection: '',
    workDate: '',
    projectClient: '',
    expectedWorkingHours: '',
    subject: '',
  });
  const [requestFormError, setRequestFormError] = useState<string | null>(null);

  // Edit request form state (same structure as requestForm but for editing)
  const [editForm, setEditForm] = useState({
    reason: '',
    startDate: '',
    endDate: '',
    date: '',
    workLocationDescription: '',
    clientProject: '',
    fieldWorkLocation: '',
    purpose: '',
    expectedSchedule: '',
    half: 'First Half' as 'First Half' | 'Second Half',
    leaveCategory: '',
    leaveType: '',
    dayPart: 'Full Day' as 'Full Day' | 'Half Day',
    startTime: '',
    endTime: '',
    expectedDepartureTime: '',
    expectedArrivalTime: '',
    attendanceDate: '',
    issueType: '',
    requestedCorrection: '',
    requestedOffDate: '',
    relatedApprovedWorkDate: '',
    holidaySelection: '',
    workDate: '',
    projectClient: '',
    expectedWorkingHours: '',
    subject: '',
  });
  const [editFormError, setEditFormError] = useState<string | null>(null);

  // Incrementing this triggers a data reload without changing filter state.
  // Used by action handlers (approve / reject / cancel) after mutations.
  const [reloadTick, setReloadTick] = useState(0);
  const reload = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    Promise.all([
      listEmployeeRequests({
        page,
        limit,
        view: activeTab,
        search: searchQuery || undefined,
        requestType: requestTypeFilter !== 'ALL' ? (requestTypeFilter as EmployeeRequestType) : undefined,
        status: statusFilter !== 'ALL' ? (statusFilter as EmployeeRequestStatus) : undefined,
      }),
      getEmployeeRequestSummary(activeTab).catch(() => null),
    ])
      .then(([reqRes, sumRes]) => {
        if (cancelled) return;
        setRequests(reqRes.items || []);
        setPagination(reqRes.pagination || null);
        setSummary(sumRes || null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load requests.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [page, limit, activeTab, searchQuery, requestTypeFilter, statusFilter, reloadTick]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleSelectRequest = async (request: EmployeeRequest) => {
    setSelectedRequest(request);
    try {
      const history = await getRequestHistory(request.id);
      setRequestHistory(history);
    } catch (err) {
      console.error('Failed to load request history:', err);
    }
  };

  const handleApprove = async () => {
    if (!selectedRequest) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      await approveEmployeeRequest(selectedRequest.id, actionNotes);
      setActionMessage({ type: 'success', text: 'Request approved successfully.' });
      setApproveModalOpen(false);
      setActionNotes('');
      reload();
      if (selectedRequest) {
        const history = await getRequestHistory(selectedRequest.id);
        setRequestHistory(history);
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to approve request.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      await rejectEmployeeRequest(selectedRequest.id, actionNotes);
      setActionMessage({ type: 'success', text: 'Request rejected successfully.' });
      setRejectModalOpen(false);
      setActionNotes('');
      reload();
      if (selectedRequest) {
        const history = await getRequestHistory(selectedRequest.id);
        setRequestHistory(history);
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to reject request.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!selectedRequest) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      await cancelEmployeeRequest(selectedRequest.id, actionNotes);
      setActionMessage({ type: 'success', text: 'Request cancelled successfully.' });
      setCancelModalOpen(false);
      setActionNotes('');
      reload();
      if (selectedRequest) {
        const history = await getRequestHistory(selectedRequest.id);
        setRequestHistory(history);
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to cancel request.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateRequest = async () => {
    setActionBusy(true);
    setActionMessage(null);
    setRequestFormError(null);
    try {
      // Validate required fields based on request type
      if (!requestForm.reason.trim()) {
        setRequestFormError('Reason is required.');
        setActionBusy(false);
        return;
      }

      const details: Record<string, unknown> = { reason: requestForm.reason };

      // Add type-specific fields based on backend validation
      switch (requestForm.requestType) {
        case 'WFH':
          if (!requestForm.startDate || !requestForm.endDate) {
            setRequestFormError('Start date and end date are required for WFH requests.');
            setActionBusy(false);
            return;
          }
          details.startDate = requestForm.startDate;
          details.endDate = requestForm.endDate;
          if (requestForm.workLocationDescription) details.workLocationDescription = requestForm.workLocationDescription;
          break;
        case 'WFO':
          if (!requestForm.startDate || !requestForm.endDate) {
            setRequestFormError('Start date and end date are required for WFO requests.');
            setActionBusy(false);
            return;
          }
          details.startDate = requestForm.startDate;
          details.endDate = requestForm.endDate;
          break;
        case 'FIELD_WORK':
          if (!requestForm.startDate || !requestForm.endDate) {
            setRequestFormError('Start date and end date are required for Field Work requests.');
            setActionBusy(false);
            return;
          }
          details.startDate = requestForm.startDate;
          details.endDate = requestForm.endDate;
          if (requestForm.clientProject) details.clientProject = requestForm.clientProject;
          if (requestForm.fieldWorkLocation) details.fieldWorkLocation = requestForm.fieldWorkLocation;
          if (requestForm.purpose) details.purpose = requestForm.purpose;
          if (requestForm.expectedSchedule) details.expectedSchedule = requestForm.expectedSchedule;
          break;
        case 'HYBRID_CHANGE':
          if (!requestForm.startDate || !requestForm.endDate) {
            setRequestFormError('Start date and end date are required for Hybrid Schedule requests.');
            setActionBusy(false);
            return;
          }
          details.startDate = requestForm.startDate;
          details.endDate = requestForm.endDate;
          break;
        case 'HALF_DAY':
          if (!requestForm.startDate) {
            setRequestFormError('Date is required for Half Day requests.');
            setActionBusy(false);
            return;
          }
          details.date = requestForm.startDate;
          details.half = requestForm.half;
          break;
        case 'LEAVE':
          if (!requestForm.leaveType || !requestForm.startDate || !requestForm.endDate) {
            setRequestFormError('Leave type, start date, and end date are required for Leave requests.');
            setActionBusy(false);
            return;
          }
          details.leaveType = requestForm.leaveType;
          details.startDate = requestForm.startDate;
          details.endDate = requestForm.endDate;
          details.dayPart = requestForm.dayPart;
          break;
        case 'SHORT_LEAVE':
          if (!requestForm.startDate) {
            setRequestFormError('Date is required for Short Leave requests.');
            setActionBusy(false);
            return;
          }
          details.date = requestForm.startDate;
          if (requestForm.startTime) details.startTime = requestForm.startTime;
          if (requestForm.endTime) details.endTime = requestForm.endTime;
          if (requestForm.expectedDepartureTime) details.expectedDepartureTime = requestForm.expectedDepartureTime;
          break;
        case 'LATE_ARRIVAL':
          if (!requestForm.startDate || !requestForm.expectedArrivalTime) {
            setRequestFormError('Date and expected arrival time are required for Late Arrival requests.');
            setActionBusy(false);
            return;
          }
          details.date = requestForm.startDate;
          details.expectedArrivalTime = requestForm.expectedArrivalTime;
          break;
        case 'ATTENDANCE_REGULARIZATION':
          if (!requestForm.attendanceDate && !requestForm.startDate || !requestForm.issueType) {
            setRequestFormError('Attendance date and issue type are required for Attendance Regularization requests.');
            setActionBusy(false);
            return;
          }
          details.attendanceDate = requestForm.attendanceDate || requestForm.startDate;
          details.issueType = requestForm.issueType;
          if (requestForm.requestedCorrection) details.requestedCorrection = requestForm.requestedCorrection;
          break;
        case 'COMP_OFF':
          if ((!requestForm.requestedOffDate && !requestForm.startDate) || !requestForm.relatedApprovedWorkDate) {
            setRequestFormError('Requested off date and related approved work date are required for Comp-Off requests.');
            setActionBusy(false);
            return;
          }
          details.requestedOffDate = requestForm.requestedOffDate || requestForm.startDate;
          details.relatedApprovedWorkDate = requestForm.relatedApprovedWorkDate;
          break;
        case 'OPTIONAL_HOLIDAY':
          if (!requestForm.holidaySelection || !requestForm.startDate) {
            setRequestFormError('Holiday selection and date are required for Optional Holiday requests.');
            setActionBusy(false);
            return;
          }
          details.holidaySelection = requestForm.holidaySelection;
          details.date = requestForm.startDate;
          break;
        case 'WORK_ON_OFF_DAY':
          if (!requestForm.workDate && !requestForm.startDate) {
            setRequestFormError('Work date is required for Work on Holiday requests.');
            setActionBusy(false);
            return;
          }
          details.workDate = requestForm.workDate || requestForm.startDate;
          if (requestForm.projectClient) details.projectClient = requestForm.projectClient;
          if (requestForm.expectedWorkingHours) details.expectedWorkingHours = parseFloat(requestForm.expectedWorkingHours);
          break;
        case 'OTHER':
          if (!requestForm.subject) {
            setRequestFormError('Subject is required for Other HR Request.');
            setActionBusy(false);
            return;
          }
          details.subject = requestForm.subject;
          break;
        default:
          if (!requestForm.startDate || !requestForm.endDate) {
            setRequestFormError('Start date and end date are required.');
            setActionBusy(false);
            return;
          }
          details.startDate = requestForm.startDate;
          details.endDate = requestForm.endDate;
      }

      // Build the request params according to backend validation schema
      const params = {
        requestType: requestForm.requestType,
        reason: requestForm.reason,
        ...details,
      };

      await createEmployeeRequest(params);
      setActionMessage({ type: 'success', text: 'Request submitted successfully.' });
      setNewRequestModalOpen(false);
      setRequestForm({
        requestType: 'WFH',
        startDate: '',
        endDate: '',
        reason: '',
        workLocationDescription: '',
        clientProject: '',
        fieldWorkLocation: '',
        purpose: '',
        expectedSchedule: '',
        half: 'First Half',
        leaveType: '',
        dayPart: 'Full Day',
        startTime: '',
        endTime: '',
        expectedDepartureTime: '',
        expectedArrivalTime: '',
        attendanceDate: '',
        issueType: '',
        requestedCorrection: '',
        requestedOffDate: '',
        relatedApprovedWorkDate: '',
        holidaySelection: '',
        workDate: '',
        projectClient: '',
        expectedWorkingHours: '',
        subject: '',
      });
      reload();
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to create request.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleOpenEditModal = (request: EmployeeRequest) => {
    setEditingRequest(request);
    setEditFormError(null);

    // Populate form with existing request data
    const details = request.details as Record<string, unknown>;
    setEditForm({
      reason: request.reason,
      startDate: request.startDate,
      endDate: request.endDate,
      date: (details.date as string) || '',
      workLocationDescription: (details.workLocationDescription as string) || '',
      clientProject: (details.clientProject as string) || '',
      fieldWorkLocation: (details.fieldWorkLocation as string) || '',
      purpose: (details.purpose as string) || '',
      expectedSchedule: (details.expectedSchedule as string) || '',
      half: (details.half as 'First Half' | 'Second Half') || 'First Half',
      leaveCategory: (details.leaveCategory as string) || '',
      leaveType: (details.leaveType as string) || '',
      dayPart: (details.dayPart as 'Full Day' | 'Half Day') || 'Full Day',
      startTime: (details.startTime as string) || '',
      endTime: (details.endTime as string) || '',
      expectedDepartureTime: (details.expectedDepartureTime as string) || '',
      expectedArrivalTime: (details.expectedArrivalTime as string) || '',
      attendanceDate: (details.attendanceDate as string) || '',
      issueType: (details.issueType as string) || '',
      requestedCorrection: typeof details.requestedCorrection === 'string'
        ? details.requestedCorrection
        : JSON.stringify(details.requestedCorrection || {}),
      requestedOffDate: (details.requestedOffDate as string) || '',
      relatedApprovedWorkDate: (details.relatedApprovedWorkDate as string) || '',
      holidaySelection: (details.holidaySelection as string) || '',
      workDate: (details.workDate as string) || '',
      projectClient: (details.projectClient as string) || '',
      expectedWorkingHours: details.expectedWorkingHours?.toString() || '',
      subject: (details.subject as string) || '',
    });
    setEditRequestModalOpen(true);
  };

  const handleUpdateRequest = async () => {
    if (!editingRequest) return;

    setActionBusy(true);
    setActionMessage(null);
    setEditFormError(null);

    try {
      // Validate required fields
      if (!editForm.reason.trim()) {
        setEditFormError('Reason is required.');
        setActionBusy(false);
        return;
      }

      const params: UpdateRequestParams = { reason: editForm.reason };

      // Add type-specific fields based on request type
      switch (editingRequest.requestType) {
        case 'WFH':
        case 'WFO':
        case 'FIELD_WORK':
        case 'HYBRID_CHANGE':
          if (editForm.startDate) params.startDate = editForm.startDate;
          if (editForm.endDate) params.endDate = editForm.endDate;
          if (editingRequest.requestType === 'WFH' && editForm.workLocationDescription) {
            params.workLocationDescription = editForm.workLocationDescription;
          }
          if (editingRequest.requestType === 'FIELD_WORK') {
            if (editForm.clientProject) params.clientProject = editForm.clientProject;
            if (editForm.fieldWorkLocation) params.fieldWorkLocation = editForm.fieldWorkLocation;
            if (editForm.purpose) params.purpose = editForm.purpose;
            if (editForm.expectedSchedule) params.expectedSchedule = editForm.expectedSchedule;
          }
          break;
        case 'HALF_DAY':
          if (editForm.startDate) params.date = editForm.startDate;
          params.half = editForm.half;
          if (editForm.leaveCategory) params.leaveCategory = editForm.leaveCategory;
          break;
        case 'LEAVE':
          if (editForm.leaveType) params.leaveType = editForm.leaveType;
          if (editForm.startDate) params.startDate = editForm.startDate;
          if (editForm.endDate) params.endDate = editForm.endDate;
          params.dayPart = editForm.dayPart;
          break;
        case 'SHORT_LEAVE':
          if (editForm.startDate) params.date = editForm.startDate;
          if (editForm.startTime) params.startTime = editForm.startTime;
          if (editForm.endTime) params.endTime = editForm.endTime;
          if (editForm.expectedDepartureTime) params.expectedDepartureTime = editForm.expectedDepartureTime;
          break;
        case 'LATE_ARRIVAL':
          if (editForm.startDate) params.date = editForm.startDate;
          if (editForm.expectedArrivalTime) params.expectedArrivalTime = editForm.expectedArrivalTime;
          break;
        case 'ATTENDANCE_REGULARIZATION':
          if (editForm.attendanceDate) params.attendanceDate = editForm.attendanceDate;
          else if (editForm.startDate) params.attendanceDate = editForm.startDate;
          if (editForm.issueType) params.issueType = editForm.issueType;
          if (editForm.requestedCorrection) {
            try {
              params.requestedCorrection = JSON.parse(editForm.requestedCorrection);
            } catch {
              // If it's not valid JSON, skip it
            }
          }
          break;
        case 'COMP_OFF':
          if (editForm.requestedOffDate) params.requestedOffDate = editForm.requestedOffDate;
          else if (editForm.startDate) params.requestedOffDate = editForm.startDate;
          if (editForm.relatedApprovedWorkDate) params.relatedApprovedWorkDate = editForm.relatedApprovedWorkDate;
          break;
        case 'OPTIONAL_HOLIDAY':
          if (editForm.holidaySelection) params.holidaySelection = editForm.holidaySelection;
          if (editForm.startDate) params.date = editForm.startDate;
          break;
        case 'WORK_ON_OFF_DAY':
          if (editForm.workDate) params.workDate = editForm.workDate;
          else if (editForm.startDate) params.workDate = editForm.startDate;
          if (editForm.projectClient) params.projectClient = editForm.projectClient;
          if (editForm.expectedWorkingHours) params.expectedWorkingHours = parseFloat(editForm.expectedWorkingHours);
          break;
        case 'OTHER':
          if (editForm.subject) params.subject = editForm.subject;
          break;
      }

      await updateEmployeeRequest(editingRequest.id, params);
      const isAdminOrHR = user?.primaryRole === 'SUPER_ADMIN' || user?.primaryRole === 'HR';
      setActionMessage({
        type: 'success',
        text: editingRequest.status === 'Approved'
          ? (isAdminOrHR
            ? 'Request updated successfully by admin/HR.'
            : 'Request updated successfully. It will require re-approval.')
          : 'Request updated successfully.'
      });
      setEditRequestModalOpen(false);
      setEditingRequest(null);
      reload();

      // Refresh selected request if it's the one being edited
      if (selectedRequest?.id === editingRequest.id) {
        const history = await getRequestHistory(editingRequest.id);
        setRequestHistory(history);
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update request.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleExport = async (format: ExportFormat) => {
    try {
      // Fetch all current-filter data (up to 1000 rows)
      const allData = await listEmployeeRequests({
        page: 1,
        limit: 1000,
        view: activeTab,
        search: searchQuery || undefined,
        requestType: requestTypeFilter !== 'ALL' ? (requestTypeFilter as EmployeeRequestType) : undefined,
        status: statusFilter !== 'ALL' ? (statusFilter as EmployeeRequestStatus) : undefined,
      });

      const headers = [
        'Request ID', 'Employee', 'Employee Code', 'Department',
        'Designation', 'Request Type', 'Start Date', 'End Date',
        'Submitted On', 'Status', 'Approver', 'Reason', 'Resolution Notes',
      ];

      const rows = (allData.items ?? []).map((r) => [
        r.requestId,
        r.employeeName,
        r.employeeCode,
        r.employeeDepartment,
        r.employeeDesignation,
        REQUEST_TYPE_LABELS[r.requestType] ?? r.requestType,
        r.startDate,
        r.endDate,
        new Date(r.submittedAt).toLocaleDateString('en-IN'),
        r.status,
        r.assignedApproverName ?? '—',
        r.reason,
        r.resolutionNotes ?? '—',
      ]);

      exportTabularData({
        filenamePrefix: 'employee-requests',
        title: 'Employee Requests & Approvals',
        headers,
        rows,
        format,
      });
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatDateWithTime = (iso: string) => {
    return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm shadow-blue-500/30">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[22px] font-bold text-[#202844] leading-tight dark:text-slate-100">
                Requests & Approvals
              </h1>
              <p className="mt-0.5 text-sm text-[#64718A] dark:text-slate-400">
                Manage work arrangements, attendance, leave and employee requests.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <ExportDropdown onExport={handleExport} />
            <Button size="md" className="bg-gradient-to-r from-blue-600 to-cyan-500 text-white hover:from-blue-700 hover:to-cyan-600" onClick={() => setNewRequestModalOpen(true)}>
              <Plus className="h-4 w-4" /> New Request
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <button
            onClick={() => { setActiveTab('mine'); setPage(1); }}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-blue-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Requests</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{summary?.total ?? '—'}</p>
            </div>
          </button>
          <button
            onClick={() => { setActiveTab('pending-approval'); setPage(1); }}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-amber-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-700"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Pending Approval</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{summary?.pending ?? '—'}</p>
            </div>
          </button>
          <button
            onClick={() => { setStatusFilter('Approved'); setPage(1); }}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-emerald-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Approved</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{summary?.approved ?? '—'}</p>
            </div>
          </button>
          <button
            onClick={() => { setStatusFilter('Rejected'); setPage(1); }}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-rose-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-rose-700"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <XCircle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Rejected</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{summary?.rejected ?? '—'}</p>
            </div>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {[
            { key: 'mine' as TabType, label: 'My Requests' },
            { key: 'pending-approval' as TabType, label: 'Pending My Approval' },
            { key: 'team' as TabType, label: 'Team Requests' },
            { key: 'all' as TabType, label: 'All Requests' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setPage(1); }}
              className={cn(
                'flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-all',
                activeTab === tab.key
                  ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-700 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search requests by ID, employee, type or reason..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={requestTypeFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { setRequestTypeFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Request Type: All</option>
            {Object.entries(REQUEST_TYPE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { setStatusFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Status: All</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
            <option value="MoreInfoRequired">More Information Required</option>
          </select>
          <Button variant="outline" size="md">
            <Filter className="h-4 w-4" />
          </Button>
        </div>

        {actionMessage && (
          <div className={cn(
            'flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm',
            actionMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300'
          )}>
            {actionMessage.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {actionMessage.text}
          </div>
        )}

        {/* Table + Detail Panel */}
        <div className="flex gap-6">
          <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              {loading ? (
                <div className="space-y-3 p-6">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
              ) : error ? (
                <div className="p-6 text-center text-rose-600">{error}</div>
              ) : (requests || []).length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No requests found"
                  description="Try adjusting your filters or create a new request."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-20">Request ID</TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Request Type</TableHead>
                      <TableHead>Dates</TableHead>
                      <TableHead>Submitted On</TableHead>
                      <TableHead>Approver</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(requests || []).map((request) => (
                      <TableRow
                        key={request.id}
                        onClick={() => handleSelectRequest(request)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          selectedRequest?.id === request.id ? 'bg-sky-50/50 dark:bg-sky-950/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                        )}
                      >
                        <TableCell className="font-mono text-xs text-slate-600 dark:text-slate-400">{request.requestId}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar name={request.employeeName} size="sm" />
                            <div>
                              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{request.employeeName}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">{request.employeeCode}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                            <FileText className="h-4 w-4" />
                            {REQUEST_TYPE_LABELS[request.requestType]}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">
                          {formatDate(request.startDate)}{request.startDate !== request.endDate ? ` - ${formatDate(request.endDate)}` : ''}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">{formatDate(request.submittedAt)}</TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">{request.assignedApproverName ?? '—'}</TableCell>
                        <TableCell>
                          <Badge variant="default" className={STATUS_COLORS[request.status]}>
                            {request.status.replace('_', ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <div className="relative">
                            <button
                              data-action-dropdown-trigger
                              aria-expanded={openMenuId === request.id}
                              aria-label="More actions"
                              onClick={() => setOpenMenuId(openMenuId === request.id ? null : request.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <MoreHorizontal className="h-4 w-4 text-slate-500" />
                            </button>
                            {openMenuId === request.id && (
                              <ActionDropdownPanel
                                onDismiss={() => setOpenMenuId(null)}
                                className="w-48 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
                              >
                                <button
                                  onClick={() => { handleSelectRequest(request); setOpenMenuId(null); }}
                                  className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                >
                                  <Eye className="h-4 w-4" /> View Details
                                </button>
                                {request.status === 'Pending' && (
                                  <>
                                    <button
                                      onClick={() => { setSelectedRequest(request); setApproveModalOpen(true); setOpenMenuId(null); }}
                                      className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                                    >
                                      <CheckCircle2 className="h-4 w-4" /> Approve
                                    </button>
                                    <button
                                      onClick={() => { setSelectedRequest(request); setRejectModalOpen(true); setOpenMenuId(null); }}
                                      className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30"
                                    >
                                      <XCircle className="h-4 w-4" /> Reject
                                    </button>
                                  </>
                                )}
                                {(request.status === 'Pending' || request.status === 'Cancelled') && (
                                  <button
                                    onClick={() => { setSelectedRequest(request); setCancelModalOpen(true); setOpenMenuId(null); }}
                                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                  >
                                    <Trash2 className="h-4 w-4" /> Cancel Request
                                  </button>
                                )}
                                {(request.status === 'Pending' || request.status === 'Approved' || request.status === 'MoreInfoRequired') && (
                                  <button
                                    onClick={() => { handleOpenEditModal(request); setOpenMenuId(null); }}
                                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/30"
                                  >
                                    <Edit3 className="h-4 w-4" /> Edit Request
                                  </button>
                                )}
                                <button
                                  onClick={() => { handleSelectRequest(request); setOpenMenuId(null); }}
                                  className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                >
                                  <History className="h-4 w-4" /> View History
                                </button>
                              </ActionDropdownPanel>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
            {pagination && (pagination as { totalPages?: number }).totalPages && (pagination as { totalPages: number }).totalPages > 1 && (
              <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-800">
                <Pagination
                  currentPage={pagination.page}
                  totalPages={(pagination as { totalPages: number }).totalPages}
                  totalItems={pagination.totalCount}
                  pageSize={pagination.limit}
                  onPageChange={setPage}
                />
              </div>
            )}
          </div>

          {/* Request Details Panel */}
          {selectedRequest && (
            <div className="hidden w-96 shrink-0 rounded-2xl border border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between px-5 pt-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                    {REQUEST_TYPE_ICONS[selectedRequest.requestType]}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{REQUEST_TYPE_LABELS[selectedRequest.requestType]}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{selectedRequest.requestId}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedRequest(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                <Badge variant="default" className={STATUS_COLORS[selectedRequest.status]}>
                  {selectedRequest.status.replace('_', ' ')}
                </Badge>
              </div>

              <div className="space-y-4 px-5 py-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Employee</p>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{selectedRequest.employeeName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{selectedRequest.employeeCode}</p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Department</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{selectedRequest.employeeDepartment}</p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Designation</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{selectedRequest.employeeDesignation}</p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Requested Dates</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {formatDate(selectedRequest.startDate)}{selectedRequest.startDate !== selectedRequest.endDate ? ` - ${formatDate(selectedRequest.endDate)}` : ''}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Submitted On</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{formatDateWithTime(selectedRequest.submittedAt)}</p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Assigned Approver</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{selectedRequest.assignedApproverName ?? '—'}</p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Reason</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{selectedRequest.reason}</p>
                </div>

                {selectedRequest.resolutionNotes && (
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Resolution Notes</p>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{selectedRequest.resolutionNotes}</p>
                  </div>
                )}
              </div>

              {/* Approval Timeline */}
              <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
                <p className="mb-3 text-xs font-medium text-slate-500 dark:text-slate-400">Approval Timeline</p>
                <div className="space-y-3">
                  {requestHistory.map((entry) => (
                    <div key={entry.id} className="flex gap-3">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 text-xs">
                        {entry.action === 'SUBMITTED' && <FileText className="h-3 w-3" />}
                        {entry.action === 'APPROVED' && <CheckCircle2 className="h-3 w-3" />}
                        {entry.action === 'REJECTED' && <XCircle className="h-3 w-3" />}
                        {entry.action === 'CANCELLED' && <Trash2 className="h-3 w-3" />}
                        {entry.action === 'INFO_REQUESTED' && <AlertTriangle className="h-3 w-3" />}
                        {entry.action === 'UPDATED' && <Edit3 className="h-3 w-3" />}
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100">{entry.action.replace('_', ' ')}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{entry.actorName}</p>
                        <p className="text-xs text-slate-400">{formatDateWithTime(entry.timestamp)}</p>
                        {entry.comment && <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{entry.comment}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800">
                {selectedRequest.status === 'Pending' && (
                  <>
                    <Button
                      className="flex-1"
                      size="md"
                      onClick={() => setApproveModalOpen(true)}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Approve
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      size="md"
                      onClick={() => setRejectModalOpen(true)}
                    >
                      <XCircle className="h-4 w-4" /> Reject
                    </Button>
                  </>
                )}
                {(selectedRequest.status === 'Pending' || selectedRequest.status === 'Approved' || selectedRequest.status === 'MoreInfoRequired') && (
                  <Button
                    variant="outline"
                    className="flex-1"
                    size="md"
                    onClick={() => handleOpenEditModal(selectedRequest)}
                  >
                    <Edit3 className="h-4 w-4" /> Edit
                  </Button>
                )}
                {(selectedRequest.status === 'Pending' || selectedRequest.status === 'Cancelled') && (
                  <Button
                    variant="danger"
                    className="flex-1"
                    size="md"
                    onClick={() => setCancelModalOpen(true)}
                  >
                    <Trash2 className="h-4 w-4" /> Cancel
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Approve Modal */}
      <Modal isOpen={approveModalOpen} onClose={() => setApproveModalOpen(false)} title="Approve Request" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Are you sure you want to approve this request?
          </p>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Notes (optional)</label>
            <Input
              placeholder="Add approval notes..."
              value={actionNotes}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setActionNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setApproveModalOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleApprove()} disabled={actionBusy}>
              {actionBusy ? 'Approving...' : 'Approve'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal isOpen={rejectModalOpen} onClose={() => setRejectModalOpen(false)} title="Reject Request" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Are you sure you want to reject this request? Please provide a reason.
          </p>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Reason (required)</label>
            <Input
              placeholder="Reason for rejection..."
              value={actionNotes}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setActionNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => void handleReject()}
              disabled={actionBusy || !actionNotes.trim()}
            >
              {actionBusy ? 'Rejecting...' : 'Reject'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Cancel Modal */}
      <Modal isOpen={cancelModalOpen} onClose={() => setCancelModalOpen(false)} title="Cancel Request" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Are you sure you want to cancel this request? Please provide a reason.
          </p>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Reason (required)</label>
            <Input
              placeholder="Reason for cancellation..."
              value={actionNotes}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setActionNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelModalOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => void handleCancel()}
              disabled={actionBusy || !actionNotes.trim()}
            >
              {actionBusy ? 'Cancelling...' : 'Cancel Request'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* New Request Modal */}
      <Modal isOpen={newRequestModalOpen} onClose={() => setNewRequestModalOpen(false)} title="New Request" maxWidth="lg">
        <div className="space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Request Type</label>
            <select
              value={requestForm.requestType}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setRequestForm({ ...requestForm, requestType: e.target.value as EmployeeRequestType })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {Object.entries(REQUEST_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {/* Dynamic fields based on request type */}
          {['WFH', 'WFO', 'FIELD_WORK', 'HYBRID_CHANGE'].includes(requestForm.requestType) && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Start Date</label>
                  <Input
                    type="date"
                    value={requestForm.startDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">End Date</label>
                  <Input
                    type="date"
                    value={requestForm.endDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, endDate: e.target.value })}
                  />
                </div>
              </div>
              {requestForm.requestType === 'WFH' && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Work Location Description (optional)</label>
                  <Input
                    value={requestForm.workLocationDescription}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, workLocationDescription: e.target.value })}
                    placeholder="e.g., Home office, coworking space..."
                  />
                </div>
              )}
              {requestForm.requestType === 'FIELD_WORK' && (
                <>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Client/Project (optional)</label>
                    <Input
                      value={requestForm.clientProject}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, clientProject: e.target.value })}
                      placeholder="Client or project name..."
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Field Work Location (optional)</label>
                    <Input
                      value={requestForm.fieldWorkLocation}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, fieldWorkLocation: e.target.value })}
                      placeholder="Location..."
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Purpose (optional)</label>
                    <Input
                      value={requestForm.purpose}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, purpose: e.target.value })}
                      placeholder="Purpose of field work..."
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Expected Schedule (optional)</label>
                    <Input
                      value={requestForm.expectedSchedule}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, expectedSchedule: e.target.value })}
                      placeholder="Expected schedule..."
                    />
                  </div>
                </>
              )}
            </>
          )}

          {requestForm.requestType === 'HALF_DAY' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
                <Input
                  type="date"
                  value={requestForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Half</label>
                <select
                  value={requestForm.half}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setRequestForm({ ...requestForm, half: e.target.value as 'First Half' | 'Second Half' })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="First Half">First Half</option>
                  <option value="Second Half">Second Half</option>
                </select>
              </div>
            </div>
          )}

          {requestForm.requestType === 'LEAVE' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Leave Type</label>
                <Input
                  value={requestForm.leaveType}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, leaveType: e.target.value })}
                  placeholder="e.g., Sick Leave, Casual Leave..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Start Date</label>
                  <Input
                    type="date"
                    value={requestForm.startDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">End Date</label>
                  <Input
                    type="date"
                    value={requestForm.endDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, endDate: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Day Part</label>
                <select
                  value={requestForm.dayPart}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setRequestForm({ ...requestForm, dayPart: e.target.value as 'Full Day' | 'Half Day' })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="Full Day">Full Day</option>
                  <option value="Half Day">Half Day</option>
                </select>
              </div>
            </>
          )}

          {requestForm.requestType === 'SHORT_LEAVE' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
                <Input
                  type="date"
                  value={requestForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Start Time (optional)</label>
                  <Input
                    type="time"
                    value={requestForm.startTime}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, startTime: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">End Time (optional)</label>
                  <Input
                    type="time"
                    value={requestForm.endTime}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, endTime: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Expected Departure Time (optional)</label>
                <Input
                  type="time"
                  value={requestForm.expectedDepartureTime}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, expectedDepartureTime: e.target.value })}
                />
              </div>
            </>
          )}

          {requestForm.requestType === 'LATE_ARRIVAL' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
                <Input
                  type="date"
                  value={requestForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Expected Arrival Time</label>
                <Input
                  type="time"
                  value={requestForm.expectedArrivalTime}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, expectedArrivalTime: e.target.value })}
                  required
                />
              </div>
            </>
          )}

          {requestForm.requestType === 'ATTENDANCE_REGULARIZATION' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Attendance Date</label>
                <Input
                  type="date"
                  value={requestForm.attendanceDate || requestForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, attendanceDate: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Issue Type</label>
                <select
                  value={requestForm.issueType}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setRequestForm({ ...requestForm, issueType: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  required
                >
                  <option value="">Select issue type...</option>
                  <option value="Missing Check-in">Missing Check-in</option>
                  <option value="Missing Checkout">Missing Checkout</option>
                  <option value="Incorrect Attendance">Incorrect Attendance</option>
                  <option value="Incorrect Late Marking">Incorrect Late Marking</option>
                  <option value="Incorrect Half-Day Marking">Incorrect Half-Day Marking</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Requested Correction (optional)</label>
                <Input
                  value={requestForm.requestedCorrection}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, requestedCorrection: e.target.value })}
                  placeholder="Describe the correction needed..."
                />
              </div>
            </>
          )}

          {requestForm.requestType === 'COMP_OFF' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Requested Off Date</label>
                  <Input
                    type="date"
                    value={requestForm.requestedOffDate || requestForm.startDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, requestedOffDate: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Related Approved Work Date</label>
                  <Input
                    type="date"
                    value={requestForm.relatedApprovedWorkDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, relatedApprovedWorkDate: e.target.value })}
                    required
                  />
                </div>
              </div>
            </>
          )}

          {requestForm.requestType === 'OPTIONAL_HOLIDAY' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Holiday Selection</label>
                <Input
                  value={requestForm.holidaySelection}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, holidaySelection: e.target.value })}
                  placeholder="Select or enter holiday name..."
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
                <Input
                  type="date"
                  value={requestForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                  required
                />
              </div>
            </>
          )}

          {requestForm.requestType === 'WORK_ON_OFF_DAY' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Work Date</label>
                  <Input
                    type="date"
                    value={requestForm.workDate || requestForm.startDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, workDate: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Expected Working Hours (optional)</label>
                  <Input
                    type="number"
                    step="0.5"
                    min="0"
                    max="24"
                    value={requestForm.expectedWorkingHours}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, expectedWorkingHours: e.target.value })}
                    placeholder="e.g., 8"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Project/Client (optional)</label>
                <Input
                  value={requestForm.projectClient}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, projectClient: e.target.value })}
                  placeholder="Project or client name..."
                />
              </div>
            </>
          )}

          {requestForm.requestType === 'OTHER' && (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Subject</label>
              <Input
                value={requestForm.subject}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRequestForm({ ...requestForm, subject: e.target.value })}
                placeholder="Request subject..."
                required
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Reason (required)</label>
            <Textarea
              value={requestForm.reason}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRequestForm({ ...requestForm, reason: e.target.value })}
              placeholder="Provide a reason for this request..."
              rows={3}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setNewRequestModalOpen(false)}>Cancel</Button>
            <Button
              onClick={() => void handleCreateRequest()}
              disabled={actionBusy || !requestForm.reason.trim() || (
                (requestForm.requestType === 'LATE_ARRIVAL' && !requestForm.expectedArrivalTime) ||
                (requestForm.requestType === 'ATTENDANCE_REGULARIZATION' && (!requestForm.attendanceDate && !requestForm.startDate || !requestForm.issueType)) ||
                (requestForm.requestType === 'COMP_OFF' && (!requestForm.requestedOffDate && !requestForm.startDate || !requestForm.relatedApprovedWorkDate)) ||
                (requestForm.requestType === 'OPTIONAL_HOLIDAY' && (!requestForm.holidaySelection || !requestForm.startDate)) ||
                (requestForm.requestType === 'WORK_ON_OFF_DAY' && (!requestForm.workDate && !requestForm.startDate)) ||
                (requestForm.requestType === 'OTHER' && !requestForm.subject)
              )}
            >
              {actionBusy ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Request Modal */}
      <Modal isOpen={editRequestModalOpen} onClose={() => setEditRequestModalOpen(false)} title={`Edit Request - ${editingRequest ? REQUEST_TYPE_LABELS[editingRequest.requestType] : ''}`} maxWidth="lg">
        <div className="space-y-4 max-h-[70vh] overflow-y-auto">
          {editFormError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2" role="alert">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{editFormError}</span>
            </div>
          )}

          {editingRequest?.status === 'Approved' && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2" role="alert">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                {user?.primaryRole === 'SUPER_ADMIN' || user?.primaryRole === 'HR'
                  ? 'This request is currently approved. Admin/HR changes will not require re-approval.'
                  : 'This request is currently approved. Any changes will require re-approval by your manager/HR.'}
              </span>
            </div>
          )}

          {/* Dynamic fields based on request type */}
          {editingRequest && ['WFH', 'WFO', 'FIELD_WORK', 'HYBRID_CHANGE'].includes(editingRequest.requestType) && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Start Date</label>
                  <Input
                    type="date"
                    value={editForm.startDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">End Date</label>
                  <Input
                    type="date"
                    value={editForm.endDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, endDate: e.target.value })}
                  />
                </div>
              </div>
              {editingRequest.requestType === 'WFH' && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Work Location Description (optional)</label>
                  <Input
                    value={editForm.workLocationDescription}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, workLocationDescription: e.target.value })}
                    placeholder="e.g., Home office, coworking space..."
                  />
                </div>
              )}
              {editingRequest.requestType === 'FIELD_WORK' && (
                <>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Client/Project (optional)</label>
                    <Input
                      value={editForm.clientProject}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, clientProject: e.target.value })}
                      placeholder="Client or project name..."
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Field Work Location (optional)</label>
                    <Input
                      value={editForm.fieldWorkLocation}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, fieldWorkLocation: e.target.value })}
                      placeholder="Location..."
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Purpose (optional)</label>
                    <Input
                      value={editForm.purpose}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, purpose: e.target.value })}
                      placeholder="Purpose of field work..."
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Expected Schedule (optional)</label>
                    <Input
                      value={editForm.expectedSchedule}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, expectedSchedule: e.target.value })}
                      placeholder="Expected schedule..."
                    />
                  </div>
                </>
              )}
            </>
          )}

          {editingRequest?.requestType === 'HALF_DAY' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
                <Input
                  type="date"
                  value={editForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Half</label>
                <select
                  value={editForm.half}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditForm({ ...editForm, half: e.target.value as 'First Half' | 'Second Half' })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="First Half">First Half</option>
                  <option value="Second Half">Second Half</option>
                </select>
              </div>
            </div>
          )}

          {editingRequest?.requestType === 'LEAVE' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Leave Type</label>
                <Input
                  value={editForm.leaveType}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, leaveType: e.target.value })}
                  placeholder="e.g., Sick Leave, Casual Leave..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Start Date</label>
                  <Input
                    type="date"
                    value={editForm.startDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">End Date</label>
                  <Input
                    type="date"
                    value={editForm.endDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, endDate: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Day Part</label>
                <select
                  value={editForm.dayPart}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditForm({ ...editForm, dayPart: e.target.value as 'Full Day' | 'Half Day' })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="Full Day">Full Day</option>
                  <option value="Half Day">Half Day</option>
                </select>
              </div>
            </>
          )}

          {editingRequest?.requestType === 'SHORT_LEAVE' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
                <Input
                  type="date"
                  value={editForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, startDate: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Start Time (optional)</label>
                  <Input
                    type="time"
                    value={editForm.startTime}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, startTime: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">End Time (optional)</label>
                  <Input
                    type="time"
                    value={editForm.endTime}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, endTime: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Expected Departure Time (optional)</label>
                <Input
                  type="time"
                  value={editForm.expectedDepartureTime}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, expectedDepartureTime: e.target.value })}
                />
              </div>
            </>
          )}

          {editingRequest?.requestType === 'LATE_ARRIVAL' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
                <Input
                  type="date"
                  value={editForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Expected Arrival Time</label>
                <Input
                  type="time"
                  value={editForm.expectedArrivalTime}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, expectedArrivalTime: e.target.value })}
                  required
                />
              </div>
            </>
          )}

          {editingRequest?.requestType === 'ATTENDANCE_REGULARIZATION' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Attendance Date</label>
                <Input
                  type="date"
                  value={editForm.attendanceDate || editForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, attendanceDate: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Issue Type</label>
                <select
                  value={editForm.issueType}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditForm({ ...editForm, issueType: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  required
                >
                  <option value="">Select issue type...</option>
                  <option value="Missing Check-in">Missing Check-in</option>
                  <option value="Missing Checkout">Missing Checkout</option>
                  <option value="Incorrect Attendance">Incorrect Attendance</option>
                  <option value="Incorrect Late Marking">Incorrect Late Marking</option>
                  <option value="Incorrect Half-Day Marking">Incorrect Half-Day Marking</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Requested Correction (optional)</label>
                <Textarea
                  value={editForm.requestedCorrection}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditForm({ ...editForm, requestedCorrection: e.target.value })}
                  placeholder='{"newStatus": "Present", "newCheckIn": "09:00"}'
                  rows={3}
                />
              </div>
            </>
          )}

          {editingRequest?.requestType === 'COMP_OFF' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Requested Off Date</label>
                  <Input
                    type="date"
                    value={editForm.requestedOffDate || editForm.startDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, requestedOffDate: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Related Approved Work Date</label>
                  <Input
                    type="date"
                    value={editForm.relatedApprovedWorkDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, relatedApprovedWorkDate: e.target.value })}
                    required
                  />
                </div>
              </div>
            </>
          )}

          {editingRequest?.requestType === 'OPTIONAL_HOLIDAY' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Holiday Selection</label>
                <Input
                  value={editForm.holidaySelection}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, holidaySelection: e.target.value })}
                  placeholder="Select or enter holiday name..."
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
                <Input
                  type="date"
                  value={editForm.startDate}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, startDate: e.target.value })}
                  required
                />
              </div>
            </>
          )}

          {editingRequest?.requestType === 'WORK_ON_OFF_DAY' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Work Date</label>
                  <Input
                    type="date"
                    value={editForm.workDate || editForm.startDate}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, workDate: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Expected Working Hours (optional)</label>
                  <Input
                    type="number"
                    step="0.5"
                    min="0"
                    max="24"
                    value={editForm.expectedWorkingHours}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, expectedWorkingHours: e.target.value })}
                    placeholder="e.g., 8"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Project/Client (optional)</label>
                <Input
                  value={editForm.projectClient}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, projectClient: e.target.value })}
                  placeholder="Project or client name..."
                />
              </div>
            </>
          )}

          {editingRequest?.requestType === 'OTHER' && (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Subject</label>
              <Input
                value={editForm.subject}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, subject: e.target.value })}
                placeholder="Request subject..."
                required
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Reason (required)</label>
            <Textarea
              value={editForm.reason}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditForm({ ...editForm, reason: e.target.value })}
              placeholder="Provide a reason for this request..."
              rows={3}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setEditRequestModalOpen(false)}>Cancel</Button>
            <Button
              onClick={() => void handleUpdateRequest()}
              disabled={actionBusy || !editForm.reason.trim() || (
                (editingRequest?.requestType === 'LATE_ARRIVAL' && !editForm.expectedArrivalTime) ||
                (editingRequest?.requestType === 'ATTENDANCE_REGULARIZATION' && (!editForm.attendanceDate && !editForm.startDate || !editForm.issueType)) ||
                (editingRequest?.requestType === 'COMP_OFF' && (!editForm.requestedOffDate && !editForm.startDate || !editForm.relatedApprovedWorkDate)) ||
                (editingRequest?.requestType === 'OPTIONAL_HOLIDAY' && (!editForm.holidaySelection || !editForm.startDate)) ||
                (editingRequest?.requestType === 'WORK_ON_OFF_DAY' && (!editForm.workDate && !editForm.startDate)) ||
                (editingRequest?.requestType === 'OTHER' && !editForm.subject)
              )}
            >
              {actionBusy ? 'Updating...' : 'Update Request'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
