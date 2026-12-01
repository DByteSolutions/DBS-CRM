'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  DollarSign,
  Calendar,
  User,
  Building,
  Tag,
  Percent,
  FileText,
  Clock,
  Sparkles,
} from 'lucide-react';
import {
  createDeal,
  changeDealStage,
  markDealWon,
  markDealLost,
  addDealNote,
  addDealTask,
  DealRecord,
} from '@/lib/dealsApi';
import { fetchAssignees, AssigneeOption } from '@/lib/dataCollectionApi';

const DEFAULT_STAGES = [
  'Qualification',
  'Discovery',
  'Proposal Sent',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
] as const;

const STAGE_DEFAULT_PROBABILITIES: Record<string, number> = {
  Qualification: 20,
  Discovery: 40,
  'Proposal Sent': 60,
  Negotiation: 80,
  'Closed Won': 100,
  'Closed Lost': 0,
};

const SERVICE_TYPES = [
  'Web Development',
  'Mobile Applications',
  'CRM/SaaS',
  'IT Consulting',
  'Digital Marketing',
  'Others',
];

interface CreateOpportunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialStage?: string;
}

export function CreateOpportunityModal({
  isOpen,
  onClose,
  onSuccess,
  initialStage = 'Qualification',
}: CreateOpportunityModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assignees, setAssignees] = useState<AssigneeOption[]>([]);

  const [title, setTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [serviceType, setServiceType] = useState('Web Development');
  const [stage, setStage] = useState(initialStage);
  const [dealValueRupees, setDealValueRupees] = useState<number | ''>(500000);
  const [probability, setProbability] = useState<number>(STAGE_DEFAULT_PROBABILITIES[initialStage] || 20);
  const [expectedCloseDate, setExpectedCloseDate] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [priority, setPriority] = useState<'Urgent' | 'High' | 'Medium' | 'Low'>('Medium');
  const [source, setSource] = useState('Website');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchAssignees()
        .then((res) => {
          setAssignees(res.assignees || []);
          if (res.assignees && res.assignees.length > 0 && !ownerId) {
            setOwnerId(res.assignees[0]._id);
            setOwnerName(res.assignees[0].fullName);
          }
        })
        .catch(() => {});
      
      const defaultDate = new Date();
      defaultDate.setDate(defaultDate.getDate() + 30);
      setExpectedCloseDate(defaultDate.toISOString().split('T')[0]);
    }
  }, [isOpen]);

  const handleStageChange = (newStage: string) => {
    setStage(newStage);
    if (STAGE_DEFAULT_PROBABILITIES[newStage] !== undefined) {
      setProbability(STAGE_DEFAULT_PROBABILITIES[newStage]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Opportunity name is required');
      return;
    }
    if (!companyName.trim()) {
      setError('Company / Associated Client name is required');
      return;
    }
    if (dealValueRupees === '' || dealValueRupees < 0) {
      setError('Valid opportunity value in INR is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await createDeal({
        title: title.trim(),
        companyName: companyName.trim(),
        contactPerson: {
          name: contactName.trim(),
          email: contactEmail.trim(),
          phone: contactPhone.trim(),
        },
        serviceType,
        stage,
        dealValueRupees: Number(dealValueRupees),
        probability,
        expectedCloseDate,
        ownerId: ownerId || undefined,
        ownerName: ownerName || undefined,
        priority,
        source,
        description: description.trim(),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create opportunity');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 flex items-center justify-center font-bold">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Create New Opportunity</h2>
              <p className="text-xs text-slate-500">Track and manage a new deal in your pipeline</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-red-700 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Opportunity Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Opportunity Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Nexora CRM Implementation"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
            />
          </div>

          {/* Company & Contact */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Company / Client <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Building className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Nexora Tech Pvt. Ltd."
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Primary Contact Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="e.g. Rahul Mehta"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>
            </div>
          </div>

          {/* Contact Email & Phone */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Contact Email
              </label>
              <input
                type="email"
                placeholder="contact@company.com"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Contact Phone
              </label>
              <input
                type="tel"
                placeholder="+91 98765 43210"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              />
            </div>
          </div>

          {/* Service Type & Stage */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Service Type
              </label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              >
                {SERVICE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pipeline Stage
              </label>
              <select
                value={stage}
                onChange={(e) => handleStageChange(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              >
                {DEFAULT_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Deal Value & Probability */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Deal Value (INR ₹) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2 text-sm font-semibold text-slate-500">
                  ₹
                </span>
                <input
                  type="number"
                  required
                  min="0"
                  step="1000"
                  value={dealValueRupees}
                  onChange={(e) => setDealValueRupees(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full pl-8 pr-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Win Probability (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={probability}
                  onChange={(e) => setProbability(Number(e.target.value))}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
                <Percent className="w-4 h-4 absolute right-3 top-2.5 text-slate-400" />
              </div>
            </div>
          </div>

          {/* Expected Close Date & Opportunity Owner */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Expected Close Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="date"
                  value={expectedCloseDate}
                  onChange={(e) => setExpectedCloseDate(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Opportunity Owner
              </label>
              <select
                value={ownerId}
                onChange={(e) => {
                  const selId = e.target.value;
                  setOwnerId(selId);
                  const found = assignees.find((a) => a._id === selId);
                  if (found) setOwnerName(found.fullName);
                }}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              >
                {assignees.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.fullName} ({a.department || 'Sales'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Priority & Source */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              >
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lead Source</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              >
                <option value="Website">Website</option>
                <option value="LinkedIn">LinkedIn</option>
                <option value="Referral">Referral</option>
                <option value="Campaign">Campaign</option>
                <option value="Meta Ads">Meta Ads</option>
                <option value="Direct Outbound">Direct Outbound</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Description & Requirements
            </label>
            <textarea
              rows={3}
              placeholder="Key project scope, client requirements, milestones..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition resize-none"
            />
          </div>

          {/* Buttons */}
          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm hover:shadow transition disabled:opacity-50 flex items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Opportunity'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// CHANGE STAGE MODAL
// ==========================================
interface ChangeStageModalProps {
  deal: DealRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function ChangeStageModal({ deal, isOpen, onClose, onSuccess }: ChangeStageModalProps) {
  const [targetStage, setTargetStage] = useState('');
  const [probability, setProbability] = useState<number>(50);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (deal) {
      setTargetStage(deal.stage);
      setProbability(deal.probability);
      setNotes('');
    }
  }, [deal]);

  const handleStageSelect = (stageName: string) => {
    setTargetStage(stageName);
    if (STAGE_DEFAULT_PROBABILITIES[stageName] !== undefined) {
      setProbability(STAGE_DEFAULT_PROBABILITIES[stageName]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal) return;
    try {
      setLoading(true);
      setError(null);
      await changeDealStage(deal._id, {
        stage: targetStage,
        probability,
        notes: notes.trim(),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update stage');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !deal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-slate-900">Change Pipeline Stage</h2>
            <p className="text-xs text-slate-500 truncate max-w-xs">{deal.title}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Target Stage</label>
            <select
              value={targetStage}
              onChange={(e) => handleStageSelect(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition font-medium"
            >
              {DEFAULT_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Win Probability (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={probability}
              onChange={(e) => setProbability(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Transition Notes (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Sent revised technical proposal v2"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition disabled:opacity-50 flex items-center gap-2"
            >
              {loading ? 'Updating...' : 'Update Stage'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// MARK WON MODAL
// ==========================================
interface MarkWonModalProps {
  deal: DealRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function MarkWonModal({ deal, isOpen, onClose, onSuccess }: MarkWonModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !deal) return null;

  const handleConfirm = async () => {
    try {
      setLoading(true);
      setError(null);
      await markDealWon(deal._id);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to mark deal as won');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden text-center p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
          <Sparkles className="w-7 h-7" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">Mark Opportunity as Won!</h3>
          <p className="text-xs text-slate-500 mt-1">
            Congratulations! Marking <span className="font-semibold text-slate-800">{deal.title}</span> as Won will set its probability to 100% and move it to Closed Won.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-100 text-left space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Deal Value:</span>
            <span className="font-bold text-emerald-700">₹ {deal.dealValueRupees.toLocaleString('en-IN')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Client:</span>
            <span className="font-medium text-slate-800">{deal.companyName}</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm transition disabled:opacity-50"
          >
            {loading ? 'Confirming...' : 'Yes, Mark Won'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MARK LOST MODAL
// ==========================================
interface MarkLostModalProps {
  deal: DealRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function MarkLostModal({ deal, isOpen, onClose, onSuccess }: MarkLostModalProps) {
  const [lostReason, setLostReason] = useState('Competitor price was lower');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !deal) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lostReason.trim()) {
      setError('Please provide a reason for losing this opportunity');
      return;
    }
    try {
      setLoading(true);
      setError(null);
      await markDealLost(deal._id, {
        lostReason: lostReason.trim(),
        notes: notes.trim(),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to mark deal as lost');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">Mark Opportunity as Lost</h3>
            <p className="text-xs text-slate-500 truncate max-w-xs">{deal.title}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Reason for Loss <span className="text-red-500">*</span>
            </label>
            <select
              value={lostReason}
              onChange={(e) => setLostReason(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 transition font-medium"
            >
              <option value="Competitor price was lower">Competitor price was lower</option>
              <option value="Budget constraints / postponed project">Budget constraints / postponed project</option>
              <option value="Missing required feature / capability">Missing required feature / capability</option>
              <option value="Client chose in-house team">Client chose in-house team</option>
              <option value="Unresponsive client / lead cold">Unresponsive client / lead cold</option>
              <option value="Timeline mismatch">Timeline mismatch</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Additional Feedback / Notes
            </label>
            <textarea
              rows={2}
              placeholder="What could we improve next time?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 transition resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm transition disabled:opacity-50"
            >
              {loading ? 'Marking Lost...' : 'Confirm Lost'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 5. IMPORT OPPORTUNITIES MODAL (CSV Upload & Preview)
// ----------------------------------------------------
interface ImportOpportunitiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (importedRows: Partial<DealRecord>[]) => void;
}

export function ImportOpportunitiesModal({
  isOpen,
  onClose,
  onImportSuccess,
}: ImportOpportunitiesModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<Array<Partial<DealRecord>>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const csvContent =
      'Opportunity Name,Company Name,Service Type,Stage,Deal Value INR,Owner Name,Expected Close Date,Status\n' +
      'AI Recommendation Engine,Zenith Analytics,Web Development,Proposal Sent,650000,Aman Sharma,2026-12-30,Open\n' +
      'Logistics iOS App,SwiftFreight,Mobile Applications,Discovery,800000,Vikram Khanna,2027-01-15,Open\n';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'opportunities_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;

    if (!uploadedFile.name.endsWith('.csv')) {
      setError('Please upload a valid .csv file.');
      return;
    }

    setFile(uploadedFile);
    setError(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const lines = text.split('\n').filter((l) => l.trim().length > 0);
        if (lines.length <= 1) {
          setError('CSV file contains no data rows.');
          return;
        }

        const rows: Array<Partial<DealRecord>> = [];
        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
          if (cols.length >= 2 && cols[0]) {
            rows.push({
              _id: `imported-${Date.now()}-${i}`,
              title: cols[0],
              companyName: cols[1] || 'Imported Prospect',
              serviceType: cols[2] || 'Web Development',
              stage: cols[3] || 'Discovery',
              dealValueRupees: Number(cols[4]) || 500000,
              ownerName: cols[5] || 'Aman Sharma',
              expectedCloseDate: cols[6] || '2027-01-20',
              status: (cols[7] as any) || 'Open',
            });
          }
        }
        setParsedRows(rows);
      } catch {
        setError('Failed to parse CSV file. Please check format.');
      }
    };
    reader.readAsText(uploadedFile);
  };

  const handleImport = async () => {
    if (parsedRows.length === 0) {
      setError('No parsed rows to import.');
      return;
    }

    try {
      setLoading(true);
      // Create deals in bulk or notify parent
      onImportSuccess(parsedRows);
      onClose();
    } catch {
      setError('Import failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h3 className="text-base font-bold text-slate-900">Import Opportunities</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload a CSV file with opportunity records to add to your pipeline.
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700">
              {error}
            </div>
          )}

          {/* Download Template Banner */}
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-blue-50 border border-blue-100">
            <div>
              <p className="font-semibold text-blue-900">Need the correct column format?</p>
              <p className="text-[11px] text-blue-700">Download our pre-formatted template with sample data.</p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-1.5 bg-white border border-blue-200 text-blue-600 font-bold rounded-lg hover:bg-blue-50 shadow-2xs transition"
            >
              Download Template
            </button>
          </div>

          {/* File Dropzone */}
          <div className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center hover:border-blue-400 transition cursor-pointer relative bg-slate-50/40">
            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className="flex flex-col items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                CSV
              </div>
              <div>
                <p className="font-semibold text-slate-800">
                  {file ? file.name : 'Click to select or drag and drop CSV'}
                </p>
                <p className="text-[11px] text-slate-500">Supports standard CSV up to 10MB</p>
              </div>
            </div>
          </div>

          {/* Preview Parsed Rows */}
          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between font-bold text-slate-700">
                <span>Preview Ready ({parsedRows.length} opportunities detected)</span>
                <span className="text-emerald-600 text-[11px] font-semibold">Valid Format</span>
              </div>
              <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
                {parsedRows.slice(0, 5).map((row, idx) => (
                  <div key={idx} className="p-2.5 flex items-center justify-between text-[11px]">
                    <div className="font-semibold text-slate-800">{row.title}</div>
                    <div className="text-slate-500">{row.companyName}</div>
                    <div className="font-bold text-slate-700">₹{row.dealValueRupees?.toLocaleString('en-IN')}</div>
                  </div>
                ))}
                {parsedRows.length > 5 && (
                  <div className="p-2 text-center text-slate-400 text-[11px]">
                    + {parsedRows.length - 5} more records
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={loading || parsedRows.length === 0}
              className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              {loading ? 'Importing...' : `Import ${parsedRows.length || ''} Opportunities`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 6. ADVANCED FILTERS MODAL
// ----------------------------------------------------
export interface AdvancedFilterValues {
  stage: string;
  serviceType: string;
  status: string;
  minAmount: number | '';
  maxAmount: number | '';
  ownerName: string;
}

interface AdvancedFiltersModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentFilters: AdvancedFilterValues;
  onApply: (filters: AdvancedFilterValues) => void;
  onReset: () => void;
}

export function AdvancedFiltersModal({
  isOpen,
  onClose,
  currentFilters,
  onApply,
  onReset,
}: AdvancedFiltersModalProps) {
  const [filters, setFilters] = useState<AdvancedFilterValues>(currentFilters);

  useEffect(() => {
    if (isOpen) {
      setFilters(currentFilters);
    }
  }, [isOpen, currentFilters]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h3 className="text-base font-bold text-slate-900">Advanced Filters</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Filter opportunities by multiple pipeline parameters simultaneously.
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Stage</label>
              <select
                value={filters.stage}
                onChange={(e) => setFilters({ ...filters, stage: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="All">All Stages</option>
                {DEFAULT_STAGES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Service Type</label>
              <select
                value={filters.serviceType}
                onChange={(e) => setFilters({ ...filters, serviceType: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="All">All Service Types</option>
                {SERVICE_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Status</label>
              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="All">All Statuses</option>
                <option value="Open">Open</option>
                <option value="Won">Won</option>
                <option value="Lost">Lost</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Opportunity Owner</label>
              <select
                value={filters.ownerName}
                onChange={(e) => setFilters({ ...filters, ownerName: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="All">All Owners</option>
                <option value="Aman Sharma">Aman Sharma</option>
                <option value="Neha Rao">Neha Rao</option>
                <option value="Vikram Khanna">Vikram Khanna</option>
                <option value="Rohan Kumar">Rohan Kumar</option>
                <option value="Nikhil Gupta">Nikhil Gupta</option>
                <option value="Priya Sharma">Priya Sharma</option>
                <option value="Aman Saini">Aman Saini</option>
                <option value="Rohit Kapoor">Rohit Kapoor</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Min Value (₹)</label>
              <input
                type="number"
                placeholder="e.g. 100000"
                value={filters.minAmount}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    minAmount: e.target.value ? Number(e.target.value) : '',
                  })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Max Value (₹)</label>
              <input
                type="number"
                placeholder="e.g. 1000000"
                value={filters.maxAmount}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    maxAmount: e.target.value ? Number(e.target.value) : '',
                  })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                onReset();
                onClose();
              }}
              className="px-4 py-2 font-semibold text-slate-500 hover:text-slate-800 transition"
            >
              Reset Filters
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onApply(filters);
                  onClose();
                }}
                className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 7. MANAGE COLUMNS MODAL
// ----------------------------------------------------
interface ManageColumnsModalProps {
  isOpen: boolean;
  onClose: () => void;
  visibleColumns: Record<string, boolean>;
  onToggleColumn: (key: string) => void;
  onResetColumns: () => void;
}

export function ManageColumnsModal({
  isOpen,
  onClose,
  visibleColumns,
  onToggleColumn,
  onResetColumns,
}: ManageColumnsModalProps) {
  if (!isOpen) return null;

  const columnLabels: Record<string, string> = {
    name: 'Opportunity Name',
    company: 'Lead / Client',
    serviceType: 'Service Type',
    stage: 'Stage',
    amount: 'Amount (INR)',
    owner: 'Owner',
    expectedClose: 'Expected Close',
    status: 'Status',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Manage Columns</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">Toggle visibility of opportunity table columns.</p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5 text-xs">
          {Object.entries(columnLabels).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 cursor-pointer transition border border-transparent hover:border-slate-100"
            >
              <span className="font-semibold text-slate-700">{label}</span>
              <input
                type="checkbox"
                checked={visibleColumns[key] ?? true}
                onChange={() => onToggleColumn(key)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
            </label>
          ))}

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onResetColumns}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
            >
              Reset to Default
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 8. ADD OPPORTUNITY TYPE MODAL
// ----------------------------------------------------
interface AddOpportunityTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (name: string) => void;
}

export function AddOpportunityTypeModal({
  isOpen,
  onClose,
  onAdd,
}: AddOpportunityTypeModalProps) {
  const [name, setName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd(name.trim());
    setName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-900">Add Opportunity Type</h3>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Opportunity Type Name</label>
            <input
              type="text"
              placeholder="e.g. AI / Machine Learning"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Add Type
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 9. SAVE FILTER MODAL
// ----------------------------------------------------
interface SaveFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string) => void;
}

export function SaveFilterModal({
  isOpen,
  onClose,
  onSave,
}: SaveFilterModalProps) {
  const [filterName, setFilterName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!filterName.trim()) return;
    onSave(filterName.trim());
    setFilterName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-900">Save Current Filter</h3>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Filter Name</label>
            <input
              type="text"
              placeholder="e.g. Q4 Urgent Deals"
              value={filterName}
              onChange={(e) => setFilterName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!filterName.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Save Filter
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export { LinkClientModal } from './LinkClientHandoffModal';
