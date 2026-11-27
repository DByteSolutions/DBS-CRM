'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  Save,
  Check,
  Copy,
  Trash2,
  GripVertical,
  Type,
  AlignJustify,
  Hash,
  Mail,
  Phone,
  ListFilter,
  CheckSquare,
  Radio,
  Calendar,
  Settings,
  Share2,
  ExternalLink,
  Code,
  QrCode,
  Plus,
  AlertCircle
} from 'lucide-react';
import {
  CollectionFormRecord,
  CollectionFormField,
  createCollectionForm,
  updateCollectionForm
} from '@/lib/dataCollectionApi';

interface FormBuilderViewProps {
  initialForm?: CollectionFormRecord | null;
  onBack: () => void;
  onSaved: (form: CollectionFormRecord) => void;
}

const FIELD_LIBRARY = [
  { type: 'single_line_text', label: 'Single Line Text', icon: Type, defaultMap: 'contactPerson.name' },
  { type: 'multi_line_text', label: 'Multi Line Text', icon: AlignJustify, defaultMap: 'serviceRequirement' },
  { type: 'number', label: 'Number', icon: Hash, defaultMap: 'estimatedBudgetRupees' },
  { type: 'email', label: 'Email', icon: Mail, defaultMap: 'contactPerson.email' },
  { type: 'phone', label: 'Phone', icon: Phone, defaultMap: 'contactPerson.phone' },
  { type: 'dropdown', label: 'Dropdown', icon: ListFilter, defaultMap: 'serviceRequirement' },
  { type: 'checkbox', label: 'Checkbox', icon: CheckSquare, defaultMap: 'custom' },
  { type: 'radio', label: 'Radio Button', icon: Radio, defaultMap: 'custom' },
  { type: 'date_picker', label: 'Date Picker', icon: Calendar, defaultMap: 'custom' }
] as const;

const CRM_MAPPING_OPTIONS = [
  { label: 'Full Name', value: 'contactPerson.name' },
  { label: 'Email Address', value: 'contactPerson.email' },
  { label: 'Phone Number', value: 'contactPerson.phone' },
  { label: 'Company Name', value: 'companyName' },
  { label: 'Designation / Role', value: 'contactPerson.designation' },
  { label: 'Website', value: 'website' },
  { label: 'Location / City', value: 'location' },
  { label: 'Estimated Budget', value: 'estimatedBudgetRupees' },
  { label: 'Service Requirement / Note', value: 'serviceRequirement' },
  { label: 'Custom Attribute', value: 'custom' }
];

