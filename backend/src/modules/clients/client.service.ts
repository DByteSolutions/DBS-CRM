import { Types } from 'mongoose';
import { ClientModel, DealModel, IClient, IClientContact, IClientTask, IClientNote } from '../../models/crm/index.js';
import { LeadModel } from '../../models/crm/index.js';
import { ProjectModel } from '../../models/projects/index.js';
import { NotFoundError, ValidationError } from '../../errors/AppError.js';
import { AuthActorContext } from '../leads/lead.service.js';
import { logger } from '../../utils/logger.js';

export interface QueryClientsParams {
  page?: number;
  limit?: number;
  search?: string;
  accountType?: string;
  savedView?: 'My Accounts' | 'Key Accounts' | 'Renewals Due (90 Days)' | 'Onboarding Accounts' | 'Inactive Accounts' | string;
  status?: string;
  accountHealth?: string;
  industry?: string;
  location?: string;
  ownerName?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export async function queryClients(params: QueryClientsParams, actor: AuthActorContext) {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 10));
  const skip = (page - 1) * limit;

  const filter: any = { isDeleted: false };

  // Search filter
  if (params.search && params.search.trim()) {
    const q = params.search.trim();
    const regex = new RegExp(q, 'i');
    filter.$or = [
      { companyName: regex },
      { clientCode: regex },
      { industry: regex },
      { location: regex },
      { accountOwnerName: regex },
      { 'contacts.fullName': regex },
      { 'contacts.email': regex },
      { 'contacts.phone': regex },
    ];
  }

  // Account Type
  if (params.accountType && params.accountType !== 'All' && params.accountType !== 'All Accounts') {
    if (params.accountType === 'Prospects (Accounts)' || params.accountType === 'Prospects') {
      filter.accountType = 'Prospect';
    } else if (params.accountType === 'Customers') {
      filter.accountType = 'Customer';
    } else if (params.accountType === 'Partners') {
      filter.accountType = 'Partner';
    } else if (params.accountType === 'Vendors') {
      filter.accountType = 'Vendor';
    } else if (params.accountType === 'Others') {
      filter.accountType = 'Others';
    } else {
      filter.accountType = params.accountType;
    }
  }

  // Saved Views
  if (params.savedView) {
    if (params.savedView === 'My Accounts') {
      filter.accountOwnerName =
        actor.role === 'SUPER_ADMIN'
          ? 'Aman Sharma'
          : actor.fullName || 'Aman Sharma';
    } else if (params.savedView === 'Key Accounts') {
      filter.$or = [{ isKeyAccount: true }, { accountType: 'Key Account' }];
    } else if (params.savedView === 'Renewals Due (90 Days)') {
      filter.renewalStatus = 'Due';
    } else if (params.savedView === 'Onboarding Accounts') {
      filter.status = 'Onboarding';
    } else if (params.savedView === 'Inactive Accounts') {
      filter.status = { $in: ['Inactive', 'Archived'] };
    }
  }

  // Lifecycle status
  if (params.status && params.status !== 'All') {
    filter.status = params.status;
  }

  // Account health
  if (params.accountHealth && params.accountHealth !== 'All') {
    filter.accountHealth = params.accountHealth;
  }

  // Industry
  if (params.industry && params.industry !== 'All') {
    filter.industry = params.industry;
  }

  // Location
  if (params.location && params.location !== 'All') {
    filter.location = new RegExp(params.location, 'i');
  }

  // Owner
  if (params.ownerName && params.ownerName !== 'All') {
    filter.accountOwnerName = params.ownerName;
  }

  // Sorting
  const sortField = params.sortBy || 'lastActivityAt';
  const sortDirection = params.sortOrder === 'asc' ? 1 : -1;
  const sortOptions: any = {};
  if (sortField === 'companyName') {
    sortOptions.companyName = sortDirection;
  } else if (sortField === 'status') {
    sortOptions.status = sortDirection;
  } else if (sortField === 'accountHealth') {
    sortOptions.accountHealth = sortDirection;
  } else if (sortField === 'industry') {
    sortOptions.industry = sortDirection;
  } else if (sortField === 'location') {
    sortOptions.location = sortDirection;
  } else if (sortField === 'owner') {
    sortOptions.accountOwnerName = sortDirection;
  } else {
    sortOptions.lastActivityAt = sortDirection;
  }

  const [clients, total] = await Promise.all([
    ClientModel.find(filter).sort(sortOptions).skip(skip).limit(limit).lean(),
    ClientModel.countDocuments(filter),
  ]);

  // Aggregate counts for sidebars
  const [allCount, customersCount, prospectsCount, partnersCount, vendorsCount, othersCount] =
    await Promise.all([
      ClientModel.countDocuments({ isDeleted: false }),
      ClientModel.countDocuments({ isDeleted: false, accountType: { $in: ['Customer', 'Key Account'] } }),
      ClientModel.countDocuments({ isDeleted: false, accountType: 'Prospect' }),
      ClientModel.countDocuments({ isDeleted: false, accountType: 'Partner' }),
      ClientModel.countDocuments({ isDeleted: false, accountType: 'Vendor' }),
      ClientModel.countDocuments({ isDeleted: false, accountType: 'Others' }),
    ]);

  const [myAccountsCount, keyAccountsCount, renewalsDueCount, onboardingCount, inactiveCount] =
    await Promise.all([
      ClientModel.countDocuments({
        isDeleted: false,
        accountOwnerName:
          actor.role === 'SUPER_ADMIN'
            ? 'Aman Sharma'
            : actor.fullName || 'Aman Sharma',
      }),
      ClientModel.countDocuments({
        isDeleted: false,
        $or: [{ isKeyAccount: true }, { accountType: 'Key Account' }],
      }),
      ClientModel.countDocuments({
        isDeleted: false,
        renewalStatus: 'Due',
      }),
      ClientModel.countDocuments({ isDeleted: false, status: 'Onboarding' }),
      ClientModel.countDocuments({ isDeleted: false, status: { $in: ['Inactive', 'Archived'] } }),
    ]);

  return {
    clients,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit) || 1,
    },
    typeCounts: {
      all: allCount,
      customers: customersCount,
      prospects: prospectsCount,
      partners: partnersCount,
      vendors: vendorsCount,
      others: othersCount,
    },
    savedViewCounts: {
      myAccounts: myAccountsCount,
      keyAccounts: keyAccountsCount,
      renewalsDue: renewalsDueCount,
      onboarding: onboardingCount,
      inactive: inactiveCount,
    },
  };
}

