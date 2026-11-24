import { UserRole, formatINR } from '@dream-byte/shared';

export type DashboardPeriod = 'today' | 'this_week' | 'this_month' | 'this_quarter';

export interface DashboardKpi {
  id: string;
  title: string;
  value: string | number;
  iconName: string;
  change: {
    value: string;
    isPositive: boolean;
    periodLabel: string;
  };
  href: string;
  badgeLabel?: string;
}

export interface DashboardQuickAction {
  id: string;
  label: string;
  description: string;
  href: string;
  iconName: string;
  badge?: string;
}

export interface DashboardTask {
  id: string;
  taskCode: string;
  title: string;
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  status: 'To Do' | 'In Progress' | 'Under Review' | 'Completed' | 'Overdue';
  dueDate: string;
  isOverdue: boolean;
  assignedTo: {
    name: string;
    avatarUrl?: string;
  };
  entity: {
    type: 'Lead' | 'Deal' | 'Project' | 'Client' | 'General';
    name: string;
    href: string;
  };
  href: string;
}

export interface DashboardActivity {
  id: string;
  action: string;
  actor: {
    name: string;
    role: string;
  };
  module: 'Leads' | 'Deals' | 'Projects' | 'Tasks' | 'Finance' | 'Chat' | 'HR' | 'Data Collection';
  timestamp: string;
  target: {
    label: string;
    href: string;
  };
}

export interface DashboardScheduleEvent {
  id: string;
  title: string;
  type: 'Meeting' | 'Client Call' | 'Lead Follow-up' | 'Project Milestone';
  time: string;
  date: string;
  locationOrPlatform?: string;
  participants: string[];
  entityName?: string;
  href: string;
}

export interface PerformanceProgressItem {
  label: string;
  current: number;
  total: number;
  percentage: number;
  colorClass: string;
  formattedValue?: string;
}

export interface DashboardPerformanceData {
  title: string;
  subtitle: string;
  items: PerformanceProgressItem[];
  primaryHighlight: {
    label: string;
    value: string;
    subtext: string;
  };
}

export interface RoleDashboardData {
  summaryGreeting: string;
  kpis: DashboardKpi[];
  quickActions: DashboardQuickAction[];
  priorityTasks: DashboardTask[];
  recentActivities: DashboardActivity[];
  upcomingSchedule: DashboardScheduleEvent[];
  performance: DashboardPerformanceData;
}

// Common master task repository (ensures counts align exactly with KPI metrics)
const MASTER_TASKS: DashboardTask[] = [
  {
    id: 'tsk-001',
    taskCode: 'TSK-1081',
    title: 'Call Acme Corp regarding enterprise pricing and quote revision',
    priority: 'Urgent',
    status: 'Overdue',
    dueDate: 'Today, 2:00 PM',
    isOverdue: true,
    assignedTo: { name: 'Ananya Gupta' },
    entity: { type: 'Lead', name: 'Acme Corp Suite', href: '/leads/sample-lead-101' },
    href: '/tasks/task-follow-up-lead',
  },
  {
    id: 'tsk-002',
    taskCode: 'TSK-1082',
    title: 'Review milestone 1 deliverable sign-off for CRM rollout',
    priority: 'High',
    status: 'In Progress',
    dueDate: 'Today, 5:30 PM',
    isOverdue: false,
    assignedTo: { name: 'Rohan Mehta' },
    entity: { type: 'Project', name: 'CRM Rollout Project', href: '/projects/proj-crm-rollout' },
    href: '/tasks/tsk-1082',
  },
  {
    id: 'tsk-003',
    taskCode: 'TSK-1083',
    title: 'Validate 14 newly harvested prospects from LinkedIn campaign',
    priority: 'Medium',
    status: 'To Do',
    dueDate: 'Tomorrow, 11:00 AM',
    isOverdue: false,
    assignedTo: { name: 'Ananya Gupta' },
    entity: { type: 'Lead', name: 'Data Collection Batch #2', href: '/data-collection' },
    href: '/tasks/tsk-1083',
  },
  {
    id: 'tsk-004',
    taskCode: 'TSK-1084',
    title: 'Verify tax GST calculation on Invoice #INV-2026-0042',
    priority: 'High',
    status: 'To Do',
    dueDate: 'Today, 4:00 PM',
    isOverdue: false,
    assignedTo: { name: 'Vikram Malhotra' },
    entity: { type: 'Client', name: 'Tech Solutions Global', href: '/admin/invoices' },
    href: '/tasks/tsk-1084',
  },
  {
    id: 'tsk-005',
    taskCode: 'TSK-1085',
    title: 'Conduct technical screening interview with Full Stack applicant',
    priority: 'High',
    status: 'In Progress',
    dueDate: 'Tomorrow, 3:00 PM',
    isOverdue: false,
    assignedTo: { name: 'Neha Kapoor' },
    entity: { type: 'General', name: 'Sarah Jenkins (Candidate)', href: '/admin/resumes/cand-sarah-fullstack' },
    href: '/tasks/tsk-1085',
  },
  {
    id: 'tsk-006',
    taskCode: 'TSK-1086',
    title: 'Prepare executive monthly revenue & conversion report',
    priority: 'Medium',
    status: 'To Do',
    dueDate: 'Nov 26, 6:00 PM',
    isOverdue: false,
    assignedTo: { name: 'Aditya Sharma' },
    entity: { type: 'General', name: 'Executive Operations', href: '/reports' },
    href: '/tasks/tsk-1086',
  },
];

