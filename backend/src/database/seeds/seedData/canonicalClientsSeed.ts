import { Types } from 'mongoose';
import { ClientModel } from '../../../models/crm/index.js';
import { logger } from '../../../utils/logger.js';

export async function seedCanonicalClients(): Promise<number> {
  const existingCount = await ClientModel.countDocuments({ isDeleted: false });
  if (existingCount >= 48) {
    logger.info({ existingCount }, 'Canonical clients already exist (>= 48), skipping full re-seed');
    return existingCount;
  }

  // Clear existing if any partial
  await ClientModel.deleteMany({});

  const clientsData = [
    // Top 10 from Approved Reference Screenshot
    {
      clientCode: 'CL-1001',
      companyName: 'Nexora Tech Pvt. Ltd.',
      accountType: 'Customer',
      industry: 'IT Services',
      location: 'Bengaluru, KA',
      accountOwnerName: 'Aman Sharma',
      accountHealth: 'Healthy',
      healthScore: 94,
      status: 'Active',
      annualContractValueRupees: 5000000,
      renewalDate: '2027-02-15',
      renewalStatus: 'Upcoming',
      isKeyAccount: true,
      lastActivityAt: new Date('2027-01-20T10:30:00Z'),
      contacts: [
        { fullName: 'Rahul Mehta', designation: 'Chief Technology Officer', email: 'rahul.mehta@nexoratech.com', phone: '+91 98765 11223', isPrimary: true },
        { fullName: 'Anita Singh', designation: 'VP Engineering', email: 'anita.s@nexoratech.com', phone: '+91 98765 11224', isPrimary: false }
      ],
      tasks: [
        { taskId: 'task-101', title: 'Schedule Q1 Security Audit review', dueDate: '2027-02-05', priority: 'High', status: 'Pending', assignedToName: 'Aman Sharma' }
      ],
      notes: [
        { noteId: 'note-101', authorName: 'Aman Sharma', text: 'Executive sponsor confirmed expanding licenses to 200 users.', createdAt: new Date('2027-01-20T10:00:00Z') }
      ],
      requirementsSummary: 'Enterprise CRM implementation with custom ERP sync and strict compliance SLA.',
    },
    {
      clientCode: 'CL-1002',
      companyName: 'UrbanHub Retail',
      accountType: 'Customer',
      industry: 'Retail & E-commerce',
      location: 'Mumbai, MH',
      accountOwnerName: 'Neha Rao',
      accountHealth: 'Healthy',
      healthScore: 90,
      status: 'Active',
      annualContractValueRupees: 3500000,
      renewalDate: '2027-02-28',
      renewalStatus: 'Due',
      isKeyAccount: false,
      lastActivityAt: new Date('2027-01-18T14:15:00Z'),
      contacts: [
        { fullName: 'Neha Rao', designation: 'Head of Marketing', email: 'neha.rao@urbanhub.in', phone: '+91 98765 22334', isPrimary: true }
      ],
      tasks: [
        { taskId: 'task-102', title: 'Review festive seasonal campaign analytics', dueDate: '2027-02-01', priority: 'Medium', status: 'Pending', assignedToName: 'Neha Rao' }
      ],
      notes: [
        { noteId: 'note-102', authorName: 'Neha Rao', text: 'Storefront performance optimized to sub-second load times.', createdAt: new Date('2027-01-18T14:00:00Z') }
      ],
      requirementsSummary: 'Next.js storefront redesign with headless Shopify integration and mobile responsive UI.',
    },
    {
      clientCode: 'CL-1003',
      companyName: 'TravelExpertz Pvt. Ltd.',
      accountType: 'Customer',
      industry: 'Travel & Hospitality',
      location: 'Gurugram, HR',
      accountOwnerName: 'Vikram Khanna',
      accountHealth: 'At Risk',
      healthScore: 68,
      status: 'Onboarding',
      annualContractValueRupees: 8000000,
      renewalDate: '2027-03-10',
      renewalStatus: 'Due',
      isKeyAccount: true,
      lastActivityAt: new Date('2027-01-17T11:45:00Z'),
      contacts: [
        { fullName: 'Vikram Khanna', designation: 'VP of Product', email: 'vikram@travelexpertz.com', phone: '+91 98765 33445', isPrimary: true }
      ],
      tasks: [
        { taskId: 'task-103', title: 'Expedite payment gateway KYC documentation', dueDate: '2027-01-25', priority: 'Urgent', status: 'Pending', assignedToName: 'Vikram Khanna' }
      ],
      notes: [
        { noteId: 'note-103', authorName: 'Vikram Khanna', text: 'Escalated API webhook latency during flight reservation tests.', createdAt: new Date('2027-01-17T11:00:00Z') }
      ],
      requirementsSummary: 'React Native enterprise mobile app for corporate itineraries and agent ticket issuance.',
    },
    {
      clientCode: 'CL-1004',
      companyName: 'HealSphere Wellness',
      accountType: 'Customer',
      industry: 'Healthcare',
      location: 'Pune, MH',
      accountOwnerName: 'Rohan Kumar',
      accountHealth: 'Healthy',
      healthScore: 92,
      status: 'Active',
      annualContractValueRupees: 2750000,
      renewalDate: '2027-04-12',
      renewalStatus: 'Upcoming',
      isKeyAccount: false,
      lastActivityAt: new Date('2027-01-16T16:20:00Z'),
      contacts: [
        { fullName: 'Dr. Suresh Varma', designation: 'Medical Operations Director', email: 'dr.suresh@healsphere.in', phone: '+91 98765 44556', isPrimary: true }
      ],
      tasks: [
        { taskId: 'task-104', title: 'Complete annual server maintenance checklist', dueDate: '2027-02-15', priority: 'Low', status: 'Pending', assignedToName: 'Rohan Kumar' }
      ],
      notes: [
        { noteId: 'note-104', authorName: 'Rohan Kumar', text: 'All 8 diagnostic center servers patched successfully.', createdAt: new Date('2027-01-16T16:00:00Z') }
      ],
      requirementsSummary: 'Comprehensive annual maintenance and 24x7 monitoring for patient tele-health nodes.',
    },
    {
      clientCode: 'CL-1005',
      companyName: 'Bharatronix Pvt. Ltd.',
      accountType: 'Prospect',
      industry: 'Manufacturing',
      location: 'Noida, UP',
      accountOwnerName: 'Nikhil Gupta',
      accountHealth: 'Needs Attention',
      healthScore: 45,
      status: 'On Hold',
      annualContractValueRupees: 6000000,
      renewalDate: null,
      renewalStatus: 'None',
      isKeyAccount: false,
      lastActivityAt: new Date('2027-01-14T09:15:00Z'),
      contacts: [
        { fullName: 'Rajesh Goel', designation: 'General Manager Operations', email: 'rajesh.goel@bharatronix.co.in', phone: '+91 98765 55667', isPrimary: true }
      ],
      tasks: [
        { taskId: 'task-105', title: 'Clarify factory floor ERP connector specifications', dueDate: '2027-02-10', priority: 'High', status: 'Pending', assignedToName: 'Nikhil Gupta' }
      ],
      notes: [
        { noteId: 'note-105', authorName: 'Nikhil Gupta', text: 'Project put on temporary hold pending Board capital expenditure signoff.', createdAt: new Date('2027-01-14T09:00:00Z') }
      ],
      requirementsSummary: 'Manufacturing assembly telemetry pipeline and custom dispatch CRM.',
    },
    {
      clientCode: 'CL-1006',
      companyName: 'Glaars Logistics',
      accountType: 'Customer',
      industry: 'Logistics & Supply Chain',
      location: 'Chennai, TN',
      accountOwnerName: 'Priya Sharma',
      accountHealth: 'Healthy',
      healthScore: 89,
      status: 'Active',
      annualContractValueRupees: 4200000,
      renewalDate: '2027-03-01',
      renewalStatus: 'Due',
      isKeyAccount: false,
      lastActivityAt: new Date('2027-01-13T13:40:00Z'),
      contacts: [
        { fullName: 'K. Srinivasan', designation: 'Logistics Director', email: 'srinivasan@glaarslogistics.com', phone: '+91 98765 66778', isPrimary: true }
      ],
      tasks: [
        { taskId: 'task-106', title: 'Finalize performance marketing attribution report', dueDate: '2027-01-30', priority: 'Medium', status: 'Pending', assignedToName: 'Priya Sharma' }
      ],
      notes: [
        { noteId: 'note-106', authorName: 'Priya Sharma', text: 'Client exceeded lead generation goal by 34% this month.', createdAt: new Date('2027-01-13T13:00:00Z') }
      ],
      requirementsSummary: 'Freight lead acquisition campaign and dispatch tracking CRM workflow.',
    },
    {
      clientCode: 'CL-1007',
      companyName: 'Villa B on the Sea',
      accountType: 'Customer',
      industry: 'Real Estate & Hospitality',
      location: 'Goa, GA',
      accountOwnerName: 'Aman Saini',
      accountHealth: 'Healthy',
      healthScore: 95,
      status: 'Active',
      annualContractValueRupees: 3000000,
      renewalDate: '2027-03-25',
      renewalStatus: 'Due',
      isKeyAccount: false,
      lastActivityAt: new Date('2027-01-12T15:50:00Z'),
      contacts: [
        { fullName: 'Anthony D\'Souza', designation: 'Managing Director', email: 'anthony@villabsea.com', phone: '+91 98765 77889', isPrimary: true }
      ],
      tasks: [
        { taskId: 'task-107', title: 'Schedule high-season villa reservation walkthrough', dueDate: '2027-02-05', priority: 'Medium', status: 'Pending', assignedToName: 'Aman Saini' }
      ],
      notes: [
        { noteId: 'note-107', authorName: 'Aman Saini', text: 'Luxury guest booking engine running with zero downtime.', createdAt: new Date('2027-01-12T15:00:00Z') }
      ],
      requirementsSummary: 'Luxury villa e-commerce portal with currency switching and dynamic booking engine.',
    },
    {
      clientCode: 'CL-1008',
      companyName: 'CricketAdda',
      accountType: 'Key Account',
      industry: 'Sports & Media',
      location: 'Bengaluru, KA',
      accountOwnerName: 'Rohit Kapoor',
      accountHealth: 'Healthy',
      healthScore: 96,
      status: 'Active',
      annualContractValueRupees: 10000000,
      renewalDate: '2027-04-05',
      renewalStatus: 'Upcoming',
      isKeyAccount: true,
      lastActivityAt: new Date('2027-01-11T12:10:00Z'),
      contacts: [
        { fullName: 'Kapil Dev Sharma', designation: 'Head of Content & Product', email: 'kapil@cricketadda.in', phone: '+91 98765 88990', isPrimary: true }
      ],
      tasks: [
        { taskId: 'task-108', title: 'Prepare IPL season live scoring infrastructure plan', dueDate: '2027-02-20', priority: 'High', status: 'Pending', assignedToName: 'Rohit Kapoor' }
      ],
      notes: [
        { noteId: 'note-108', authorName: 'Rohit Kapoor', text: 'Traffic spike handled effortlessly during India vs Australia finals.', createdAt: new Date('2027-01-11T12:00:00Z') }
      ],
      requirementsSummary: 'Scalable cloud fan engagement platform with live micro-commentary feeds.',
    },
    {
      clientCode: 'CL-1009',
      companyName: 'Yatra Expertz',
      accountType: 'Customer',
      industry: 'Travel & Tourism',
      location: 'Delhi, DL',
      accountOwnerName: 'Neha Rao',
      accountHealth: 'At Risk',
      healthScore: 71,
      status: 'Active',
      annualContractValueRupees: 2250000,
      renewalDate: '2027-02-18',
      renewalStatus: 'Due',
      isKeyAccount: false,
      lastActivityAt: new Date('2027-01-10T17:05:00Z'),
      contacts: [
        { fullName: 'Sunil Aggarwal', designation: 'Managing Director', email: 'sunil@yatraexpertz.com', phone: '+91 98765 99001', isPrimary: true }
      ],
      tasks: [
        { taskId: 'task-109', title: 'Schedule quarterly SLA review meeting', dueDate: '2027-01-28', priority: 'High', status: 'Pending', assignedToName: 'Neha Rao' }
      ],
      notes: [
        { noteId: 'note-109', authorName: 'Neha Rao', text: 'Client requested review of contract terms before renewing.', createdAt: new Date('2027-01-10T17:00:00Z') }
      ],
      requirementsSummary: 'Domestic holiday package customization and ticketing CRM.',
    },
    {
      clientCode: 'CL-1010',
      companyName: 'Acme Corporation',
      accountType: 'Partner',
      industry: 'Technology',
      location: 'Hyderabad, TG',
      accountOwnerName: 'Vikram Khanna',
      accountHealth: 'Healthy',
      healthScore: 88,
      status: 'Active',
      annualContractValueRupees: 1800000,
      renewalDate: '2027-05-15',
      renewalStatus: 'Upcoming',
      isKeyAccount: true,
      lastActivityAt: new Date('2027-01-09T10:25:00Z'),
      contacts: [
        { fullName: 'Aditi Varma', designation: 'Strategic Partnerships Lead', email: 'aditi.v@acme.org', phone: '+91 98765 00112', isPrimary: true }
      ],
      tasks: [
        { taskId: 'task-110', title: 'Sign joint co-marketing partnership memorandum', dueDate: '2027-02-12', priority: 'Medium', status: 'Pending', assignedToName: 'Vikram Khanna' }
      ],
      notes: [
        { noteId: 'note-110', authorName: 'Vikram Khanna', text: 'Partner webinar generated 65 qualified inbound inquiries.', createdAt: new Date('2027-01-09T10:00:00Z') }
      ],
      requirementsSummary: 'Co-selling Cloud AI extensions and collaborative enterprise solutions.',
    },
  ];

  // Generate remaining 38 accounts to hit exactly:
  // Total: 48
  // Active: 36 (10 above has 7 Active, so 29 more Active)
  // Onboarding: 6 (10 above has 1 Onboarding, so 5 more Onboarding)
  // On Hold: 3 (10 above has 1 On Hold, so 2 more On Hold)
  // Inactive: 3 (10 above has 0 Inactive, so 3 more Inactive)
  // Renewals Due: 8 (10 above has 5 Due, so 3 more Due)
  // Types:
  // Customers: 36 (10 above has 7 Customer + 1 Key Account = 8, so 28 more)
  // Prospects: 5 (10 above has 1 Prospect, so 4 more)
  // Partners: 3 (10 above has 1 Partner, so 2 more)
  // Vendors: 2 (10 above has 0 Vendor, so 2 more)
  // Others: 2 (10 above has 0 Others, so 2 more)

  const additionalAccounts = [
    // Onboarding (5 records)
    {
      companyName: 'FinPulse Technologies',
      accountType: 'Customer',
      industry: 'Financial Services',
      location: 'Mumbai, MH',
      accountOwnerName: 'Aman Sharma',
      accountHealth: 'Healthy',
      healthScore: 86,
      status: 'Onboarding',
      annualContractValueRupees: 4500000,
      renewalDate: '2027-03-15',
      renewalStatus: 'Due',
    },
    {
      companyName: 'CloudMatrix Systems',
      accountType: 'Customer',
      industry: 'Cloud Infrastructure',
      location: 'Bengaluru, KA',
      accountOwnerName: 'Rohan Kumar',
      accountHealth: 'Healthy',
      healthScore: 88,
      status: 'Onboarding',
      annualContractValueRupees: 3800000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'Zomato Merchant Network',
      accountType: 'Customer',
      industry: 'Food & Beverage',
      location: 'Gurugram, HR',
      accountOwnerName: 'Priya Sharma',
      accountHealth: 'At Risk',
      healthScore: 65,
      status: 'Onboarding',
      annualContractValueRupees: 7200000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'Zenith Logistics Hub',
      accountType: 'Customer',
      industry: 'Logistics',
      location: 'Ahmedabad, GJ',
      accountOwnerName: 'Nikhil Gupta',
      accountHealth: 'Healthy',
      healthScore: 84,
      status: 'Onboarding',
      annualContractValueRupees: 2900000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'Edutech Global Learning',
      accountType: 'Customer',
      industry: 'Education & EdTech',
      location: 'Chennai, TN',
      accountOwnerName: 'Neha Rao',
      accountHealth: 'Healthy',
      healthScore: 91,
      status: 'Onboarding',
      annualContractValueRupees: 3100000,
      renewalDate: null,
      renewalStatus: 'None',
    },

    // On Hold (2 records)
    {
      companyName: 'Vanguard Solar Power',
      accountType: 'Customer',
      industry: 'Renewable Energy',
      location: 'Jaipur, RJ',
      accountOwnerName: 'Aman Saini',
      accountHealth: 'Needs Attention',
      healthScore: 52,
      status: 'On Hold',
      annualContractValueRupees: 5200000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'BlueSky Aviation Tech',
      accountType: 'Customer',
      industry: 'Aerospace',
      location: 'Bengaluru, KA',
      accountOwnerName: 'Vikram Khanna',
      accountHealth: 'Needs Attention',
      healthScore: 48,
      status: 'On Hold',
      annualContractValueRupees: 8500000,
      renewalDate: null,
      renewalStatus: 'None',
    },

    // Inactive (3 records)
    {
      companyName: 'Heritage Textiles Ltd.',
      accountType: 'Others',
      industry: 'Textiles',
      location: 'Surat, GJ',
      accountOwnerName: 'Rohan Kumar',
      accountHealth: 'Needs Attention',
      healthScore: 40,
      status: 'Inactive',
      annualContractValueRupees: 1200000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'Delta Media Productions',
      accountType: 'Others',
      industry: 'Media & Entertainment',
      location: 'Mumbai, MH',
      accountOwnerName: 'Priya Sharma',
      accountHealth: 'Needs Attention',
      healthScore: 35,
      status: 'Inactive',
      annualContractValueRupees: 950000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'Prime Precision Tooling',
      accountType: 'Customer',
      industry: 'Manufacturing',
      location: 'Pune, MH',
      accountOwnerName: 'Nikhil Gupta',
      accountHealth: 'Needs Attention',
      healthScore: 38,
      status: 'Inactive',
      annualContractValueRupees: 1500000,
      renewalDate: null,
      renewalStatus: 'None',
    },

    // Prospects (4 records)
    {
      companyName: 'AgroHarvest Organics',
      accountType: 'Prospect',
      industry: 'Agriculture',
      location: 'Chandigarh, PB',
      accountOwnerName: 'Aman Sharma',
      accountHealth: 'Healthy',
      healthScore: 82,
      status: 'Active',
      annualContractValueRupees: 2400000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'QuickPay Fintech Labs',
      accountType: 'Prospect',
      industry: 'Fintech',
      location: 'Bengaluru, KA',
      accountOwnerName: 'Rohit Kapoor',
      accountHealth: 'Healthy',
      healthScore: 88,
      status: 'Active',
      annualContractValueRupees: 6500000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'Metropolis Diagnostic Care',
      accountType: 'Prospect',
      industry: 'Healthcare',
      location: 'Kolkata, WB',
      accountOwnerName: 'Neha Rao',
      accountHealth: 'Healthy',
      healthScore: 80,
      status: 'Active',
      annualContractValueRupees: 3400000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'Apex Industrial Robotics',
      accountType: 'Prospect',
      industry: 'Robotics',
      location: 'Coimbatore, TN',
      accountOwnerName: 'Vikram Khanna',
      accountHealth: 'Healthy',
      healthScore: 85,
      status: 'Active',
      annualContractValueRupees: 5800000,
      renewalDate: null,
      renewalStatus: 'None',
    },

    // Partners (2 records)
    {
      companyName: 'SysTech Cloud Solutions',
      accountType: 'Partner',
      industry: 'Cloud Infrastructure',
      location: 'Bengaluru, KA',
      accountOwnerName: 'Aman Sharma',
      accountHealth: 'Healthy',
      healthScore: 92,
      status: 'Active',
      annualContractValueRupees: 2000000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'Global CyberDefend Inc.',
      accountType: 'Partner',
      industry: 'Cybersecurity',
      location: 'Delhi, DL',
      accountOwnerName: 'Vikram Khanna',
      accountHealth: 'Healthy',
      healthScore: 90,
      status: 'Active',
      annualContractValueRupees: 2500000,
      renewalDate: null,
      renewalStatus: 'None',
    },

    // Vendors (2 records)
    {
      companyName: 'HostSpeed Cloud Data Centers',
      accountType: 'Vendor',
      industry: 'Hosting & Servers',
      location: 'Noida, UP',
      accountOwnerName: 'Aman Sharma',
      accountHealth: 'Healthy',
      healthScore: 95,
      status: 'Active',
      annualContractValueRupees: 1800000,
      renewalDate: null,
      renewalStatus: 'None',
    },
    {
      companyName: 'TeleDirect SMS Gateways',
      accountType: 'Vendor',
      industry: 'Telecom',
      location: 'Mumbai, MH',
      accountOwnerName: 'Rohan Kumar',
      accountHealth: 'Healthy',
      healthScore: 92,
      status: 'Active',
      annualContractValueRupees: 1400000,
      renewalDate: null,
      renewalStatus: 'None',
    },

    // Customers (Active) (20 records, with 2 having renewals due in 90 days to hit 8 total due)
    {
      companyName: 'BioGenix Life Sciences',
      accountType: 'Customer',
      industry: 'Biotechnology',
      location: 'Hyderabad, TG',
      accountOwnerName: 'Rohan Kumar',
      accountHealth: 'Healthy',
      healthScore: 93,
      status: 'Active',
      annualContractValueRupees: 4800000,
      renewalDate: '2027-02-22',
      renewalStatus: 'Due',
    },
    {
      companyName: 'OmniSecure Banking Software',
      accountType: 'Customer',
      industry: 'Fintech',
      location: 'Mumbai, MH',
      accountOwnerName: 'Aman Sharma',
      accountHealth: 'Healthy',
      healthScore: 96,
      status: 'Active',
      annualContractValueRupees: 9500000,
      renewalDate: '2027-03-05',
      renewalStatus: 'Due',
    },
    {
      companyName: 'Kaveri Pure Beverages',
      accountType: 'Customer',
      industry: 'Food & Beverage',
      location: 'Mysuru, KA',
      accountOwnerName: 'Neha Rao',
      accountHealth: 'Healthy',
      healthScore: 89,
      status: 'Active',
      annualContractValueRupees: 2600000,
      renewalDate: '2027-06-15',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'Starlight Media Studios',
      accountType: 'Customer',
      industry: 'Entertainment',
      location: 'Mumbai, MH',
      accountOwnerName: 'Priya Sharma',
      accountHealth: 'Healthy',
      healthScore: 87,
      status: 'Active',
      annualContractValueRupees: 3300000,
      renewalDate: '2027-07-20',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'Royal Bengal Hospitality',
      accountType: 'Customer',
      industry: 'Hospitality',
      location: 'Kolkata, WB',
      accountOwnerName: 'Aman Saini',
      accountHealth: 'Healthy',
      healthScore: 90,
      status: 'Active',
      annualContractValueRupees: 4100000,
      renewalDate: '2027-08-10',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'NextGen Automotive Sensors',
      accountType: 'Customer',
      industry: 'Automotive',
      location: 'Chennai, TN',
      accountOwnerName: 'Nikhil Gupta',
      accountHealth: 'Healthy',
      healthScore: 94,
      status: 'Active',
      annualContractValueRupees: 6200000,
      renewalDate: '2027-09-01',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'TrueCare Pharmacy Network',
      accountType: 'Customer',
      industry: 'Healthcare',
      location: 'Bengaluru, KA',
      accountOwnerName: 'Rohan Kumar',
      accountHealth: 'Healthy',
      healthScore: 91,
      status: 'Active',
      annualContractValueRupees: 3700000,
      renewalDate: '2027-09-25',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'SmartGrid Electricals',
      accountType: 'Customer',
      industry: 'Energy & Utilities',
      location: 'Vadodara, GJ',
      accountOwnerName: 'Aman Saini',
      accountHealth: 'Healthy',
      healthScore: 88,
      status: 'Active',
      annualContractValueRupees: 4400000,
      renewalDate: '2027-10-15',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'InfraBuild Construction',
      accountType: 'Customer',
      industry: 'Construction',
      location: 'Delhi, DL',
      accountOwnerName: 'Neha Rao',
      accountHealth: 'Healthy',
      healthScore: 85,
      status: 'Active',
      annualContractValueRupees: 5100000,
      renewalDate: '2027-11-05',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'Everest Outdoor Gear',
      accountType: 'Customer',
      industry: 'Retail',
      location: 'Dehradun, UK',
      accountOwnerName: 'Rohit Kapoor',
      accountHealth: 'Healthy',
      healthScore: 89,
      status: 'Active',
      annualContractValueRupees: 2800000,
      renewalDate: '2027-11-20',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'HyperFast Broadband',
      accountType: 'Customer',
      industry: 'Telecommunications',
      location: 'Hyderabad, TG',
      accountOwnerName: 'Vikram Khanna',
      accountHealth: 'Healthy',
      healthScore: 92,
      status: 'Active',
      annualContractValueRupees: 6900000,
      renewalDate: '2027-12-01',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'SilverLine Jewelers',
      accountType: 'Customer',
      industry: 'Luxury Retail',
      location: 'Jaipur, RJ',
      accountOwnerName: 'Priya Sharma',
      accountHealth: 'Healthy',
      healthScore: 86,
      status: 'Active',
      annualContractValueRupees: 3200000,
      renewalDate: '2027-12-15',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'Aura Spa & Wellness',
      accountType: 'Customer',
      industry: 'Personal Care',
      location: 'Goa, GA',
      accountOwnerName: 'Aman Saini',
      accountHealth: 'Healthy',
      healthScore: 88,
      status: 'Active',
      annualContractValueRupees: 2100000,
      renewalDate: '2028-01-10',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'Quantum AI Research Labs',
      accountType: 'Customer',
      industry: 'Artificial Intelligence',
      location: 'Bengaluru, KA',
      accountOwnerName: 'Aman Sharma',
      accountHealth: 'Healthy',
      healthScore: 97,
      status: 'Active',
      annualContractValueRupees: 8800000,
      renewalDate: '2028-01-25',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'GreenLeaf Organic Teas',
      accountType: 'Customer',
      industry: 'Agriculture',
      location: 'Guwahati, AS',
      accountOwnerName: 'Neha Rao',
      accountHealth: 'Healthy',
      healthScore: 90,
      status: 'Active',
      annualContractValueRupees: 2300000,
      renewalDate: '2028-02-10',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'MetroPack Logistics Hub',
      accountType: 'Customer',
      industry: 'Packaging & Freight',
      location: 'Bhiwandi, MH',
      accountOwnerName: 'Priya Sharma',
      accountHealth: 'Healthy',
      healthScore: 87,
      status: 'Active',
      annualContractValueRupees: 3900000,
      renewalDate: '2028-02-28',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'Apex Health Diagnostics',
      accountType: 'Customer',
      industry: 'Healthcare',
      location: 'Indore, MP',
      accountOwnerName: 'Rohan Kumar',
      accountHealth: 'Healthy',
      healthScore: 91,
      status: 'Active',
      annualContractValueRupees: 2950000,
      renewalDate: '2028-03-15',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'Kolkata Chemical Processors',
      accountType: 'Customer',
      industry: 'Chemicals',
      location: 'Kolkata, WB',
      accountOwnerName: 'Nikhil Gupta',
      accountHealth: 'Healthy',
      healthScore: 84,
      status: 'Active',
      annualContractValueRupees: 4600000,
      renewalDate: '2028-03-30',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'Veloce Courier Network',
      accountType: 'Customer',
      industry: 'Logistics',
      location: 'Lucknow, UP',
      accountOwnerName: 'Priya Sharma',
      accountHealth: 'Healthy',
      healthScore: 89,
      status: 'Active',
      annualContractValueRupees: 3500000,
      renewalDate: '2028-04-12',
      renewalStatus: 'Upcoming',
    },
    {
      companyName: 'Sovereign Wealth Capital',
      accountType: 'Customer',
      industry: 'Investment Banking',
      location: 'Mumbai, MH',
      accountOwnerName: 'Aman Sharma',
      accountHealth: 'Healthy',
      healthScore: 95,
      status: 'Active',
      annualContractValueRupees: 9800000,
      renewalDate: '2028-04-25',
      renewalStatus: 'Upcoming',
    },
  ];

  let nextCode = 1011;
  for (const acc of additionalAccounts) {
    const primaryName = `${acc.accountOwnerName.split(' ')[0]} Manager`;
    const emailSlug = acc.companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
    clientsData.push({
      clientCode: `CL-${nextCode++}`,
      companyName: acc.companyName,
      accountType: acc.accountType,
      industry: acc.industry,
      location: acc.location,
      accountOwnerName: acc.accountOwnerName,
      accountHealth: acc.accountHealth as any,
      healthScore: acc.healthScore,
      status: acc.status as any,
      annualContractValueRupees: acc.annualContractValueRupees,
      renewalDate: acc.renewalDate,
      renewalStatus: acc.renewalStatus as any,
      isKeyAccount: acc.accountType === 'Key Account' || acc.annualContractValueRupees >= 8000000,
      lastActivityAt: new Date(Date.now() - Math.floor(Math.random() * 30) * 86400000),
      contacts: [
        {
          fullName: primaryName,
          designation: 'Operations Director',
          email: `contact@${emailSlug}.com`,
          phone: `+91 98${Math.floor(10000000 + Math.random() * 89999999)}`,
          isPrimary: true,
        },
      ],
      tasks: [
        {
          taskId: `task-${nextCode}`,
          title: `Quarterly review for ${acc.companyName}`,
          dueDate: '2027-02-15',
          priority: 'Medium',
          status: 'Pending',
          assignedToName: acc.accountOwnerName,
        },
      ],
      notes: [
        {
          noteId: `note-${nextCode}`,
          authorName: acc.accountOwnerName,
          text: `Account initialized and operational in standard workflow.`,
          createdAt: new Date(),
        },
      ],
      requirementsSummary: `Standard enterprise agreement with ongoing operational SLA.`,
    });
  }

  // Insert all 48 records
  await ClientModel.insertMany(clientsData);
  logger.info({ count: clientsData.length }, 'Successfully seeded 48 canonical client accounts');
  return clientsData.length;
}