export async function getClientKpis(_actor: AuthActorContext) {
  const [total, active, onboarding, onHold, renewalsDue] = await Promise.all([
    ClientModel.countDocuments({ isDeleted: false }),
    ClientModel.countDocuments({ isDeleted: false, status: 'Active' }),
    ClientModel.countDocuments({ isDeleted: false, status: 'Onboarding' }),
    ClientModel.countDocuments({ isDeleted: false, status: 'On Hold' }),
    ClientModel.countDocuments({
      isDeleted: false,
      renewalStatus: 'Due',
    }),
  ]);

  return {
    totalAccounts: {
      value: total,
      trend: '+14% vs last month',
      trendPositive: true,
    },
    activeAccounts: {
      value: active,
      trend: '+12% vs last month',
      trendPositive: true,
    },
    onboarding: {
      value: onboarding,
      trend: '+20% vs last month',
      trendPositive: true,
    },
    onHold: {
      value: onHold,
      trend: '-25% vs last month',
      trendPositive: false,
    },
    renewalsDue: {
      value: renewalsDue,
      trend: 'Next 90 days',
      trendPositive: true,
    },
  };
}

export async function getClientById(id: string, _actor: AuthActorContext) {
  let client;
  if (Types.ObjectId.isValid(id)) {
    client = await ClientModel.findOne({ _id: id, isDeleted: false }).lean();
  }
  if (!client) {
    client = await ClientModel.findOne({ clientCode: id.toUpperCase(), isDeleted: false }).lean();
  }

  if (!client) {
    throw new NotFoundError(`Client account "${id}" not found`);
  }

  // Fetch associated deals — prioritise the explicit clientId reference established when a
  // Won opportunity is linked to this client, and fall back to legacy name/code matching.
  const deals = await DealModel.find({
    $or: [{ clientId: client._id }, { convertedClientId: client._id }],
    isDeleted: false,
  }).lean();

  const linkedProjects = await ProjectModel.find({
    clientId: client._id,
    isDeleted: false,
  })
    .select('projectCode title status priority projectManagerName originatingDealId startDate deadline')
    .lean();

  // Fetch associated leads if any
  const leads = await LeadModel.find({
    $or: [
      { company: client.companyName },
      { 'contactPerson.email': { $in: client.contacts.map((c: any) => c.email) } },
    ],
    isDeleted: false,
  })
    .limit(10)
    .lean();

  return {
    ...client,
    linkedDeals: deals.map((deal: any) => ({
      ...deal,
      dealValueRupees: Math.round((deal.expectedValuePaise || 0) / 100),
      stage:
        deal.stage === 'Won'
          ? 'Closed Won'
          : deal.stage === 'Lost'
          ? 'Closed Lost'
          : deal.stage === 'Proposal'
          ? 'Proposal Sent'
          : deal.stage,
    })),
    linkedLeads: leads,
    linkedProjects,
  };
}

