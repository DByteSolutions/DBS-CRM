/**
 * Dream Byte Solutions — CRM Project Management Types
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

export type ProjectStatus =
  | 'Planned'
  | 'Active'
  | 'Review'
  | 'Completed'
  | 'On Hold'
  | 'Cancelled';

export const PROJECT_STATUSES: readonly ProjectStatus[] = [
  'Planned',
  'Active',
  'Review',
  'Completed',
  'On Hold',
  'Cancelled',
] as const;

export type ProjectPriority = 'Urgent' | 'High' | 'Medium' | 'Low';

export const PROJECT_PRIORITIES: readonly ProjectPriority[] = [
  'Urgent',
  'High',
  'Medium',
  'Low',
] as const;

export type ProjectHealth = 'On Track' | 'Needs Attention' | 'Overdue' | 'Completed';

export const PROJECT_HEALTH_STATES: readonly ProjectHealth[] = [
  'On Track',
  'Needs Attention',
  'Overdue',
  'Completed',
] as const;

export type ProjectServiceCategory =
  | 'Enterprise SaaS & API Integration'
  | 'Cloud Infrastructure & DevOps'
  | 'AI & Machine Learning Systems'
  | 'Mobile App Development'
  | 'Web Application Development'
  | 'Data Engineering & Analytics'
  | 'Design Systems & UI/UX'
  | 'Cybersecurity & Compliance'
  | 'Other';

export const PROJECT_SERVICE_CATEGORIES: readonly ProjectServiceCategory[] = [
  'Enterprise SaaS & API Integration',
  'Cloud Infrastructure & DevOps',
  'AI & Machine Learning Systems',
  'Mobile App Development',
  'Web Application Development',
  'Data Engineering & Analytics',
  'Design Systems & UI/UX',
  'Cybersecurity & Compliance',
  'Other',
] as const;

export type ProjectMemberRole =
  | 'Project Manager'
  | 'Tech Lead'
  | 'Full Stack Developer'
  | 'Frontend Developer'
  | 'Backend Developer'
  | 'UI/UX Designer'
  | 'QA Engineer'
  | 'DevOps Specialist';

export const PROJECT_MEMBER_ROLES: readonly ProjectMemberRole[] = [
  'Project Manager',
  'Tech Lead',
  'Full Stack Developer',
  'Frontend Developer',
  'Backend Developer',
  'UI/UX Designer',
  'QA Engineer',
  'DevOps Specialist',
] as const;

export interface ProjectMember {
  employeeId: string;
  name: string;
  email?: string;
  projectRole: ProjectMemberRole;
  allocatedHoursPerWeek: number;
  assignedAt: string;
  avatarUrl?: string;
  department?: string;
  membershipStatus?: 'Active' | 'Inactive' | 'Removed';
}

export interface DeliverableItem {
  id: string;
  title: string;
  isCompleted: boolean;
  completedAt?: string;
  responsibleEmployeeId?: string;
  responsibleEmployeeName?: string;
  relatedTaskId?: string;
  updatedAt: string;
}

export type MilestoneStatus =
  | 'Pending'
  | 'In Progress'
  | 'In Review'
  | 'Completed'
  | 'Delayed';

export const MILESTONE_STATUSES: readonly MilestoneStatus[] = [
  'Pending',
  'In Progress',
  'In Review',
  'Completed',
  'Delayed',
] as const;

export interface ProjectMilestone {
  id: string;
  projectId: string;
  milestoneCode?: string;
  title: string;
  description?: string;
  assignedOwnerId: string;
  assignedOwnerName: string;
  targetDate: string; // ISO YYYY-MM-DD
  status: MilestoneStatus;
  completionPercentage: number;
  deliverables: DeliverableItem[];
  completedAt?: string;
  weight?: number; // Optional weight, default equal
}

export type ProjectActivityType =
  | 'Project Created'
  | 'Status Changed'
  | 'Manager Assigned'
  | 'Member Added'
  | 'Member Removed'
  | 'Milestone Added'
  | 'Milestone Updated'
  | 'Deliverable Completed'
  | 'Deliverable Reopened'
  | 'Deadline Updated'
  | 'Project Completed';

export interface ProjectActivity {
  id: string;
  projectId: string;
  actorId: string;
  actorName: string;
  activityType: ProjectActivityType;
  timestamp: string;
  notes?: string;
  previousValue?: string;
  newValue?: string;
}

export type ProjectDocumentCategory =
  | 'Statement of Work'
  | 'Project Agreement'
  | 'Requirement Document'
  | 'Design Document'
  | 'Delivery Report'
  | 'Acceptance Document';

export const PROJECT_DOCUMENT_CATEGORIES: readonly ProjectDocumentCategory[] = [
  'Statement of Work',
  'Project Agreement',
  'Requirement Document',
  'Design Document',
  'Delivery Report',
  'Acceptance Document',
] as const;

export interface ProjectDocument {
  id: string;
  title: string;
  category: ProjectDocumentCategory;
  fileName: string;
  fileSize: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface Project {
  id: string;
  projectCode: string;
  name: string;
  description?: string;
  clientId: string;
  clientCode?: string;
  clientName: string;
  originatingDealId?: string;
  originatingDealCode?: string;
  originatingDealTitle?: string;
  projectManagerId: string;
  projectManagerName: string;
  assignedTeamId?: string;
  assignedTeamName?: string;
  serviceCategory: ProjectServiceCategory;
  status: ProjectStatus;
  priority: ProjectPriority;
  startDate: string; // YYYY-MM-DD
  targetDeadline: string; // YYYY-MM-DD
  actualCompletionDate?: string;
  budgetRupees: number; // Stored in INR
  members: ProjectMember[];
  milestones: ProjectMilestone[];
  documents: ProjectDocument[];
  activities: ProjectActivity[];
  progressPercentage: number; // Computed
  health: ProjectHealth; // Computed
  healthReason?: string;
  chatConversationId?: string; // Stable room id
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectKpis {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  dueSoonProjects: number;
  overdueProjects: number;
  needsAttentionProjects: number;
  totalBudgetRupees: number;
}

export interface ProjectFilterState {
  search: string;
  status: ProjectStatus | 'All';
  managerId: string | 'All';
  teamId: string | 'All';
  clientId: string | 'All';
  priority: ProjectPriority | 'All';
  health: ProjectHealth | 'All';
  tabScope: 'all' | 'my' | 'team' | 'completed';
  viewMode: 'card' | 'list';
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  clientId: string;
  originatingDealId?: string;
  projectManagerId: string;
  assignedTeamId?: string;
  serviceCategory: ProjectServiceCategory;
  startDate: string;
  targetDeadline: string;
  budgetRupees?: number;
  priority?: ProjectPriority;
  initialMemberIds?: string[];
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  projectManagerId?: string;
  assignedTeamId?: string;
  serviceCategory?: ProjectServiceCategory;
  priority?: ProjectPriority;
  startDate?: string;
  targetDeadline?: string;
  budgetRupees?: number;
}

export interface AddMilestoneInput {
  title: string;
  description?: string;
  assignedOwnerId: string;
  targetDate: string;
  deliverables?: string[]; // Titles of initial deliverables
}

export interface UpdateMilestoneInput {
  title?: string;
  description?: string;
  assignedOwnerId?: string;
  targetDate?: string;
  status?: MilestoneStatus;
}


// Phase 3 — Step 3.16 Layout 2 Extensions
export type Layout2ProjectType =
  | 'All Projects'
  | 'Web Development'
  | 'Mobile Applications'
  | 'CRM Implementation'
  | 'IT Consulting'
  | 'Maintenance & Support'
  | 'Others';

export interface ProjectLayout2Item {
  _id: string;
  projectCode: string;
  title: string;
  description?: string;
  projectType: string;
  clientId: string;
  clientName: string;
  projectManagerId: string;
  projectManagerName: string;
  status: 'Planning' | 'In Progress' | 'At Risk' | 'Completed' | 'On Hold' | 'Cancelled' | 'Active';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  health: 'On Track' | 'Needs Attention' | 'Overdue' | 'Completed';
  startDate: string;
  deadline: string;
  progressPercentage: number;
  tasksCompleted: number;
  tasksTotal: number;
  budgetPaise: number;
  teamMembers?: Array<{
    name: string;
    role: string;
    allocatedHoursPerWeek: number;
  }>;
  milestones?: Array<{
    milestoneId: string;
    title: string;
    dueDate: string;
    status: string;
    progressPercentage?: number;
    deliverablesCount?: number;
  }>;
  tasks?: any[];
  documents?: any[];
  activities?: any[];
}

export interface ProjectLayout2Kpis {
  totalProjects: { value: number; trend: string; trendPositive: boolean };
  activeProjects: { value: number; trend: string; trendPositive: boolean };
  planning: { value: number; trend: string; trendPositive: boolean };
  atRisk: { value: number; trend: string; trendPositive: boolean };
  completed: { value: number; trend: string; trendPositive: boolean };
  overdue: { value: number; trend: string; trendPositive: boolean };
}

export interface KanbanTaskItem {
  taskId: string;
  taskCode: string;
  title: string;
  status: 'To Do' | 'In Progress' | 'In Review' | 'Blocked' | 'Completed';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  assignedToName: string;
  assignedToInitials: string;
  dueDate: string;
  checklistCompleted: number;
  checklistTotal: number;
  blockedReason?: string;
}

export interface KanbanBoardResponse {
  project: {
    _id: string;
    projectCode: string;
    title: string;
    clientName: string;
    status: string;
    progressPercentage: number;
    startDate: string;
    deadline: string;
    projectManagerName: string;
    teamCount: number;
  };
  columns: {
    'To Do': KanbanTaskItem[];
    'In Progress': KanbanTaskItem[];
    'In Review': KanbanTaskItem[];
    'Blocked': KanbanTaskItem[];
    'Completed': KanbanTaskItem[];
  };
  summary: {
    totalTasks: number;
    toDo: number;
    inProgress: number;
    inReview: number;
    blocked: number;
    completed: number;
  };
}

export interface GanttTaskItem {
  id: string;
  title: string;
  type: 'Task' | 'Milestone';
  startDate: string;
  endDate: string;
  durationDays: number;
  progressPercentage: number;
  isAtRisk?: boolean;
}

export interface GanttPhaseItem {
  id: string;
  title: string;
  type: 'Phase';
  startDate: string;
  endDate: string;
  durationDays: number;
  progressPercentage: number;
  children: GanttTaskItem[];
}

export interface GanttBoardResponse {
  project: {
    _id: string;
    projectCode: string;
    title: string;
    clientName: string;
    projectType: string;
    projectManagerName: string;
    status: string;
    progressPercentage: number;
    startDate: string;
    deadline: string;
  };
  scheduleRange: {
    startDate: string;
    endDate: string;
    today: string;
  };
  phases: GanttPhaseItem[];
  activities: Array<{
    activityId: string;
    type: string;
    title: string;
    description: string;
    timestamp: string;
    authorName: string;
    authorInitials: string;
    authorRole: string;
  }>;
}

export interface TeamWorkloadMember {
  id: string;
  name: string;
  initials: string;
  role: string;
  department: string;
  activeProjectsCount: number;
  assignedTasksCount: number;
  weeklyHours: number;
  maxWeeklyHours: number;
  workloadPercentage: number;
  status: 'Overloaded' | 'Balanced' | 'Underallocated';
  avatarColor: string;
}

export interface TeamWorkloadResponse {
  kpis: {
    teamMembers: { value: number; trend: string };
    assignedProjects: { value: number; trend: string };
    assignedTasks: { value: number; trend: string };
    estimatedHours: { value: string; trend: string };
    availableCapacity: { value: string; trend: string };
    overallocated: { value: number; trend: string };
  };
  members: TeamWorkloadMember[];
  distribution: {
    balanced: { percentage: number; count: number };
    underallocated: { percentage: number; count: number };
    overloaded: { percentage: number; count: number };
  };
  capacityOverview: {
    totalCapacityHours: number;
    allocatedHours: number;
    availableHours: number;
    utilizationPercentage: number;
  };
  upcomingDeadlines: Array<{
    id: string;
    title: string;
    project: string;
    dueDate: string;
    status: string;
    severity: 'danger' | 'success' | 'warning' | 'info';
  }>;
}