// Activity items with role context
const MASTER_ACTIVITIES: DashboardActivity[] = [
  {
    id: 'act-1',
    action: 'Logged Daily Call Update: Client agreed to review revised proposal',
    actor: { name: 'Priya Verma', role: 'Sales Manager' },
    module: 'Leads',
    timestamp: '18m ago',
    target: { label: 'Lead: Acme Corp Suite', href: '/leads/sample-lead-101' },
  },
  {
    id: 'act-2',
    action: 'Promoted 4 qualified prospects into Sales Pipeline Leads',
    actor: { name: 'Ananya Gupta', role: 'Operations & Sales' },
    module: 'Data Collection',
    timestamp: '42m ago',
    target: { label: 'Data Collection Batch', href: '/data-collection' },
  },
  {
    id: 'act-3',
    action: 'Marked Milestone 1 Architecture as Completed (100%)',
    actor: { name: 'Rohan Mehta', role: 'Project Manager' },
    module: 'Projects',
    timestamp: '1h 15m ago',
    target: { label: 'Project: CRM Rollout', href: '/projects/proj-crm-rollout' },
  },
  {
    id: 'act-4',
    action: `Recorded bank payment receipt of ${formatINR(12500)} for Invoice #INV-2026-0038`,
    actor: { name: 'Vikram Malhotra', role: 'Finance Lead' },
    module: 'Finance',
    timestamp: '2h 30m ago',
    target: { label: 'Invoice #INV-2026-0038', href: '/admin/invoices' },
  },
  {
    id: 'act-5',
    action: 'Added new Senior React Candidate profile with portfolio attached',
    actor: { name: 'Neha Kapoor', role: 'HR Lead' },
    module: 'HR',
    timestamp: '3h ago',
    target: { label: 'Candidate: Sarah Jenkins', href: '/admin/resumes/cand-sarah-fullstack' },
  },
  {
    id: 'act-6',
    action: `Advanced deal stage to Negotiation (Deal Value: ${formatINR(48000)})`,
    actor: { name: 'Priya Verma', role: 'Sales Manager' },
    module: 'Deals',
    timestamp: '4h ago',
    target: { label: 'Deal: Enterprise Suite', href: '/deals/deal-software-suite' },
  },
];

