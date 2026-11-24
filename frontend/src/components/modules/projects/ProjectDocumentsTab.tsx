'use client';

/**
 * Dream Byte Solutions — Project Documents & Vault Stubs Tab
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React from 'react';
import {
  FileText,
  Download,
  Lock,
  UploadCloud,
  FileCheck,
  Shield,
  Info,
} from 'lucide-react';
import { Project } from '@/types/projects';
import { formatDisplayDate } from '@/lib/taskSelectors';

interface ProjectDocumentsTabProps {
  project: Project;
}

export function ProjectDocumentsTab({ project }: ProjectDocumentsTabProps) {
  return (
    <div className="space-y-4">
      {/* Informative Security Banner */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
        <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <div className="space-y-0.5 text-xs">
          <span className="font-semibold text-slate-800">
            Enterprise Document Vault Architecture
          </span>
          <p className="text-slate-500 leading-relaxed">
            Direct file upload and object storage encryption will activate in the dedicated Document Vault step. Below are verified metadata records tied to this project delivery contract.
          </p>
        </div>
      </div>

      {/* Upload Disabled Notice */}
      <div className="p-4 rounded-2xl border border-dashed border-slate-200 bg-white text-center space-y-2">
        <UploadCloud className="w-8 h-8 text-slate-300 mx-auto" />
        <span className="text-xs font-semibold text-slate-700 block">
          Secure file upload coming later
        </span>
        <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
          Files will support signed URLs, S3/GCS bucket retention, and granular ReBAC download permissions.
        </p>
      </div>

      {/* Existing Documents List */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
          Attached Agreements & Deliverable Documents ({project.documents.length})
        </h4>

        {project.documents.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 italic">
            No signed contractual documents uploaded for this project yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {project.documents.map((doc) => (
              <div
                key={doc.id}
                className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <div className="p-2 rounded-lg bg-indigo-50 text-indigo-700 mt-0.5">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                      {doc.category}
                    </span>
                    <h5 className="text-xs font-bold text-slate-900 mt-1">{doc.title}</h5>
                    <span className="text-[11px] font-mono text-slate-500 block">
                      {doc.fileName} ({doc.fileSize})
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-1">
                      Uploaded {formatDisplayDate(doc.uploadedAt)} by {doc.uploadedBy}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 transition-colors"
                  title="Verified Document Record"
                >
                  <FileCheck className="w-4 h-4 text-emerald-600" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
