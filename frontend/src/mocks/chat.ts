/**
 * Dream Byte Solutions — Initial Internal Chat Mock Data
 * Phase 2 — Step 2.10 Complete Internal Chat Frontend UI
 *
 * All employee IDs map 1-to-1 with canonical staff defined in Team Management (emp-*).
 * All team IDs map to Team Management (team-*).
 * All project IDs map to Project Management (prj-*).
 */

import { ChatConversation, ChatMessage } from '@/types/chat';

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  // 1. Direct: Aditya & Priya
  {
    id: 'msg-aditya-priya-1',
    conversationId: 'conv-direct-emp-aditya-emp-priya',
    senderId: 'emp-priya',
    senderName: 'Priya Verma',
    content:
      'Hey Aditya, Acme Corp signed off on the revised logistics contract for ₹18,50,000. Rohan’s team started sprint architecture.',
    messageType: 'TEXT',
    createdAt: '2026-11-23T09:30:00.000Z',
    timestamp: '03:00 PM',
  },
  {
    id: 'msg-aditya-priya-2',
    conversationId: 'conv-direct-emp-aditya-emp-priya',
    senderId: 'emp-aditya',
    senderName: 'Aditya Sharma',
    content:
      'Excellent work Priya! Let’s ensure the Kafka cluster sizing supports their projected 5,000 RPS distributor traffic.',
    messageType: 'TEXT',
    createdAt: '2026-11-23T09:35:00.000Z',
    timestamp: '03:05 PM',
  },
  {
    id: 'msg-aditya-priya-3',
    conversationId: 'conv-direct-emp-aditya-emp-priya',
    senderId: 'emp-priya',
    senderName: 'Priya Verma',
    content:
      'Already synced with Karthik on AWS Mumbai peering. Will review the SOW with client today.',
    messageType: 'TEXT',
    createdAt: '2026-11-24T04:15:00.000Z',
    timestamp: '09:45 AM',
  },

  // 2. Direct: Ananya & Rohan
  {
    id: 'msg-ananya-rohan-1',
    conversationId: 'conv-direct-emp-ananya-emp-rohan',
    senderId: 'emp-ananya',
    senderName: 'Ananya Gupta',
    content:
      'Hi Rohan, could you share the expected completion timeline for Milestone 2 of the logistics engine? Client asked during our weekly touchpoint.',
    messageType: 'TEXT',
    createdAt: '2026-11-23T11:00:00.000Z',
    timestamp: '04:30 PM',
  },
  {
    id: 'msg-ananya-rohan-2',
    conversationId: 'conv-direct-emp-ananya-emp-rohan',
    senderId: 'emp-rohan',
    senderName: 'Rohan Mehta',
    content:
      'Targeting 30 November. Rahul already completed the telemetry API; Tanvi is wrapping up responsive portal screens.',
    messageType: 'TEXT',
    createdAt: '2026-11-23T11:10:00.000Z',
    timestamp: '04:40 PM',
  },

  // 3. Team: Web & Platform Architecture Squad
  {
    id: 'msg-team-web-1',
    conversationId: 'conv-team-web-platform',
    senderId: 'emp-karthik',
    senderName: 'Karthik Ramanathan',
    content:
      'Production ingress certificate renewal scheduled for tonight at 23:00 IST.',
    messageType: 'TEXT',
    createdAt: '2026-11-23T08:00:00.000Z',
    timestamp: '01:30 PM',
  },
  {
    id: 'msg-team-web-2',
    conversationId: 'conv-team-web-platform',
    senderId: 'emp-aditya',
    senderName: 'Aditya Sharma',
    content:
      'Zero-downtime rolling update tested in staging?',
    messageType: 'TEXT',
    createdAt: '2026-11-23T08:15:00.000Z',
    timestamp: '01:45 PM',
  },
  {
    id: 'msg-team-web-3',
    conversationId: 'conv-team-web-platform',
    senderId: 'emp-karthik',
    senderName: 'Karthik Ramanathan',
    content:
      'Yes, verified against the sandbox router. Clean reload with zero dropped TCP connections.',
    messageType: 'TEXT',
    createdAt: '2026-11-23T08:20:00.000Z',
    timestamp: '01:50 PM',
  },

  // 4. Team: Enterprise Sales Squad
  {
    id: 'msg-team-sales-1',
    conversationId: 'conv-team-enterprise-sales',
    senderId: 'emp-priya',
    senderName: 'Priya Verma',
    content:
      'Weekly pipeline review: Zenith Health close date is set for Dec 15.',
    messageType: 'TEXT',
    createdAt: '2026-11-23T05:00:00.000Z',
    timestamp: '10:30 AM',
  },
  {
    id: 'msg-team-sales-2',
    conversationId: 'conv-team-enterprise-sales',
    senderId: 'emp-ananya',
    senderName: 'Ananya Gupta',
    content:
      'Sent the updated pricing schedule in INR. They approved the milestone payment terms for ₹28,00,000.',
    messageType: 'TEXT',
    createdAt: '2026-11-23T05:15:00.000Z',
    timestamp: '10:45 AM',
  },

  // 5. Project: Acme Logistics Orchestration Engine
  {
    id: 'msg-prj-acme-1',
    conversationId: 'conv-prj-acme-portal',
    senderId: 'emp-rohan',
    senderName: 'Rohan Mehta',
    content:
      'Kickoff for Milestone 2: Distributor Portal & Core APIs. Team, let’s prioritize the telemetry sync webhook.',
    messageType: 'TEXT',
    createdAt: '2026-11-22T06:30:00.000Z',
    timestamp: '12:00 PM',
  },
  {
    id: 'msg-prj-acme-2',
    conversationId: 'conv-prj-acme-portal',
    senderId: 'emp-rahul',
    senderName: 'Rahul Sen',
    content:
      'Telemetry sync API endpoint is up on staging. Ready for load testing and client sandbox verification.',
    messageType: 'TEXT',
    createdAt: '2026-11-22T10:00:00.000Z',
    timestamp: '03:30 PM',
  },
  {
    id: 'msg-prj-acme-3',
    conversationId: 'conv-prj-acme-portal',
    senderId: 'emp-tanvi',
    senderName: 'Tanvi Deshmukh',
    content:
      'Figma mobile responsive screens for distributor dispatch have been shared in the project docs tab.',
    messageType: 'TEXT',
    createdAt: '2026-11-23T07:45:00.000Z',
    timestamp: '01:15 PM',
  },

  // 6. Project: Zenith ABDM
  {
    id: 'msg-prj-zenith-1',
    conversationId: 'conv-prj-zenith-abdm',
    senderId: 'emp-aditya',
    senderName: 'Aditya Sharma',
    content:
      'HIP/HIU certificates provisioned. Moving to FHIR JSON bundle encryption testing.',
    messageType: 'TEXT',
    createdAt: '2026-11-21T09:00:00.000Z',
    timestamp: '02:30 PM',
  },

  // 7. Group: Product Steering & Architectural Standards
  {
    id: 'msg-group-steering-1',
    conversationId: 'conv-group-product-steering',
    senderId: 'emp-aditya',
    senderName: 'Aditya Sharma',
    content:
      'Welcome everyone. We are deploying Phase 2.10 today: Internal Chat frontend. Direct messaging, team channels, and project discussion rooms are live.',
    messageType: 'TEXT',
    createdAt: '2026-11-24T03:30:00.000Z',
    timestamp: '09:00 AM',
  },
  {
    id: 'msg-group-steering-2',
    conversationId: 'conv-group-product-steering',
    senderId: 'emp-rohan',
    senderName: 'Rohan Mehta',
    content:
      'Delivery teams are excited for unified project chat channels directly linked from project workspaces.',
    messageType: 'TEXT',
    createdAt: '2026-11-24T03:35:00.000Z',
    timestamp: '09:05 AM',
  },
  {
    id: 'msg-group-steering-3',
    conversationId: 'conv-group-product-steering',
    senderId: 'emp-vikram',
    senderName: 'Vikram Malhotra',
    content:
      'All commercial figures denominated strictly in INR across financial summaries. Zero ambiguity.',
    messageType: 'TEXT',
    createdAt: '2026-11-24T03:40:00.000Z',
    timestamp: '09:10 AM',
  },
];

