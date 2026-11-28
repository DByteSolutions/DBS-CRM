export interface CanonicalProjectSeedItem {
  projectCode: string;
  title: string;
  description?: string;
  projectType:
    | 'Web Development'
    | 'Mobile Applications'
    | 'CRM Implementation'
    | 'IT Consulting'
    | 'Maintenance & Support'
    | 'Others';
  clientName: string;
  projectManagerName: string;
  status: 'Planning' | 'In Progress' | 'At Risk' | 'Completed' | 'On Hold' | 'Cancelled';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  health: 'On Track' | 'Needs Attention' | 'Overdue' | 'Completed';
  currency: 'INR';
  budgetPaise: number;
  startDate: string;
  deadline: string;
  progressPercentage: number;
  tasksCompleted: number;
  tasksTotal: number;
  requirements?: string[];
  teamMembers?: Array<{
    name: string;
    role: string;
    allocatedHoursPerWeek: number;
  }>;
  milestones?: Array<{
    milestoneId: string;
    title: string;
    dueDate: string;
    status: 'Planned' | 'In Progress' | 'Completed';
    progressPercentage?: number;
    deliverablesCount?: number;
  }>;
  tasks?: Array<{
    taskId: string;
    taskCode: string;
    title: string;
    phase?: string;
    itemType?: 'Phase' | 'Task' | 'Milestone';
    status: 'To Do' | 'In Progress' | 'In Review' | 'Blocked' | 'Completed';
    priority: 'Urgent' | 'High' | 'Medium' | 'Low';
    assignedToName?: string;
    assignedToInitials?: string;
    startDate?: string;
    dueDate?: string;
    durationDays?: number;
    progressPercentage?: number;
    checklistCompleted?: number;
    checklistTotal?: number;
    blockedReason?: string;
  }>;
  activities?: Array<{
    activityId: string;
    type: 'started' | 'assigned' | 'milestone' | 'status' | 'task_overdue' | 'task_completed' | 'client_approval' | 'general';
    title: string;
    description: string;
    timestamp: Date;
    authorName: string;
    authorInitials: string;
    authorRole: string;
  }>;
}

