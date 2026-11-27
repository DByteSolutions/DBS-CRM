'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Database,
  FileText,
  UploadCloud,
  Share2,
  Plus,
  ArrowRight,
  Layers
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { CollectedDataView } from '@/components/modules/data-collection/CollectedDataView';
import { FormsManagementView } from '@/components/modules/data-collection/FormsManagementView';
import { FormBuilderView } from '@/components/modules/data-collection/FormBuilderView';
import { ImportDataView } from '@/components/modules/data-collection/ImportDataView';
import { CaptureSourcesView } from '@/components/modules/data-collection/CaptureSourcesView';
import {
  AddProspectModal,
  SourceSetupModal,
  AddSourceModal
} from '@/components/modules/data-collection/DataCollectionModals';
import {
  CaptureSourceRecord,
  CollectionFormRecord,
  fetchCaptureSources,
  toggleCaptureSource
} from '@/lib/dataCollectionApi';

type TabKey = 'collected_data' | 'forms' | 'import_data' | 'capture_sources';

function DataCollectionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Tab State with URL query sync
  const queryTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    if (queryTab === 'forms') return 'forms';
    if (queryTab === 'import' || queryTab === 'import_data') return 'import_data';
    if (queryTab === 'sources' || queryTab === 'capture_sources') return 'capture_sources';
    return 'collected_data';
  });

  // Form Builder Mode State
  const [isBuildingForm, setIsBuildingForm] = useState(false);
  const [editingForm, setEditingForm] = useState<CollectionFormRecord | null>(null);

  // Global Modal States
  const [isAddProspectOpen, setIsAddProspectOpen] = useState(false);
  const [isAddSourceOpen, setIsAddSourceOpen] = useState(false);
  const [selectedSourceForSetup, setSelectedSourceForSetup] = useState<CaptureSourceRecord | null>(null);

  // Capture Sources Data State
  const [sources, setSources] = useState<CaptureSourceRecord[]>([]);
  const [loadingSources, setLoadingSources] = useState(false);

  // Load capture sources
  const loadSources = useCallback(async () => {
    try {
      setLoadingSources(true);
      const res = await fetchCaptureSources();
      setSources(res.sources);
    } catch (err) {
      console.error('Failed to load capture sources:', err);
    } finally {
      setLoadingSources(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'capture_sources') {
      loadSources();
    }
  }, [activeTab, loadSources]);

  // Handle Tab Switch & URL sync
  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    setIsBuildingForm(false);
    setEditingForm(null);
    const params = new URLSearchParams(window.location.search);
    params.set('tab', tab);
    router.replace(`/data-collection?${params.toString()}`);
  };

  // Toggle Source Status
  const handleToggleSource = async (sourceId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'Active' ? 'Inactive' : 'Active';
      await toggleCaptureSource(sourceId);
      setSources((prev) =>
        prev.map((s) => (s._id === sourceId ? { ...s, status: newStatus } : s))
      );
    } catch (err) {
      console.error('Failed to toggle capture source:', err);
    }
  };

  // If in Form Builder view, render full-screen 3-column builder
  if (isBuildingForm) {
    return (
      <FormBuilderView
        initialForm={editingForm}
        onBack={() => {
          setIsBuildingForm(false);
          setEditingForm(null);
        }}
        onSaved={() => {
          setIsBuildingForm(false);
          setEditingForm(null);
          handleTabChange('forms');
        }}
      />
    );
  }

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Top Page Header - Matching Lead Management Card Style */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                Data Collection
              </h1>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Collect, verify and organize prospect data before converting to leads.
              </p>
            </div>
          </div>

          {/* Header Primary Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setIsAddProspectOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Prospect</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('import_data')}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs transition-colors flex items-center gap-1.5"
            >
              <UploadCloud className="w-3.5 h-3.5 text-slate-500" />
              <span>Import CSV</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('forms')}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs transition-colors flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              <span>Manage Forms</span>
            </button>
          </div>
        </div>

        {/* 4 Interactive Tab Navigation matching layout */}
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 -mb-px">
            {[
              { id: 'collected_data' as const, label: 'Collected Data', icon: Database },
              { id: 'forms' as const, label: 'Forms', icon: FileText },
              { id: 'import_data' as const, label: 'Import Data', icon: UploadCloud },
              { id: 'capture_sources' as const, label: 'Capture Sources', icon: Layers }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`py-3.5 px-1 border-b-2 font-semibold text-xs transition flex items-center space-x-2 ${
                    isActive
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-gray-400'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Tab 1: Collected Data */}
        {activeTab === 'collected_data' && (
          <CollectedDataView
            onNavigateTab={(tab) => {
              if (tab === 'forms') handleTabChange('forms');
              else if (tab === 'import-data') handleTabChange('import_data');
              else if (tab === 'capture-sources') handleTabChange('capture_sources');
            }}
          />
        )}

        {/* Tab 2: Forms */}
        {activeTab === 'forms' && (
          <FormsManagementView
            onCreateForm={() => {
              setEditingForm(null);
              setIsBuildingForm(true);
            }}
            onEditForm={(form) => {
              setEditingForm(form);
              setIsBuildingForm(true);
            }}
            onPreviewForm={(form) => {
              window.open(`/forms/${form.slug}`, '_blank');
            }}
          />
        )}

        {/* Tab 3: Import Data */}
        {activeTab === 'import_data' && (
          <ImportDataView onImportComplete={() => handleTabChange('collected_data')} />
        )}

        {/* Tab 4: Capture Sources */}
        {activeTab === 'capture_sources' && (
          <CaptureSourcesView
            sources={sources}
            onToggleSource={handleToggleSource}
            onOpenSetup={(src) => setSelectedSourceForSetup(src)}
            onAddProspectClick={() => setIsAddProspectOpen(true)}
            onAddSourceClick={() => setIsAddSourceOpen(true)}
          />
        )}

        {/* Global Modals */}
        <AddProspectModal
          isOpen={isAddProspectOpen}
          onClose={() => setIsAddProspectOpen(false)}
          onSuccess={() => {
            setIsAddProspectOpen(false);
            if (activeTab === 'collected_data') {
              // Reload if currently on collected data
              window.location.reload();
            } else {
              handleTabChange('collected_data');
            }
          }}
        />

        <SourceSetupModal
          isOpen={!!selectedSourceForSetup}
          source={selectedSourceForSetup}
          onClose={() => setSelectedSourceForSetup(null)}
        />

        <AddSourceModal
          isOpen={isAddSourceOpen}
          onClose={() => setIsAddSourceOpen(false)}
          onSuccess={() => {
            setIsAddSourceOpen(false);
            loadSources();
          }}
        />
      </div>
    </PageContainer>
  );
}

export default function DataCollectionPage() {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <div className="py-20 text-center text-xs text-gray-500 font-medium">
            Loading Data Collection workspace...
          </div>
        </PageContainer>
      }
    >
      <DataCollectionContent />
    </Suspense>
  );
}