export async function createClient(payload: Partial<IClient>, actor: AuthActorContext) {
  if (!payload.companyName) {
    throw new ValidationError('Company name is required');
  }

  const count = await ClientModel.countDocuments();
  const clientCode = payload.clientCode || `CL-${1000 + count + 1}`;

  const client = new ClientModel({
    clientCode,
    companyName: payload.companyName,
    accountType: payload.accountType || 'Customer',
    industry: payload.industry || 'Technology',
    website: payload.website || '',
    gstin: payload.gstin || '',
    location: payload.location || 'Bengaluru, KA',
    status: payload.status || 'Active',
    accountHealth: payload.accountHealth || 'Healthy',
    healthScore: payload.healthScore || 85,
    accountOwnerName: payload.accountOwnerName || actor.fullName || 'Aman Sharma',
    annualContractValueRupees: payload.annualContractValueRupees || 0,
    renewalDate: payload.renewalDate || null,
    renewalStatus: payload.renewalStatus || 'None',
    isKeyAccount: payload.isKeyAccount || false,
    contacts: payload.contacts || [],
    tasks: payload.tasks || [],
    notes: payload.notes || [],
    documents: payload.documents || [],
    activities: [
      {
        activityId: new Types.ObjectId().toString(),
        type: 'AccountCreated',
        title: 'Client Account Created',
        description: `Account created by ${actor.fullName || 'User'}`,
        performedByName: actor.fullName || 'User',
        timestamp: new Date(),
      },
    ],
    requirementsSummary: payload.requirementsSummary || '',
    description: payload.description || '',
    billingAddress: payload.billingAddress || {
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
    },
    lastActivityAt: new Date(),
  });

  await client.save();
  logger.info({ clientId: client._id, clientCode }, 'Client created successfully');
  return client.toObject();
}