// Upcoming Schedule items
const MASTER_SCHEDULE: DashboardScheduleEvent[] = [
  {
    id: 'sch-1',
    title: 'Discovery Call with Acme Corp Stakeholders',
    type: 'Client Call',
    time: '2:30 PM - 3:15 PM',
    date: 'Today',
    locationOrPlatform: 'Google Meet',
    participants: ['Priya Verma', 'Ananya Gupta', 'David Miller (Acme)'],
    entityName: 'Lead #101',
    href: '/leads/sample-lead-101',
  },
  {
    id: 'sch-2',
    title: 'CRM Delivery Milestone 2 Sprint Planning',
    type: 'Project Milestone',
    time: '4:00 PM - 5:00 PM',
    date: 'Today',
    locationOrPlatform: 'Room Alpha (Internal)',
    participants: ['Rohan Mehta', 'Aditya Sharma', 'Dev Squad'],
    entityName: 'Project Rollout',
    href: '/projects/proj-crm-rollout',
  },
  {
    id: 'sch-3',
    title: 'Candidate Interview: Sarah Jenkins (Full Stack)',
    type: 'Meeting',
    time: '11:00 AM - 11:45 AM',
    date: 'Tomorrow, Nov 24',
    locationOrPlatform: 'Video Call',
    participants: ['Neha Kapoor', 'Rohan Mehta'],
    entityName: 'Recruitment',
    href: '/admin/resumes/cand-sarah-fullstack',
  },
  {
    id: 'sch-4',
    title: 'Financial Receivables & Q4 Tax Review',
    type: 'Meeting',
    time: '3:00 PM - 4:00 PM',
    date: 'Nov 25',
    locationOrPlatform: 'Executive Boardroom',
    participants: ['Vikram Malhotra', 'Aditya Sharma'],
    entityName: 'Finance Review',
    href: '/admin/finance',
  },
];

