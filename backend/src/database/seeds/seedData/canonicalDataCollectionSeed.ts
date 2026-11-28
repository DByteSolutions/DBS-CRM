import { Types } from 'mongoose';
import {
  ProspectModel,
  IProspect,
  CollectionFormModel,
  ICollectionForm,
  CaptureSourceModel,
} from '../../../models/crm/index.js';
import { EmployeeModel } from '../../../models/identity/index.js';
import { DEFAULT_CAPTURE_SOURCES } from '../../../modules/data-collection/data-collection.service.js';
import { logger } from '../../../utils/logger.js';

export async function seedCanonicalDataCollection(): Promise<{
  prospectsCount: number;
  formsCount: number;
  sourcesCount: number;
}> {
  // 1. Seed Capture Sources if empty
  const sourcesCount = await CaptureSourceModel.countDocuments({ isDeleted: false });
  if (sourcesCount === 0) {
    for (const src of DEFAULT_CAPTURE_SOURCES) {
      await CaptureSourceModel.create({
        ...src,
        config: {
          publicUrl: `https://crm.dreambytesolutions.com/forms/${src.sourceId.toLowerCase()}`,
          embedCode: `<iframe src="https://crm.dreambytesolutions.com/embed/${src.sourceId.toLowerCase()}" width="100%" height="600" frameborder="0"></iframe>`,
        },
      });
    }
  } else {
    // Ensure Meta Ads source exists
    const hasMeta = await CaptureSourceModel.findOne({
      $or: [{ type: 'meta_ads' }, { sourceId: 'SRC-META-00' }],
    });
    if (!hasMeta) {
      await CaptureSourceModel.create({
        sourceId: 'SRC-META-00',
        name: 'Meta / Facebook Ads',
        type: 'meta_ads',
        description: 'Direct webhook & Graph API sync for Facebook & Instagram Lead Ads',
        status: 'Active',
        prospectsCount: 0,
        config: {
          publicUrl: 'https://crm.dreambytesolutions.com/forms/src-meta-00',
          embedCode: '<iframe src="https://crm.dreambytesolutions.com/embed/src-meta-00" width="100%" height="600" frameborder="0"></iframe>',
        },
      });
    }
  }

  // 2. Resolve Employees
  let aman = await EmployeeModel.findOne({ fullName: 'Aman Verma' });
  let neha = await EmployeeModel.findOne({ fullName: 'Neha Sharma' });
  let rohan = await EmployeeModel.findOne({ fullName: 'Rohan Mehta' });

  const amanId = aman?._id || new Types.ObjectId();
  const nehaId = neha?._id || new Types.ObjectId();
  const rohanId = rohan?._id || new Types.ObjectId();

  // 3. Seed Forms if empty
  const formsCount = await CollectionFormModel.countDocuments({ isDeleted: false });
  if (formsCount === 0) {
    const canonicalForms = [
      {
        formId: 'FORM-001',
        title: 'Website Enquiry Form',
        slug: 'website-enquiry-form',
        description: 'Primary inbound lead capture form on dream byte public website.',
        purpose: 'General Enquiry',
        status: 'Active',
        submissionsCount: 685,
        fields: [
          {
            id: 'fld-1',
            type: 'single_line_text',
            label: 'Full Name',
            placeholder: 'Enter full name',
            required: true,
            width: '50%',
            mappingField: 'contactName',
            displayOrder: 1,
          },
          {
            id: 'fld-2',
            type: 'email',
            label: 'Email Address',
            placeholder: 'Enter email address',
            required: true,
            width: '50%',
            mappingField: 'email',
            displayOrder: 2,
          },
          {
            id: 'fld-3',
            type: 'phone',
            label: 'Phone Number',
            placeholder: '+91 Enter phone number',
            required: true,
            width: '50%',
            mappingField: 'phone',
            displayOrder: 3,
          },
          {
            id: 'fld-4',
            type: 'single_line_text',
            label: 'Company Name',
            placeholder: 'Enter company name',
            required: false,
            width: '50%',
            mappingField: 'companyName',
            displayOrder: 4,
          },
          {
            id: 'fld-5',
            type: 'dropdown',
            label: 'Service Interested In',
            placeholder: 'Select a service',
            required: true,
            width: '100%',
            options: [
              'CRM Implementation',
              'Custom Software Development',
              'Cloud Architecture & DevOps',
              'AI / ML Integration',
              'Mobile App Development',
              'Enterprise Security Audit',
            ],
            mappingField: 'serviceRequirement',
            displayOrder: 5,
          },
          {
            id: 'fld-6',
            type: 'multi_line_text',
            label: 'Message',
            placeholder: 'Type your message here...',
            required: false,
            width: '100%',
            mappingField: 'notes',
            displayOrder: 6,
          },
        ],
        settings: {
          successMessage: 'Thank you for reaching out! Our solutions team will contact you within 24 hours.',
          sourceName: 'Website Forms',
          defaultOwnerId: amanId,
          defaultOwnerName: 'Aman S.',
          duplicateHandling: 'flag_as_duplicate',
          submitButtonText: 'Submit Inquiry',
        },
        publishedAt: new Date('2025-01-10T09:00:00Z'),
        createdAt: new Date('2025-01-10T09:00:00Z'),
        updatedAt: new Date('2025-01-22T14:30:00Z'),
      },
      {
        formId: 'FORM-002',
        title: 'Service Request Form',
        slug: 'service-request-form',
        description: 'Detailed service scope and technical requirements intake.',
        purpose: 'Service Leads',
        status: 'Active',
        submissionsCount: 342,
        fields: [
          {
            id: 'srf-1',
            type: 'single_line_text',
            label: 'Full Name',
            placeholder: 'e.g. Rahul Mehta',
            required: true,
            width: '50%',
            mappingField: 'contactName',
            displayOrder: 1,
          },
          {
            id: 'srf-2',
            type: 'email',
            label: 'Email',
            placeholder: 'e.g. rahul@company.com',
            required: true,
            width: '50%',
            mappingField: 'email',
            displayOrder: 2,
          },
          {
            id: 'srf-3',
            type: 'phone',
            label: 'Phone',
            placeholder: '+91 98765 43210',
            required: true,
            width: '50%',
            mappingField: 'phone',
            displayOrder: 3,
          },
          {
            id: 'srf-4',
            type: 'single_line_text',
            label: 'Company',
            placeholder: 'Company Name',
            required: true,
            width: '50%',
            mappingField: 'companyName',
            displayOrder: 4,
          },
        ],
        settings: {
          successMessage: 'Service request submitted successfully.',
          sourceName: 'Website Forms',
          defaultOwnerId: nehaId,
          defaultOwnerName: 'Neha R.',
          duplicateHandling: 'flag_as_duplicate',
          submitButtonText: 'Submit Request',
        },
        publishedAt: new Date('2025-01-08T10:00:00Z'),
        createdAt: new Date('2025-01-08T10:00:00Z'),
        updatedAt: new Date('2025-01-20T16:00:00Z'),
      },
      {
        formId: 'FORM-003',
        title: 'Event Registration',
        slug: 'event-registration',
        description: 'Tech webinar and summit attendee registration.',
        purpose: 'Event / Webinar',
        status: 'Active',
        submissionsCount: 276,
        fields: [
          {
            id: 'ev-1',
            type: 'single_line_text',
            label: 'Full Name',
            placeholder: 'Full Name',
            required: true,
            width: '50%',
            mappingField: 'contactName',
            displayOrder: 1,
          },
          {
            id: 'ev-2',
            type: 'email',
            label: 'Corporate Email',
            placeholder: 'Email',
            required: true,
            width: '50%',
            mappingField: 'email',
            displayOrder: 2,
          },
        ],
        settings: {
          successMessage: 'Registration confirmed for event.',
          sourceName: 'Campaign',
          defaultOwnerId: rohanId,
          defaultOwnerName: 'Rohan K.',
          duplicateHandling: 'flag_as_duplicate',
          submitButtonText: 'Register Now',
        },
        publishedAt: new Date('2025-01-05T08:00:00Z'),
        createdAt: new Date('2025-01-05T08:00:00Z'),
        updatedAt: new Date('2025-01-18T11:00:00Z'),
      },
      {
        formId: 'FORM-004',
        title: 'Partnership Form',
        slug: 'partnership-form',
        description: 'Vendor, partner, and reseller inquiry registration.',
        purpose: 'Business Partnership',
        status: 'Draft',
        submissionsCount: 98,
        fields: [
          {
            id: 'pt-1',
            type: 'single_line_text',
            label: 'Partner Name',
            required: true,
            width: '50%',
            mappingField: 'contactName',
            displayOrder: 1,
          },
          {
            id: 'pt-2',
            type: 'email',
            label: 'Partner Email',
            required: true,
            width: '50%',
            mappingField: 'email',
            displayOrder: 2,
          },
        ],
        settings: {
          successMessage: 'Partner registration received.',
          sourceName: 'Website Forms',
          defaultOwnerId: amanId,
          defaultOwnerName: 'Aman S.',
          duplicateHandling: 'flag_as_duplicate',
          submitButtonText: 'Apply for Partnership',
        },
        publishedAt: null,
        createdAt: new Date('2025-01-04T09:00:00Z'),
        updatedAt: new Date('2025-01-15T15:00:00Z'),
      },
      {
        formId: 'FORM-005',
        title: 'Career Enquiry Form',
        slug: 'career-enquiry-form',
        description: 'Candidate applications and portfolio submissions.',
        purpose: 'Job Applications',
        status: 'Active',
        submissionsCount: 120,
        fields: [
          {
            id: 'cr-1',
            type: 'single_line_text',
            label: 'Applicant Name',
            required: true,
            width: '50%',
            mappingField: 'contactName',
            displayOrder: 1,
          },
        ],
        settings: {
          successMessage: 'Application received.',
          sourceName: 'Website Forms',
          defaultOwnerId: nehaId,
          defaultOwnerName: 'Neha R.',
          duplicateHandling: 'flag_as_duplicate',
          submitButtonText: 'Submit Application',
        },
        publishedAt: new Date('2025-01-02T10:00:00Z'),
        createdAt: new Date('2025-01-02T10:00:00Z'),
        updatedAt: new Date('2025-01-14T12:00:00Z'),
      },
    ];

    for (const f of canonicalForms) {
      await CollectionFormModel.create(f);
    }
  }

  // 4. Seed Canonical Prospects matching approved layout
  const existingProspects = await ProspectModel.countDocuments({ isDeleted: false });
  if (existingProspects === 0) {
    const canonicalProspects = [
      {
        prospectCode: 'DC-0012',
        companyName: 'Nexora Tech Pvt. Ltd.',
        contactPerson: {
          name: 'Rahul Mehta',
          email: 'rahul.mehta@nexora.com',
          phone: '+91 98765 43210',
          designation: 'Head of Operations',
        },
        website: 'www.nexora.com',
        location: 'Bengaluru, India',
        source: 'Website',
        serviceRequirement: 'CRM System Architecture & Rollout',
        estimatedBudgetRupees: 2000000,
        status: 'Pending',
        verificationStatus: 'Pending',
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: amanId,
        assignedOwnerName: 'Aman S.',
        normalizedEmail: 'rahul.mehta@nexora.com',
        normalizedPhone: '+919876543210',
        createdAt: new Date('2025-01-27T10:24:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'System',
            performedAt: new Date('2025-01-27T10:24:00Z'),
            details: 'Prospect added via website form.',
          },
          {
            action: 'Pending Verification',
            performedBy: 'System',
            performedAt: new Date('2025-01-27T10:25:00Z'),
            details: 'Awaiting review by sales team.',
          },
        ],
        notes: [
          {
            noteId: 'note-01',
            authorName: 'Aman S.',
            text: 'Key prospect looking for unified CRM rollout across 200+ agents.',
            createdAt: new Date('2025-01-27T10:30:00Z'),
          },
        ],
      },
      {
        prospectCode: 'DC-0011',
        companyName: 'BrightEdge Solutions',
        contactPerson: {
          name: 'Priya Gupta',
          email: 'priya.gupta@brightedge.in',
          phone: '+91 98200 14567',
          designation: 'Marketing Manager',
        },
        website: 'www.brightedge.in',
        location: 'Mumbai, India',
        source: 'LinkedIn',
        serviceRequirement: 'Marketing Automation & Attribution',
        estimatedBudgetRupees: 1800000,
        status: 'Verified',
        verificationStatus: 'Verified',
        verificationInfo: {
          verifiedBy: 'Neha R.',
          verifiedAt: new Date('2025-01-26T14:00:00Z'),
          decision: 'Verified',
          notes: 'GST and MCA registration confirmed.',
        },
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: nehaId,
        assignedOwnerName: 'Neha R.',
        normalizedEmail: 'priya.gupta@brightedge.in',
        normalizedPhone: '+919820014567',
        createdAt: new Date('2025-01-26T11:00:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'Neha R.',
            performedAt: new Date('2025-01-26T11:00:00Z'),
            details: 'Prospect added via LinkedIn.',
          },
          {
            action: 'Record Verified',
            performedBy: 'Neha R.',
            performedAt: new Date('2025-01-26T14:00:00Z'),
            details: 'GST and MCA registration confirmed.',
          },
        ],
      },
      {
        prospectCode: 'DC-0010',
        companyName: 'CloudFlex Technologies',
        contactPerson: {
          name: 'Vikram Singh',
          email: 'vikram.s@cloudflex.io',
          phone: '+91 98111 77889',
          designation: 'CTO',
        },
        website: 'www.cloudflex.io',
        location: 'Gurugram, India',
        source: 'CSV Import',
        serviceRequirement: 'Cloud Infrastructure & DevOps',
        estimatedBudgetRupees: 2500000,
        status: 'Potential Duplicate',
        verificationStatus: 'Pending',
        isDuplicate: true,
        duplicateStatus: 'Possible',
        duplicateDetails: {
          matchedRecordType: 'Lead',
          matchedField: 'email',
          matchedValue: 'vikram.s@cloudflex.io',
          reason: 'Matching email address with existing lead record',
          confidenceScore: 92,
        },
        assignedOwnerId: amanId,
        assignedOwnerName: 'Aman S.',
        normalizedEmail: 'vikram.s@cloudflex.io',
        normalizedPhone: '+919811177889',
        createdAt: new Date('2025-01-26T09:30:00Z'),
        verificationHistory: [
          {
            action: 'Record Imported',
            performedBy: 'Aman S.',
            performedAt: new Date('2025-01-26T09:30:00Z'),
            details: 'Batch CSV import.',
          },
          {
            action: 'Duplicate Check',
            performedBy: 'System',
            performedAt: new Date('2025-01-26T09:31:00Z'),
            details: 'Flagged potential duplicate with existing lead.',
          },
        ],
      },
      {
        prospectCode: 'DC-0009',
        companyName: 'ScaleMint Systems',
        contactPerson: {
          name: 'Ananya Desai',
          email: 'ananya@scalemint.tech',
          phone: '+91 99300 55678',
          designation: 'Founder & CEO',
        },
        website: 'www.scalemint.tech',
        location: 'Bengaluru, India',
        source: 'Referral',
        serviceRequirement: 'Custom Web Platform Development',
        estimatedBudgetRupees: 1600000,
        status: 'Verified',
        verificationStatus: 'Verified',
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: rohanId,
        assignedOwnerName: 'Rohan K.',
        normalizedEmail: 'ananya@scalemint.tech',
        normalizedPhone: '+919930055678',
        createdAt: new Date('2025-01-25T14:15:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'Rohan K.',
            performedAt: new Date('2025-01-25T14:15:00Z'),
            details: 'Referred by existing partner.',
          },
          {
            action: 'Record Verified',
            performedBy: 'Rohan K.',
            performedAt: new Date('2025-01-25T16:00:00Z'),
            details: 'Verified direct contact with founder.',
          },
        ],
      },
      {
        prospectCode: 'DC-0008',
        companyName: 'Vertex Industries',
        contactPerson: {
          name: 'Karan Bhatia',
          email: 'karan.b@vertexind.com',
          phone: '+91 98711 22334',
          designation: 'Sales Director',
        },
        website: 'www.vertexind.com',
        location: 'Noida, India',
        source: 'Campaign',
        serviceRequirement: 'Lead Management & WhatsApp API Integration',
        estimatedBudgetRupees: 1200000,
        status: 'Pending',
        verificationStatus: 'Pending',
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: nehaId,
        assignedOwnerName: 'Neha R.',
        normalizedEmail: 'karan.b@vertexind.com',
        normalizedPhone: '+919871122334',
        createdAt: new Date('2025-01-24T12:00:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'System',
            performedAt: new Date('2025-01-24T12:00:00Z'),
            details: 'Captured via Google Search Ads Campaign.',
          },
        ],
      },
      {
        prospectCode: 'DC-0007',
        companyName: 'PeopleFirst Consulting',
        contactPerson: {
          name: 'Sneha Rao',
          email: 'sneha.rao@peoplefirst.co.in',
          phone: '+91 98222 66778',
          designation: 'HR Manager',
        },
        website: 'www.peoplefirst.co.in',
        location: 'Pune, India',
        source: 'Website',
        serviceRequirement: 'Enterprise HRMS & Recruitment Portal',
        estimatedBudgetRupees: 1400000,
        status: 'Verified',
        verificationStatus: 'Verified',
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: rohanId,
        assignedOwnerName: 'Rohan K.',
        normalizedEmail: 'sneha.rao@peoplefirst.co.in',
        normalizedPhone: '+919822266778',
        createdAt: new Date('2025-01-23T10:00:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'System',
            performedAt: new Date('2025-01-23T10:00:00Z'),
            details: 'Captured via Website Form.',
          },
          {
            action: 'Record Verified',
            performedBy: 'Rohan K.',
            performedAt: new Date('2025-01-23T15:30:00Z'),
            details: 'Verified corporate domain and team size.',
          },
        ],
      },
      {
        prospectCode: 'DC-0006',
        companyName: 'InnovaLabs Pvt. Ltd.',
        contactPerson: {
          name: 'Aditya Kulkarni',
          email: 'aditya.k@innovalabs.ai',
          phone: '+91 98900 33445',
          designation: 'Product Manager',
        },
        website: 'www.innovalabs.ai',
        location: 'Hyderabad, India',
        source: 'Landing Page',
        serviceRequirement: 'AI/ML Document Intelligence Solution',
        estimatedBudgetRupees: 3000000,
        status: 'Pending',
        verificationStatus: 'Pending',
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: amanId,
        assignedOwnerName: 'Aman S.',
        normalizedEmail: 'aditya.k@innovalabs.ai',
        normalizedPhone: '+919890033445',
        createdAt: new Date('2025-01-22T08:30:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'System',
            performedAt: new Date('2025-01-22T08:30:00Z'),
            details: 'Form submitted on dedicated AI landing page.',
          },
        ],
      },
      {
        prospectCode: 'DC-0005',
        companyName: 'Zenith Enterprises',
        contactPerson: {
          name: 'Meera Iyer',
          email: 'meera.iyer@zenithenterprises.in',
          phone: '+91 98190 77665',
          designation: 'Operations Head',
        },
        website: 'www.zenithenterprises.in',
        location: 'Chennai, India',
        source: 'Referral',
        serviceRequirement: 'Multi-branch Inventory & Billing System',
        estimatedBudgetRupees: 2200000,
        status: 'Converted to Lead',
        verificationStatus: 'Converted to Lead',
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: nehaId,
        assignedOwnerName: 'Neha R.',
        normalizedEmail: 'meera.iyer@zenithenterprises.in',
        normalizedPhone: '+919819077665',
        createdAt: new Date('2025-01-21T09:00:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'Neha R.',
            performedAt: new Date('2025-01-21T09:00:00Z'),
            details: 'Direct referral.',
          },
          {
            action: 'Converted to Lead',
            performedBy: 'Neha R.',
            performedAt: new Date('2025-01-21T14:00:00Z'),
            details: 'Promoted to qualified Sales Lead.',
          },
        ],
      },
      {
        prospectCode: 'DC-0004',
        companyName: 'Pace Digital Solutions',
        contactPerson: {
          name: 'Rohit Verma',
          email: 'rohit.v@pacedigital.in',
          phone: '+91 98766 55432',
          designation: 'Business Head',
        },
        website: 'www.pacedigital.in',
        location: 'New Delhi, India',
        source: 'LinkedIn',
        serviceRequirement: 'B2B Client Portal & Billing Automation',
        estimatedBudgetRupees: 1750000,
        status: 'Potential Duplicate',
        verificationStatus: 'Pending',
        isDuplicate: true,
        duplicateStatus: 'Possible',
        duplicateDetails: {
          matchedRecordType: 'Lead',
          matchedField: 'phone',
          matchedValue: '+91 98766 55432',
          reason: 'Phone number already active in CRM database.',
          confidenceScore: 88,
        },
        assignedOwnerId: rohanId,
        assignedOwnerName: 'Rohan K.',
        normalizedEmail: 'rohit.v@pacedigital.in',
        normalizedPhone: '+919876655432',
        createdAt: new Date('2025-01-20T11:15:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'Rohan K.',
            performedAt: new Date('2025-01-20T11:15:00Z'),
            details: 'LinkedIn lead ad capture.',
          },
        ],
      },
      {
        prospectCode: 'DC-0003',
        companyName: 'MapleTech Services',
        contactPerson: {
          name: 'Ishita Kapoor',
          email: 'ishita.k@mapletech.com',
          phone: '+91 99200 11889',
          designation: 'Growth Lead',
        },
        website: 'www.mapletech.com',
        location: 'Chandigarh, India',
        source: 'Website',
        serviceRequirement: 'Custom Web Application Development',
        estimatedBudgetRupees: 1500000,
        status: 'Pending',
        verificationStatus: 'Pending',
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: nehaId,
        assignedOwnerName: 'Neha R.',
        normalizedEmail: 'ishita.k@mapletech.com',
        normalizedPhone: '+919920011889',
        createdAt: new Date('2025-01-19T13:45:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'System',
            performedAt: new Date('2025-01-19T13:45:00Z'),
            details: 'Inbound website enquiry.',
          },
        ],
      },
      {
        prospectCode: 'DC-0002',
        companyName: 'Apex Logistics Global',
        contactPerson: {
          name: 'Vikram Malhotra',
          email: 'vikram.m@apexlogistics.in',
          phone: '+91 98199 44321',
          designation: 'VP Supply Chain',
        },
        website: 'www.apexlogistics.in',
        location: 'Ahmedabad, India',
        source: 'QR Code',
        serviceRequirement: 'Fleet GPS & Dispatch Tracking System',
        estimatedBudgetRupees: 3500000,
        status: 'Verified',
        verificationStatus: 'Verified',
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: amanId,
        assignedOwnerName: 'Aman S.',
        normalizedEmail: 'vikram.m@apexlogistics.in',
        normalizedPhone: '+919819944321',
        createdAt: new Date('2025-01-18T10:00:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'System',
            performedAt: new Date('2025-01-18T10:00:00Z'),
            details: 'Scanned event QR code at Logistics Expo.',
          },
          {
            action: 'Record Verified',
            performedBy: 'Aman S.',
            performedAt: new Date('2025-01-18T16:00:00Z'),
            details: 'Direct meeting confirmed with VP.',
          },
        ],
      },
      {
        prospectCode: 'DC-0001',
        companyName: 'Zenith Cloudworks',
        contactPerson: {
          name: 'Pooja Nair',
          email: 'pooja.nair@zenithcloud.com',
          phone: '+91 98201 99887',
          designation: 'Director of IT',
        },
        website: 'www.zenithcloud.com',
        location: 'Kochi, India',
        source: 'Embedded Forms',
        serviceRequirement: 'Cloud Migration & Disaster Recovery',
        estimatedBudgetRupees: 2800000,
        status: 'Converted to Lead',
        verificationStatus: 'Converted to Lead',
        isDuplicate: false,
        duplicateStatus: 'None',
        assignedOwnerId: rohanId,
        assignedOwnerName: 'Rohan K.',
        normalizedEmail: 'pooja.nair@zenithcloud.com',
        normalizedPhone: '+919820199887',
        createdAt: new Date('2025-01-17T11:00:00Z'),
        verificationHistory: [
          {
            action: 'Record Collected',
            performedBy: 'System',
            performedAt: new Date('2025-01-17T11:00:00Z'),
            details: 'Embedded tech blog widget submission.',
          },
          {
            action: 'Converted to Lead',
            performedBy: 'Rohan K.',
            performedAt: new Date('2025-01-17T15:00:00Z'),
            details: 'Converted into sales opportunity.',
          },
        ],
      },
    ];

    for (const p of canonicalProspects) {
      await ProspectModel.create(p);
    }
  }

  const finalProspects = await ProspectModel.countDocuments({ isDeleted: false });
  const finalForms = await CollectionFormModel.countDocuments({ isDeleted: false });
  const finalSources = await CaptureSourceModel.countDocuments({ isDeleted: false });

  logger.info(
    { prospectsCount: finalProspects, formsCount: finalForms, sourcesCount: finalSources },
    'Canonical Data Collection seed completed'
  );

  return {
    prospectsCount: finalProspects,
    formsCount: finalForms,
    sourcesCount: finalSources,
  };
}