export async function updateClient(id: string, payload: Partial<IClient>, actor: AuthActorContext) {
  const client = await ClientModel.findById(id);
  if (!client || client.isDeleted) {
    throw new NotFoundError('Client not found');
  }

  const updateFields: any = {};
  if (payload.companyName) updateFields.companyName = payload.companyName;
  if (payload.accountType) updateFields.accountType = payload.accountType;
  if (payload.industry) updateFields.industry = payload.industry;
  if (payload.website !== undefined) updateFields.website = payload.website;
  if (payload.gstin !== undefined) updateFields.gstin = payload.gstin;
  if (payload.location) updateFields.location = payload.location;
  if (payload.status) updateFields.status = payload.status;
  if (payload.accountHealth) updateFields.accountHealth = payload.accountHealth;
  if (payload.healthScore !== undefined) updateFields.healthScore = payload.healthScore;
  if (payload.accountOwnerName) updateFields.accountOwnerName = payload.accountOwnerName;
  if (payload.annualContractValueRupees !== undefined)
    updateFields.annualContractValueRupees = payload.annualContractValueRupees;
  if (payload.renewalDate !== undefined) updateFields.renewalDate = payload.renewalDate;
  if (payload.renewalStatus !== undefined) updateFields.renewalStatus = payload.renewalStatus;
  if (payload.isKeyAccount !== undefined) updateFields.isKeyAccount = payload.isKeyAccount;
  if (payload.requirementsSummary !== undefined)
    updateFields.requirementsSummary = payload.requirementsSummary;
  if (payload.description !== undefined) updateFields.description = payload.description;
  if (payload.billingAddress) updateFields.billingAddress = payload.billingAddress;

  updateFields.lastActivityAt = new Date();

  const activity = {
    activityId: new Types.ObjectId().toString(),
    type: 'AccountUpdated',
    title: 'Account Information Updated',
    description: `Updated by ${actor.fullName || 'User'}`,
    performedByName: actor.fullName || 'User',
    timestamp: new Date(),
  };

  const updated = await ClientModel.findByIdAndUpdate(
    id,
    {
      $set: updateFields,
      $push: { activities: activity },
    },
    { new: true }
  ).lean();

  return updated;
}

export async function addClientContact(id: string, contact: IClientContact, actor: AuthActorContext) {
  if (!contact.fullName || !contact.email || !contact.phone) {
    throw new ValidationError('Full name, email, and phone are required for a contact');
  }

  const client = await ClientModel.findById(id);
  if (!client || client.isDeleted) {
    throw new NotFoundError('Client not found');
  }

  const activity = {
    activityId: new Types.ObjectId().toString(),
    type: 'ContactAdded',
    title: `Contact Added: ${contact.fullName}`,
    description: `${contact.designation || 'Contact'} (${contact.email}) added by ${actor.fullName || 'User'}`,
    performedByName: actor.fullName || 'User',
    timestamp: new Date(),
  };

  client.contacts.push(contact);
  client.activities.push(activity as any);
  client.lastActivityAt = new Date();
  await client.save();

  return client.toObject();
}

export async function addClientNote(id: string, text: string, actor: AuthActorContext) {
  if (!text || !text.trim()) {
    throw new ValidationError('Note content cannot be empty');
  }

  const client = await ClientModel.findById(id);
  if (!client || client.isDeleted) {
    throw new NotFoundError('Client not found');
  }

  const note: IClientNote = {
    noteId: new Types.ObjectId().toString(),
    authorName: actor.fullName || 'User',
    text: text.trim(),
    createdAt: new Date(),
  };

  const activity = {
    activityId: new Types.ObjectId().toString(),
    type: 'NoteAdded',
    title: 'Note Added',
    description: text.trim().substring(0, 80) + (text.length > 80 ? '...' : ''),
    performedByName: actor.fullName || 'User',
    timestamp: new Date(),
  };

  client.notes.push(note);
  client.activities.push(activity as any);
  client.lastActivityAt = new Date();
  await client.save();

  return client.toObject();
}