export function getDashboardDataForRole(
  role: UserRole,
  period: DashboardPeriod = 'this_month'
): RoleDashboardData {
  // Metric multipliers based on period to allow interactive filter demonstration
  const periodMultiplier = {
    today: 0.15,
    this_week: 0.45,
    this_month: 1.0,
    this_quarter: 2.8,
  }[period];

  switch (role) {
    case 'EMPLOYEE':
      return {
        summaryGreeting: "Here is your personal queue for today: 2 client follow-ups due and 3 active action items.",
        kpis: [
          {
            id: 'kpi-emp-1',
            title: 'My Assigned Leads',
            value: Math.round(14 * (period === 'today' ? 1 : periodMultiplier)),
            iconName: 'Users',
            change: { value: '+2 this week', isPositive: true, periodLabel: 'vs prior period' },
            href: '/leads',
            badgeLabel: 'Active Pool',
          },
          {
            id: 'kpi-emp-2',
            title: "Today's Follow-ups",
            value: 2,
            iconName: 'Calendar',
            change: { value: '1 Overdue', isPositive: false, periodLabel: 'Urgent action' },
            href: '/leads',
            badgeLabel: 'Requires Call',
          },
          {
            id: 'kpi-emp-3',
            title: 'My Pending Tasks',
            value: 3,
            iconName: 'CheckSquare',
            change: { value: '1 Urgent', isPositive: false, periodLabel: 'Due today' },
            href: '/tasks',
          },
          {
            id: 'kpi-emp-4',
            title: 'Unread Team Messages',
            value: 4,
            iconName: 'MessageSquare',
            change: { value: '2 in Project Room', isPositive: true, periodLabel: 'Real-time' },
            href: '/chat',
          },
        ],
        quickActions: [
          {
            id: 'qa-1',
            label: 'View My Leads',
            description: 'Check active inquiries & daily logs',
            href: '/leads',
            iconName: 'Users',
          },
          {
            id: 'qa-2',
            label: 'Open My Tasks',
            description: 'Action items & deliverable checklists',
            href: '/tasks',
            iconName: 'CheckSquare',
          },
          {
            id: 'qa-3',
            label: 'Open Data Collection',
            description: 'Staged prospect intake & verification',
            href: '/data-collection',
            iconName: 'Database',
          },
          {
            id: 'qa-4',
            label: 'Team Chat',
            description: 'Instant project collaboration',
            href: '/chat',
            iconName: 'MessageSquare',
          },
        ],
        priorityTasks: MASTER_TASKS.filter(
          (t) => t.assignedTo.name === 'Ananya Gupta' || t.priority === 'Urgent'
        ),
        recentActivities: MASTER_ACTIVITIES.slice(0, 4),
        upcomingSchedule: MASTER_SCHEDULE.slice(0, 2),
        performance: {
          title: 'My Personal Task & Follow-up Velocity',
          subtitle: 'Progress towards weekly deliverable completion targets',
          items: [
            { label: 'Assigned Leads Contacted', current: 12, total: 14, percentage: 86, colorClass: 'bg-blue-600' },
            { label: 'Daily Team Updates Logged', current: 4, total: 5, percentage: 80, colorClass: 'bg-emerald-600' },
            { label: 'Weekly Task Completion', current: 18, total: 22, percentage: 82, colorClass: 'bg-indigo-600' },
          ],
          primaryHighlight: {
            label: 'Completion Ratio',
            value: '84%',
            subtext: '4% above sales squad target',
          },
        },
      };

    case 'SALES_MANAGER':
      return {
        summaryGreeting: `Sales pipeline update: 3 deals in final negotiation and ${formatINR(485000)} active pipeline volume.`,
        kpis: [
          {
            id: 'kpi-sm-1',
            title: 'Team Qualified Leads',
            value: Math.round(52 * periodMultiplier),
            iconName: 'Users',
            change: { value: '+14% month-over-month', isPositive: true, periodLabel: 'Steady growth' },
            href: '/leads',
          },
          {
            id: 'kpi-sm-2',
            title: 'Active Deal Pipeline',
            value: formatINR(Math.round(485000 * periodMultiplier)),
            iconName: 'TrendingUp',
            change: { value: `+${formatINR(64000)} new deals`, isPositive: true, periodLabel: 'vs last month' },
            href: '/deals',
            badgeLabel: '6 Deals',
          },
          {
            id: 'kpi-sm-3',
            title: 'Team Follow-ups Due',
            value: 8,
            iconName: 'Calendar',
            change: { value: '2 Overdue', isPositive: false, periodLabel: 'Needs rep action' },
            href: '/leads',
          },
          {
            id: 'kpi-sm-4',
            title: 'Deals Won (This Period)',
            value: Math.round(11 * periodMultiplier),
            iconName: 'Award',
            change: { value: '78% conversion rate', isPositive: true, periodLabel: 'Exceeding target' },
            href: '/deals',
          },
        ],
        quickActions: [
          {
            id: 'qa-sm-1',
            label: 'Sales Pipeline',
            description: 'Interactive Kanban deal progression',
            href: '/deals',
            iconName: 'TrendingUp',
          },
          {
            id: 'qa-sm-2',
            label: 'Review Team Leads',
            description: 'Daily team update logs & lead owners',
            href: '/leads',
            iconName: 'Users',
          },
          {
            id: 'qa-sm-3',
            label: 'Review Follow-ups',
            description: 'Ensure timely client touchpoints',
            href: '/leads',
            iconName: 'Calendar',
          },
          {
            id: 'qa-sm-4',
            label: 'Sales Reports',
            description: 'Conversion rates & cycle durations',
            href: '/reports',
            iconName: 'BarChart3',
          },
        ],
        priorityTasks: MASTER_TASKS.filter((t) => t.entity.type === 'Lead' || t.entity.type === 'Deal'),
        recentActivities: MASTER_ACTIVITIES.filter((a) => a.module === 'Leads' || a.module === 'Deals' || a.module === 'Data Collection'),
        upcomingSchedule: MASTER_SCHEDULE.filter((s) => s.type === 'Client Call' || s.type === 'Meeting'),
        performance: {
          title: 'Sales Pipeline Velocity by Stage',
          subtitle: 'Active opportunities across deal progression lifecycle',
          items: [
            { label: 'Discovery & Qualification', current: 18, total: 52, percentage: 35, colorClass: 'bg-blue-500' },
            { label: 'Technical Scoping & Quotes', current: 14, total: 52, percentage: 27, colorClass: 'bg-indigo-500' },
            { label: 'Contract Negotiation', current: 9, total: 52, percentage: 17, colorClass: 'bg-purple-500' },
            { label: 'Closed Won Deals', current: 11, total: 52, percentage: 21, colorClass: 'bg-emerald-500' },
          ],
          primaryHighlight: {
            label: 'Won Deal Value',
            value: formatINR(148000),
            subtext: '88% of monthly target achieved',
          },
        },
      };

    case 'PROJECT_MANAGER':
      return {
        summaryGreeting: "Project delivery health: 8 active projects running on schedule, with 1 milestone review pending today.",
        kpis: [
          {
            id: 'kpi-pm-1',
            title: 'Running Projects',
            value: 8,
            iconName: 'FolderKanban',
            change: { value: '7 On Track | 1 At Risk', isPositive: true, periodLabel: 'Health status' },
            href: '/projects',
          },
          {
            id: 'kpi-pm-2',
            title: 'Active Deliverables',
            value: 34,
            iconName: 'CheckSquare',
            change: { value: '8 completed this week', isPositive: true, periodLabel: 'Good velocity' },
            href: '/tasks',
          },
          {
            id: 'kpi-pm-3',
            title: 'Milestones Due (7 Days)',
            value: 3,
            iconName: 'Calendar',
            change: { value: '1 Review Pending', isPositive: false, periodLabel: 'Phase 1 Rollout' },
            href: '/projects',
          },
          {
            id: 'kpi-pm-4',
            title: 'Allocated Developers',
            value: 19,
            iconName: 'UserCheck',
            change: { value: '91% team capacity', isPositive: true, periodLabel: 'Balanced load' },
            href: '/team',
          },
        ],
        quickActions: [
          {
            id: 'qa-pm-1',
            label: 'View Projects',
            description: 'Deliverable milestones & scope cards',
            href: '/projects',
            iconName: 'FolderKanban',
          },
          {
            id: 'qa-pm-2',
            label: 'Review Team Tasks',
            description: 'Monitor backlog & active tickets',
            href: '/tasks',
            iconName: 'CheckSquare',
          },
          {
            id: 'qa-pm-3',
            label: 'Delivery Calendar',
            description: 'Milestone deadlines & sprint reviews',
            href: '/calendar',
            iconName: 'Calendar',
          },
          {
            id: 'qa-pm-4',
            label: 'Project Chat Rooms',
            description: 'Dedicated team delivery channels',
            href: '/chat',
            iconName: 'MessageSquare',
          },
        ],
        priorityTasks: MASTER_TASKS.filter((t) => t.entity.type === 'Project' || t.priority === 'Urgent'),
        recentActivities: MASTER_ACTIVITIES.filter((a) => a.module === 'Projects' || a.module === 'Tasks'),
        upcomingSchedule: MASTER_SCHEDULE.filter((s) => s.type === 'Project Milestone' || s.type === 'Meeting'),
        performance: {
          title: 'Project Milestone Completion Rates',
          subtitle: 'Delivery deliverables progress across active client contracts',
          items: [
            { label: 'CRM Implementation Rollout', current: 75, total: 100, percentage: 75, colorClass: 'bg-emerald-600' },
            { label: 'Mobile App Architecture', current: 40, total: 100, percentage: 40, colorClass: 'bg-blue-600' },
            { label: 'Cloud Infrastructure Upgrade', current: 90, total: 100, percentage: 90, colorClass: 'bg-indigo-600' },
          ],
          primaryHighlight: {
            label: 'Average On-Time Rate',
            value: '94.2%',
            subtext: 'Exceeding 90% SLA benchmark',
          },
        },
      };

    case 'HR':
      return {
        summaryGreeting: "Human Resources overview: 84 active employees, 6 open job vacancies, and 5 candidate interviews scheduled.",
        kpis: [
          {
            id: 'kpi-hr-1',
            title: 'Active Employees',
            value: 84,
            iconName: 'Contact',
            change: { value: '+4 onboarded recently', isPositive: true, periodLabel: 'Headcount' },
            href: '/admin/employees',
          },
          {
            id: 'kpi-hr-2',
            title: 'Open Job Vacancies',
            value: 6,
            iconName: 'Briefcase',
            change: { value: '2 React | 2 Node | 2 Sales', isPositive: true, periodLabel: 'Hiring roles' },
            href: '/admin/resumes',
          },
          {
            id: 'kpi-hr-3',
            title: 'Talent Bank Candidates',
            value: Math.round(248 * periodMultiplier),
            iconName: 'FileSpreadsheet',
            change: { value: '+18 new CVs', isPositive: true, periodLabel: 'This month' },
            href: '/admin/resumes',
            badgeLabel: 'Active Pool',
          },
          {
            id: 'kpi-hr-4',
            title: 'Interviews Scheduled',
            value: 5,
            iconName: 'Calendar',
            change: { value: '1 Technical Round today', isPositive: true, periodLabel: 'Next 48h' },
            href: '/calendar',
          },
        ],
        quickActions: [
          {
            id: 'qa-hr-1',
            label: 'Employee Directory',
            description: 'Organizational hierarchy & teams',
            href: '/team',
            iconName: 'UserCheck',
          },
          {
            id: 'qa-hr-2',
            label: 'Resume Database',
            description: 'Search candidate CVs & skill tags',
            href: '/admin/resumes',
            iconName: 'FileSpreadsheet',
          },
          {
            id: 'qa-hr-3',
            label: 'Confidential HR Files',
            description: 'Agreements, compensation & ID vault',
            href: '/admin/employees',
            iconName: 'Contact',
          },
          {
            id: 'qa-hr-4',
            label: 'HR Analytics',
            description: 'Hiring velocity & headcount metrics',
            href: '/reports',
            iconName: 'BarChart3',
          },
        ],
        priorityTasks: MASTER_TASKS.filter((t) => t.assignedTo.name === 'Neha Kapoor' || t.priority === 'High'),
        recentActivities: MASTER_ACTIVITIES.filter((a) => a.module === 'HR' || a.actor.role === 'HR Lead'),
        upcomingSchedule: MASTER_SCHEDULE.filter((s) => s.entityName === 'Recruitment' || s.type === 'Meeting'),
        performance: {
          title: 'Candidate Recruitment Pipeline',
          subtitle: 'Applicant progress across active hiring stages',
          items: [
            { label: 'Applied & Sourced', current: 142, total: 248, percentage: 57, colorClass: 'bg-blue-500' },
            { label: 'Technical Screening', current: 38, total: 248, percentage: 15, colorClass: 'bg-indigo-500' },
            { label: 'Interview Rounds', current: 18, total: 248, percentage: 7, colorClass: 'bg-purple-500' },
            { label: 'Offers Extended', current: 5, total: 248, percentage: 2, colorClass: 'bg-emerald-500' },
          ],
          primaryHighlight: {
            label: 'Time-to-Hire',
            value: '18 Days',
            subtext: '4 days faster than industry average',
          },
        },
      };

    case 'FINANCE':
      return {
        summaryGreeting: `Financial health summary: ${formatINR(168400)} invoiced this month, with ${formatINR(142000)} successfully collected.`,
        kpis: [
          {
            id: 'kpi-fin-1',
            title: 'Invoiced (This Period)',
            value: formatINR(Math.round(168400 * periodMultiplier)),
            iconName: 'Receipt',
            change: { value: '+12% vs last month', isPositive: true, periodLabel: 'Revenue billed' },
            href: '/admin/invoices',
          },
          {
            id: 'kpi-fin-2',
            title: 'Collected Revenue',
            value: formatINR(Math.round(142000 * periodMultiplier)),
            iconName: 'CreditCard',
            change: { value: '84.3% collection ratio', isPositive: true, periodLabel: 'Realized funds' },
            href: '/admin/finance',
          },
          {
            id: 'kpi-fin-3',
            title: 'Outstanding Receivables',
            value: formatINR(Math.round(26400 * periodMultiplier)),
            iconName: 'IndianRupee',
            change: { value: '3 Invoices Due', isPositive: false, periodLabel: 'Awaiting client wire' },
            href: '/admin/invoices',
            badgeLabel: 'Receivables',
          },
          {
            id: 'kpi-fin-4',
            title: 'Overdue Invoices',
            value: 2,
            iconName: 'AlertCircle',
            change: { value: 'Automatic reminders sent', isPositive: false, periodLabel: 'Requires follow-up' },
            href: '/admin/invoices',
          },
        ],
        quickActions: [
          {
            id: 'qa-fin-1',
            label: 'Quotations',
            description: 'Price proposals & discount limits',
            href: '/admin/quotations',
            iconName: 'Receipt',
          },
          {
            id: 'qa-fin-2',
            label: 'Invoices Ledger',
            description: 'Tax billing statements & statuses',
            href: '/admin/invoices',
            iconName: 'FileCheck',
          },
          {
            id: 'qa-fin-3',
            label: 'Finance Overview',
            description: 'Aging receivables & tax reconciliation',
            href: '/admin/finance',
            iconName: 'CreditCard',
          },
          {
            id: 'qa-fin-4',
            label: 'Financial Reports',
            description: 'Cash-flow & revenue forecasting',
            href: '/reports',
            iconName: 'BarChart3',
          },
        ],
        priorityTasks: MASTER_TASKS.filter((t) => t.assignedTo.name === 'Vikram Malhotra' || t.priority === 'High'),
        recentActivities: MASTER_ACTIVITIES.filter((a) => a.module === 'Finance'),
        upcomingSchedule: MASTER_SCHEDULE.filter((s) => s.entityName === 'Finance Review' || s.type === 'Meeting'),
        performance: {
          title: 'Accounts Receivable Aging Analysis',
          subtitle: 'Distribution of outstanding corporate client billing',
          items: [
            { label: 'Current (0 - 30 Days)', current: 18400, total: 26400, percentage: 70, colorClass: 'bg-emerald-600', formattedValue: `${formatINR(18400)} / ${formatINR(26400)}` },
            { label: 'Approaching Due (31 - 60 Days)', current: 5200, total: 26400, percentage: 20, colorClass: 'bg-amber-500', formattedValue: `${formatINR(5200)} / ${formatINR(26400)}` },
            { label: 'Overdue (60+ Days)', current: 2800, total: 26400, percentage: 10, colorClass: 'bg-red-500', formattedValue: `${formatINR(2800)} / ${formatINR(26400)}` },
          ],
          primaryHighlight: {
            label: 'Collection Rate',
            value: '84.3%',
            subtext: 'Target: minimum 80% on-time',
          },
        },
      };

    case 'SUPER_ADMIN':
    default:
      return {
        summaryGreeting: `Enterprise Governance overview: 128 active leads, 42 corporate clients, and ${formatINR(215000)} monthly invoiced revenue.`,
        kpis: [
          {
            id: 'kpi-sa-1',
            title: 'Total Active Leads',
            value: Math.round(128 * periodMultiplier),
            iconName: 'Users',
            change: { value: '+18% this month', isPositive: true, periodLabel: 'Inbound + outbound' },
            href: '/leads',
          },
          {
            id: 'kpi-sa-2',
            title: 'Active Corporate Clients',
            value: 42,
            iconName: 'Briefcase',
            change: { value: '100% contract retention', isPositive: true, periodLabel: 'Account health' },
            href: '/clients',
          },
          {
            id: 'kpi-sa-3',
            title: 'Running Projects',
            value: 14,
            iconName: 'FolderKanban',
            change: { value: '12 On Track | 2 In Review', isPositive: true, periodLabel: 'Delivery SLA' },
            href: '/projects',
          },
          {
            id: 'kpi-sa-4',
            title: 'Invoiced Revenue',
            value: formatINR(Math.round(215000 * periodMultiplier)),
            iconName: 'IndianRupee',
            change: { value: `+${formatINR(35000)} vs last quarter`, isPositive: true, periodLabel: 'Strong growth' },
            href: '/admin/finance',
            badgeLabel: 'Q4 Run-rate',
          },
        ],
        quickActions: [
          {
            id: 'qa-sa-1',
            label: 'Admin Governance',
            description: 'Permissions, security & audit logs',
            href: '/admin',
            iconName: 'ShieldAlert',
          },
          {
            id: 'qa-sa-2',
            label: 'Employee HR Management',
            description: 'Full workforce roster & records',
            href: '/admin/employees',
            iconName: 'Contact',
          },
          {
            id: 'qa-sa-3',
            label: 'Executive Reports',
            description: 'Cross-module business intelligence',
            href: '/reports',
            iconName: 'BarChart3',
          },
          {
            id: 'qa-sa-4',
            label: 'Finance & Invoicing',
            description: 'Commercial proposals & tax billing',
            href: '/admin/finance',
            iconName: 'CreditCard',
          },
        ],
        priorityTasks: MASTER_TASKS.slice(0, 5),
        recentActivities: MASTER_ACTIVITIES,
        upcomingSchedule: MASTER_SCHEDULE,
        performance: {
          title: 'Organization Operational Velocity',
          subtitle: 'Cross-department deliverable and conversion targets',
          items: [
            { label: 'Sales Leads Qualified', current: 52, total: 60, percentage: 87, colorClass: 'bg-blue-600' },
            { label: 'Project Milestones Delivered', current: 28, total: 32, percentage: 88, colorClass: 'bg-indigo-600' },
            { label: 'Invoiced Billing Collected', current: 142000, total: 168400, percentage: 84, colorClass: 'bg-purple-600', formattedValue: `${formatINR(142000)} / ${formatINR(168400)}` },
            { label: 'Hiring Vacancies Fulfilled', current: 4, total: 6, percentage: 67, colorClass: 'bg-emerald-600' },
          ],
          primaryHighlight: {
            label: 'Overall Health',
            value: '91.4%',
            subtext: 'Operational metrics optimal',
          },
        },
      };
  }
}