export const CANONICAL_PROJECTS_SEED: CanonicalProjectSeedItem[] = [
  // 1. Nexora CRM Implementation (Reference 1, 2, 3 Showcase)
  {
    projectCode: 'PRJ-2026-001',
    title: 'Nexora CRM Implementation',
    description: 'Enterprise CRM implementation and custom workflow automation for Nexora Tech.',
    projectType: 'CRM Implementation',
    clientName: 'Nexora Tech Pvt. Ltd.',
    projectManagerName: 'Aman Sharma',
    status: 'In Progress',
    priority: 'High',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 120000000,
    startDate: '2026-01-05',
    deadline: '2026-03-20',
    progressPercentage: 72,
    tasksCompleted: 18,
    tasksTotal: 25,
    teamMembers: [
      { name: 'Aman Sharma', role: 'Project Manager', allocatedHoursPerWeek: 40 },
      { name: 'Neha Rao', role: 'Business Analyst', allocatedHoursPerWeek: 40 },
      { name: 'Vikram Khanna', role: 'Tech Lead', allocatedHoursPerWeek: 38 },
      { name: 'Rohan Kumar', role: 'QA Engineer', allocatedHoursPerWeek: 36 },
      { name: 'Nikhil Gupta', role: 'Backend Lead', allocatedHoursPerWeek: 34 },
      { name: 'Priya Sharma', role: 'Developer', allocatedHoursPerWeek: 32 },
    ],
    milestones: [
      { milestoneId: 'm-1', title: 'Project Plan & Approval', dueDate: '2026-01-16', status: 'Completed', progressPercentage: 100, deliverablesCount: 3 },
      { milestoneId: 'm-2', title: 'Core CRM Setup', dueDate: '2026-01-30', status: 'Completed', progressPercentage: 100, deliverablesCount: 4 },
      { milestoneId: 'm-3', title: 'Data Migration & Integration', dueDate: '2026-02-13', status: 'In Progress', progressPercentage: 60, deliverablesCount: 5 },
      { milestoneId: 'm-4', title: 'User Acceptance Testing', dueDate: '2026-03-06', status: 'Planned', progressPercentage: 0, deliverablesCount: 4 },
      { milestoneId: 'm-5', title: 'Go-Live & Project Closure', dueDate: '2026-03-20', status: 'Planned', progressPercentage: 0, deliverablesCount: 2 },
    ],
    tasks: [
      // To Do (8)
      { taskId: 'tsk-001', taskCode: 'TSK-101', title: 'Setup development environment', status: 'To Do', priority: 'Medium', assignedToName: 'Vikram Khanna', assignedToInitials: 'VK', dueDate: '2026-01-28', checklistCompleted: 0, checklistTotal: 3 },
      { taskId: 'tsk-002', taskCode: 'TSK-102', title: 'Design user role & permissions', status: 'To Do', priority: 'High', assignedToName: 'Neha Rao', assignedToInitials: 'NR', dueDate: '2026-01-30', checklistCompleted: 0, checklistTotal: 5 },
      { taskId: 'tsk-003', taskCode: 'TSK-103', title: 'Prepare data migration plan', status: 'To Do', priority: 'Medium', assignedToName: 'Rohan Kumar', assignedToInitials: 'RK', dueDate: '2026-02-02', checklistCompleted: 0, checklistTotal: 2 },
      { taskId: 'tsk-004', taskCode: 'TSK-104', title: 'Configure audit logging service', status: 'To Do', priority: 'Medium', assignedToName: 'Aman Sharma', assignedToInitials: 'AS', dueDate: '2026-02-05', checklistCompleted: 0, checklistTotal: 4 },
      { taskId: 'tsk-005', taskCode: 'TSK-105', title: 'Setup email notifications gateway', status: 'To Do', priority: 'Low', assignedToName: 'Priya Sharma', assignedToInitials: 'PS', dueDate: '2026-02-07', checklistCompleted: 0, checklistTotal: 2 },
      { taskId: 'tsk-006', taskCode: 'TSK-106', title: 'Create client document templates', status: 'To Do', priority: 'Medium', assignedToName: 'Neha Rao', assignedToInitials: 'NR', dueDate: '2026-02-10', checklistCompleted: 0, checklistTotal: 3 },
      { taskId: 'tsk-007', taskCode: 'TSK-107', title: 'Define SLA & escalation matrix', status: 'To Do', priority: 'High', assignedToName: 'Aman Sharma', assignedToInitials: 'AS', dueDate: '2026-02-12', checklistCompleted: 0, checklistTotal: 2 },
      { taskId: 'tsk-008', taskCode: 'TSK-108', title: 'Prepare user acceptance test suite', status: 'To Do', priority: 'Medium', assignedToName: 'Rohan Kumar', assignedToInitials: 'RK', dueDate: '2026-02-15', checklistCompleted: 0, checklistTotal: 6 },
      // In Progress (6)
      { taskId: 'tsk-009', taskCode: 'TSK-109', title: 'Develop CRM core modules', status: 'In Progress', priority: 'High', assignedToName: 'Aman Sharma', assignedToInitials: 'AS', dueDate: '2026-01-18', checklistCompleted: 3, checklistTotal: 5 },
      { taskId: 'tsk-010', taskCode: 'TSK-110', title: 'Integrate lead & client data', status: 'In Progress', priority: 'Medium', assignedToName: 'Priya Sharma', assignedToInitials: 'PS', dueDate: '2026-01-20', checklistCompleted: 2, checklistTotal: 4 },
      { taskId: 'tsk-011', taskCode: 'TSK-111', title: 'Build reporting dashboard', status: 'In Progress', priority: 'Medium', assignedToName: 'Nikhil Gupta', assignedToInitials: 'NG', dueDate: '2026-01-22', checklistCompleted: 1, checklistTotal: 3 },
      { taskId: 'tsk-012', taskCode: 'TSK-112', title: 'Implement role-based authorization', status: 'In Progress', priority: 'High', assignedToName: 'Vikram Khanna', assignedToInitials: 'VK', dueDate: '2026-01-24', checklistCompleted: 2, checklistTotal: 4 },
      { taskId: 'tsk-013', taskCode: 'TSK-113', title: 'Configure transactional outbox', status: 'In Progress', priority: 'Medium', assignedToName: 'Nikhil Gupta', assignedToInitials: 'NG', dueDate: '2026-01-25', checklistCompleted: 2, checklistTotal: 3 },
      { taskId: 'tsk-014', taskCode: 'TSK-114', title: 'Optimize database queries & indexes', status: 'In Progress', priority: 'Medium', assignedToName: 'Deepak Purohit', assignedToInitials: 'DP', dueDate: '2026-01-26', checklistCompleted: 1, checklistTotal: 2 },
      // In Review (4)
      { taskId: 'tsk-015', taskCode: 'TSK-115', title: 'UI/UX review and feedback', status: 'In Review', priority: 'Medium', assignedToName: 'Aman Saini', assignedToInitials: 'AS', dueDate: '2026-01-16', checklistCompleted: 4, checklistTotal: 4 },
      { taskId: 'tsk-016', taskCode: 'TSK-116', title: 'Test lead management flow', status: 'In Review', priority: 'High', assignedToName: 'Rohan Kumar', assignedToInitials: 'RK', dueDate: '2026-01-17', checklistCompleted: 6, checklistTotal: 7 },
      { taskId: 'tsk-017', taskCode: 'TSK-117', title: 'Review API integrations', status: 'In Review', priority: 'Medium', assignedToName: 'Vikram Khanna', assignedToInitials: 'VK', dueDate: '2026-01-19', checklistCompleted: 2, checklistTotal: 3 },
      { taskId: 'tsk-018', taskCode: 'TSK-118', title: 'Validate session security & MFA', status: 'In Review', priority: 'High', assignedToName: 'Vikram Khanna', assignedToInitials: 'VK', dueDate: '2026-01-21', checklistCompleted: 3, checklistTotal: 3 },
      // Blocked (2)
      { taskId: 'tsk-019', taskCode: 'TSK-119', title: 'Resolve third-party API access', status: 'Blocked', priority: 'High', assignedToName: 'Neha Rao', assignedToInitials: 'NR', dueDate: '2026-01-15', checklistCompleted: 1, checklistTotal: 3, blockedReason: 'Blocked: Awaiting API credentials' },
      { taskId: 'tsk-020', taskCode: 'TSK-120', title: 'Confirm client data mapping', status: 'Blocked', priority: 'Medium', assignedToName: 'Priya Sharma', assignedToInitials: 'PS', dueDate: '2026-01-16', checklistCompleted: 0, checklistTotal: 2, blockedReason: 'Blocked: Pending client confirmation' },
      // Completed (10)
      { taskId: 'tsk-021', taskCode: 'TSK-121', title: 'Project kickoff & requirement alignment', status: 'Completed', priority: 'High', assignedToName: 'Aman Sharma', assignedToInitials: 'AS', dueDate: '2026-01-08', checklistCompleted: 3, checklistTotal: 3 },
      { taskId: 'tsk-022', taskCode: 'TSK-122', title: 'Finalize project scope & plan', status: 'Completed', priority: 'High', assignedToName: 'Vikram Khanna', assignedToInitials: 'VK', dueDate: '2026-01-10', checklistCompleted: 5, checklistTotal: 5 },
      { taskId: 'tsk-023', taskCode: 'TSK-123', title: 'Set up project repository', status: 'Completed', priority: 'Medium', assignedToName: 'Nikhil Gupta', assignedToInitials: 'NG', dueDate: '2026-01-11', checklistCompleted: 2, checklistTotal: 2 },
      { taskId: 'tsk-024', taskCode: 'TSK-124', title: 'Initial database schema migration', status: 'Completed', priority: 'Medium', assignedToName: 'Deepak Purohit', assignedToInitials: 'DP', dueDate: '2026-01-12', checklistCompleted: 3, checklistTotal: 3 },
      { taskId: 'tsk-025', taskCode: 'TSK-125', title: 'Configure CI/CD build pipeline', status: 'Completed', priority: 'Low', assignedToName: 'Yash Verma', assignedToInitials: 'YV', dueDate: '2026-01-13', checklistCompleted: 2, checklistTotal: 2 },
      { taskId: 'tsk-026', taskCode: 'TSK-126', title: 'Client kickoff meeting & sign-off', status: 'Completed', priority: 'High', assignedToName: 'Aman Sharma', assignedToInitials: 'AS', dueDate: '2026-01-14', checklistCompleted: 4, checklistTotal: 4 },
      { taskId: 'tsk-027', taskCode: 'TSK-127', title: 'Authentication and SSO setup', status: 'Completed', priority: 'High', assignedToName: 'Vikram Khanna', assignedToInitials: 'VK', dueDate: '2026-01-15', checklistCompleted: 3, checklistTotal: 3 },
      { taskId: 'tsk-028', taskCode: 'TSK-128', title: 'Core navigation and shell integration', status: 'Completed', priority: 'Medium', assignedToName: 'Swati Chouhan', assignedToInitials: 'SC', dueDate: '2026-01-16', checklistCompleted: 2, checklistTotal: 2 },
      { taskId: 'tsk-029', taskCode: 'TSK-129', title: 'Audit trail collection setup', status: 'Completed', priority: 'Medium', assignedToName: 'Nikhil Gupta', assignedToInitials: 'NG', dueDate: '2026-01-17', checklistCompleted: 3, checklistTotal: 3 },
      { taskId: 'tsk-030', taskCode: 'TSK-130', title: 'Security headers & CSRF protection', status: 'Completed', priority: 'High', assignedToName: 'Vikram Khanna', assignedToInitials: 'VK', dueDate: '2026-01-18', checklistCompleted: 2, checklistTotal: 2 },
    ],
    activities: [
      {
        activityId: 'act-001',
        type: 'started',
        title: 'Project Started',
        description: 'Project "Nexora CRM Implementation" created and kickoff completed.',
        timestamp: new Date('2026-01-05T10:30:00+05:30'),
        authorName: 'Aman Sharma',
        authorInitials: 'AS',
        authorRole: 'Project Manager',
      },
      {
        activityId: 'act-002',
        type: 'assigned',
        title: 'Team Assigned',
        description: 'Project team assigned: Neha Rao, Vikram Khanna, Priya Sharma and 2 others.',
        timestamp: new Date('2026-01-06T16:15:00+05:30'),
        authorName: 'Aman Sharma',
        authorInitials: 'AS',
        authorRole: 'Project Manager',
      },
      {
        activityId: 'act-003',
        type: 'milestone',
        title: 'Milestone Completed',
        description: '"Project Plan & Approval" milestone marked as completed.',
        timestamp: new Date('2026-01-16T11:50:00+05:30'),
        authorName: 'Neha Rao',
        authorInitials: 'NR',
        authorRole: 'Business Analyst',
      },
      {
        activityId: 'act-004',
        type: 'status',
        title: 'Status Update',
        description: 'Project status updated from "Planning" to "In Progress".',
        timestamp: new Date('2026-02-02T09:30:00+05:30'),
        authorName: 'Aman Sharma',
        authorInitials: 'AS',
        authorRole: 'Project Manager',
      },
      {
        activityId: 'act-005',
        type: 'task_overdue',
        title: 'Task Overdue',
        description: '"Data Migration" is at risk of delay (was due Feb 09, 2026).',
        timestamp: new Date('2026-02-09T17:20:00+05:30'),
        authorName: 'Vikram Khanna',
        authorInitials: 'VK',
        authorRole: 'Tech Lead',
      },
      {
        activityId: 'act-006',
        type: 'task_completed',
        title: 'Task Completed',
        description: '"CRM Setup & Configuration" completed (100%).',
        timestamp: new Date('2026-02-12T14:40:00+05:30'),
        authorName: 'Priya Sharma',
        authorInitials: 'PS',
        authorRole: 'Developer',
      },
      {
        activityId: 'act-007',
        type: 'client_approval',
        title: 'Client Approval',
        description: 'Client (Nexora Tech Pvt. Ltd.) approved the configuration and is satisfied with the progress.',
        timestamp: new Date('2026-02-14T16:00:00+05:30'),
        authorName: 'Client - Sanjay Mehta',
        authorInitials: 'CS',
        authorRole: 'Nexora Tech Pvt. Ltd.',
      },
    ],
  },

  // 2. UrbanHub Website Redesign
  {
    projectCode: 'PRJ-2026-002',
    title: 'UrbanHub Website Redesign',
    description: 'Next.js e-commerce redesign with high performance headless catalog.',
    projectType: 'Web Development',
    clientName: 'UrbanHub Retail',
    projectManagerName: 'Neha Rao',
    status: 'In Progress',
    priority: 'Medium',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 35000000,
    startDate: '2026-01-10',
    deadline: '2026-04-15',
    progressPercentage: 45,
    tasksCompleted: 9,
    tasksTotal: 20,
  },

  // 3. TravelExpertz Mobile App
  {
    projectCode: 'PRJ-2026-003',
    title: 'TravelExpertz Mobile App',
    description: 'Cross-platform iOS and Android travel booking mobile application.',
    projectType: 'Mobile Applications',
    clientName: 'TravelExpertz Pvt. Ltd.',
    projectManagerName: 'Vikram Khanna',
    status: 'At Risk',
    priority: 'High',
    health: 'Needs Attention',
    currency: 'INR',
    budgetPaise: 80000000,
    startDate: '2026-01-12',
    deadline: '2026-04-30',
    progressPercentage: 30,
    tasksCompleted: 6,
    tasksTotal: 20,
  },

  // 4. HealSphere Platform Upgrade
  {
    projectCode: 'PRJ-2025-012',
    title: 'HealSphere Platform Upgrade',
    description: 'Patient portal security hardening and EHR integration upgrade.',
    projectType: 'Web Development',
    clientName: 'HealSphere Wellness',
    projectManagerName: 'Rohan Kumar',
    status: 'In Progress',
    priority: 'High',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 27500000,
    startDate: '2025-12-20',
    deadline: '2026-02-28',
    progressPercentage: 88,
    tasksCompleted: 22,
    tasksTotal: 25,
  },

  // 5. CricketAdda Web Portal
  {
    projectCode: 'PRJ-2026-004',
    title: 'CricketAdda Web Portal',
    description: 'High concurrency live cricket score web application with websockets.',
    projectType: 'Web Development',
    clientName: 'CricketAdda',
    projectManagerName: 'Nikhil Gupta',
    status: 'In Progress',
    priority: 'Medium',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 100000000,
    startDate: '2026-01-08',
    deadline: '2026-03-25',
    progressPercentage: 62,
    tasksCompleted: 13,
    tasksTotal: 21,
  },

  // 6. Glaars Claims Automation
  {
    projectCode: 'PRJ-2026-005',
    title: 'Glaars Claims Automation',
    description: 'Supply chain warranty and damage claim ticketing module.',
    projectType: 'CRM Implementation',
    clientName: 'Glaars Logistics',
    projectManagerName: 'Priya Sharma',
    status: 'In Progress',
    priority: 'Medium',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 42000000,
    startDate: '2026-01-15',
    deadline: '2026-04-10',
    progressPercentage: 55,
    tasksCompleted: 11,
    tasksTotal: 20,
  },

  // 7. Villa B Booking Website
  {
    projectCode: 'PRJ-2025-018',
    title: 'Villa B Booking Website',
    description: 'Luxury seaside villa reservation and direct booking engine.',
    projectType: 'Web Development',
    clientName: 'Villa B on the Sea',
    projectManagerName: 'Aman Saini',
    status: 'Completed',
    priority: 'Medium',
    health: 'Completed',
    currency: 'INR',
    budgetPaise: 30000000,
    startDate: '2025-11-10',
    deadline: '2026-01-10',
    progressPercentage: 100,
    tasksCompleted: 16,
    tasksTotal: 16,
  },

  // 8. Bharatronix Support Portal
  {
    projectCode: 'PRJ-2025-019',
    title: 'Bharatronix Support Portal',
    description: 'After-sales RMA warranty tracking and customer service desk.',
    projectType: 'Maintenance & Support',
    clientName: 'Bharatronix Pvt. Ltd.',
    projectManagerName: 'Vikram Khanna',
    status: 'Completed',
    priority: 'Low',
    health: 'Completed',
    currency: 'INR',
    budgetPaise: 60000000,
    startDate: '2025-10-15',
    deadline: '2025-12-30',
    progressPercentage: 100,
    tasksCompleted: 14,
    tasksTotal: 14,
  },

  // 9. Yatra Expertz Website
  {
    projectCode: 'PRJ-2026-006',
    title: 'Yatra Expertz Website',
    description: 'Dynamic tour package booking website with multi-currency checkout.',
    projectType: 'Web Development',
    clientName: 'Yatra Expertz',
    projectManagerName: 'Neha Rao',
    status: 'Planning',
    priority: 'Medium',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 22500000,
    startDate: '2026-02-01',
    deadline: '2026-05-15',
    progressPercentage: 0,
    tasksCompleted: 0,
    tasksTotal: 12,
  },

  // 10. Acme Helpdesk Integration
  {
    projectCode: 'PRJ-2026-007',
    title: 'Acme Helpdesk Integration',
    description: 'Legacy IT ticketing migration to cloud omnichannel CRM.',
    projectType: 'IT Consulting',
    clientName: 'Acme Corporation',
    projectManagerName: 'Rohan Kumar',
    status: 'On Hold',
    priority: 'Low',
    health: 'Needs Attention',
    currency: 'INR',
    budgetPaise: 18000000,
    startDate: '2026-01-20',
    deadline: '2026-05-31',
    progressPercentage: 15,
    tasksCompleted: 2,
    tasksTotal: 13,
  },

  // 11. FinTech Mobile Wallet
  {
    projectCode: 'PRJ-2026-008',
    title: 'FinTech Mobile Wallet',
    description: 'Secure UPI payment app with biometric authentication.',
    projectType: 'Mobile Applications',
    clientName: 'Nexora Tech Pvt. Ltd.',
    projectManagerName: 'Vikram Khanna',
    status: 'In Progress',
    priority: 'High',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 95000000,
    startDate: '2026-01-18',
    deadline: '2026-05-10',
    progressPercentage: 40,
    tasksCompleted: 8,
    tasksTotal: 20,
  },

  // 12. Retail POS Companion App
  {
    projectCode: 'PRJ-2026-009',
    title: 'Retail POS Companion App',
    description: 'Android tablet inventory scanning and quick billing app.',
    projectType: 'Mobile Applications',
    clientName: 'UrbanHub Retail',
    projectManagerName: 'Priya Sharma',
    status: 'In Progress',
    priority: 'Medium',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 45000000,
    startDate: '2026-01-22',
    deadline: '2026-04-20',
    progressPercentage: 35,
    tasksCompleted: 7,
    tasksTotal: 20,
  },

  // 13. Logistics Fleet Driver App
  {
    projectCode: 'PRJ-2026-010',
    title: 'Logistics Fleet Driver App',
    description: 'Real-time GPS routing and electronic proof of delivery app.',
    projectType: 'Mobile Applications',
    clientName: 'Glaars Logistics',
    projectManagerName: 'Aman Sharma',
    status: 'In Progress',
    priority: 'High',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 65000000,
    startDate: '2026-01-15',
    deadline: '2026-04-18',
    progressPercentage: 50,
    tasksCompleted: 10,
    tasksTotal: 20,
  },

  // 14. Doctor Appointment Telehealth App
  {
    projectCode: 'PRJ-2026-011',
    title: 'Doctor Appointment Telehealth App',
    description: 'HIPAA compliant video consultation and prescription app.',
    projectType: 'Mobile Applications',
    clientName: 'HealSphere Wellness',
    projectManagerName: 'Swati Chouhan',
    status: 'Planning',
    priority: 'High',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 70000000,
    startDate: '2026-02-10',
    deadline: '2026-06-30',
    progressPercentage: 0,
    tasksCompleted: 0,
    tasksTotal: 15,
  },

  // 15. Cloud Infrastructure Assessment
  {
    projectCode: 'PRJ-2026-012',
    title: 'Cloud Infrastructure Assessment',
    description: 'AWS multi-region architecture review and FinOps optimization.',
    projectType: 'IT Consulting',
    clientName: 'Bharatronix Pvt. Ltd.',
    projectManagerName: 'Yash Verma',
    status: 'In Progress',
    priority: 'Medium',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 25000000,
    startDate: '2026-01-05',
    deadline: '2026-02-28',
    progressPercentage: 70,
    tasksCompleted: 7,
    tasksTotal: 10,
  },

  // 16. ISO 27001 Security Audit
  {
    projectCode: 'PRJ-2026-013',
    title: 'ISO 27001 Security Audit',
    description: 'Information security readiness audit and penetration test.',
    projectType: 'IT Consulting',
    clientName: 'Acme Corporation',
    projectManagerName: 'Aman Sharma',
    status: 'Planning',
    priority: 'High',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 35000000,
    startDate: '2026-02-15',
    deadline: '2026-04-30',
    progressPercentage: 0,
    tasksCompleted: 0,
    tasksTotal: 14,
  },

  // 17. Annual CRM AMC & Support
  {
    projectCode: 'PRJ-2026-014',
    title: 'Annual CRM AMC & Support',
    description: '24/7 SLA maintenance and ticket resolution for Nexora CRM.',
    projectType: 'Maintenance & Support',
    clientName: 'Nexora Tech Pvt. Ltd.',
    projectManagerName: 'Aman Sharma',
    status: 'In Progress',
    priority: 'Medium',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 50000000,
    startDate: '2026-01-01',
    deadline: '2026-12-31',
    progressPercentage: 20,
    tasksCompleted: 4,
    tasksTotal: 20,
  },

  // 18. Cloud Database Maintenance
  {
    projectCode: 'PRJ-2026-015',
    title: 'Cloud Database Maintenance',
    description: 'MongoDB Atlas high availability cluster monitoring and tuning.',
    projectType: 'Maintenance & Support',
    clientName: 'UrbanHub Retail',
    projectManagerName: 'Deepak Purohit',
    status: 'In Progress',
    priority: 'Low',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 18000000,
    startDate: '2026-01-01',
    deadline: '2026-12-31',
    progressPercentage: 25,
    tasksCompleted: 5,
    tasksTotal: 20,
  },

  // 19. AI Chatbot Integration
  {
    projectCode: 'PRJ-2026-016',
    title: 'AI Chatbot Integration',
    description: 'RAG based AI customer service assistant on website and WhatsApp.',
    projectType: 'Others',
    clientName: 'TravelExpertz Pvt. Ltd.',
    projectManagerName: 'Nikhil Gupta',
    status: 'In Progress',
    priority: 'High',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 40000000,
    startDate: '2026-01-10',
    deadline: '2026-03-31',
    progressPercentage: 65,
    tasksCompleted: 13,
    tasksTotal: 20,
  },

  // 20. BI Data Warehouse Setup
  {
    projectCode: 'PRJ-2026-017',
    title: 'BI Data Warehouse Setup',
    description: 'Consolidated reporting data lakehouse with automated ETL pipelines.',
    projectType: 'Others',
    clientName: 'Glaars Logistics',
    projectManagerName: 'Vikram Khanna',
    status: 'Planning',
    priority: 'Medium',
    health: 'On Track',
    currency: 'INR',
    budgetPaise: 55000000,
    startDate: '2026-02-20',
    deadline: '2026-06-30',
    progressPercentage: 0,
    tasksCompleted: 0,
    tasksTotal: 18,
  },

  // 21. Travel Booking Engine Modernization
  {
    projectCode: 'PRJ-2025-001',
    title: 'Travel Booking Engine Modernization',
    description: 'Microservice refactor for flight and hotel reservation gateway.',
    projectType: 'Web Development',
    clientName: 'TravelExpertz Pvt. Ltd.',
    projectManagerName: 'Vikram Khanna',
    status: 'Completed',
    priority: 'High',
    health: 'Completed',
    currency: 'INR',
    budgetPaise: 85000000,
    startDate: '2025-08-01',
    deadline: '2025-11-30',
    progressPercentage: 100,
    tasksCompleted: 24,
    tasksTotal: 24,
  },

  // 22. Corporate Intranet Portal
  {
    projectCode: 'PRJ-2025-005',
    title: 'Corporate Intranet Portal',
    description: 'Employee self-service and internal communication portal.',
    projectType: 'Web Development',
    clientName: 'Acme Corporation',
    projectManagerName: 'Neha Rao',
    status: 'Completed',
    priority: 'Medium',
    health: 'Completed',
    currency: 'INR',
    budgetPaise: 40000000,
    startDate: '2025-09-01',
    deadline: '2025-12-15',
    progressPercentage: 100,
    tasksCompleted: 18,
    tasksTotal: 18,
  },

  // 23. E-commerce Marketplace v1
  {
    projectCode: 'PRJ-2025-008',
    title: 'E-commerce Marketplace v1',
    description: 'Multi-vendor marketplace foundation with payment settlement.',
    projectType: 'CRM Implementation',
    clientName: 'UrbanHub Retail',
    projectManagerName: 'Aman Sharma',
    status: 'Completed',
    priority: 'High',
    health: 'Completed',
    currency: 'INR',
    budgetPaise: 90000000,
    startDate: '2025-07-15',
    deadline: '2025-11-15',
    progressPercentage: 100,
    tasksCompleted: 22,
    tasksTotal: 22,
  },

  // 24. Legacy CRM Data Cleansing (At Risk)
  {
    projectCode: 'PRJ-2026-020',
    title: 'Legacy CRM Data Cleansing',
    description: 'De-duplication and schema harmonization across legacy accounts.',
    projectType: 'CRM Implementation',
    clientName: 'Bharatronix Pvt. Ltd.',
    projectManagerName: 'Neha Rao',
    status: 'At Risk',
    priority: 'High',
    health: 'Needs Attention',
    currency: 'INR',
    budgetPaise: 30000000,
    startDate: '2026-01-05',
    deadline: '2026-03-10',
    progressPercentage: 35,
    tasksCompleted: 7,
    tasksTotal: 20,
  },
];


