'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Building2,
  Calendar,
  Camera,
  ChevronRight,
  Mail,
  Phone,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  User,
  UserCheck,
} from 'lucide-react';
import {
  AdminProfileOverview,
  removeAdminAvatar,
  resolveBackendAssetUrl,
  uploadAdminAvatar,
} from '@/lib/adminProfileApi';
import { useAuth } from '@/context/AuthContext';

export type AdminProfileTab =
  | 'profile'
  | 'security'
  | 'preferences'
  | 'portal-settings'
  | 'activity';

interface AdminProfileShellProps {
  activeTab: AdminProfileTab;
  title: string;
  subtitle: string;
  overview: AdminProfileOverview;
  onOverviewChange: (next: AdminProfileOverview) => void;
  hideIdentityCard?: boolean;
  rightBadgeMode?: 'access' | 'status';
  children: React.ReactNode;
}

const TABS: Array<{
  id: AdminProfileTab;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresSettings?: boolean;
}> = [
  { id: 'profile', label: 'My Profile', href: '/admin/profile', icon: User },
  { id: 'security', label: 'Security', href: '/admin/profile/security', icon: Shield },
  {
    id: 'preferences',
    label: 'Preferences',
    href: '/admin/profile/preferences',
    icon: SlidersHorizontal,
  },
  {
    id: 'portal-settings',
    label: 'Portal Settings',
    href: '/admin/profile/portal-settings',
    icon: Settings,
    requiresSettings: true,
  },
  {
    id: 'activity',
    label: 'Activity & Sessions',
    href: '/admin/profile/activity',
    icon: Activity,
  },
];

export function AdminProfileShell({
  activeTab,
  title,
  subtitle,
  overview,
  onOverviewChange,
  hideIdentityCard = false,
  rightBadgeMode = 'access',
  children,
}: AdminProfileShellProps) {
  const { refreshSession } = useAuth();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const { profile, summary } = overview;
  const avatarSrc = resolveBackendAssetUrl(profile.avatarUrl);
  const currentTabLabel = TABS.find((t) => t.id === activeTab)?.label;

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('Profile photo must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setAvatarBusy(true);
        setAvatarError(null);
        const res = await uploadAdminAvatar({
          fileName: file.name,
          mimeType: file.type,
          fileBase64: String(reader.result || ''),
        });
        onOverviewChange({
          ...overview,
          profile: { ...overview.profile, avatarUrl: res.avatarUrl },
        });
        await refreshSession();
      } catch (err) {
        setAvatarError(err instanceof Error ? err.message : 'Failed to upload profile photo.');
      } finally {
        setAvatarBusy(false);
        if (fileRef.current) fileRef.current.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = async () => {
    try {
      setAvatarBusy(true);
      setAvatarError(null);
      await removeAdminAvatar();
      onOverviewChange({
        ...overview,
        profile: { ...overview.profile, avatarUrl: '' },
      });
      await refreshSession();
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Failed to remove profile photo.');
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Breadcrumb & Page Heading */}
      <div>
        <div className="flex items-center gap-1.5 text-xs text-[#64718A] mb-1.5">
          <Link href="/admin" className="hover:text-[#3546F3]">
            Administration
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/admin/profile" className="hover:text-[#3546F3]">
            Admin Profile
          </Link>
          {activeTab !== 'profile' && currentTabLabel && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#202844]">{currentTabLabel}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] text-[#3546F3] flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#202844]">{title}</h1>
            <p className="text-xs text-[#64718A]">{subtitle}</p>
          </div>
        </div>
      </div>

      {avatarError && (
        <div className="px-4 py-2.5 rounded-xl bg-[#FFEAF0] border border-[#FBCFE8] text-xs text-[#DC526A]">
          {avatarError}
        </div>
      )}

      {/* Identity Card */}
      {!hideIdentityCard && (
        <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={profile.fullName}
                  className="w-20 h-20 rounded-2xl object-cover border border-[#E6E9F5]"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#3546F3] to-[#0CA58A] text-white flex items-center justify-center text-2xl font-bold">
                  {profile.initials}
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarUpload}
              />
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => fileRef.current?.click()}
                title="Upload / Replace Personal Photo"
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#3546F3] text-white border-2 border-white shadow-sm flex items-center justify-center hover:opacity-95 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              {avatarSrc && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={handleRemoveAvatar}
                  title="Remove Personal Photo"
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-white text-[#DC526A] border border-[#FBCFE8] shadow-sm flex items-center justify-center hover:bg-[#FFEAF0] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#202844]">{profile.fullName}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EEF2FF] text-[#3546F3]">
                  {summary.role}
                </span>
              </div>
              <p className="text-xs text-[#64718A]">
                {profile.designation} | {profile.organizationName}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64718A]">
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-[#3546F3]" /> {profile.email}
                </span>
                {profile.workPhone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#0CA58A]" /> {profile.workPhone}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-[#64718A]" />
                  <Calendar className="w-3 h-3 hidden" />
                  Joined: {profile.joinDate}
                </span>
              </div>
            </div>
          </div>

          {rightBadgeMode === 'access' ? (
            <div className="px-4 py-3 rounded-xl bg-[#E5F8F3] border border-[#B6EDE1] flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#0CA58A]" />
              <div>
                <p className="text-xs font-bold text-[#202844]">Admin Access</p>
                <p className="text-[11px] text-[#065F46]">{summary.accessLevel}</p>
              </div>
            </div>
          ) : (
            <div className="px-4 py-3 rounded-xl bg-[#E5F8F3] border border-[#B6EDE1] flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#0CA58A]" />
              <div>
                <p className="text-xs font-bold text-[#202844]">Account Status</p>
                <p className="text-[11px] font-semibold text-[#0CA58A]">
                  ● {profile.accountStatus}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5 Horizontal Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {TABS.filter((t) => !t.requiresSettings || summary.canManagePortalSettings).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                active
                  ? 'bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white shadow-sm'
                  : 'bg-white border border-[#E6E9F5] text-[#202844] hover:bg-[#F7F8FF]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>

      {children}
    </div>
  );
}