export const INITIAL_CHAT_CONVERSATIONS: ChatConversation[] = [
  // 1. Direct: Aditya & Priya
  {
    id: 'conv-direct-emp-aditya-emp-priya',
    type: 'DIRECT',
    name: 'Priya Verma',
    description: 'Direct communication between Aditya Sharma and Priya Verma.',
    memberIds: ['emp-aditya', 'emp-priya'],
    members: [
      {
        employeeId: 'emp-aditya',
        fullName: 'Aditya Sharma',
        designation: 'Chief Technology Officer',
        department: 'Development',
        role: 'ADMIN',
        joinedAt: '2024-01-15',
        lastReadMessageId: 'msg-aditya-priya-3',
        lastReadAt: '2026-11-24T04:16:00.000Z',
      },
      {
        employeeId: 'emp-priya',
        fullName: 'Priya Verma',
        designation: 'Head of Sales & Deals',
        department: 'Sales & Business Development',
        role: 'ADMIN',
        joinedAt: '2024-03-01',
        lastReadMessageId: 'msg-aditya-priya-3',
        lastReadAt: '2026-11-24T04:15:00.000Z',
      },
    ],
    creatorId: 'emp-priya',
    lastMessageAt: '2026-11-24T04:15:00.000Z',
    lastMessagePreview: 'Already synced with Karthik on AWS Mumbai peering...',
    createdAt: '2024-03-01T09:00:00.000Z',
    updatedAt: '2026-11-24T04:15:00.000Z',
  },

  // 2. Direct: Ananya & Rohan
  {
    id: 'conv-direct-emp-ananya-emp-rohan',
    type: 'DIRECT',
    name: 'Rohan Mehta',
    description: 'Direct communication between Ananya Gupta and Rohan Mehta.',
    memberIds: ['emp-ananya', 'emp-rohan'],
    members: [
      {
        employeeId: 'emp-ananya',
        fullName: 'Ananya Gupta',
        designation: 'Operations & Sales Executive',
        department: 'Sales & Business Development',
        role: 'ADMIN',
        joinedAt: '2024-06-01',
        lastReadMessageId: 'msg-ananya-rohan-2',
        lastReadAt: '2026-11-23T11:15:00.000Z',
      },
      {
        employeeId: 'emp-rohan',
        fullName: 'Rohan Mehta',
        designation: 'Senior Delivery Manager',
        department: 'Project Operations',
        role: 'ADMIN',
        joinedAt: '2024-04-15',
        lastReadMessageId: 'msg-ananya-rohan-2',
        lastReadAt: '2026-11-23T11:10:00.000Z',
      },
    ],
    creatorId: 'emp-ananya',
    lastMessageAt: '2026-11-23T11:10:00.000Z',
    lastMessagePreview: 'Targeting 30 November. Rahul already completed...',
    createdAt: '2024-06-01T10:00:00.000Z',
    updatedAt: '2026-11-23T11:10:00.000Z',
  },

  // 3. Team: Web & Platform Architecture Squad
  {
    id: 'conv-team-web-platform',
    type: 'TEAM',
    name: 'Web & Platform Architecture',
    description:
      'Official channel for the Web & Platform Architecture Squad. Infrastructure, deployments, and microservices.',
    teamId: 'team-web-platform',
    teamName: 'Web & Platform Architecture',
    memberIds: ['emp-aditya', 'emp-karthik', 'emp-john-doe'],
    members: [
      {
        employeeId: 'emp-aditya',
        fullName: 'Aditya Sharma',
        designation: 'Chief Technology Officer',
        department: 'Development',
        role: 'ADMIN',
        joinedAt: '2024-01-15',
        lastReadMessageId: 'msg-team-web-3',
        lastReadAt: '2026-11-23T08:25:00.000Z',
      },
      {
        employeeId: 'emp-karthik',
        fullName: 'Karthik Ramanathan',
        designation: 'Lead Fullstack Architect',
        department: 'Development',
        role: 'MEMBER',
        joinedAt: '2024-02-10',
        lastReadMessageId: 'msg-team-web-3',
        lastReadAt: '2026-11-23T08:20:00.000Z',
      },
      {
        employeeId: 'emp-john-doe',
        fullName: 'John Doe',
        designation: 'Senior Platform Engineer',
        department: 'Development',
        role: 'MEMBER',
        joinedAt: '2024-03-01',
      },
    ],
    creatorId: 'emp-aditya',
    lastMessageAt: '2026-11-23T08:20:00.000Z',
    lastMessagePreview: 'Yes, verified against the sandbox router...',
    createdAt: '2024-01-15T09:00:00.000Z',
    updatedAt: '2026-11-23T08:20:00.000Z',
  },

  // 4. Team: Enterprise Sales Squad
  {
    id: 'conv-team-enterprise-sales',
    type: 'TEAM',
    name: 'Enterprise Sales Squad',
    description:
      'Enterprise account acquisition, high-ticket negotiations, and deal qualification.',
    teamId: 'team-enterprise-sales',
    teamName: 'Enterprise Sales Squad',
    memberIds: ['emp-priya', 'emp-ananya'],
    members: [
      {
        employeeId: 'emp-priya',
        fullName: 'Priya Verma',
        designation: 'Head of Sales & Deals',
        department: 'Sales & Business Development',
        role: 'ADMIN',
        joinedAt: '2024-03-01',
        lastReadMessageId: 'msg-team-sales-2',
        lastReadAt: '2026-11-23T05:20:00.000Z',
      },
      {
        employeeId: 'emp-ananya',
        fullName: 'Ananya Gupta',
        designation: 'Operations & Sales Executive',
        department: 'Sales & Business Development',
        role: 'MEMBER',
        joinedAt: '2024-06-01',
        lastReadMessageId: 'msg-team-sales-2',
        lastReadAt: '2026-11-23T05:15:00.000Z',
      },
    ],
    creatorId: 'emp-priya',
    lastMessageAt: '2026-11-23T05:15:00.000Z',
    lastMessagePreview: 'Sent the updated pricing schedule in INR...',
    createdAt: '2024-03-01T09:00:00.000Z',
    updatedAt: '2026-11-23T05:15:00.000Z',
  },

  // 5. Project: Acme Logistics Orchestration Engine
  {
    id: 'conv-prj-acme-portal',
    type: 'PROJECT',
    name: 'Project: Warehouse Logistics Engine',
    description:
      'Dedicated channel for PRJ-2026-001 (Acme Corporation). Sprint milestones, API integrations, and client UAT.',
    projectId: 'prj-acme-portal',
    projectCode: 'PRJ-2026-001',
    projectName: 'Warehouse Logistics Orchestration Engine',
    memberIds: ['emp-rohan', 'emp-rahul', 'emp-tanvi', 'emp-karthik', 'emp-arjun'],
    members: [
      {
        employeeId: 'emp-rohan',
        fullName: 'Rohan Mehta',
        designation: 'Senior Delivery Manager',
        department: 'Project Operations',
        role: 'ADMIN',
        joinedAt: '2026-10-15',
        lastReadMessageId: 'msg-prj-acme-3',
        lastReadAt: '2026-11-23T07:50:00.000Z',
      },
      {
        employeeId: 'emp-rahul',
        fullName: 'Rahul Sen',
        designation: 'Business Development Executive',
        department: 'Sales & Business Development',
        role: 'MEMBER',
        joinedAt: '2026-10-16',
        lastReadMessageId: 'msg-prj-acme-3',
        lastReadAt: '2026-11-23T07:46:00.000Z',
      },
      {
        employeeId: 'emp-tanvi',
        fullName: 'Tanvi Deshmukh',
        designation: 'Senior UI/UX Designer',
        department: 'Design',
        role: 'MEMBER',
        joinedAt: '2026-10-16',
        lastReadMessageId: 'msg-prj-acme-3',
        lastReadAt: '2026-11-23T07:45:00.000Z',
      },
      {
        employeeId: 'emp-karthik',
        fullName: 'Karthik Ramanathan',
        designation: 'Lead Fullstack Architect',
        department: 'Development',
        role: 'MEMBER',
        joinedAt: '2026-10-20',
      },
      {
        employeeId: 'emp-arjun',
        fullName: 'Arjun Nair',
        designation: 'DevOps & Cloud Systems Engineer',
        department: 'Development',
        role: 'MEMBER',
        joinedAt: '2026-10-22',
      },
    ],
    creatorId: 'emp-rohan',
    lastMessageAt: '2026-11-23T07:45:00.000Z',
    lastMessagePreview: 'Figma mobile responsive screens for distributor dispatch...',
    createdAt: '2026-10-15T09:00:00.000Z',
    updatedAt: '2026-11-23T07:45:00.000Z',
  },

  // 6. Project: Zenith ABDM
  {
    id: 'conv-prj-zenith-abdm',
    type: 'PROJECT',
    name: 'Project: ABDM Records Sync',
    description:
      'Dedicated channel for PRJ-2026-003 (Zenith Health Systems). ABDM gateway compliance and FHIR telemetry.',
    projectId: 'prj-zenith-abdm',
    projectCode: 'PRJ-2026-003',
    projectName: 'ABDM Health Records Sync Module',
    memberIds: ['emp-aditya', 'emp-karthik', 'emp-rahul', 'emp-arjun'],
    members: [
      {
        employeeId: 'emp-aditya',
        fullName: 'Aditya Sharma',
        designation: 'Chief Technology Officer',
        department: 'Development',
        role: 'ADMIN',
        joinedAt: '2026-11-01',
        lastReadMessageId: 'msg-prj-zenith-1',
        lastReadAt: '2026-11-21T09:05:00.000Z',
      },
      {
        employeeId: 'emp-karthik',
        fullName: 'Karthik Ramanathan',
        designation: 'Lead Fullstack Architect',
        department: 'Development',
        role: 'MEMBER',
        joinedAt: '2026-11-02',
      },
      {
        employeeId: 'emp-rahul',
        fullName: 'Rahul Sen',
        designation: 'Business Development Executive',
        department: 'Sales & Business Development',
        role: 'MEMBER',
        joinedAt: '2026-11-02',
      },
      {
        employeeId: 'emp-arjun',
        fullName: 'Arjun Nair',
        designation: 'DevOps & Cloud Systems Engineer',
        department: 'Development',
        role: 'MEMBER',
        joinedAt: '2026-11-05',
      },
    ],
    creatorId: 'emp-aditya',
    lastMessageAt: '2026-11-21T09:00:00.000Z',
    lastMessagePreview: 'HIP/HIU certificates provisioned. Moving to FHIR JSON...',
    createdAt: '2026-11-01T09:00:00.000Z',
    updatedAt: '2026-11-21T09:00:00.000Z',
  },

  // 7. Group: Product Steering & Architectural Standards
  {
    id: 'conv-group-product-steering',
    type: 'GROUP',
    name: 'Product Steering & Architecture',
    description:
      'Cross-functional leadership channel aligning quarterly tech debt, design tokens, and CRM delivery rollout.',
    memberIds: ['emp-aditya', 'emp-priya', 'emp-rohan', 'emp-neha', 'emp-vikram'],
    members: [
      {
        employeeId: 'emp-aditya',
        fullName: 'Aditya Sharma',
        designation: 'Chief Technology Officer',
        department: 'Development',
        role: 'ADMIN',
        joinedAt: '2024-01-15',
        lastReadMessageId: 'msg-group-steering-3',
        lastReadAt: '2026-11-24T03:45:00.000Z',
      },
      {
        employeeId: 'emp-priya',
        fullName: 'Priya Verma',
        designation: 'Head of Sales & Deals',
        department: 'Sales & Business Development',
        role: 'MEMBER',
        joinedAt: '2024-03-01',
        lastReadMessageId: 'msg-group-steering-3',
        lastReadAt: '2026-11-24T03:42:00.000Z',
      },
      {
        employeeId: 'emp-rohan',
        fullName: 'Rohan Mehta',
        designation: 'Senior Delivery Manager',
        department: 'Project Operations',
        role: 'MEMBER',
        joinedAt: '2024-04-15',
        lastReadMessageId: 'msg-group-steering-3',
        lastReadAt: '2026-11-24T03:40:00.000Z',
      },
      {
        employeeId: 'emp-neha',
        fullName: 'Neha Kapoor',
        designation: 'Talent Acquisition & HR Lead',
        department: 'Human Resources',
        role: 'MEMBER',
        joinedAt: '2024-02-01',
      },
      {
        employeeId: 'emp-vikram',
        fullName: 'Vikram Malhotra',
        designation: 'Finance & Accounts Lead',
        department: 'Finance',
        role: 'MEMBER',
        joinedAt: '2024-03-01',
        lastReadMessageId: 'msg-group-steering-3',
        lastReadAt: '2026-11-24T03:40:00.000Z',
      },
    ],
    creatorId: 'emp-aditya',
    lastMessageAt: '2026-11-24T03:40:00.000Z',
    lastMessagePreview: 'All commercial figures denominated strictly in INR...',
    createdAt: '2024-01-15T10:00:00.000Z',
    updatedAt: '2026-11-24T03:40:00.000Z',
  },
];
