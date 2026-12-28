import { SystemSettingsModel } from '../../models/system/index.js';
import { logger } from '../../utils/logger.js';

export interface EmailBranding {
  companyName: string;
  appDisplayName: string;
  accentColor: string;
  logoUrl?: string;
  supportEmail?: string;
  website?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const DEFAULT_BRANDING: EmailBranding = {
  companyName: 'Dream Byte Solutions',
  appDisplayName: 'Dream Byte Solutions CRM',
  accentColor: '#4f46e5',
};

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders a plain-text template with {{key}} placeholders, escaping all
 * substituted values for safe HTML embedding.
 */
export function renderTemplateString(
  template: string,
  params: Record<string, unknown>,
  escapeValues = true
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) return '';
    const str = String(value);
    return escapeValues ? escapeHtml(str) : str;
  });
}

export async function getEmailBranding(): Promise<EmailBranding> {
  try {
    const doc = await SystemSettingsModel.findOne({ settingsKey: 'organization_default' })
      .sort({ version: -1 })
      .lean();
    if (!doc) return DEFAULT_BRANDING;
    return {
      companyName: doc.branding?.companyName || doc.companyProfile?.displayName || DEFAULT_BRANDING.companyName,
      appDisplayName: doc.branding?.appDisplayName || DEFAULT_BRANDING.appDisplayName,
      accentColor: /^#[0-9a-fA-F]{6}$/.test(doc.branding?.themeAccent || '')
        ? doc.branding!.themeAccent
        : DEFAULT_BRANDING.accentColor,
      logoUrl: doc.branding?.portalLogoUrl || undefined,
      supportEmail: doc.companyProfile?.email || undefined,
      website: doc.companyProfile?.website || undefined,
    };
  } catch (err) {
    logger.warn({ err }, 'Failed to load branding for email template; using defaults');
    return DEFAULT_BRANDING;
  }
}

