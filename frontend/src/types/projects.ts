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
