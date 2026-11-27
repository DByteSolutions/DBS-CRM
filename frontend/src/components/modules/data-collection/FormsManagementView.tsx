'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Plus,
  Eye,
  Edit,
  Copy,
  Trash2,
  ExternalLink,
  Code,
  Check,
  FileText,
  AlertCircle,
  Share2,
  ChevronDown,
} from 'lucide-react';
import {
  CollectionFormRecord,
  fetchForms,
  duplicateForm,
  deleteForm,
} from '@/lib/dataCollectionApi';

interface FormsManagementViewProps {
  onCreateForm: () => void;
  onEditForm: (form: CollectionFormRecord) => void;
  onPreviewForm: (form: CollectionFormRecord) => void;
}

export function FormsManagementView({
  onCreateForm,
  onEditForm,
  onPreviewForm,
}: FormsManagementViewProps) {
  const [forms, setForms] = useState<CollectionFormRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const loadForms = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchForms({
        search: search.trim() || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      });
      setForms(res.forms);
    } catch (err: any) {
      setError(err?.message || 'Failed to load forms.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadForms();
  }, [loadForms]);

  const handleDuplicate = async (id: string) => {
    try {
      await duplicateForm(id);
      loadForms();
    } catch (err: any) {
      alert(err?.message || 'Failed to duplicate form.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this form?')) return;
    try {
      await deleteForm(id);
      loadForms();
    } catch (err: any) {
      alert(err?.message || 'Failed to delete form.');
    }
  };

  const handleCopyLink = (slug: string) => {
    const url = `${window.location.origin}/forms/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Active':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Draft':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50/50">
      {/* Top Search & Create Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search forms by name, purpose..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 focus:outline-none cursor-pointer"
          >
            <option value="All">Status: All</option>
            <option value="Active">Active</option>
            <option value="Draft">Draft</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onCreateForm}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Create Form</span>
        </button>
      </div>

      {/* Forms Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/40">
          <h3 className="text-sm font-bold text-navy-900 tracking-tight">
            Forms ({forms.length})
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/30">
                <th className="py-3 px-4 font-semibold text-slate-600">Form Name</th>
                <th className="py-3 px-4 font-semibold text-slate-600">Description / Purpose</th>
                <th className="py-3 px-4 font-semibold text-slate-600 text-center">Fields</th>
                <th className="py-3 px-4 font-semibold text-slate-600 text-center">Submissions</th>
                <th className="py-3 px-4 font-semibold text-slate-600">Status</th>
                <th className="py-3 px-4 font-semibold text-slate-600">Created On</th>
                <th className="py-3 px-4 text-center font-semibold text-slate-600 w-32">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading forms...
                  </td>
                </tr>
              ) : forms.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <p className="text-xs font-semibold text-slate-700">No collection forms found</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Click &ldquo;Create Form&rdquo; to build your first web form</p>
                  </td>
                </tr>
              ) : (
                forms.map((f) => (
                  <tr key={f._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-navy-900">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{f.title}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 max-w-[220px] truncate">
                      {f.purpose || f.description || 'General Enquiry'}
                    </td>
                    <td className="py-3.5 px-4 text-center font-semibold text-slate-800">
                      {f.fields?.length || 0}
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-navy-900">
                      {f.submissionsCount || 0}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${getStatusBadge(f.status)}`}>
                        {f.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {f.createdAt ? new Date(f.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Jan 10, 2025'}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPreviewForm(f)}
                          className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-slate-100 transition-colors"
                          title="Preview Form"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditForm(f)}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Edit Form"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(f.slug)}
                          className="p-1 rounded text-slate-400 hover:text-emerald-600 hover:bg-slate-100 transition-colors"
                          title="Copy Public Link"
                        >
                          {copiedSlug === f.slug ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(f._id)}
                          className="p-1 rounded text-slate-400 hover:text-purple-600 hover:bg-slate-100 transition-colors"
                          title="Duplicate Form"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(f._id)}
                          className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-slate-100 transition-colors"
                          title="Delete Form"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
