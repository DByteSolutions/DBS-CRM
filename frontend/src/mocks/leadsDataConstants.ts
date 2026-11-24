import { LeadEmployee } from '@/types/leads';

/**
 * Standard Team Members available for Lead assignment and daily update tracking
 */
export const SALES_TEAM_MEMBERS: LeadEmployee[] = [
  {
    id: 'emp-ananya',
    name: 'Ananya Gupta',
    email: 'ananya.g@dreambytesolutions.com',
    role: 'Operations & Sales Executive',
  },
  {
    id: 'emp-rahul',
    name: 'Rahul Sen',
    email: 'rahul.s@dreambytesolutions.com',
    role: 'Business Development Executive',
  },
  {
    id: 'emp-sneha',
    name: 'Sneha Roy',
    email: 'sneha.r@dreambytesolutions.com',
    role: 'Sales Development Rep',
  },
  {
    id: 'emp-priya',
    name: 'Priya Verma',
    email: 'priya.v@dreambytesolutions.com',
    role: 'Head of Sales & Deals',
  },
];

export const SERVICE_REQUIREMENTS: string[] = [
  'Custom Web Platform Development',
  'Mobile App Development (iOS & Android)',
  'CRM System Architecture & Rollout',
  'Cloud Infrastructure & DevOps Migration',
  'Enterprise SaaS Integration & APIs',
  'AI / ML Workflow Automation',
  'UI/UX Design & Product Audit',
];

export const LEAD_SOURCES: string[] = [
  'Website Inbound Form',
  'LinkedIn Outreach',
  'Client Referral',
  'Data Collection Harvest',
  'Google Search (Organic)',
  'Industry Conference / Event',
];
