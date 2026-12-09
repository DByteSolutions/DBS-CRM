import { UserRole } from '@dream-byte/shared';
import { NavItem } from '../types/navigation';

export const MAIN_NAV_ITEMS: readonly NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    href: '/dashboard',
    iconName: 'LayoutDashboard',
    description: 'Operational overview, key performance indicators, and recent updates',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'],
  },
  {
    id: 'data-collection',
    label: 'Data Collection (Core Intake)',
    href: '/data-collection',
    iconName: 'Database',
    description: 'Raw prospect intake, web inquiries, and qualification before lead creation',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'EMPLOYEE'],
  },
  {
    id: 'leads',
    label: 'Lead Management (Daily Logs)',
    href: '/leads',
    iconName: 'Users',
    description: 'Inbound & outbound prospects, qualification statuses, and daily team logs',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'EMPLOYEE'],
  },
  {
    id: 'deals',
    label: 'Sales Pipeline',
    href: '/deals',
    iconName: 'TrendingUp',
    description: 'Sales deal progression, revenue forecasts, and dealing history timeline',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER'],
  },
  {
    id: 'clients',
    label: 'Client Management',
    href: '/clients',
    iconName: 'Briefcase',
    description: 'Active client directory, corporate accounts, and engagement history',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'EMPLOYEE', 'FINANCE'],
  },
  {
    id: 'projects',
    label: 'Project Management',
    href: '/projects',
    iconName: 'FolderKanban',
    description: 'Client delivery projects, milestone progress, deliverables, and team assignments',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'PROJECT_MANAGER', 'EMPLOYEE'],
  },
  {
    id: 'team',
    label: 'Team Management',
    href: '/team',
    iconName: 'UserCheck',
    description: 'Internal employee roster, department hierarchy, and staff availability',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'],
  },
  {
    id: 'requests',
    label: 'Requests & Approvals',
    href: '/requests',
    iconName: 'FileText',
    description: 'Employee work arrangements, attendance, leave and approval requests',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'],
  },
  {
    id: 'inquiries',
    label: 'Inquiries & Requests',
    href: '/inquiries',
    iconName: 'Mail',
    description: 'Internal inquiries, permissions, equipment, IT and departmental service requests',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'],
  },
  {
    id: 'tasks',
    label: 'Tasks & Follow-ups',
    href: '/tasks',
    iconName: 'CheckSquare',
    description: 'Assigned action items, client follow-up deadlines, and completion tracking',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'],
  },
  {
    id: 'calendar',
    label: 'Calendar & Scheduling',
    href: '/calendar',
    iconName: 'Calendar',
    description: 'Company events, client meetings, scheduled follow-ups, and project dates',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'],
  },
  {
    id: 'chat',
    label: 'Internal Chat',
    href: '/chat',
    iconName: 'MessageSquare',
    description: 'Real-time internal company messaging, project threads, and direct channels',
    section: 'main',
    badge: 'Real-time',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'],
  },
  {
    id: 'reports',
    label: 'Reports & Analytics',
    href: '/reports',
    iconName: 'BarChart3',
    description: 'Operational business intelligence, conversion rates, and performance analytics',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'FINANCE', 'PROJECT_MANAGER', 'HR'],
  },
  {
    id: 'my-salary',
    label: 'My Salary',
    href: '/my-salary',
    iconName: 'DollarSign',
    description: 'View your monthly salary, earnings, deductions and payslips',
    section: 'main',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'],
  },
] as const;

export const ADMIN_NAV_ITEMS: readonly NavItem[] = [
  {
    id: 'admin-dashboard',
    label: 'Admin Dashboard',
    href: '/admin',
    iconName: 'ShieldAlert',
    description: 'Executive administrative control center and governance overview',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'admin-accounts',
    label: 'CRM User Accounts',
    href: '/admin/accounts',
    iconName: 'UserCheck',
    description: 'Employee login account provisioning, suspension, session revocation, and audit history',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'admin-employees',
    label: 'Employee Management',
    href: '/admin/employees',
    iconName: 'Contact',
    description: 'Confidential HR records, salaries, contracts, and employment status',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN', 'HR'],
  },
  {
    id: 'admin-documents',
    label: 'Employee Documents',
    href: '/admin/documents',
    iconName: 'FileText',
    description: 'Private repository of executed agreements, identity proofs, and credentials',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN', 'HR'],
  },
  {
    id: 'admin-resumes',
    label: 'Resume Database',
    href: '/admin/resumes',
    iconName: 'FileSpreadsheet',
    description: 'Candidate applicant bank, skill tags, and recruitment resume files',
    section: 'admin',
    badge: 'Recruitment',
    allowedRoles: ['SUPER_ADMIN', 'HR'],
  },
  {
    id: 'admin-attendance',
    label: 'Employee Attendance',
    href: '/admin/attendance',
    iconName: 'Calendar',
    description: 'Daily attendance marking, monthly registers, and attendance reports',
    section: 'admin',
    badge: 'HR Center',
    allowedRoles: ['SUPER_ADMIN', 'HR'],
  },
  {
    id: 'admin-requests',
    label: 'Employee Requests',
    href: '/admin/requests',
    iconName: 'FileText',
    description: 'All leave, attendance, and work arrangement requests across the organisation',
    section: 'admin',
    badge: 'HR Center',
    allowedRoles: ['SUPER_ADMIN', 'HR'],
  },
  {
    id: 'admin-finance',
    label: 'Finance Overview',
    href: '/admin/finance',
    iconName: 'CreditCard',
    description: 'Corporate receivables, revenue streams, and financial reconciliation',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN', 'FINANCE'],
  },
  {
    id: 'admin-quotations',
    label: 'Quotations',
    href: '/admin/quotations',
    iconName: 'Receipt',
    description: 'Commercial sales proposals, formal price quotes, and discount approvals',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN', 'FINANCE', 'SALES_MANAGER'],
  },
  {
    id: 'admin-invoices',
    label: 'Invoices',
    href: '/admin/invoices',
    iconName: 'FileCheck',
    description: 'Official billing invoices, payment statuses, and tax receipts',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN', 'FINANCE'],
  },
  {
    id: 'admin-profile',
    label: 'Admin Profile',
    href: '/admin/profile',
    iconName: 'UserCheck',
    description: 'Administrator personal profile, security, preferences, portal settings, and active sessions',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'HR', 'FINANCE'],
  },
  {
    id: 'admin-permissions',
    label: 'Roles & Permissions',
    href: '/admin/accounts/roles',
    iconName: 'Key',
    description: 'Access control matrices, role assignments, and security audit configurations',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'admin-settings',
    label: 'System Settings',
    href: '/admin/settings',
    iconName: 'Settings',
    description: 'System configurations, integration parameters, and global preferences',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'admin-email-settings',
    label: 'Email Configuration',
    href: '/admin/settings/email',
    iconName: 'Mail',
    description: 'SMTP provider settings, connection verification, test delivery, and notification templates',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'admin-email-logs',
    label: 'Email Logs',
    href: '/admin/email-logs',
    iconName: 'Mail',
    description: 'Outbound email submission history, delivery status, and retry management',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'admin-audit',
    label: 'Audit & Activity Logs',
    href: '/admin/audit',
    iconName: 'Activity',
    description: 'Centralized security audit trail, system event logs, and reliable outbox queue processing',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'admin-payroll',
    label: 'Payroll Management',
    href: '/admin/payroll',
    iconName: 'DollarSign',
    description: 'Monthly payroll processing, salary structures, and payslip generation',
    section: 'admin',
    allowedRoles: ['SUPER_ADMIN', 'HR'],
  },
] as const;

