'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, AlertCircle, RefreshCw, Send } from 'lucide-react';
import {
  CollectionFormRecord,
  fetchPublicFormBySlug,
  submitPublicForm
} from '@/lib/dataCollectionApi';

export default function PublicFormPage() {
  const params = useParams();
  const slug = (params?.slug as string) || '';

  const [form, setForm] = useState<CollectionFormRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [successInfo, setSuccessInfo] = useState<{ message: string; prospectCode?: string } | null>(null);

  useEffect(() => {
    if (!slug) return;

    let isMounted = true;
    async function loadForm() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetchPublicFormBySlug(slug);
        if (isMounted) {
          setForm(res);
          // Initialize form fields
          const initial: Record<string, any> = {};
          (res.fields || []).forEach((f: any) => {
            if (f.defaultValue) initial[f.id] = f.defaultValue;
            else if (f.type === 'checkbox') initial[f.id] = [];
            else initial[f.id] = '';
          });
          setFormData(initial);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || 'Form not found or currently inactive.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadForm();
    return () => {
      isMounted = false;
    };
  }, [slug]);

  const handleInputChange = (fieldId: string, value: any) => {
    setFormData((prev) => ({ ...prev, [fieldId]: value }));
  };

  const handleCheckboxChange = (fieldId: string, option: string, checked: boolean) => {
    setFormData((prev) => {
      const currentList: string[] = Array.isArray(prev[fieldId]) ? prev[fieldId] : [];
      if (checked) {
        return { ...prev, [fieldId]: [...currentList, option] };
      } else {
        return { ...prev, [fieldId]: currentList.filter((item) => item !== option) };
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    try {
      setIsSubmitting(true);
      setError(null);

      const res = await submitPublicForm(slug, formData);
      setSubmitted(true);
      setSuccessInfo({
        message: res.message || form.settings?.successMessage || 'Thank you! Your information has been submitted successfully.',
        prospectCode: res.prospect?.prospectCode
      });

      if (form.settings?.redirectUrl) {
        setTimeout(() => {
          window.location.href = form.settings.redirectUrl!;
        }, 2500);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to submit the form. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center space-y-3">
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-xs text-gray-500 font-medium">Loading form...</p>
        </div>
      </div>
    );
  }

  if (error && !form) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-gray-900">Form Unavailable</h2>
          <p className="text-xs text-gray-500">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 to-slate-200 py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center font-sans">
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
        {/* Brand Header */}
        <div className="bg-[#0F172A] px-8 py-6 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-white text-base shadow-sm">
              DB
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight">Dream Byte Solutions</span>
              <p className="text-[10px] text-slate-400">Official Prospect & Client Registration</p>
            </div>
          </div>
          <span className="text-[11px] px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 font-mono">
            {slug}
          </span>
        </div>

        {/* Content Body */}
        <div className="p-8">
          {submitted && successInfo ? (
            <div className="py-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto ring-8 ring-emerald-50/50">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Submission Received!</h2>
              <p className="text-xs text-gray-600 max-w-md mx-auto leading-relaxed">
                {successInfo.message}
              </p>
              {successInfo.prospectCode && (
                <div className="inline-block px-3 py-1 bg-gray-100 rounded-lg text-xs font-mono text-gray-700">
                  Reference: <strong>{successInfo.prospectCode}</strong>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Form Title & Description */}
              <div className="border-b border-gray-100 pb-5 mb-6">
                <h1 className="text-xl font-bold text-gray-900">{form?.title}</h1>
                {form?.description && (
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                    {form.description}
                  </p>
                )}
              </div>

              {error && (
                <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Form Input Fields */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex flex-wrap -mx-2">
                  {form?.fields.map((f) => {
                    const isHalf = f.width === '50%';
                    const val = formData[f.id] ?? '';

                    return (
                      <div key={f.id} className={`px-2 mb-4 ${isHalf ? 'w-full sm:w-1/2' : 'w-full'}`}>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          {f.label}
                          {f.required && <span className="text-red-500 ml-1">*</span>}
                        </label>

                        {/* Input switch based on field type */}
                        {f.type === 'single_line_text' || f.type === 'email' || f.type === 'number' ? (
                          <input
                            type={f.type === 'email' ? 'email' : f.type === 'number' ? 'number' : 'text'}
                            required={f.required}
                            placeholder={f.placeholder}
                            value={val}
                            onChange={(e) => handleInputChange(f.id, e.target.value)}
                            className="w-full text-xs px-3.5 py-2.5 bg-gray-50/60 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition text-gray-900"
                          />
                        ) : f.type === 'phone' ? (
                          <div className="flex">
                            <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-gray-300 bg-gray-100 text-gray-500 text-xs">
                              +91
                            </span>
                            <input
                              type="tel"
                              required={f.required}
                              placeholder={f.placeholder || '9876543210'}
                              value={val}
                              onChange={(e) => handleInputChange(f.id, e.target.value)}
                              className="w-full text-xs px-3.5 py-2.5 bg-gray-50/60 border border-gray-300 rounded-r-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition text-gray-900"
                            />
                          </div>
                        ) : f.type === 'multi_line_text' ? (
                          <textarea
                            rows={3}
                            required={f.required}
                            placeholder={f.placeholder}
                            value={val}
                            onChange={(e) => handleInputChange(f.id, e.target.value)}
                            className="w-full text-xs px-3.5 py-2.5 bg-gray-50/60 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition text-gray-900 resize-none"
                          />
                        ) : f.type === 'dropdown' ? (
                          <select
                            required={f.required}
                            value={val}
                            onChange={(e) => handleInputChange(f.id, e.target.value)}
                            className="w-full text-xs px-3.5 py-2.5 bg-gray-50/60 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition text-gray-900"
                          >
                            <option value="">{f.placeholder || 'Select an option'}</option>
                            {f.options?.map((opt, idx) => (
                              <option key={idx} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : f.type === 'checkbox' ? (
                          <div className="space-y-2 pt-1">
                            {f.options?.map((opt, idx) => {
                              const checked = Array.isArray(val) && val.includes(opt);
                              return (
                                <label key={idx} className="flex items-center space-x-2 text-xs text-gray-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => handleCheckboxChange(f.id, opt, e.target.checked)}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                  />
                                  <span>{opt}</span>
                                </label>
                              );
                            })}
                          </div>
                        ) : f.type === 'radio' ? (
                          <div className="space-y-2 pt-1">
                            {f.options?.map((opt, idx) => (
                              <label key={idx} className="flex items-center space-x-2 text-xs text-gray-700 cursor-pointer">
                                <input
                                  type="radio"
                                  name={f.id}
                                  value={opt}
                                  checked={val === opt}
                                  onChange={(e) => handleInputChange(f.id, e.target.value)}
                                  className="text-blue-600 focus:ring-blue-500"
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : f.type === 'date_picker' ? (
                          <input
                            type="date"
                            required={f.required}
                            value={val}
                            onChange={(e) => handleInputChange(f.id, e.target.value)}
                            className="w-full text-xs px-3.5 py-2.5 bg-gray-50/60 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition text-gray-900"
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {/* Submit Button */}
                <div className="pt-4 border-t border-gray-100 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full sm:w-auto px-7 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/10 transition flex items-center justify-center space-x-2 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <span>{form?.settings?.submitButtonText || 'Submit'}</span>
                        <Send className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
