'use client';

import React, { useState } from 'react';
import { X, Plus, Calendar, DollarSign, User, FolderKanban } from 'lucide-react';
import { createProject } from '@/lib/projectsApi';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CreateProjectModal({ isOpen, onClose, onSuccess }: CreateProjectModalProps) {
  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('Nexora Tech Pvt. Ltd.');
  const [projectType, setProjectType] = useState('Web Development');
  const [projectManagerName, setProjectManagerName] = useState('Aman Sharma');
  const [status, setStatus] = useState('Planning');
  const [priority, setPriority] = useState('Medium');
  const [budgetRupees, setBudgetRupees] = useState(500000);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [deadline, setDeadline] = useState(new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await createProject({
        title,
        clientName,
        projectType,
        projectManagerName,
        status,
        priority,
        budgetPaise: budgetRupees * 100,
        startDate,
        deadline,
        description,
      });
      onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to create project:', err);
      alert('Failed to create project. Please verify inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Add New Project</h3>
              <p className="text-[11px] text-slate-500">Initialize a client project and allocate team resources.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-200 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Project Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Enterprise CRM Implementation"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Client Company *</label>
              <select
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="Nexora Tech Pvt. Ltd.">Nexora Tech Pvt. Ltd.</option>
                <option value="UrbanHub Retail">UrbanHub Retail</option>
                <option value="TravelExpertz Pvt. Ltd.">TravelExpertz Pvt. Ltd.</option>
                <option value="HealSphere Wellness">HealSphere Wellness</option>
                <option value="CricketAdda">CricketAdda</option>
                <option value="Glaars Logistics">Glaars Logistics</option>
                <option value="Villa B on the Sea">Villa B on the Sea</option>
                <option value="Bharatronix Pvt. Ltd.">Bharatronix Pvt. Ltd.</option>
                <option value="Yatra Expertz">Yatra Expertz</option>
                <option value="Acme Corporation">Acme Corporation</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Project Type *</label>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="Web Development">Web Development</option>
                <option value="Mobile Applications">Mobile Applications</option>
                <option value="CRM Implementation">CRM Implementation</option>
                <option value="IT Consulting">IT Consulting</option>
                <option value="Maintenance & Support">Maintenance & Support</option>
                <option value="Others">Others</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Project Manager</label>
              <select
                value={projectManagerName}
                onChange={(e) => setProjectManagerName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="Aman Sharma">Aman Sharma</option>
                <option value="Neha Rao">Neha Rao</option>
                <option value="Vikram Khanna">Vikram Khanna</option>
                <option value="Rohan Kumar">Rohan Kumar</option>
                <option value="Nikhil Gupta">Nikhil Gupta</option>
                <option value="Priya Sharma">Priya Sharma</option>
                <option value="Aman Saini">Aman Saini</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="Planning">Planning</option>
                <option value="In Progress">In Progress</option>
                <option value="At Risk">At Risk</option>
                <option value="Completed">Completed</option>
                <option value="On Hold">On Hold</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Budget (₹ INR)</label>
              <input
                type="number"
                value={budgetRupees}
                onChange={(e) => setBudgetRupees(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Due Date</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline project scope, deliverables, and architecture..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 2. ADD PROJECT TYPE MODAL (Matching Sales / Deals style)
// ----------------------------------------------------
interface AddProjectTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (typeName: string) => void;
}

export function AddProjectTypeModal({
  isOpen,
  onClose,
  onAdd,
}: AddProjectTypeModalProps) {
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
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Add Project Type</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Project Type Name
            </label>
            <input
              type="text"
              placeholder="e.g. AI / Machine Learning"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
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
// 3. SAVE PROJECT VIEW MODAL (Matching Sales / Deals style)
// ----------------------------------------------------
interface SaveProjectViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (viewName: string) => void;
}

export function SaveProjectViewModal({
  isOpen,
  onClose,
  onSave,
}: SaveProjectViewModalProps) {
  const [viewName, setViewName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewName.trim()) return;
    onSave(viewName.trim());
    setViewName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Save View</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              View Name
            </label>
            <input
              type="text"
              placeholder="e.g. Q1 Critical Projects"
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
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
              disabled={!viewName.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Save View
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 4. IMPORT PROJECTS MODAL
// ----------------------------------------------------
interface ImportProjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: () => void;
}

export function ImportProjectsModal({
  isOpen,
  onClose,
  onImportSuccess,
}: ImportProjectsModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  if (!isOpen) return null;

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setIsUploading(true);
    setTimeout(() => {
      setIsUploading(false);
      onImportSuccess();
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Import Projects</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleUpload} className="p-5 space-y-4 text-xs">
          <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:border-blue-400 transition cursor-pointer">
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
              id="project-import-file"
            />
            <label htmlFor="project-import-file" className="cursor-pointer space-y-1 block">
              <div className="text-blue-600 font-semibold">
                {file ? file.name : 'Click to select CSV or spreadsheet file'}
              </div>
              <p className="text-[11px] text-slate-400">
                Supports CSV, XLSX up to 10MB
              </p>
            </label>
          </div>

          <div className="flex items-center justify-between pt-2">
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                const sample = 'Project Title,Client,Manager,Status,Priority,Budget\nDemo Project,Nexora Tech,Aman Sharma,In Progress,High,500000';
                const blob = new Blob([sample], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'sample_projects_template.csv';
                a.click();
              }}
              className="text-blue-600 hover:underline font-medium text-[11px]"
            >
              Download Sample CSV
            </a>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!file || isUploading}
                className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
              >
                {isUploading ? 'Importing...' : 'Upload & Import'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 5. MANAGE PROJECT COLUMNS MODAL
// ----------------------------------------------------
interface ManageProjectColumnsModalProps {
  isOpen: boolean;
  onClose: () => void;
  visibleColumns: Record<string, boolean>;
  onToggleColumn: (key: string) => void;
  onResetColumns: () => void;
}

export function ManageProjectColumnsModal({
  isOpen,
  onClose,
  visibleColumns,
  onToggleColumn,
  onResetColumns,
}: ManageProjectColumnsModalProps) {
  if (!isOpen) return null;

  const columnLabels: Record<string, string> = {
    client: 'Client Company',
    projectManager: 'Project Manager',
    status: 'Project Status',
    priority: 'Priority Badge',
    startDate: 'Start Date',
    dueDate: 'Due Date',
    progress: 'Progress Indicator',
    tasks: 'Tasks Count (Done/Total)',
    actions: 'Action Menu',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Manage Columns</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2 text-xs max-h-[60vh] overflow-y-auto">
          {Object.entries(columnLabels).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-50 cursor-pointer text-slate-700"
            >
              <input
                type="checkbox"
                checked={visibleColumns[key] ?? true}
                onChange={() => onToggleColumn(key)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="font-medium">{label}</span>
            </label>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
          <button
            type="button"
            onClick={onResetColumns}
            className="text-xs text-blue-600 hover:underline font-medium"
          >
            Reset to Default
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition text-xs"
          >
            Apply Columns
          </button>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 6. ADVANCED PROJECT FILTERS MODAL
// ----------------------------------------------------
interface AdvancedProjectFiltersModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: {
    status: string;
    client: string;
    projectType: string;
    manager: string;
    priority: string;
  };
  onFilterChange: (key: string, value: string) => void;
  onClearFilters: () => void;
}

export function AdvancedProjectFiltersModal({
  isOpen,
  onClose,
  filters,
  onFilterChange,
  onClearFilters,
}: AdvancedProjectFiltersModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Advanced Project Filters</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Status</label>
            <select
              value={filters.status}
              onChange={(e) => onFilterChange('status', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="At Risk">At Risk</option>
              <option value="Completed">Completed</option>
              <option value="Planning">Planning</option>
              <option value="On Hold">On Hold</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Client Company</label>
            <select
              value={filters.client}
              onChange={(e) => onFilterChange('client', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Clients</option>
              <option value="Nexora Tech Pvt. Ltd.">Nexora Tech Pvt. Ltd.</option>
              <option value="UrbanHub Retail">UrbanHub Retail</option>
              <option value="TravelExpertz Pvt. Ltd.">TravelExpertz Pvt. Ltd.</option>
              <option value="HealSphere Wellness">HealSphere Wellness</option>
              <option value="CricketAdda">CricketAdda</option>
              <option value="Glaars Logistics">Glaars Logistics</option>
              <option value="Villa B on the Sea">Villa B on the Sea</option>
              <option value="Bharatronix Pvt. Ltd.">Bharatronix Pvt. Ltd.</option>
              <option value="Yatra Expertz">Yatra Expertz</option>
              <option value="Acme Corporation">Acme Corporation</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Project Type</label>
            <select
              value={filters.projectType}
              onChange={(e) => onFilterChange('projectType', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Project Types</option>
              <option value="Web Development">Web Development</option>
              <option value="Mobile Applications">Mobile Applications</option>
              <option value="CRM Implementation">CRM Implementation</option>
              <option value="IT Consulting">IT Consulting</option>
              <option value="Maintenance & Support">Maintenance & Support</option>
              <option value="Others">Others</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Project Manager</label>
            <select
              value={filters.manager}
              onChange={(e) => onFilterChange('manager', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Managers</option>
              <option value="Aman Sharma">Aman Sharma</option>
              <option value="Neha Rao">Neha Rao</option>
              <option value="Vikram Khanna">Vikram Khanna</option>
              <option value="Rohan Kumar">Rohan Kumar</option>
              <option value="Nikhil Gupta">Nikhil Gupta</option>
              <option value="Priya Sharma">Priya Sharma</option>
              <option value="Aman Saini">Aman Saini</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Priority</label>
            <select
              value={filters.priority}
              onChange={(e) => onFilterChange('priority', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClearFilters}
              className="text-xs text-blue-600 hover:underline font-medium"
            >
              Clear All Filters
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition text-xs"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 7. ADD TASK MODAL (Kanban & Project Tasks)
// ----------------------------------------------------
interface AddTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultStatus?: string;
}

export function AddTaskModal({
  isOpen,
  onClose,
  onSuccess,
  defaultStatus = 'To Do',
}: AddTaskModalProps) {
  const [taskTitle, setTaskTitle] = useState('');
  const [projectName, setProjectName] = useState('Nexora CRM Implementation');
  const [assignee, setAssignee] = useState('Aman Sharma');
  const [status, setStatus] = useState(defaultStatus);
  const [priority, setPriority] = useState('Medium');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onSuccess?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Add Project Task</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Task Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Develop CRM core modules"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Project</label>
              <select
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="Nexora CRM Implementation">Nexora CRM Implementation</option>
                <option value="UrbanHub Website Redesign">UrbanHub Website Redesign</option>
                <option value="TravelExpertz Mobile App">TravelExpertz Mobile App</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Assignee</label>
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="Aman Sharma">Aman Sharma</option>
                <option value="Neha Rao">Neha Rao</option>
                <option value="Vikram Khanna">Vikram Khanna</option>
                <option value="Rohan Kumar">Rohan Kumar</option>
                <option value="Priya Sharma">Priya Sharma</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="In Review">In Review</option>
                <option value="Blocked">Blocked</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!taskTitle.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Add Task
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 8. ADD ACTIVITY MODAL (Timeline / Gantt)
// ----------------------------------------------------
interface AddActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AddActivityModal({
  isOpen,
  onClose,
  onSuccess,
}: AddActivityModalProps) {
  const [activityTitle, setActivityTitle] = useState('');
  const [type, setType] = useState('Status Update');
  const [description, setDescription] = useState('');
  const [member, setMember] = useState('Aman Sharma');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityTitle.trim()) return;
    onSuccess?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Add Timeline Activity</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Event / Activity Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Client Milestone Approval"
              value={activityTitle}
              onChange={(e) => setActivityTitle(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Activity Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="Status Update">Status Update</option>
                <option value="Milestone Completed">Milestone Completed</option>
                <option value="Client Approval">Client Approval</option>
                <option value="Team Assigned">Team Assigned</option>
                <option value="Task Overdue">Task Overdue</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Logged By</label>
              <select
                value={member}
                onChange={(e) => setMember(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="Aman Sharma">Aman Sharma</option>
                <option value="Neha Rao">Neha Rao</option>
                <option value="Vikram Khanna">Vikram Khanna</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Notes / Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide context regarding this milestone or update..."
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!activityTitle.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Log Activity
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 9. ASSIGN RESOURCE MODAL (Team Workload)
// ----------------------------------------------------
interface AssignResourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AssignResourceModal({
  isOpen,
  onClose,
  onSuccess,
}: AssignResourceModalProps) {
  const [employee, setEmployee] = useState('Aman Sharma');
  const [project, setProject] = useState('Nexora CRM Implementation');
  const [role, setRole] = useState('Project Manager');
  const [hours, setHours] = useState(40);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSuccess?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Assign Team Resource</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Select Employee *</label>
            <select
              value={employee}
              onChange={(e) => setEmployee(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="Aman Sharma">Aman Sharma (Project Manager)</option>
              <option value="Neha Rao">Neha Rao (UI/UX Designer)</option>
              <option value="Vikram Khanna">Vikram Khanna (Tech Lead)</option>
              <option value="Rohan Kumar">Rohan Kumar (Software Engineer)</option>
              <option value="Priya Sharma">Priya Sharma (QA Engineer)</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Target Project *</label>
            <select
              value={project}
              onChange={(e) => setProject(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="Nexora CRM Implementation">Nexora CRM Implementation</option>
              <option value="UrbanHub Website Redesign">UrbanHub Website Redesign</option>
              <option value="TravelExpertz Mobile App">TravelExpertz Mobile App</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Role in Project</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Allocated Hours (h)</label>
              <input
                type="number"
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition"
            >
              Assign Resource
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