export const ALL_NAV_ITEMS: readonly NavItem[] = [
  ...MAIN_NAV_ITEMS,
  ...ADMIN_NAV_ITEMS,
] as const;

export function filterNavByRole(items: readonly NavItem[], role: UserRole): NavItem[] {
  return items.filter((item) => item.allowedRoles.includes(role));
}

export function getBreadcrumbTrail(pathname: string): Array<{ label: string; href: string }> {
  const segments = pathname.split('/').filter(Boolean);
  const breadcrumbs: Array<{ label: string; href: string }> = [
    { label: 'Home', href: '/dashboard' },
  ];

  let cumulativePath = '';

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    cumulativePath += `/${segment}`;

    // Try finding exact match in known navigation items
    if (cumulativePath === '/deals') {
      breadcrumbs.push({ label: 'Sales Pipeline / Opportunities', href: '/deals' });
      continue;
    }
    const navMatch = ALL_NAV_ITEMS.find((item) => item.href === cumulativePath);
    if (navMatch) {
      breadcrumbs.push({ label: navMatch.label, href: navMatch.href });
    } else {
      // Dynamic route parameter or subpage
      const formatted = segment
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase());
      breadcrumbs.push({ label: formatted, href: cumulativePath });
    }
  }

  return breadcrumbs;
}

export function getPageMetadata(pathname: string): { title: string; description: string } {
  // Check exact route match
  const exact = ALL_NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) {
    return { title: exact.label, description: exact.description };
  }

  // Handle dynamic detail pages
  if (pathname.startsWith('/leads/')) {
    return {
      title: 'Lead Profile & Timeline',
      description: 'Detailed view of prospective client, interaction history, and daily updates',
    };
  }
  if (pathname.startsWith('/data-collection/')) {
    return {
      title: 'Data Collection Record',
      description: 'Raw prospect evaluation and conversion staging',
    };
  }
  if (pathname.startsWith('/clients/')) {
    return {
      title: 'Client Account Details',
      description: 'Client profile, associated deals, projects, and contracts',
    };
  }
  if (pathname.startsWith('/deals/')) {
    return {
      title: 'Deal Details & Negotiation Timeline',
      description: 'Active deal stage, expected revenue, and interaction milestones',
    };
  }
  if (pathname.startsWith('/team/')) {
    return {
      title: 'Team Member Profile',
      description: 'Staff directory profile, skills inventory, and active project allocation',
    };
  }
  if (pathname.startsWith('/tasks/')) {
    return {
      title: 'Task Details',
      description: 'Action item requirements, deadline, priority, and assignees',
    };
  }
  if (pathname.startsWith('/projects/')) {
    return {
      title: 'Project Workspace',
      description: 'Project delivery scope, milestone progress, and deliverables',
    };
  }
  if (pathname.startsWith('/chat/')) {
    return {
      title: 'Chat Conversation',
      description: 'Direct message or project communication channel',
    };
  }
  if (pathname.startsWith('/admin/employees/')) {
    return {
      title: 'Confidential Employee File',
      description: 'Administrative HR record, compensation details, and contracts',
    };
  }
  if (pathname.startsWith('/admin/resumes/')) {
    return {
      title: 'Candidate Resume Profile',
      description: 'Talent applicant record, evaluation scorecards, and CV document',
    };
  }
  if (pathname.startsWith('/admin/payroll')) {
    return {
      title: 'Payroll Management',
      description: 'Monthly payroll processing, salary structures, and payslip generation',
    };
  }
  if (pathname.startsWith('/my-salary')) {
    return {
      title: 'My Salary',
      description: 'View your monthly salary, earnings, deductions and payslips',
    };
  }

  return {
    title: 'Dream Byte Solutions CRM',
    description: 'Enterprise CRM Management System',
  };
}