export const FormBuilderView: React.FC<FormBuilderViewProps> = ({
  initialForm,
  onBack,
  onSaved
}) => {
  const [activeStep, setActiveStep] = useState<'build' | 'settings' | 'publish'>('build');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState(initialForm?.title || 'Website Enquiry Form');
  const [description, setDescription] = useState(
    initialForm?.description || 'General enquiry form to collect prospect requirements from our website.'
  );
  const [purpose, setPurpose] = useState(initialForm?.purpose || 'General Enquiry');
  const [slug, setSlug] = useState(initialForm?.slug || 'website-enquiry');
  const [status, setStatus] = useState<'Draft' | 'Active' | 'Inactive' | 'Archived'>(
    initialForm?.status || 'Active'
  );

  const [fields, setFields] = useState<CollectionFormField[]>(() => {
    if (initialForm && initialForm.fields && initialForm.fields.length > 0) {
      return initialForm.fields;
    }
    return [
      {
        id: 'f_name',
        type: 'single_line_text',
        label: 'Full Name',
        placeholder: 'Enter full name',
        required: true,
        width: '50%',
        mappingField: 'contactPerson.name',
        displayOrder: 1
      },
      {
        id: 'f_email',
        type: 'email',
        label: 'Email Address',
        placeholder: 'Enter email address',
        required: true,
        width: '50%',
        mappingField: 'contactPerson.email',
        displayOrder: 2
      },
      {
        id: 'f_phone',
        type: 'phone',
        label: 'Phone Number',
        placeholder: 'Enter phone number',
        required: true,
        width: '50%',
        mappingField: 'contactPerson.phone',
        displayOrder: 3
      },
      {
        id: 'f_company',
        type: 'single_line_text',
        label: 'Company Name',
        placeholder: 'Enter company name',
        required: false,
        width: '50%',
        mappingField: 'companyName',
        displayOrder: 4
      },
      {
        id: 'f_service',
        type: 'dropdown',
        label: 'Service Interested In',
        placeholder: 'Select a service',
        required: true,
        width: '100%',
        options: ['Web Development', 'Mobile App Development', 'Cloud Consulting', 'AI & Automation'],
        mappingField: 'serviceRequirement',
        displayOrder: 5
      },
      {
        id: 'f_msg',
        type: 'multi_line_text',
        label: 'Message',
        placeholder: 'Type your message here...',
        required: false,
        width: '100%',
        mappingField: 'custom',
        displayOrder: 6
      }
    ];
  });

  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(fields[0]?.id || null);

  // Settings State
  const [settings, setSettings] = useState({
    successMessage: initialForm?.settings?.successMessage || 'Thank you for reaching out! Our team will get back to you within 24 hours.',
    submitButtonText: initialForm?.settings?.submitButtonText || 'Submit Enquiry',
    redirectUrl: initialForm?.settings?.redirectUrl || '',
    duplicateHandling: initialForm?.settings?.duplicateHandling || 'flag_as_duplicate' as const,
    sourceName: initialForm?.settings?.sourceName || 'Website Forms'
  });

  const selectedField = fields.find((f) => f.id === selectedFieldId) || null;

  // Add field from library
  const handleAddField = (type: (typeof FIELD_LIBRARY)[number]['type']) => {
    const libItem = FIELD_LIBRARY.find((item) => item.type === type);
    const newId = `field_${Date.now()}`;
    const newField: CollectionFormField = {
      id: newId,
      type: type,
      label: libItem ? libItem.label : 'New Field',
      placeholder: `Enter ${libItem?.label.toLowerCase() || 'value'}`,
      required: false,
      width: '100%',
      mappingField: libItem?.defaultMap || 'custom',
      displayOrder: fields.length + 1,
      options: ['dropdown', 'radio', 'checkbox'].includes(type) ? ['Option 1', 'Option 2', 'Option 3'] : undefined
    };

    setFields((prev) => [...prev, newField]);
    setSelectedFieldId(newId);
  };

  const handleUpdateSelectedField = (updates: Partial<CollectionFormField>) => {
    if (!selectedFieldId) return;
    setFields((prev) =>
      prev.map((f) => (f.id === selectedFieldId ? { ...f, ...updates } : f))
    );
  };

  const handleDuplicateField = (fieldId: string) => {
    const target = fields.find((f) => f.id === fieldId);
    if (!target) return;
    const duplicated: CollectionFormField = {
      ...target,
      id: `field_${Date.now()}`,
      label: `${target.label} (Copy)`,
      displayOrder: fields.length + 1
    };
    setFields((prev) => [...prev, duplicated]);
    setSelectedFieldId(duplicated.id);
  };

  const handleDeleteField = (fieldId: string) => {
    const remaining = fields.filter((f) => f.id !== fieldId);
    setFields(remaining);
    if (selectedFieldId === fieldId) {
      setSelectedFieldId(remaining[0]?.id || null);
    }
  };

  const handleMoveField = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= fields.length) return;
    const newFields = [...fields];
    const temp = newFields[index];
    newFields[index] = newFields[targetIdx];
    newFields[targetIdx] = temp;
    setFields(newFields);
  };

  const handleSaveForm = async () => {
    try {
      setIsSaving(true);
      setErrorMessage(null);

      const generatedSlug = slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || `form-${Date.now()}`;

      const payload = {
        title,
        slug: generatedSlug,
        description,
        purpose,
        status,
        fields,
        settings
      };

      let saved: CollectionFormRecord;
      if (initialForm?._id) {
        saved = await updateCollectionForm(initialForm._id, payload);
      } else {
        saved = await createCollectionForm(payload);
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      onSaved(saved);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save form');
    } finally {
      setIsSaving(false);
    }
  };

  const publicUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/forms/${slug}`
    : `http://localhost:3000/forms/${slug}`;

  const embedCode = `<iframe src="${publicUrl}" width="100%" height="650" frameborder="0" style="border:0;border-radius:8px;"></iframe>`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans">
      {/* Top Header Bar */}
      <header className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center space-x-4">
          <button
            onClick={onBack}
            className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 hover:text-gray-800 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-gray-900 leading-tight">
              {initialForm ? 'Edit Form' : 'Create Form'}
            </h1>
            <p className="text-xs text-gray-500">Design custom forms with real-time prospect capture</p>
          </div>
        </div>

        {/* Steps Navigation */}
        <div className="flex items-center bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveStep('build')}
            className={`flex items-center space-x-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeStep === 'build'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px]">
              1
            </span>
            <span>Build Form</span>
          </button>
          <button
            onClick={() => setActiveStep('settings')}
            className={`flex items-center space-x-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeStep === 'settings'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px]">
              2
            </span>
            <span>Form Settings</span>
          </button>
          <button
            onClick={() => setActiveStep('publish')}
            className={`flex items-center space-x-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeStep === 'publish'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px]">
              3
            </span>
            <span>Publish</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setIsPreviewOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 transition"
          >
            <Eye className="w-4 h-4 text-gray-500" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={handleSaveForm}
            disabled={isSaving}
            className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-sm transition disabled:opacity-50"
          >
            {saveSuccess ? (
              <>
                <Check className="w-4 h-4" />
                <span>Saved!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Saving...' : 'Save Form'}</span>
              </>
            )}
          </button>
        </div>
      </header>

      {errorMessage && (
        <div className="bg-red-50 border-b border-red-200 px-6 py-2.5 text-xs text-red-600 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Content Areas based on Active Step */}
      {activeStep === 'build' && (
        <div className="flex-1 grid grid-cols-12 gap-0 overflow-hidden">
          {/* Left Column: Form Fields Library */}
          <div className="col-span-3 bg-white border-r border-gray-200 p-5 overflow-y-auto">
            <h2 className="text-sm font-bold text-gray-900 mb-1">Form Fields</h2>
            <p className="text-xs text-gray-500 mb-4">Click any field to add it to your form</p>

            <div className="mb-3">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Basic Fields
              </span>
            </div>

            <div className="space-y-2">
              {FIELD_LIBRARY.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => handleAddField(item.type)}
                    className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg border border-gray-200 hover:border-blue-400 hover:bg-blue-50/50 text-gray-700 text-xs font-medium transition text-left group"
                  >
                    <div className="w-7 h-7 rounded-md bg-gray-100 group-hover:bg-blue-100 flex items-center justify-center text-gray-600 group-hover:text-blue-600 transition">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span>{item.label}</span>
                    <Plus className="w-3.5 h-3.5 ml-auto text-gray-400 opacity-0 group-hover:opacity-100 transition" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center Column: Form Canvas */}
          <div className="col-span-6 bg-[#F8FAFC] p-6 overflow-y-auto flex justify-center">
            <div className="w-full max-w-2xl bg-white rounded-xl shadow-sm border border-gray-200 p-7">
              {/* Form Title & Description Header */}
              <div className="border-b border-gray-200 pb-5 mb-6">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Website Enquiry Form"
                  className="w-full text-xl font-bold text-gray-900 border-none p-0 focus:ring-0 placeholder:text-gray-300"
                />
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="General enquiry from website to collect requirements"
                  className="w-full text-xs text-gray-500 border-none p-0 focus:ring-0 mt-1 placeholder:text-gray-300"
                />
              </div>

              {/* Form Canvas Fields Grid */}
              <div className="flex flex-wrap -mx-2">
                {fields.map((field, idx) => {
                  const isSelected = field.id === selectedFieldId;
                  const isHalf = field.width === '50%';

                  return (
                    <div
                      key={field.id}
                      className={`px-2 mb-4 ${isHalf ? 'w-1/2' : 'w-full'}`}
                    >
                      <div
                        onClick={() => setSelectedFieldId(field.id)}
                        className={`p-3.5 rounded-lg border cursor-pointer transition relative group ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/20 ring-2 ring-blue-500/20'
                            : 'border-gray-200 bg-white hover:border-gray-300'
                        }`}
                      >
                        {/* Quick action overlay */}
                        <div className="absolute top-2 right-2 flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition bg-white/95 px-1.5 py-0.5 rounded border border-gray-200 shadow-xs">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveField(idx, 'up');
                            }}
                            disabled={idx === 0}
                            className="p-1 hover:text-blue-600 disabled:opacity-30"
                            title="Move Up"
                          >
                            <span className="text-[10px] font-bold">▲</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveField(idx, 'down');
                            }}
                            disabled={idx === fields.length - 1}
                            className="p-1 hover:text-blue-600 disabled:opacity-30"
                            title="Move Down"
                          >
                            <span className="text-[10px] font-bold">▼</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDuplicateField(field.id);
                            }}
                            className="p-1 hover:text-blue-600"
                            title="Duplicate"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteField(field.id);
                            }}
                            className="p-1 hover:text-red-600"
                            title="Delete"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Field Label */}
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          {field.label}
                          {field.required && <span className="text-red-500 ml-0.5">*</span>}
                        </label>

                        {/* Render Dummy Field according to type */}
                        {field.type === 'single_line_text' ||
                        field.type === 'email' ||
                        field.type === 'number' ? (
                          <input
                            type="text"
                            readOnly
                            placeholder={field.placeholder}
                            className="w-full text-xs px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-gray-400 cursor-pointer pointer-events-none"
                          />
                        ) : field.type === 'phone' ? (
                          <div className="flex">
                            <span className="inline-flex items-center px-2.5 rounded-l-md border border-r-0 border-gray-200 bg-gray-100 text-gray-500 text-xs">
                              +91
                            </span>
                            <input
                              type="text"
                              readOnly
                              placeholder={field.placeholder}
                              className="w-full text-xs px-3 py-2 bg-gray-50 border border-gray-200 rounded-r-md text-gray-400 cursor-pointer pointer-events-none"
                            />
                          </div>
                        ) : field.type === 'multi_line_text' ? (
                          <textarea
                            readOnly
                            rows={3}
                            placeholder={field.placeholder}
                            className="w-full text-xs px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-gray-400 cursor-pointer pointer-events-none resize-none"
                          />
                        ) : field.type === 'dropdown' ? (
                          <select
                            disabled
                            className="w-full text-xs px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-gray-400 cursor-pointer pointer-events-none"
                          >
                            <option>{field.placeholder || 'Select an option'}</option>
                            {field.options?.map((opt, i) => (
                              <option key={i}>{opt}</option>
                            ))}
                          </select>
                        ) : field.type === 'checkbox' ? (
                          <div className="space-y-1.5 pt-1">
                            {(field.options || ['Option 1', 'Option 2']).map((opt, i) => (
                              <label key={i} className="flex items-center space-x-2 text-xs text-gray-600">
                                <input type="checkbox" disabled className="rounded text-blue-600" />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : field.type === 'radio' ? (
                          <div className="space-y-1.5 pt-1">
                            {(field.options || ['Option 1', 'Option 2']).map((opt, i) => (
                              <label key={i} className="flex items-center space-x-2 text-xs text-gray-600">
                                <input type="radio" disabled className="text-blue-600" />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : field.type === 'date_picker' ? (
                          <div className="relative">
                            <input
                              type="text"
                              readOnly
                              placeholder="YYYY-MM-DD"
                              className="w-full text-xs px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-gray-400 cursor-pointer pointer-events-none"
                            />
                            <Calendar className="w-3.5 h-3.5 text-gray-400 absolute right-3 top-2.5" />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Submit button on canvas */}
              <div className="mt-4 pt-4 border-t border-gray-100 flex justify-end">
                <button
                  type="button"
                  disabled
                  className="px-5 py-2.5 bg-blue-600 text-white rounded-lg text-xs font-medium shadow-sm opacity-80"
                >
                  {settings.submitButtonText || 'Submit Enquiry'}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Field Settings */}
          <div className="col-span-3 bg-white border-l border-gray-200 p-5 overflow-y-auto">
            <h2 className="text-sm font-bold text-gray-900 mb-1">Field Settings</h2>
            <p className="text-xs text-gray-500 mb-4">Configure attributes for the selected field</p>

            {selectedField ? (
              <div className="space-y-4">
                {/* Field Label */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Field Label</label>
                  <input
                    type="text"
                    value={selectedField.label}
                    onChange={(e) => handleUpdateSelectedField({ label: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                {/* Placeholder */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Placeholder</label>
                  <input
                    type="text"
                    value={selectedField.placeholder || ''}
                    onChange={(e) => handleUpdateSelectedField({ placeholder: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                {/* Required Field Toggle */}
                <div className="flex items-center justify-between py-1 border-t border-b border-gray-100">
                  <span className="text-xs font-medium text-gray-700">Required Field</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedField.required}
                      onChange={(e) => handleUpdateSelectedField({ required: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>

                {/* Field Width Toggle */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Field Width</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleUpdateSelectedField({ width: '50%' })}
                      className={`py-1.5 rounded-lg text-xs font-medium border text-center transition ${
                        selectedField.width === '50%'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateSelectedField({ width: '100%' })}
                      className={`py-1.5 rounded-lg text-xs font-medium border text-center transition ${
                        selectedField.width === '100%'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      100%
                    </button>
                  </div>
                </div>

                {/* Options for dropdown, checkbox, radio */}
                {['dropdown', 'radio', 'checkbox'].includes(selectedField.type) && (
                  <div className="pt-2">
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Options List</label>
                    <div className="space-y-1.5">
                      {(selectedField.options || []).map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center space-x-2">
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const newOpts = [...(selectedField.options || [])];
                              newOpts[optIdx] = e.target.value;
                              handleUpdateSelectedField({ options: newOpts });
                            }}
                            className="flex-1 text-xs px-2.5 py-1.5 border border-gray-300 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const newOpts = (selectedField.options || []).filter((_, i) => i !== optIdx);
                              handleUpdateSelectedField({ options: newOpts });
                            }}
                            className="p-1 text-gray-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          const newOpts = [...(selectedField.options || []), `Option ${(selectedField.options?.length || 0) + 1}`];
                          handleUpdateSelectedField({ options: newOpts });
                        }}
                        className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center space-x-1 mt-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Option</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Map to CRM Lead / Prospect field */}
                <div className="pt-2 border-t border-gray-100">
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Map to CRM Field
                  </label>
                  <select
                    value={selectedField.mappingField}
                    onChange={(e) => handleUpdateSelectedField({ mappingField: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500"
                  >
                    {CRM_MAPPING_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Directly saves into this prospect property on submission
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-gray-400 text-xs">
                Select a field on the canvas to customize its properties.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 2: Form Settings */}
      {activeStep === 'settings' && (
        <div className="flex-1 bg-[#F8FAFC] p-8 overflow-y-auto flex justify-center">
          <div className="w-full max-w-3xl bg-white rounded-xl shadow-sm border border-gray-200 p-8 space-y-6">
            <div>
              <h2 className="text-base font-bold text-gray-900">Form Submission & Response Settings</h2>
              <p className="text-xs text-gray-500">Configure how captured prospect responses are handled</p>
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Form Identifier / Slug</label>
                <div className="flex">
                  <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-xs">
                    /forms/
                  </span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="flex-1 text-xs px-3 py-2 border border-gray-300 rounded-r-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Capture Source Channel</label>
                <input
                  type="text"
                  value={settings.sourceName}
                  onChange={(e) => setSettings({ ...settings, sourceName: e.target.value })}
                  placeholder="Website Forms"
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Submit Button Text</label>
                <input
                  type="text"
                  value={settings.submitButtonText}
                  onChange={(e) => setSettings({ ...settings, submitButtonText: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Duplicate Handling</label>
                <select
                  value={settings.duplicateHandling}
                  onChange={(e) =>
                    setSettings({ ...settings, duplicateHandling: e.target.value as any })
                  }
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500"
                >
                  <option value="flag_as_duplicate">Flag as Duplicate (Recommended)</option>
                  <option value="reject">Reject & Prevent Submission</option>
                  <option value="update_existing">Update Existing Record</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Success Thank You Message</label>
              <textarea
                rows={3}
                value={settings.successMessage}
                onChange={(e) => setSettings({ ...settings, successMessage: e.target.value })}
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Optional Redirect URL (After Submission)
              </label>
              <input
                type="url"
                value={settings.redirectUrl}
                onChange={(e) => setSettings({ ...settings, redirectUrl: e.target.value })}
                placeholder="https://yourwebsite.com/thank-you"
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Publish */}
      {activeStep === 'publish' && (
        <div className="flex-1 bg-[#F8FAFC] p-8 overflow-y-auto flex justify-center">
          <div className="w-full max-w-3xl bg-white rounded-xl shadow-sm border border-gray-200 p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-gray-200 pb-5">
              <div>
                <h2 className="text-base font-bold text-gray-900">Publish & Distribute Form</h2>
                <p className="text-xs text-gray-500">Share form link, embed on your website or use QR code</p>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-medium text-gray-600">Form Status:</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-300 bg-white"
                >
                  <option value="Active">Active (Accepting Submissions)</option>
                  <option value="Draft">Draft (Private)</option>
                  <option value="Inactive">Inactive (Paused)</option>
                </select>
              </div>
            </div>

            {/* Public Link Card */}
            <div className="p-4 rounded-xl border border-gray-200 bg-gray-50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-900 flex items-center space-x-2">
                  <Share2 className="w-4 h-4 text-blue-600" />
                  <span>Public Form Link</span>
                </span>
                <a
                  href={`/forms/${slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-blue-600 hover:underline flex items-center space-x-1"
                >
                  <span>Open Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  readOnly
                  value={publicUrl}
                  className="flex-1 text-xs px-3 py-2 bg-white border border-gray-300 rounded-lg text-gray-700"
                />
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(publicUrl)}
                  className="px-3.5 py-2 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-100 flex items-center space-x-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </button>
              </div>
            </div>

            {/* Embed Code Card */}
            <div className="p-4 rounded-xl border border-gray-200 bg-gray-50 space-y-2">
              <span className="text-xs font-bold text-gray-900 flex items-center space-x-2">
                <Code className="w-4 h-4 text-indigo-600" />
                <span>Embed Code (iFrame)</span>
              </span>
              <p className="text-[11px] text-gray-500">
                Copy and paste this snippet anywhere on your website or landing page.
              </p>
              <textarea
                readOnly
                rows={2}
                value={embedCode}
                className="w-full text-xs font-mono px-3 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 resize-none"
              />
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(embedCode)}
                className="px-3.5 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-100 flex items-center space-x-1"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy iFrame Code</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {isPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 relative">
            <button
              onClick={() => setIsPreviewOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            >
              ✕
            </button>
            <div className="border-b border-gray-100 pb-4 mb-5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                Live Visitor Preview
              </span>
              <h3 className="text-lg font-bold text-gray-900 mt-2">{title}</h3>
              {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
            </div>

            <div className="flex flex-wrap -mx-2">
              {fields.map((f) => {
                const isHalf = f.width === '50%';
                return (
                  <div key={f.id} className={`px-2 mb-3.5 ${isHalf ? 'w-1/2' : 'w-full'}`}>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      {f.label}
                      {f.required && <span className="text-red-500 ml-0.5">*</span>}
                    </label>
                    {f.type === 'single_line_text' || f.type === 'email' || f.type === 'number' ? (
                      <input
                        type="text"
                        placeholder={f.placeholder}
                        className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg"
                      />
                    ) : f.type === 'phone' ? (
                      <div className="flex">
                        <span className="inline-flex items-center px-2.5 rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-xs">
                          +91
                        </span>
                        <input
                          type="text"
                          placeholder={f.placeholder}
                          className="w-full text-xs px-3 py-2 border border-gray-300 rounded-r-lg"
                        />
                      </div>
                    ) : f.type === 'multi_line_text' ? (
                      <textarea
                        rows={3}
                        placeholder={f.placeholder}
                        className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg"
                      />
                    ) : f.type === 'dropdown' ? (
                      <select className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg">
                        <option>{f.placeholder || 'Select...'}</option>
                        {f.options?.map((o, idx) => (
                          <option key={idx}>{o}</option>
                        ))}
                      </select>
                    ) : f.type === 'checkbox' ? (
                      <div className="space-y-1.5 pt-1">
                        {(f.options || ['Option 1', 'Option 2']).map((o, idx) => (
                          <label key={idx} className="flex items-center space-x-2 text-xs text-gray-700">
                            <input type="checkbox" className="rounded text-blue-600" />
                            <span>{o}</span>
                          </label>
                        ))}
                      </div>
                    ) : f.type === 'radio' ? (
                      <div className="space-y-1.5 pt-1">
                        {(f.options || ['Option 1', 'Option 2']).map((o, idx) => (
                          <label key={idx} className="flex items-center space-x-2 text-xs text-gray-700">
                            <input type="radio" name={f.id} className="text-blue-600" />
                            <span>{o}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <input
                        type="date"
                        className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-gray-100 flex justify-end">
              <button
                type="button"
                className="px-5 py-2.5 bg-blue-600 text-white rounded-lg text-xs font-semibold shadow-sm"
              >
                {settings.submitButtonText || 'Submit Enquiry'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
