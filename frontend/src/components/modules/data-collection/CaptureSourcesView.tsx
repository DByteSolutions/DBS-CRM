'use client';

import React from 'react';
import {
  Globe,
  Layout,
  Share2,
  Users,
  Megaphone,
  Edit3,
  Code,
  Link as LinkIcon,
  QrCode,
  Cpu,
  ArrowRight,
  Database,
  ShieldCheck,
  ArrowRightLeft,
  Briefcase,
  Zap,
} from 'lucide-react';
import { CaptureSourceRecord } from '@/lib/dataCollectionApi';

interface CaptureSourcesViewProps {
  sources: CaptureSourceRecord[];
  onToggleSource: (sourceId: string, currentStatus: string) => void;
  onOpenSetup: (source: CaptureSourceRecord) => void;
  onAddProspectClick: () => void;
  onAddSourceClick: () => void;
}

const SOURCE_ICON_MAP: Record<string, React.ElementType> = {
  meta_ads: Zap,
  website: Globe,
  landing_page: Layout,
  linkedin: Share2,
  referral: Users,
  campaign: Megaphone,
  manual: Edit3,
  embedded: Code,
  link: LinkIcon,
  qr: QrCode,
  api: Cpu
};

export const CaptureSourcesView: React.FC<CaptureSourcesViewProps> = ({
  sources,
  onToggleSource,
  onOpenSetup,
  onAddProspectClick,
  onAddSourceClick
}) => {
  return (
    <div className="space-y-8 font-sans">
      {/* Top Source Cards Grid (2 columns on medium, 3 columns on large) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {sources.map((src) => {
          const Icon = SOURCE_ICON_MAP[src.type] || Globe;
          const isActive = src.status === 'Active';

          return (
            <div
              key={src._id}
              className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                {/* Header: Icon, Title, and Active Toggle */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-bold text-gray-900 leading-tight">{src.name}</h3>
                        {(src.type === 'meta_ads' || /meta|facebook/i.test(src.name)) && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 border border-blue-200">
                            Live Webhook
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">{src.description}</p>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <label className="relative inline-flex items-center cursor-pointer ml-2 flex-shrink-0">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={() => onToggleSource(src._id, src.status)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
              </div>

              {/* Bottom: Count and Action Link */}
              <div className="pt-5 mt-4 border-t border-gray-100 flex items-center justify-between">
                <div>
                  <span className="text-sm font-bold text-gray-900">{src.prospectsCount || 0}</span>
                  <span className="text-xs text-gray-400 ml-1.5 font-medium">Leads</span>
                </div>

                {src.type === 'manual' ? (
                  <button
                    type="button"
                    onClick={onAddProspectClick}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                  >
                    <span>Add Prospect</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenSetup(src)}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                  >
                    <span>View Setup</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Complete Workflow Banner matching layout reference */}
      <div className="bg-white rounded-xl border border-gray-200 p-7 shadow-xs">
        <div className="mb-6 flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900">Data Collection — Complete Workflow</h3>
            <p className="text-xs text-gray-500">
              End-to-end flow from raw prospect ingestion to verified active leads
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
          {/* Step 1 */}
          <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/60 flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mb-3">
              <Database className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-gray-900">Collect Data</h4>
            <p className="text-[11px] text-gray-500 mt-1">
              Add via forms, CSV import, or connected capture sources
            </p>
          </div>

          {/* Step 2 */}
          <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/60 flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mb-3">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-gray-900">Verify & Review</h4>
            <p className="text-[11px] text-gray-500 mt-1">
              Check contact details, score quality, and eliminate duplicates
            </p>
          </div>

          {/* Step 3 */}
          <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/60 flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mb-3">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-gray-900">Convert to Lead</h4>
            <p className="text-[11px] text-gray-500 mt-1">
              Create an active Lead record linked back to originating prospect
            </p>
          </div>

          {/* Step 4 */}
          <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/60 flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
              <Briefcase className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-gray-900">Manage Lead</h4>
            <p className="text-[11px] text-gray-500 mt-1">
              Track activities, log calls, schedule follow-ups and win deals
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