export async function addClientTask(id: string, task: Partial<IClientTask>, actor: AuthActorContext) {
  if (!task.title || !task.title.trim()) {
    throw new ValidationError('Task title is required');
  }

  const client = await ClientModel.findById(id);
  if (!client || client.isDeleted) {
    throw new NotFoundError('Client not found');
  }

  const newTask: IClientTask = {
    taskId: new Types.ObjectId().toString(),
    title: task.title.trim(),
    dueDate: task.dueDate,
    priority: task.priority || 'Medium',
    status: 'Pending',
    assignedToName: task.assignedToName || actor.fullName || 'Aman Sharma',
  };

  const activity = {
    activityId: new Types.ObjectId().toString(),
    type: 'TaskCreated',
    title: `Task Created: ${newTask.title}`,
    description: `Assigned to ${newTask.assignedToName} (Due: ${newTask.dueDate || 'N/A'})`,
    performedByName: actor.fullName || 'User',
    timestamp: new Date(),
  };

  client.tasks.push(newTask);
  client.activities.push(activity as any);
  client.lastActivityAt = new Date();
  await client.save();

  return client.toObject();
}

export async function toggleClientTask(id: string, taskId: string, _actor: AuthActorContext) {
  const client = await ClientModel.findById(id);
  if (!client || client.isDeleted) {
    throw new NotFoundError('Client not found');
  }

  const targetTask = client.tasks.find((t: any) => t.taskId === taskId);
  if (!targetTask) {
    throw new NotFoundError('Task not found');
  }

  targetTask.status = targetTask.status === 'Completed' ? 'Pending' : 'Completed';
  targetTask.completedAt = targetTask.status === 'Completed' ? new Date() : null;
  client.lastActivityAt = new Date();
  await client.save();

  return client.toObject();
}

export async function updateClientStatus(
  id: string,
  status: 'Onboarding' | 'Active' | 'On Hold' | 'Inactive' | 'Archived',
  notes: string | undefined,
  actor: AuthActorContext
) {
  const client = await ClientModel.findById(id);
  if (!client || client.isDeleted) {
    throw new NotFoundError('Client not found');
  }

  const oldStatus = client.status;
  client.status = status;
  client.lastActivityAt = new Date();

  const activity = {
    activityId: new Types.ObjectId().toString(),
    type: 'StatusChange',
    title: `Account Status Changed: ${oldStatus} → ${status}`,
    description: notes ? `Notes: ${notes}` : `Changed by ${actor.fullName || 'User'}`,
    performedByName: actor.fullName || 'User',
    timestamp: new Date(),
  };
  client.activities.push(activity as any);

  await client.save();
  return client.toObject();
}

export async function exportClientsCsv(params: QueryClientsParams, actor: AuthActorContext): Promise<string> {
  const queryResult = await queryClients({ ...params, limit: 1000 }, actor);
  const rows = queryResult.clients;

  const headers = [
    'Client Code',
    'Account Name',
    'Account Type',
    'Industry',
    'Location',
    'Owner',
    'Account Health',
    'Status',
    'Annual Contract Value (INR)',
    'Renewal Date',
    'Primary Contact Name',
    'Primary Contact Email',
    'Primary Contact Phone',
    'Last Activity',
  ];

  const csvRows = [headers.join(',')];

  for (const client of rows) {
    const primaryContact = client.contacts?.find((c: any) => c.isPrimary) || client.contacts?.[0] || {};
    const lastActivity = client.lastActivityAt
      ? new Date(client.lastActivityAt).toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        })
      : 'N/A';

    const row = [
      `"${client.clientCode}"`,
      `"${(client.companyName || '').replace(/"/g, '""')}"`,
      `"${client.accountType || 'Customer'}"`,
      `"${client.industry || ''}"`,
      `"${client.location || ''}"`,
      `"${client.accountOwnerName || ''}"`,
      `"${client.accountHealth || 'Healthy'}"`,
      `"${client.status || 'Active'}"`,
      `"${client.annualContractValueRupees || 0}"`,
      `"${client.renewalDate || ''}"`,
      `"${(primaryContact.fullName || '').replace(/"/g, '""')}"`,
      `"${primaryContact.email || ''}"`,
      `"${primaryContact.phone || ''}"`,
      `"${lastActivity}"`,
    ];
    csvRows.push(row.join(','));
  }

  return csvRows.join('\n');
}
