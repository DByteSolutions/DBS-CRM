/**
 * Dream Byte Solutions — CRM Team & Employee Management Types
 * Phase 2 — Step 2.6 Team Management Frontend UI
 */

export type Department =
  | 'Development'
  | 'Sales & Business Development'
  | 'Design'
  | 'Project Operations'
  | 'Human Resources'
  | 'Finance';

export const DEPARTMENTS: readonly Department[] = [
  'Development',
  'Sales & Business Development',
  'Design',
  'Project Operations',
  'Human Resources',
  'Finance',
] as const;

export type EmployeeStatus = 'Active' | 'On Leave' | 'Remote' | 'In Office';

export const EMPLOYEE_STATUSES: readonly EmployeeStatus[] = [
  'Active',
  'In Office',
  'Remote',
  'On Leave',
] as const;

export interface Employee {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: Department;
  reportingManagerId?: string;
  reportingManagerName?: string;
  workEmail: string;
  workPhone: string;
  status: EmployeeStatus;
  skills: string[];
  location: string;
  joinDate: string;
  avatarUrl?: string;
  initials: string;
  teamIds: string[];
}

export interface Team {
  id: string;
  name: string;
  department: Department;
  leadEmployeeId: string;
  leadEmployeeName: string;
  description: string;
  responsibilities: string[];
  memberEmployeeIds: string[];
  createdAt: string;
}

export interface TeamKpiMetrics {
  totalEmployees: number;
  activeEmployees: number;
  totalTeams: number;
  totalDepartments: number;
  assignedTasksCount: number;
  teamActivitiesTodayCount: number;
}

export interface TeamFilterState {
  searchQuery: string;
  department: Department | 'All';
  teamId: string | 'All';
  status: EmployeeStatus | 'All';
  reportingManagerId: string | 'All';
}

export interface CreateTeamInput {
  name: string;
  department: Department;
  leadEmployeeId: string;
  description: string;
  responsibilities?: string[];
  memberEmployeeIds?: string[];
}

export interface UpdateTeamInput {
  name?: string;
  department?: Department;
  leadEmployeeId?: string;
  description?: string;
  responsibilities?: string[];
}
