'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  UserPlus,
  Phone,
  Mail,
  Calendar,
  Building,
  DollarSign,
  Briefcase,
  CheckCircle,
  FileText,
  AlertCircle,
  Check,
  TrendingUp,
  Sparkles,
  Upload,
  Users,
  Sliders,
  RotateCcw,
  FileSpreadsheet,
  Layers,
  Download,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react';
import {
  LeadRecord,
  createLead,
  updateLead,
  logLeadActivity,
  createLeadTask,
  addLeadNote,
  convertLeadToDeal,
  bulkImportLeads,
  bulkUpdateLeadStage,
  bulkAssignLeads,
  fetchScoringConfig,
  updateScoringConfig,
  recalculateAllLeadScores,
  fetchEmployeesList,
  updateLeadFollowUp,
} from '@/lib/leadsApi';

// ==========================================
// 1. QUICK ADD LEAD MODAL
// ==========================================
interface QuickAddLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (lead: LeadRecord) => void;
}

export function QuickAddLeadModal({ isOpen, onClose, onSuccess }: QuickAddLeadModalProps) {
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState('Website');
  const [serviceInterest, setServiceInterest] = useState('CRM Implementation');
  const [priority, setPriority] = useState<'Urgent' | 'High' | 'Medium' | 'Low'>('High');
  const [status, setStatus] = useState<LeadRecord['status']>('New');
  const [budgetMin, setBudgetMin] = useState('1500000');
  const [budgetMax, setBudgetMax] = useState('2500000');
  const [location, setLocation] = useState('Bengaluru, India');
  const [requirements, setRequirements] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !companyName.trim()) {
      setError('Contact Person Name and Company Name are required.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const reqList = requirements
        .split('\n')
        .map((r) => r.trim())
        .filter((r) => r.length > 0);

      const res = await createLead({
        companyName: companyName.trim(),
        contactPerson: {
          name: name.trim(),
          designation: designation.trim() || undefined,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
        },
        contactName: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        designation: designation.trim() || undefined,
        budgetRupeesMin: Number(budgetMin || 0),
        budgetRupeesMax: Number(budgetMax || 0),
        source,
        serviceInterest,
        priority,
        status,
        location: location.trim() || undefined,
        requirements: reqList.length > 0 ? reqList : undefined,
        budget: {
          minPaise: Math.round(Number(budgetMin || 0) * 100),
          maxPaise: Math.round(Number(budgetMax || 0) * 100),
          currency: 'INR',
        },
      } as any);

      onSuccess(res.lead);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create lead.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">Quick Add Lead</h2>
              <p className="text-xs text-slate-500">Add an incoming prospect to CRM</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rahul Mehta"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Designation
              </label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Head of Operations"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Company Name *
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Nexora Tech Pvt. Ltd."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rahul.mehta@nexora.com"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="Website">Website</option>
                <option value="Google Ads">Google Ads</option>
                <option value="Referral">Referral</option>
                <option value="LinkedIn">LinkedIn</option>
                <option value="Email Campaign">Email Campaign</option>
                <option value="Event">Event</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Initial Stage
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Interested">Interested</option>
                <option value="Follow-up">Follow-up</option>
                <option value="Negotiation">Negotiation</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Budget Range (₹)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  value={budgetMin}
                  onChange={(e) => setBudgetMin(e.target.value)}
                  placeholder="Min (₹)"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
                <span className="text-xs text-slate-400">–</span>
                <input
                  type="number"
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(e.target.value)}
                  placeholder="Max (₹)"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Bengaluru, India"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Requirements (one per line)
            </label>
            <textarea
              rows={3}
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder="e.g. Implement a scalable CRM&#10;Automate lead assignment and follow-ups"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
            >
              {loading && <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              <span>Save Lead</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 2. LOG ACTIVITY MODAL
// ==========================================
interface LogActivityModalProps {
  isOpen: boolean;
  leadId: string;
  leadName: string;
  onClose: () => void;
  onSuccess: (updatedLead: LeadRecord) => void;
}

export function LogActivityModal({
  isOpen,
  leadId,
  leadName,
  onClose,
  onSuccess,
}: LogActivityModalProps) {
  const [type, setType] = useState('Call completed');
  const [outcome, setOutcome] = useState('Connected');
  const [summary, setSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim() && !notes.trim()) {
      setError('Please provide a summary or notes for this activity.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await logLeadActivity(leadId, {
        activityType: type,
        type,
        outcome,
        summary: summary.trim() || type,
        detailedNotes: notes.trim() || summary.trim(),
        notes: notes.trim() || summary.trim(),
      });
      if (res?.lead) {
        onSuccess(res.lead);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to log activity.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-100">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">Log Activity</h2>
              <p className="text-xs text-slate-500">Record interaction with {leadName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Activity Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="Call completed">Call completed</option>
                <option value="Email sent">Email sent</option>
                <option value="Demo scheduled">Demo scheduled</option>
                <option value="Meeting held">Meeting held</option>
                <option value="WhatsApp message">WhatsApp message</option>
                <option value="Note added">Note added</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Outcome</label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="Connected">Connected</option>
                <option value="Left Message">Left Message</option>
                <option value="No Answer">No Answer</option>
                <option value="Follow-up Required">Follow-up Required</option>
                <option value="Interested">Interested</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Summary *
            </label>
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. Discussed pricing and next steps"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Detailed Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Details about client alignment, timeline, or concerns..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg shadow-sm flex items-center gap-1.5"
            >
              {loading && <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              <span>Log Activity</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 3. CREATE TASK MODAL
// ==========================================
interface CreateTaskModalProps {
  isOpen: boolean;
  leadId: string;
  leadName: string;
  onClose: () => void;
  onSuccess: (updatedLead: LeadRecord) => void;
}

export function CreateTaskModal({
  isOpen,
  leadId,
  leadName,
  onClose,
  onSuccess,
}: CreateTaskModalProps) {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<'Open' | 'In Progress'>('Open');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await createLeadTask(leadId, {
        title: title.trim(),
        dueDate,
        status,
      });
      onSuccess(res.lead);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create task.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">Create Task</h2>
              <p className="text-xs text-slate-500">Action item for {leadName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Task Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Share commercial proposal"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm flex items-center gap-1.5"
            >
              {loading && <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              <span>Save Task</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 4. ADD NOTE MODAL
// ==========================================
interface AddNoteModalProps {
  isOpen: boolean;
  leadId: string;
  leadName: string;
  onClose: () => void;
  onSuccess: (updatedLead: LeadRecord) => void;
}

export function AddNoteModal({ isOpen, leadId, leadName, onClose, onSuccess }: AddNoteModalProps) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setError('Note content cannot be empty.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await addLeadNote(leadId, text.trim());
      onSuccess(res.lead);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to add note.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">Add Note</h2>
              <p className="text-xs text-slate-500">Internal remark for {leadName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Note Content *</label>
            <textarea
              rows={4}
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. Good discussion with Rahul. They are aligned on the requirements and budget..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm flex items-center gap-1.5"
            >
              {loading && <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              <span>Save Note</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 4B. SCHEDULE / EDIT FOLLOW-UP MODAL
// ==========================================
interface ScheduleFollowUpModalProps {
  isOpen: boolean;
  leadId: string;
  leadName: string;
  currentDate?: string | null;
  currentNote?: string;
  onClose: () => void;
  onSuccess: (updatedLead: LeadRecord) => void;
}

export function ScheduleFollowUpModal({
  isOpen,
  leadId,
  leadName,
  currentDate,
  currentNote,
  onClose,
  onSuccess,
}: ScheduleFollowUpModalProps) {
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('16:00');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (currentDate) {
        const d = new Date(currentDate);
        if (!isNaN(d.getTime())) {
          setScheduledDate(d.toISOString().slice(0, 10));
          const hours = String(d.getHours()).padStart(2, '0');
          const mins = String(d.getMinutes()).padStart(2, '0');
          setScheduledTime(`${hours}:${mins}`);
        } else {
          setScheduledDate(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
          setScheduledTime('16:00');
        }
      } else {
        setScheduledDate(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
        setScheduledTime('16:00');
      }
      setNote(currentNote || 'Follow-up discussion & commercial review');
      setError(null);
    }
  }, [isOpen, currentDate, currentNote]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduledDate) {
      setError('Please select a date for the follow-up.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const combinedDateTime = new Date(`${scheduledDate}T${scheduledTime || '12:00'}:00`);
      const res = await updateLeadFollowUp(leadId, {
        scheduledAt: combinedDateTime.toISOString(),
        note: note.trim() || 'Follow-up discussion',
        isCompleted: false,
      });

      if (res?.lead) {
        onSuccess(res.lead);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to schedule follow-up.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">Schedule Follow-up</h2>
              <p className="text-xs text-slate-500">Plan next interaction with {leadName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time</label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Follow-up Agenda / Note
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Finalize proposal & discuss commercial terms"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl flex items-center gap-1.5 shadow-xs"
            >
              {loading ? 'Saving...' : 'Save Follow-up'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 5. CONVERT TO DEAL MODAL
// ==========================================
interface ConvertToDealModalProps {
  isOpen: boolean;
  lead: LeadRecord;
  onClose: () => void;
  onSuccess: (updatedLead: LeadRecord) => void;
}

export function ConvertToDealModal({
  isOpen,
  lead,
  onClose,
  onSuccess,
}: ConvertToDealModalProps) {
  const [dealTitle, setDealTitle] = useState(`${lead.companyName} — Commercial Deal`);
  const [dealValueRupees, setDealValueRupees] = useState(
    lead.pipeline?.expectedValuePaise
      ? String(Math.round(lead.pipeline.expectedValuePaise / 100))
      : '1800000'
  );
  const [closingDate, setClosingDate] = useState(
    lead.pipeline?.expectedCloseDate || '2025-02-28'
  );
  const [pipelineStage, setPipelineStage] = useState('Negotiation');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealTitle.trim()) {
      setError('Deal Title is required.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const valPaise = Math.round(Number(dealValueRupees || 0) * 100);
      const res = await convertLeadToDeal(lead._id, {
        dealTitle: dealTitle.trim(),
        dealValuePaise: valPaise,
        closingDate,
        pipelineStage,
      });

      onSuccess(res.lead);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to convert lead to deal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-blue-50 to-indigo-50/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">Convert to Deal</h2>
              <p className="text-xs text-slate-500">Create commercial pipeline deal</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deal Title *</label>
            <input
              type="text"
              required
              value={dealTitle}
              onChange={(e) => setDealTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deal Value (₹) *
              </label>
              <input
                type="number"
                required
                value={dealValueRupees}
                onChange={(e) => setDealValueRupees(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Closing Date</label>
              <input
                type="date"
                required
                value={closingDate}
                onChange={(e) => setClosingDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pipeline Stage</label>
            <select
              value={pipelineStage}
              onChange={(e) => setPipelineStage(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              <option value="Proposal Shared">Proposal Shared</option>
              <option value="Negotiation">Negotiation</option>
              <option value="Contract Sent">Contract Sent</option>
              <option value="Closed Won">Closed Won</option>
            </select>
          </div>

          <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-800 space-y-1">
            <p className="font-semibold flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-blue-600" />
              Automatic Conversion Actions:
            </p>
            <ul className="list-disc pl-5 space-y-0.5 text-blue-700">
              <li>Lead stage will be updated to <strong>Won</strong></li>
              <li>Deal record created in MongoDB Atlas</li>
              <li>Scoring recalculated & audit trail logged</li>
            </ul>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm flex items-center gap-1.5"
            >
              {loading && <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              <span>Convert to Deal</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 6. EDIT LEAD MODAL
// ==========================================
interface EditLeadModalProps {
  isOpen: boolean;
  lead: LeadRecord;
  onClose: () => void;
  onSuccess: (updatedLead: LeadRecord) => void;
}

export function EditLeadModal({ isOpen, lead, onClose, onSuccess }: EditLeadModalProps) {
  const [name, setName] = useState(lead.contactPerson?.name || '');
  const [designation, setDesignation] = useState(lead.contactPerson?.designation || '');
  const [companyName, setCompanyName] = useState(lead.companyName || '');
  const [email, setEmail] = useState(lead.contactPerson?.email || '');
  const [phone, setPhone] = useState(lead.contactPerson?.phone || '');
  const [website, setWebsite] = useState(lead.website || '');
  const [location, setLocation] = useState(lead.location || '');
  const [source, setSource] = useState(lead.source || 'Website');
  const [budgetMin, setBudgetMin] = useState(
    lead.budget?.minPaise ? String(lead.budget.minPaise / 100) : ''
  );
  const [budgetMax, setBudgetMax] = useState(
    lead.budget?.maxPaise ? String(lead.budget.maxPaise / 100) : ''
  );
  const [teamSize, setTeamSize] = useState(lead.teamSize || '101 – 250');
  const [serviceInterest, setServiceInterest] = useState(
    lead.serviceInterest || 'CRM Implementation'
  );
  const [status, setStatus] = useState(lead.status || 'New');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(lead.contactPerson?.name || '');
      setDesignation(lead.contactPerson?.designation || '');
      setCompanyName(lead.companyName || '');
      setEmail(lead.contactPerson?.email || '');
      setPhone(lead.contactPerson?.phone || '');
      setWebsite(lead.website || '');
      setLocation(lead.location || '');
      setSource(lead.source || 'Website');
      setBudgetMin(lead.budget?.minPaise ? String(lead.budget.minPaise / 100) : '');
      setBudgetMax(lead.budget?.maxPaise ? String(lead.budget.maxPaise / 100) : '');
      setTeamSize(lead.teamSize || '101 – 250');
      setServiceInterest(lead.serviceInterest || 'CRM Implementation');
      setStatus(lead.status || 'New');
      setError(null);
    }
  }, [isOpen, lead]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !companyName.trim()) {
      setError('Contact Person Name and Company Name are required.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const parsedBudgetMin = budgetMin ? Number(budgetMin) : 0;
      const parsedBudgetMax = budgetMax ? Number(budgetMax) : 0;

      const res = await updateLead(lead._id, {
        companyName: companyName.trim(),
        contactPerson: {
          ...lead.contactPerson,
          name: name.trim(),
          designation: designation.trim() || undefined,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
        },
        website: website.trim() || undefined,
        location: location.trim() || undefined,
        source,
        serviceInterest,
        teamSize,
        budgetRupeesMin: parsedBudgetMin,
        budgetRupeesMax: parsedBudgetMax,
        budget: {
          minPaise: Math.round(parsedBudgetMin * 100),
          maxPaise: Math.round(parsedBudgetMax * 100),
          currency: 'INR',
        },
        status,
      } as any);

      onSuccess(res.lead);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update lead information.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">Edit Lead Information</h2>
              <p className="text-xs text-slate-500">Update complete lead profile and details</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-130px)]">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Contact Person & Designation */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahul Mehta"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Designation
                </label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="e.g. Head of Operations"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Company & Website */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Trivilabs"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Website
                </label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="e.g. www.trivilabs.com"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Phone & Email */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +91 9026394109"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. shivam@trivilabs.com"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Location & Source */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. New Delhi, India"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="Website">Website</option>
                  <option value="Referral">Referral</option>
                  <option value="Google Ads">Google Ads</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="Email Campaign">Email Campaign</option>
                  <option value="Event">Event</option>
                  <option value="Direct">Direct</option>
                </select>
              </div>
            </div>

            {/* Budget Range & Team Size */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Budget Range (₹)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    value={budgetMin}
                    onChange={(e) => setBudgetMin(e.target.value)}
                    placeholder="Min (₹)"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-xs text-slate-400">–</span>
                  <input
                    type="number"
                    value={budgetMax}
                    onChange={(e) => setBudgetMax(e.target.value)}
                    placeholder="Max (₹)"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Team Size
                </label>
                <select
                  value={teamSize}
                  onChange={(e) => setTeamSize(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="1 – 10">1 – 10</option>
                  <option value="11 – 50">11 – 50</option>
                  <option value="51 – 100">51 – 100</option>
                  <option value="101 – 250">101 – 250</option>
                  <option value="251 – 500">251 – 500</option>
                  <option value="500+">500+</option>
                </select>
              </div>
            </div>

            {/* Interested Product & Stage */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Interested Product / Service
                </label>
                <select
                  value={serviceInterest}
                  onChange={(e) => setServiceInterest(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="CRM Implementation">CRM Implementation</option>
                  <option value="Custom Software Development">Custom Software Development</option>
                  <option value="Cloud Architecture & DevOps">Cloud Architecture & DevOps</option>
                  <option value="AI / ML Integration">AI / ML Integration</option>
                  <option value="Mobile App Development">Mobile App Development</option>
                  <option value="Enterprise Security Audit">Enterprise Security Audit</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Stage</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Interested">Interested</option>
                  <option value="Follow-up">Follow-up</option>
                  <option value="Negotiation">Negotiation</option>
                  <option value="Won">Won</option>
                  <option value="Lost">Lost</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 7. MANAGE COLUMNS MODAL
// ==========================================
interface ManageColumnsModalProps {
  isOpen: boolean;
  onClose: () => void;
  visibleColumns: Record<string, boolean>;
  onToggleColumn: (key: string) => void;
  onReset: () => void;
}

export function ManageColumnsModal({
  isOpen,
  onClose,
  visibleColumns,
  onToggleColumn,
  onReset,
}: ManageColumnsModalProps) {
  if (!isOpen) return null;

  const columnLabels: Record<string, string> = {
    leadName: 'Lead Name & Title',
    leadScore: 'Lead Score',
    leadStage: 'Lead Stage',
    quality: 'Quality (Classification)',
    owner: 'Owner',
    source: 'Source',
    nextFollowUp: 'Next Follow-up',
    modifiedOn: 'Modified On',
    phone: 'Phone',
    company: 'Company',
    actions: 'Actions',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-navy-900">Manage Columns</h2>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5 max-h-[60vh] overflow-y-auto">
          {Object.entries(columnLabels).map(([colKey, label]) => {
            const isChecked = visibleColumns[colKey] !== false;
            return (
              <label
                key={colKey}
                className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 cursor-pointer text-xs font-medium text-slate-700 select-none"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleColumn(colKey)}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
              </label>
            );
          })}
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 bg-slate-50/50">
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            Reset Default
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 7. IMPORT LEADS MODAL
// ==========================================
interface ImportLeadsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function ImportLeadsModal({ isOpen, onClose, onSuccess }: ImportLeadsModalProps) {
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const parseCsv = (text: string) => {
    const lines = text.trim().split('\n').filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, '').toLowerCase());
    const rows: any[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
      if (cols.length === 0 || !cols[0]) continue;

      const obj: any = {};
      headers.forEach((h, idx) => {
        const val = cols[idx] || '';
        if (h.includes('company')) obj.companyName = val;
        else if (h.includes('name') || h.includes('contact')) obj.contactName = val;
        else if (h.includes('email')) obj.email = val;
        else if (h.includes('phone')) obj.phone = val;
        else if (h.includes('designation') || h.includes('title')) obj.designation = val;
        else if (h.includes('source')) obj.source = val;
        else if (h.includes('priority')) obj.priority = val;
        else if (h.includes('stage') || h.includes('status')) obj.status = val;
        else if (h.includes('location')) obj.location = val;
        else if (h.includes('service') || h.includes('interest')) obj.serviceInterest = val;
      });

      if (obj.companyName || obj.contactName) {
        rows.push(obj);
      }
    }
    return rows;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setCsvText(content);
      const rows = parseCsv(content);
      setParsedRows(rows);
      if (rows.length === 0) {
        setError('No valid rows found in CSV. Please verify column headers.');
      }
    };
    reader.readAsText(file);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setCsvText(val);
    const rows = parseCsv(val);
    setParsedRows(rows);
    if (rows.length > 0) setError(null);
  };

  const handleDownloadSample = () => {
    const sample = `Company Name,Contact Person,Email,Phone,Designation,Source,Priority,Status,Location\nAcme Corp,Rajesh Kumar,rajesh@acme.com,+91 98765 43210,Operations Head,Website,High,New,"Bengaluru, India"\nInnoTech Labs,Sneha Roy,sneha@innotech.io,+91 98111 22334,Founder,Referral,Urgent,Follow-up,"Mumbai, India"`;
    const blob = new Blob([sample], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample_leads_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async () => {
    if (parsedRows.length === 0) {
      setError('Please upload or paste at least one valid lead row.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await bulkImportLeads(parsedRows);
      setSuccessMsg(`Successfully imported ${res.importedCount} leads.`);
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err?.message || 'Failed to import leads.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-navy-900">Import Leads from CSV</h3>
              <p className="text-[11px] text-slate-500">Upload a spreadsheet or paste CSV rows to batch-create leads</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Upload Dropzone */}
          <div className="border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-xl p-5 text-center transition-colors">
            <input
              type="file"
              id="csv-file-input"
              accept=".csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <label htmlFor="csv-file-input" className="cursor-pointer flex flex-col items-center">
              <FileSpreadsheet className="w-8 h-8 text-blue-500 mb-2" />
              <span className="text-xs font-bold text-navy-900">
                {fileName ? fileName : 'Choose CSV file or drag and drop here'}
              </span>
              <span className="text-[11px] text-slate-400 mt-0.5">Supports CSV with headers</span>
            </label>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Or paste CSV raw text below:</span>
            <button
              type="button"
              onClick={handleDownloadSample}
              className="text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download sample template</span>
            </button>
          </div>

          <textarea
            value={csvText}
            onChange={handleTextChange}
            placeholder={`Company Name,Contact Person,Email,Phone,Designation\nAcme Corp,John Doe,john@acme.com,+91 9988776655,Director`}
            rows={4}
            className="w-full text-xs font-mono p-3 border border-slate-200 rounded-xl focus:ring-1 focus:ring-blue-500 focus:outline-none"
          />

          {parsedRows.length > 0 && (
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between text-xs font-bold text-navy-900 mb-2">
                <span>Preview ({parsedRows.length} valid leads ready to import)</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto text-[11px] text-slate-600">
                {parsedRows.slice(0, 5).map((r, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-slate-100">
                    <span className="font-semibold text-navy-900 truncate max-w-[140px]">{r.companyName || '—'}</span>
                    <span className="text-slate-500 truncate max-w-[120px]">{r.contactName || '—'}</span>
                    <span className="text-slate-400 truncate max-w-[100px]">{r.email || r.phone || '—'}</span>
                  </div>
                ))}
                {parsedRows.length > 5 && (
                  <p className="text-[10px] text-center text-slate-400 pt-1">
                    + {parsedRows.length - 5} more records
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-3 border-t border-slate-100 bg-slate-50/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading || parsedRows.length === 0}
            onClick={handleSubmit}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
          >
            {loading ? 'Importing...' : `Import ${parsedRows.length > 0 ? `${parsedRows.length} Leads` : 'Leads'}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 8. BULK UPDATE STAGE MODAL
// ==========================================
interface BulkUpdateStageModalProps {
  isOpen: boolean;
  selectedLeadIds: string[];
  onClose: () => void;
  onSuccess: () => void;
}

export function BulkUpdateStageModal({
  isOpen,
  selectedLeadIds,
  onClose,
  onSuccess,
}: BulkUpdateStageModalProps) {
  const [stage, setStage] = useState('Contacted');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const stages = ['New', 'Contacted', 'Interested', 'Follow-up', 'Negotiation', 'Won', 'Lost'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedLeadIds.length === 0) {
      setError('Please select at least one lead from the table first.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await bulkUpdateLeadStage(selectedLeadIds, stage);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update stages.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-navy-900">Bulk Update Stage</h3>
              <p className="text-[11px] text-slate-500">
                {selectedLeadIds.length} lead{selectedLeadIds.length === 1 ? '' : 's'} selected
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              Select New Stage
            </label>
            <div className="grid grid-cols-2 gap-2">
              {stages.map((stg) => (
                <button
                  key={stg}
                  type="button"
                  onClick={() => setStage(stg)}
                  className={`px-3 py-2 text-xs font-semibold rounded-xl border text-left transition-all ${
                    stage === stg
                      ? 'bg-blue-50 border-blue-600 text-blue-700 shadow-2xs font-bold'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {stg}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || selectedLeadIds.length === 0}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs"
            >
              {loading ? 'Updating...' : `Update ${selectedLeadIds.length} Leads`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 9. BULK REASSIGN MODAL
// ==========================================
interface BulkReassignModalProps {
  isOpen: boolean;
  selectedLeadIds: string[];
  onClose: () => void;
  onSuccess: () => void;
}

export function BulkReassignModal({
  isOpen,
  selectedLeadIds,
  onClose,
  onSuccess,
}: BulkReassignModalProps) {
  const [employees, setEmployees] = useState<Array<{ _id: string; fullName: string; designation?: string }>>([]);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchEmployeesList().then((list) => {
        setEmployees(list);
        if (list.length > 0) setSelectedEmpId(list[0]._id);
      });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedLeadIds.length === 0) {
      setError('Please select at least one lead from the table first.');
      return;
    }
    if (!selectedEmpId) {
      setError('Please select an employee to reassign to.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await bulkAssignLeads(selectedLeadIds, selectedEmpId);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to reassign leads.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-navy-900">Bulk Reassign Leads</h3>
              <p className="text-[11px] text-slate-500">
                {selectedLeadIds.length} lead{selectedLeadIds.length === 1 ? '' : 's'} selected
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              Select New Owner
            </label>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-white text-navy-900 font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none"
            >
              {employees.length === 0 && <option value="">No active employees found</option>}
              {employees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.fullName} {emp.designation ? `(${emp.designation})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || selectedLeadIds.length === 0 || !selectedEmpId}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs"
            >
              {loading ? 'Reassigning...' : `Reassign ${selectedLeadIds.length} Leads`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 10. LEAD SCORING CONFIG MODAL
// ==========================================
interface LeadScoringConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function LeadScoringConfigModal({
  isOpen,
  onClose,
  onSuccess,
}: LeadScoringConfigModalProps) {
  const [meetingPoints, setMeetingPoints] = useState(15);
  const [callPoints, setCallPoints] = useState(10);
  const [emailPoints, setEmailPoints] = useState(5);
  const [notePoints, setNotePoints] = useState(5);
  const [statusPoints, setStatusPoints] = useState(5);
  const [windowDays, setWindowDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchScoringConfig()
        .then((res) => {
          const cfg = res.config || res;
          if (cfg.activityPoints) {
            setMeetingPoints(cfg.activityPoints.meetingCompleted ?? 15);
            setCallPoints(cfg.activityPoints.callCompleted ?? 10);
            setEmailPoints(cfg.activityPoints.emailSent ?? 5);
            setNotePoints(cfg.activityPoints.noteAdded ?? 5);
            setStatusPoints(cfg.activityPoints.statusChange ?? 5);
          }
          if (cfg.engagementWindowDays) {
            setWindowDays(cfg.engagementWindowDays);
          }
        })
        .catch((err) => console.error('Failed to load scoring config:', err));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      await updateScoringConfig({
        activityPoints: {
          meetingCompleted: Number(meetingPoints),
          callCompleted: Number(callPoints),
          emailSent: Number(emailPoints),
          noteAdded: Number(notePoints),
          statusChange: Number(statusPoints),
        },
        engagementWindowDays: Number(windowDays),
      });
      setSuccessMsg('Scoring rules saved successfully.');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1000);
    } catch (err: any) {
      setError(err?.message || 'Failed to save scoring rules.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecalculateNow = async () => {
    try {
      setRecalculating(true);
      setError(null);
      const res = await recalculateAllLeadScores();
      setSuccessMsg(`Recalculated scores for ${res.recalculatedCount} leads.`);
      setTimeout(() => {
        onSuccess();
      }, 1000);
    } catch (err: any) {
      setError(err?.message || 'Failed to recalculate scores.');
    } finally {
      setRecalculating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-navy-900">Lead Scoring Rules</h3>
              <p className="text-[11px] text-slate-500">Configure LeadSquared scoring weights & activity points</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <div>
            <h4 className="text-xs font-bold text-navy-900 mb-2.5">Activity Score Points</h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 font-medium mb-1">Demo / Meeting (+ pts)</label>
                <input
                  type="number"
                  value={meetingPoints}
                  onChange={(e) => setMeetingPoints(Number(e.target.value))}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Call Completed (+ pts)</label>
                <input
                  type="number"
                  value={callPoints}
                  onChange={(e) => setCallPoints(Number(e.target.value))}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Email Sent (+ pts)</label>
                <input
                  type="number"
                  value={emailPoints}
                  onChange={(e) => setEmailPoints(Number(e.target.value))}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Note Added (+ pts)</label>
                <input
                  type="number"
                  value={notePoints}
                  onChange={(e) => setNotePoints(Number(e.target.value))}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <h4 className="text-xs font-bold text-navy-900 mb-2">Engagement Decay Window</h4>
            <div className="flex items-center gap-3">
              <input
                type="number"
                value={windowDays}
                onChange={(e) => setWindowDays(Number(e.target.value))}
                className="w-24 p-2 border border-slate-200 rounded-lg text-xs"
              />
              <span className="text-xs text-slate-500">days for recency decay calculation</span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              disabled={recalculating}
              onClick={handleRecalculateNow}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1.5"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin' : ''}`} />
              <span>{recalculating ? 'Recalculating...' : 'Recalculate All Scores Now'}</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs"
            >
              {loading ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 11. ADVANCED FILTER MODAL
// ==========================================
interface AdvancedFilterModalProps {
  isOpen: boolean;
  filters: {
    stageChip: string;
    quality: string;
    source: string;
  };
  onClose: () => void;
  onApply: (newFilters: { stageChip: string; quality: string; source: string }) => void;
  onReset: () => void;
}

export function AdvancedFilterModal({
  isOpen,
  filters,
  onClose,
  onApply,
  onReset,
}: AdvancedFilterModalProps) {
  const [selectedStage, setSelectedStage] = useState(filters.stageChip || 'all');
  const [selectedQuality, setSelectedQuality] = useState(filters.quality || 'All');
  const [selectedSource, setSelectedSource] = useState(filters.source || 'All');

  useEffect(() => {
    if (isOpen) {
      setSelectedStage(filters.stageChip || 'all');
      setSelectedQuality(filters.quality || 'All');
      setSelectedSource(filters.source || 'All');
    }
  }, [isOpen, filters]);

  if (!isOpen) return null;

  const stageOptions = [
    { id: 'all', label: 'All Stages' },
    { id: 'new', label: 'New' },
    { id: 'follow-up', label: 'Follow-up' },
    { id: 'negotiation', label: 'Negotiation' },
    { id: 'won', label: 'Won' },
    { id: 'lost', label: 'Lost' },
    { id: 'overdue', label: 'Overdue' },
  ];

  const qualityOptions = ['All', 'Hot', 'High', 'Medium', 'Low'];
  const sourceOptions = ['All', 'Website', 'Google Ads', 'Referral', 'LinkedIn', 'Email Campaign', 'Import'];

  const handleApply = () => {
    onApply({
      stageChip: selectedStage,
      quality: selectedQuality,
      source: selectedSource,
    });
    onClose();
  };

  const handleClear = () => {
    setSelectedStage('all');
    setSelectedQuality('All');
    setSelectedSource('All');
    onReset();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-navy-900">Advanced Lead Filters</h3>
              <p className="text-[11px] text-slate-500">Filter pipeline by stage, quality level, and lead source</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Controls */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* Stage filter */}
          <div>
            <label className="block text-xs font-bold text-navy-900 mb-2">Lead Stage</label>
            <div className="flex flex-wrap gap-1.5">
              {stageOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedStage(opt.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all ${
                    selectedStage === opt.id
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quality level */}
          <div>
            <label className="block text-xs font-bold text-navy-900 mb-2">Lead Quality</label>
            <div className="flex flex-wrap gap-1.5">
              {qualityOptions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setSelectedQuality(q)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all ${
                    selectedQuality === q
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {q === 'All' ? 'All Quality Levels' : q}
                </button>
              ))}
            </div>
          </div>

          {/* Source */}
          <div>
            <label className="block text-xs font-bold text-navy-900 mb-2">Lead Source</label>
            <div className="flex flex-wrap gap-1.5">
              {sourceOptions.map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSelectedSource(src)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all ${
                    selectedSource === src
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {src === 'All' ? 'All Sources' : src}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-100 bg-slate-50/50">
          <button
            type="button"
            onClick={handleClear}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear Filters</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