function layoutHtml(opts: {
  branding: EmailBranding;
  title: string;
  bodyHtml: string;
  actionUrl?: string;
  actionLabel?: string;
}): string {
  const { branding, title, bodyHtml, actionUrl, actionLabel } = opts;
  const safeActionUrl = actionUrl && /^https?:\/\//i.test(actionUrl) ? actionUrl : undefined;
  const actionBlock =
    safeActionUrl && actionLabel
      ? `<tr><td style="padding:8px 32px 24px;">
           <a href="${escapeHtml(safeActionUrl)}" style="display:inline-block;background:${escapeHtml(branding.accentColor)};color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;font-size:14px;">${escapeHtml(actionLabel)}</a>
         </td></tr>`
      : '';
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f6fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e6e9f2;">
        <tr><td style="background:${escapeHtml(branding.accentColor)};padding:20px 32px;">
          <span style="color:#ffffff;font-size:18px;font-weight:700;">${escapeHtml(branding.appDisplayName)}</span>
        </td></tr>
        <tr><td style="padding:28px 32px 8px;">
          <h1 style="margin:0 0 16px;font-size:20px;color:#111827;">${escapeHtml(title)}</h1>
          <div style="font-size:14px;line-height:1.6;color:#374151;">${bodyHtml}</div>
        </td></tr>
        ${actionBlock}
        <tr><td style="padding:16px 32px 28px;">
          <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.5;">
            This is an automated notification from ${escapeHtml(branding.companyName)} CRM.
            Please do not reply to this email${branding.supportEmail ? `; contact ${escapeHtml(branding.supportEmail)} for assistance` : ''}.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

interface TemplateDefinition {
  subject: (p: Record<string, unknown>) => string;
  bodyText: (p: Record<string, unknown>) => string;
  bodyHtml: (p: Record<string, unknown>) => string;
  actionUrl?: (p: Record<string, unknown>) => string | undefined;
  actionLabel?: string;
}

const str = (v: unknown): string => (v === undefined || v === null ? '' : String(v));

export const EMAIL_TEMPLATES: Record<string, TemplateDefinition> = {
  account_invitation: {
    subject: (p) => `You've been invited to ${str(p.companyName)} CRM`,
    bodyText: (p) =>
      `Hello ${str(p.recipientName) || 'there'},\n\n${str(p.inviterName) || 'An administrator'} has invited you to join ${str(p.companyName)} CRM as ${str(p.role)}.\n\nActivate your account here: ${str(p.activationUrl)}\n\nThis link expires on ${str(p.expiresAt)}. If you were not expecting this invitation, please ignore this email.`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.recipientName) || 'there')},</p>
       <p>${escapeHtml(str(p.inviterName) || 'An administrator')} has invited you to join <strong>${escapeHtml(str(p.companyName))} CRM</strong> as <strong>${escapeHtml(str(p.role))}</strong>.</p>
       <p>This invitation expires on ${escapeHtml(str(p.expiresAt))}.</p>
       <p>If you were not expecting this invitation, you can safely ignore this email.</p>`,
    actionUrl: (p) => str(p.activationUrl) || undefined,
    actionLabel: 'Activate Account',
  },
  deal_assigned: {
    subject: (p) => `Deal Assigned: ${str(p.title)}`,
    bodyText: (p) =>
      `You've been assigned as the owner of a new deal.\n\nDeal: ${str(p.title)}\nDeal Code: ${str(p.dealCode)}\nAssigned By: ${str(p.createdByName) || 'System'}\nDeal Value: ₹${str(p.dealValueRupees) || '0'}\nStage: ${str(p.stage) || 'Qualification'}\nExpected Close: ${str(p.expectedCloseDate) || 'Not specified'}\n\nView deal: ${str(p.dealUrl)}\n\nThis is an automated notification.`,
    bodyHtml: (p) =>
      `<p>You've been assigned as the owner of a new deal.</p>
       <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
         <p style="margin: 5px 0;"><strong>Deal:</strong> ${escapeHtml(str(p.title))}</p>
         <p style="margin: 5px 0;"><strong>Deal Code:</strong> ${escapeHtml(str(p.dealCode))}</p>
         <p style="margin: 5px 0;"><strong>Assigned By:</strong> ${escapeHtml(str(p.createdByName) || 'System')}</p>
         <p style="margin: 5px 0;"><strong>Deal Value:</strong> ₹${escapeHtml(str(p.dealValueRupees) || '0')}</p>
         <p style="margin: 5px 0;"><strong>Stage:</strong> ${escapeHtml(str(p.stage) || 'Qualification')}</p>
         <p style="margin: 5px 0;"><strong>Expected Close:</strong> ${escapeHtml(str(p.expectedCloseDate) || 'Not specified')}</p>
       </div>
       <p>This is an automated notification.</p>`,
    actionUrl: (p) => str(p.dealUrl) || undefined,
    actionLabel: 'View Deal',
  },
  project_assigned: {
    subject: (p) => `Project Assigned: ${str(p.title)}`,
    bodyText: (p) =>
      `You've been assigned as the project manager for a new project.\n\nProject: ${str(p.title)}\nProject Code: ${str(p.projectCode)}\nAssigned By: ${str(p.createdByName) || 'System'}\nDeadline: ${str(p.deadline) || 'Not specified'}\nPriority: ${str(p.priority) || 'Medium'}\n\nView project: ${str(p.projectUrl)}\n\nThis is an automated notification.`,
    bodyHtml: (p) =>
      `<p>You've been assigned as the project manager for a new project.</p>
       <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
         <p style="margin: 5px 0;"><strong>Project:</strong> ${escapeHtml(str(p.title))}</p>
         <p style="margin: 5px 0;"><strong>Project Code:</strong> ${escapeHtml(str(p.projectCode))}</p>
         <p style="margin: 5px 0;"><strong>Assigned By:</strong> ${escapeHtml(str(p.createdByName) || 'System')}</p>
         <p style="margin: 5px 0;"><strong>Deadline:</strong> ${escapeHtml(str(p.deadline) || 'Not specified')}</p>
         <p style="margin: 5px 0;"><strong>Priority:</strong> ${escapeHtml(str(p.priority) || 'Medium')}</p>
       </div>
       <p>This is an automated notification.</p>`,
    actionUrl: (p) => str(p.projectUrl) || undefined,
    actionLabel: 'View Project',
  },
  task_assigned: {
    subject: (p) => `New Task Assigned: ${str(p.title)}`,
    bodyText: (p) =>
      `You've been assigned a new task.\n\nTask: ${str(p.title)}\nTask Code: ${str(p.taskCode)}\nAssigned By: ${str(p.createdByEmployeeName) || 'System'}\nDue Date: ${str(p.dueDate) || 'Not specified'}\nDue Time: ${str(p.dueTime) || 'Not specified'}\nPriority: ${str(p.priority) || 'Medium'}\n\nView task: ${str(p.taskUrl)}\n\nThis is an automated notification.`,
    bodyHtml: (p) =>
      `<p>You've been assigned a new task.</p>
       <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
         <p style="margin: 5px 0;"><strong>Task:</strong> ${escapeHtml(str(p.title))}</p>
         <p style="margin: 5px 0;"><strong>Task Code:</strong> ${escapeHtml(str(p.taskCode))}</p>
         <p style="margin: 5px 0;"><strong>Assigned By:</strong> ${escapeHtml(str(p.createdByEmployeeName) || 'System')}</p>
         <p style="margin: 5px 0;"><strong>Due Date:</strong> ${escapeHtml(str(p.dueDate) || 'Not specified')}</p>
         <p style="margin: 5px 0;"><strong>Due Time:</strong> ${escapeHtml(str(p.dueTime) || 'Not specified')}</p>
         <p style="margin: 5px 0;"><strong>Priority:</strong> ${escapeHtml(str(p.priority) || 'Medium')}</p>
       </div>
       <p>This is an automated notification.</p>`,
    actionUrl: (p) => str(p.taskUrl) || undefined,
    actionLabel: 'View Task',
  },
  account_activation: {
    subject: () => 'Your Dream Byte Solutions CRM account is active',
    bodyText: (p) =>
      `Hello ${str(p.recipientName) || 'there'},\n\nYour ${str(p.companyName)} CRM account has been activated. You can now sign in with your credentials.`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.recipientName) || 'there')},</p>
       <p>Your <strong>${escapeHtml(str(p.companyName))} CRM</strong> account has been activated. You can now sign in with your credentials.</p>`,
  },
  password_reset: {
    subject: () => 'Password reset request for Dream Byte Solutions CRM',
    bodyText: (p) =>
      `Hello ${str(p.recipientName) || 'there'},\n\nWe received a request to reset your ${str(p.companyName)} CRM password.\n\nReset your password here: ${str(p.resetUrl)}\n\nThis link is single-use and expires on ${str(p.expiresAt)}. If you did not request this, please ignore this email.`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.recipientName) || 'there')},</p>
       <p>We received a request to reset your <strong>${escapeHtml(str(p.companyName))} CRM</strong> password. This link is single-use and expires on ${escapeHtml(str(p.expiresAt))}.</p>
       <p>If you did not request this, you can safely ignore this email.</p>`,
    actionUrl: (p) => str(p.resetUrl) || undefined,
    actionLabel: 'Reset Password',
  },
  security_notification: {
    subject: () => 'Security notification for your Dream Byte Solutions CRM account',
    bodyText: (p) => `Hello ${str(p.recipientName) || 'there'},\n\n${str(p.message)}`,
    bodyHtml: (p) => `<p>Hello ${escapeHtml(str(p.recipientName) || 'there')},</p><p>${escapeHtml(str(p.message))}</p>`,
  },
  lead_assigned: {
    subject: (p) => `Lead assigned: ${str(p.leadCode)} — ${str(p.companyName)}`,
    bodyText: (p) =>
      `Hello ${str(p.recipientName) || 'there'},\n\nYou have been assigned lead ${str(p.leadCode)} (${str(p.companyName)}).\n\nPlease review and follow up in the CRM.`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.recipientName) || 'there')},</p>
       <p>You have been assigned lead <strong>${escapeHtml(str(p.leadCode))}</strong> for <strong>${escapeHtml(str(p.companyName))}</strong>.</p>
       <p>Please review the lead details and schedule your follow-up in the CRM.</p>`,
    actionUrl: (p) => str(p.leadUrl) || undefined,
    actionLabel: 'View Lead',
  },
  lead_reassigned: {
    subject: (p) => `Lead reassigned: ${str(p.leadCode)} — ${str(p.companyName)}`,
    bodyText: (p) =>
      `Hello ${str(p.recipientName) || 'there'},\n\nLead ${str(p.leadCode)} (${str(p.companyName)}) has been reassigned to you${str(p.previousAssignee) ? ` (previously ${str(p.previousAssignee)})` : ''}.`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.recipientName) || 'there')},</p>
       <p>Lead <strong>${escapeHtml(str(p.leadCode))}</strong> (${escapeHtml(str(p.companyName))}) has been reassigned to you${str(p.previousAssignee) ? ` — previously handled by ${escapeHtml(str(p.previousAssignee))}` : ''}.</p>`,
    actionUrl: (p) => str(p.leadUrl) || undefined,
    actionLabel: 'View Lead',
  },
  lead_status_update: {
    subject: (p) => `Lead update: ${str(p.leadCode)} — ${str(p.companyName)}`,
    bodyText: (p) =>
      `Hello ${str(p.recipientName) || 'there'},\n\nThere is an important update on lead ${str(p.leadCode)} (${str(p.companyName)}).\n\n${str(p.message)}`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.recipientName) || 'there')},</p>
       <p>There is an important update on lead <strong>${escapeHtml(str(p.leadCode))}</strong> (${escapeHtml(str(p.companyName))}).</p>
       <p>${escapeHtml(str(p.message)).replace(/\n/g, '<br>')}</p>`,
    actionUrl: (p) => str(p.leadUrl) || undefined,
    actionLabel: 'View Lead',
  },
  employee_request_update: {
    subject: (p) => `Request ${str(p.status).toLowerCase()}: ${str(p.requestType)} — ${str(p.requestId)}`,
    bodyText: (p) =>
      `Hello ${str(p.recipientName) || 'there'},\n\nYour ${str(p.requestType)} request ${str(p.requestId)} has been ${str(p.status).toLowerCase()}.${str(p.notes) ? `\n\nNotes: ${str(p.notes)}` : ''}`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.recipientName) || 'there')},</p>
       <p>Your <strong>${escapeHtml(str(p.requestType))}</strong> request <strong>${escapeHtml(str(p.requestId))}</strong> has been <strong>${escapeHtml(str(p.status).toLowerCase())}</strong>.</p>
       ${str(p.notes) ? `<p>Notes: ${escapeHtml(str(p.notes))}</p>` : ''}`,
  },
  attendance_missed: {
    subject: (p) => `Reminder: Mark your attendance for ${str(p.date)}`,
    bodyText: (p) =>
      `Hello ${str(p.employeeName) || 'there'},\n\nIt looks like you haven't logged into the CRM today (${str(p.date)}), so your attendance has not been marked yet.\n\nPlease log in to the CRM to ensure your attendance is recorded correctly.\n\nIf you have an approved leave for today or today is a holiday, you can safely ignore this email.`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.employeeName) || 'there')},</p>
       <p>It looks like you haven't logged into the CRM today (<strong>${escapeHtml(str(p.date))}</strong>), so your attendance has not been marked yet.</p>
       <p>Please log in to the CRM to ensure your attendance is recorded correctly.</p>
       <p>If you have an approved leave for today or today is a holiday, you can safely ignore this email.</p>`,
    actionUrl: (p) => str(p.loginUrl) || undefined,
    actionLabel: 'Login Now',
  },
  attendance_consecutive_missed: {
    subject: (p) => `Warning: ${str(p.missedDays)} consecutive days missed — login may be blocked`,
    bodyText: (p) =>
      `Hello ${str(p.employeeName) || 'there'},\n\nThis is a warning that you have not marked your attendance for ${str(p.missedDays)} consecutive working days (${str(p.startDate)} – ${str(p.endDate)}).\n\nIf you miss attendance for one more working day, your CRM login access will be temporarily blocked until it is approved by HR.\n\nPlease log in to the CRM immediately and mark your attendance to avoid any disruption.\n\nIf you have approved leave for these days or they are holidays/weekly offs, you can safely ignore this email.`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.employeeName) || 'there')},</p>
       <p>This is a warning that you have not marked your attendance for <strong>${escapeHtml(str(p.missedDays))} consecutive working days</strong> (${escapeHtml(str(p.startDate))} – ${escapeHtml(str(p.endDate))}).</p>
       <p>If you miss attendance for one more working day, your <strong>CRM login access will be temporarily blocked</strong> until it is approved by HR.</p>
       <p>Please log in to the CRM immediately and mark your attendance to avoid any disruption.</p>
       <p>If you have approved leave for these days or they are holidays/weekly offs, you can safely ignore this email.</p>`,
    actionUrl: (p) => str(p.loginUrl) || undefined,
    actionLabel: 'Login Now',
  },
  attendance_login_blocked: {
    subject: (p) => `Login blocked: ${str(p.missedDays)} consecutive days missed`,
    bodyText: (p) =>
      `Hello ${str(p.employeeName) || 'there'},\n\nYour CRM login access has been temporarily blocked because you have not marked your attendance for ${str(p.missedDays)} consecutive working days (${str(p.startDate)} – ${str(p.endDate)}).\n\nTo restore access, please contact HR. Your login will be reactivated once HR approves your attendance regularization.\n\nIf you have approved leave for these days or believe this is a mistake, please reach out to HR immediately.`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.employeeName) || 'there')},</p>
       <p>Your CRM login access has been temporarily blocked because you have not marked your attendance for <strong>${escapeHtml(str(p.missedDays))} consecutive working days</strong> (${escapeHtml(str(p.startDate))} – ${escapeHtml(str(p.endDate))}).</p>
       <p>To restore access, please contact HR. Your login will be reactivated once HR approves your attendance regularization.</p>
       <p>If you have approved leave for these days or believe this is a mistake, please reach out to HR immediately.</p>`,
  },
  weekly_late_attendance: {
    subject: (p) => `Weekly attendance alert: ${str(p.lateDays)} late day(s) this week`,
    bodyText: (p) => {
      const items = Array.isArray(p.lateDateItems) ? p.lateDateItems.map(String) : [];
      return `Hello ${str(p.employeeName) || 'there'},\n\nThis week's attendance summary (${str(p.weekLabel)}) shows you were late on ${str(p.lateDays)} working day(s):\n${items.join('\n')}\n\nPlease make sure you log in at or before the official start time. Consistent punctuality keeps the whole team on track.`;
    },
    bodyHtml: (p) => {
      const items = Array.isArray(p.lateDateItems) ? p.lateDateItems.map(String) : [];
      const list = items
        .map((i) => `<li style="margin: 4px 0;">${escapeHtml(i)}</li>`)
        .join('');
      return `<p>Hello ${escapeHtml(str(p.employeeName) || 'there')},</p>
       <p>This week's attendance summary (<strong>${escapeHtml(str(p.weekLabel))}</strong>) shows you were late on <strong>${escapeHtml(str(p.lateDays))} working day(s)</strong>:</p>
       <ul style="margin: 12px 0; padding-left: 20px;">${list}</ul>
       <p>Please make sure you log in at or before the official start time. Consistent punctuality keeps the whole team on track.</p>`;
    },
  },
  weekly_attendance_appreciation: {
    subject: () => 'Great job — punctual all week!',
    bodyText: (p) =>
      `Hello ${str(p.employeeName) || 'there'},\n\nFantastic work this week (${str(p.weekLabel)})! You logged in on time for every working day and maintained excellent attendance discipline.\n\nYour consistency sets a great example for the team. Keep it up!`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.employeeName) || 'there')},</p>
       <p>Fantastic work this week (<strong>${escapeHtml(str(p.weekLabel))}</strong>)! You logged in on time for every working day and maintained excellent attendance discipline.</p>
       <p>Your consistency sets a great example for the team. Keep it up!</p>`,
  },
  monthly_attendance_appreciation: {
    subject: () => 'Perfect attendance this month — outstanding work!',
    bodyText: (p) =>
      `Hello ${str(p.employeeName) || 'there'},\n\nOutstanding performance this month (${str(p.monthLabel)})! You maintained perfect attendance — present on every working day, zero late arrivals, and no leaves taken.\n\nYour discipline and consistency set a remarkable example for the entire team. This kind of dedication does not go unnoticed. Keep up the excellent work!`,
    bodyHtml: (p) =>
      `<p>Hello ${escapeHtml(str(p.employeeName) || 'there')},</p>
       <p>Outstanding performance this month (<strong>${escapeHtml(str(p.monthLabel))}</strong>)! You maintained <strong>perfect attendance</strong> — present on every working day, zero late arrivals, and no leaves taken.</p>
       <p>Your discipline and consistency set a remarkable example for the entire team. This kind of dedication does not go unnoticed. Keep up the excellent work!</p>`,
  },
  manual_message: {
    subject: (p) => str(p.subject) || 'Message from Dream Byte Solutions CRM',
    bodyText: (p) => str(p.message),
    bodyHtml: (p) => {
      // Convert plain text to safe HTML paragraphs; all content escaped.
      const paragraphs = str(p.message)
        .split(/\n{2,}/)
        .map((para) => `<p style="margin:0 0 12px;">${escapeHtml(para).replace(/\n/g, '<br>')}</p>`)
        .join('');
      return paragraphs || '<p></p>';
    },
  },
};

export const EMAIL_TEMPLATE_IDS = Object.keys(EMAIL_TEMPLATES);

export function isKnownTemplate(templateId: string): boolean {
  return templateId in EMAIL_TEMPLATES;
}

export async function renderEmailTemplate(
  templateId: string,
  params: Record<string, unknown>
): Promise<RenderedEmail | null> {
  const def = EMAIL_TEMPLATES[templateId];
  if (!def) return null;
  const branding = await getEmailBranding();
  const enriched = { ...params, companyName: params.companyName ?? branding.companyName };
  const subject = def.subject(enriched).slice(0, 300);
  const bodyText = def.bodyText(enriched);
  const bodyHtml = def.bodyHtml(enriched);
  const actionUrl = def.actionUrl?.(enriched);
  const html = layoutHtml({
    branding,
    title: subject,
    bodyHtml,
    actionUrl,
    actionLabel: def.actionLabel,
  });
  const text = `${bodyText}\n\n—\n${branding.companyName} CRM${branding.supportEmail ? ` | Support: ${branding.supportEmail}` : ''}`;
  return { subject, html, text };
}