import { ProjectModel } from '../../../models/projects/index.js';
import { ClientModel } from '../../../models/crm/index.js';
import { EmployeeModel } from '../../../models/identity/index.js';
import { logger } from '../../../utils/logger.js';
import { Types } from 'mongoose';

export async function seedCanonicalProjects(): Promise<number> {
  // Clear existing to ensure clean match with approved reference
  await ProjectModel.deleteMany({});

  const clients = await ClientModel.find({ isDeleted: false }).lean();
  const employees = await EmployeeModel.find({}).lean();

  const clientMap = new Map<string, any>();
  clients.forEach((c) => clientMap.set(c.companyName.toLowerCase().trim(), c));

  const empMap = new Map<string, any>();
  employees.forEach((e) => empMap.set(e.fullName.toLowerCase().trim(), e));

  const projectsToInsert = CANONICAL_PROJECTS_SEED.map((p) => {
    const client = clientMap.get(p.clientName.toLowerCase().trim());
    const pm = empMap.get(p.projectManagerName.toLowerCase().trim());

    const clientId = client ? client._id : new Types.ObjectId();
    const pmId = pm ? pm._id : new Types.ObjectId();

    const teamMembers = (p.teamMembers || [
      { name: p.projectManagerName, role: 'Project Manager', allocatedHoursPerWeek: 40 },
    ]).map((m) => {
      const e = empMap.get(m.name.toLowerCase().trim());
      return {
        employeeId: e ? e._id : new Types.ObjectId(),
        name: m.name,
        role: m.role,
        allocatedHoursPerWeek: m.allocatedHoursPerWeek,
      };
    });

    return {
      ...p,
      clientId,
      projectManagerId: pmId,
      teamMembers,
      isDeleted: false,
    };
  });

  await ProjectModel.insertMany(projectsToInsert);
  logger.info({ count: projectsToInsert.length }, 'Canonical projects seeded successfully');
  return projectsToInsert.length;
}
