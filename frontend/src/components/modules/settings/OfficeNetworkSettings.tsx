'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Wifi,
  ShieldAlert,
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Ban,
  Edit3,
  History,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import {
  approveOfficeNetwork,
  createOfficeNetwork,
  disableOfficeNetwork,
  fetchOfficeNetworkAudit,
  fetchOfficeNetworks,
  OfficeNetworkAuditEvent,
  OfficeNetworkPolicy,
  OfficeNetworkRecord,
  OfficeNetworkStatus,
  updateOfficeNetwork,
  updateOfficeNetworkPolicy,
  verifyOfficeNetworkConnection,
} from '@/lib/officeNetworkApi';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

const STATUS_BADGE_MAP: Record<OfficeNetworkStatus, { label: string; cls: string }> = {
  PENDING_VERIFICATION: {
    label: 'Pending Verification',
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#FBBF24] dark:border-[#F59E0B]/30',
  },
  PENDING_APPROVAL: {
    label: 'Pending Approval',
    cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:border-[#06B6D4]/30',
  },
  ACTIVE: {
    label: 'Active',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:border-[#10B981]/30',
  },
  REVIEW_REQUIRED: {
    label: 'Security Review Required',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-[#EF4444]/15 dark:text-[#F87171] dark:border-[#EF4444]/30',
  },
  DISABLED: {
    label: 'Disabled',
    cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#1F2937] dark:text-[#94A3B8] dark:border-[#334155]',
  },
  REJECTED: {
    label: 'Rejected',
    cls: 'bg-red-50 text-red-700 border-red-200 dark:bg-[#EF4444]/15 dark:text-[#F87171] dark:border-[#EF4444]/30',
  },
  EXPIRED: {
    label: 'Expired',
    cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#1F2937] dark:text-[#94A3B8] dark:border-[#334155]',
  },
};

export const OfficeNetworkSettings: React.FC = () => {
  const [policy, setPolicy] = useState<OfficeNetworkPolicy | null>(null);
  const [networks, setNetworks] = useState<OfficeNetworkRecord[]>([]);
  const [auditEvents, setAuditEvents] = useState<OfficeNetworkAuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [policyBusy, setPolicyBusy] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add / Edit Drawer Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNetwork, setEditingNetwork] = useState<OfficeNetworkRecord | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    provider: '',
    officeLocationId: 'Head Office',
    publicAddress: '',
    verificationMethod: 'TRUSTED_PUBLIC_IP' as 'TRUSTED_PUBLIC_IP' | 'OFFICE_GATEWAY_PROOF',
    sharedNetworkRisk: false,
    securityReviewCompleted: false,
    verificationNotes: '',
  });
  const [savingForm, setSavingForm] = useState(false);

  // Approve / Security Review Modal State
  const [approveTarget, setApproveTarget] = useState<OfficeNetworkRecord | null>(null);
  const [approveForm, setApproveForm] = useState({
    securityReviewCompleted: false,
    isDedicated: false,
    isStatic: false,
    verificationNotes: '',
    error: '' as string | null,
  });
  const [approvingBusy, setApprovingBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [reg, audit] = await Promise.all([
        fetchOfficeNetworks(),
        fetchOfficeNetworkAudit(30),
      ]);
      setPolicy(reg.policy);
      setNetworks(reg.networks);
      setAuditEvents(audit.items);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load office network configuration.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleTogglePolicy = async (
    field: keyof Pick<
      OfficeNetworkPolicy,
      | 'enabled'
      | 'applyToWfo'
      | 'applyToHybridOfficeDays'
      | 'allowStandardWfhCheckIn'
      | 'allowStandardFieldWorkCheckIn'
      | 'enableManualReverification'
    >,
    value: boolean
  ) => {
    if (!policy) return;
    setPolicyBusy(true);
    setBanner(null);
    try {
      const updated = await updateOfficeNetworkPolicy({ [field]: value });
      setPolicy(updated);
      setBanner({ type: 'success', text: 'Office network attendance policy updated.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update policy.',
      });
    } finally {
      setPolicyBusy(false);
    }
  };

  const handleSaveFailureMessage = async () => {
    if (!policy) return;
    setPolicyBusy(true);
    setBanner(null);
    try {
      const updated = await updateOfficeNetworkPolicy({
        failureMessage: policy.failureMessage,
      });
      setPolicy(updated);
      setBanner({ type: 'success', text: 'Verification failure message saved.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save failure message.',
      });
    } finally {
      setPolicyBusy(false);
    }
  };

  const openCreateModal = () => {
    setEditingNetwork(null);
    setFormState({
      name: '',
      provider: '',
      officeLocationId: 'Head Office',
      publicAddress: '',
      verificationMethod: 'TRUSTED_PUBLIC_IP',
      sharedNetworkRisk: false,
      securityReviewCompleted: false,
      verificationNotes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (net: OfficeNetworkRecord) => {
    setEditingNetwork(net);
    setFormState({
      name: net.name,
      provider: net.provider,
      officeLocationId: net.officeLocationId || 'Head Office',
      publicAddress: net.publicAddress,
      verificationMethod: net.verificationMethod,
      sharedNetworkRisk: net.sharedNetworkRisk,
      securityReviewCompleted: net.securityReviewCompleted,
      verificationNotes: net.verificationNotes || '',
    });
    setModalOpen(true);
  };

  const handleSaveNetwork = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    setBanner(null);
    try {
      if (editingNetwork) {
        await updateOfficeNetwork(editingNetwork.id, formState);
        setBanner({ type: 'success', text: 'Office network updated.' });
      } else {
        await createOfficeNetwork(formState);
        setBanner({
          type: 'success',
          text: 'Office network candidate added (inactive until verified & approved).',
        });
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save office network.',
      });
    } finally {
      setSavingForm(false);
    }
  };

  const handleVerifyConnection = async (net: OfficeNetworkRecord) => {
    setBusyId(net.id);
    setBanner(null);
    try {
      const res = await verifyOfficeNetworkConnection(net.id);
      let text: string;
      if (res.matched) {
        text = `Your current connection (${res.observedIpMasked ?? 'verified IP'}) matches the authorized office network.`;
      } else if (res.sourceCategory === 'UNRESOLVED' || !res.observedIpMasked) {
        text = 'The original client IP could not be verified securely. Attendance verification has been withheld.';
      } else if (res.isInternalProxyIp || res.sourceCategory === 'INTERNAL_PROXY_IP') {
        text = `The backend is receiving an internal hosting IP (${res.observedIpMasked}) instead of the verified client IP. Office network verification is unavailable. Check the trusted proxy configuration.`;
      } else if (res.isLocalOrPrivate || res.sourceCategory === 'LOCALHOST') {
        text = `Local development connection detected (${res.observedIpMasked}). Verify the public office IP through a deployed backend.`;
      } else {
        text = `Your current internet connection (${res.observedIpMasked}) does not match this registered office network (${net.publicAddress}).`;
      }
      setBanner({
        type: res.matched ? 'success' : 'error',
        text,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Connection verification failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const openApproveModal = (net: OfficeNetworkRecord) => {
    setApproveTarget(net);
    setApproveForm({
      securityReviewCompleted: net.securityReviewCompleted,
      isDedicated: Boolean(net.isDedicated),
      isStatic: Boolean(net.isStatic),
      verificationNotes: net.verificationNotes || '',
      error: null,
    });
  };

  const handleConfirmApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    setApprovingBusy(true);
    setApproveForm((prev) => ({ ...prev, error: null }));
    setBanner(null);
    try {
      await approveOfficeNetwork(approveTarget.id, {
        securityReviewCompleted: approveForm.securityReviewCompleted,
        isDedicated: approveForm.isDedicated,
        isStatic: approveForm.isStatic,
        verificationNotes: approveForm.verificationNotes,
      });
      setBanner({ type: 'success', text: `${approveTarget.name} approved and activated.` });
      setApproveTarget(null);
      await loadAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Approval blocked.';
      setApproveForm((prev) => ({ ...prev, error: msg }));
      setBanner({ type: 'error', text: msg });
    } finally {
      setApprovingBusy(false);
    }
  };

  const handleDisable = async (net: OfficeNetworkRecord) => {
    setBusyId(net.id);
    setBanner(null);
    try {
      await disableOfficeNetwork(net.id, 'Disabled by administrator');
      setBanner({ type: 'success', text: `${net.name} disabled.` });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to disable network.',
      });
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !policy) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#111827] p-8 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
        <span>Loading Office Network Verification settings...</span>
      </div>
    );
  }

  const activeCount = networks.filter((n) => n.status === 'ACTIVE' && n.isEnabled).length;
  const reviewCount = networks.filter((n) => n.status === 'REVIEW_REQUIRED').length;

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-center gap-2 ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-[#EF4444]/30 dark:bg-[#EF4444]/15 dark:text-[#F87171]'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* A. Policy Configuration Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-5 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-[#334155] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-[#6366F1]/15 text-indigo-600 dark:text-[#818CF8] flex items-center justify-center shrink-0">
              <Wifi className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                Office Network Attendance Verification
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Verify authorized office internet connections before allowing automatic attendance for
                employees working from office.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`px-2.5 py-1 rounded-full border font-semibold ${
                policy?.effectiveEnforcementEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-[#334155] dark:bg-[#1F2937] dark:text-[#94A3B8]'
              }`}
            >
              Enforcement: {policy?.effectiveEnforcementEnabled ? 'Active for WFO' : 'Disabled'}
              {policy && policy.enabled && !policy.envFlagEnabled ? ' (Env Kill-Switch Off)' : ''}
            </span>
            <span className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#1F2937] font-semibold text-slate-700 dark:text-[#CBD5E1]">
              Approved Networks: {activeCount}
            </span>
            {reviewCount > 0 && (
              <span className="px-2.5 py-1 rounded-full border border-rose-200 dark:border-[#EF4444]/30 bg-rose-50 dark:bg-[#EF4444]/15 font-semibold text-rose-700 dark:text-[#F87171]">
                Review Required: {reviewCount}
              </span>
            )}
          </div>
        </div>

        {policy && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  key: 'enabled' as const,
                  label: 'Enable Office Network Attendance',
                  desc: 'Require active office network verification for WFO check-ins (requires >= 1 Active network)',
                },
                {
                  key: 'applyToWfo' as const,
                  label: 'Apply Verification to WFO',
                  desc: 'Enforce office egress verification for In Office employees',
                },
                {
                  key: 'applyToHybridOfficeDays' as const,
                  label: 'Apply Verification to Hybrid Office Days',
                  desc: 'Enforce on scheduled Hybrid office days; remote days remain unrestricted',
                },
                {
                  key: 'allowStandardWfhCheckIn' as const,
                  label: 'Allow Standard WFH Check-in',
                  desc: 'Employees with approved WFH check in automatically without office Wi-Fi',
                },
                {
                  key: 'allowStandardFieldWorkCheckIn' as const,
                  label: 'Allow Standard Field Work Check-in',
                  desc: 'Field Work employees check in automatically from any network',
                },
                {
                  key: 'enableManualReverification' as const,
                  label: 'Enable Manual Network Reverification',
                  desc: 'Allow logged-in WFO employees to click Verify Office Network upon arrival',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50/70 dark:bg-[#1F2937]/60 p-3.5 cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                      {item.desc}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={policy[item.key]}
                    disabled={policyBusy}
                    onChange={(e) => void handleTogglePolicy(item.key, e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] block">
                Network Verification Failure Message
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={policy.failureMessage}
                  onChange={(e) =>
                    setPolicy((prev) => (prev ? { ...prev, failureMessage: e.target.value } : prev))
                  }
                  className="flex-1 rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1F2937] px-3 py-2 text-xs text-slate-900 dark:text-[#F8FAFC]"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  isLoading={policyBusy}
                  onClick={() => void handleSaveFailureMessage()}
                >
                  Save Message
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#94A3B8] pt-1">
              <span>
                Policy Last Updated By: <strong className="text-slate-700 dark:text-[#CBD5E1]">{policy.updatedByName || 'System'}</strong>
              </span>
              {policy.updatedAt && (
                <span>
                  Last Updated At: {new Date(policy.updatedAt).toLocaleString('en-IN')}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* B. Authorized Office Networks Registry */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#111827] overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-[#334155] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Authorized Office Networks
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Only networks in <strong>Active</strong> state authorize WFO automatic check-in.
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={openCreateModal}
          >
            Add Network
          </Button>
        </div>

        {banner && (
          <div
            className={`mx-5 mt-3 rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
              banner.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-[#EF4444]/30 dark:bg-[#EF4444]/15 dark:text-[#F87171]'
            }`}
          >
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-[#1F2937] border-b border-slate-200 dark:border-[#334155] text-slate-600 dark:text-[#CBD5E1] uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-4 py-3">Network</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Public IP</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Verified</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#334155]">
              {networks.map((net) => {
                const badge = STATUS_BADGE_MAP[net.status];
                const isBusy = busyId === net.id;
                return (
                  <tr key={net.id} className="hover:bg-slate-50/70 dark:hover:bg-[#1F2937]/60">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-1.5">
                        <span>{net.name}</span>
                        {net.sharedNetworkRisk && !net.securityReviewCompleted && (
                          <span title="Proxy / shared IP risk — security review required">
                            <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                          </span>
                        )}
                      </div>
                      {net.verificationNotes && (
                        <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] max-w-xs truncate mt-0.5">
                          {net.verificationNotes}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 dark:text-[#CBD5E1]">{net.provider}</td>
                    <td className="px-4 py-3.5 font-mono text-slate-800 dark:text-[#F8FAFC]">
                      {net.publicAddress}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500 dark:text-[#94A3B8]">
                      <div>
                        {net.lastVerifiedAt
                          ? new Date(net.lastVerifiedAt).toLocaleString('en-IN')
                          : 'Never'}
                      </div>
                      {net.lastObservedIp && (
                        <div className="text-[10px] font-mono text-slate-400 dark:text-[#64748B] mt-0.5">
                          Last observed: {net.lastObservedIp}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleVerifyConnection(net)}
                          title="Test current connection against this IP"
                        >
                          <RefreshCw className={`w-3 h-3 ${isBusy ? 'animate-spin' : ''}`} />
                          <span>Verify</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => openEditModal(net)}
                        >
                          <Edit3 className="w-3 h-3" />
                        </Button>
                        {net.status !== 'ACTIVE' ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => openApproveModal(net)}
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>Approve</span>
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void handleDisable(net)}
                          >
                            <Ban className="w-3 h-3" />
                            <span>Disable</span>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* C. Verification Audit History */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#111827] overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-[#334155] flex items-center gap-2">
          <History className="w-4 h-4 text-indigo-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            Recent WFO Network Verification Events
          </h3>
        </div>
        {auditEvents.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
            No network verification events recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-[#1F2937] border-b border-slate-200 dark:border-[#334155] text-slate-600 dark:text-[#CBD5E1] uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Work Mode</th>
                  <th className="px-4 py-2.5">Decision</th>
                  <th className="px-4 py-2.5">Outcome</th>
                  <th className="px-4 py-2.5">Network / Masked IP</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#334155]">
                {auditEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-[#F8FAFC]">
                      {ev.employeeName || ev.employeeCode || ev.employeeId}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-[#CBD5E1]">
                      {ev.effectiveWorkMode}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700 dark:text-[#CBD5E1]">
                      {ev.decision}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 dark:text-[#CBD5E1]">
                      {ev.checkInOutcome}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 dark:text-[#94A3B8]">
                      {ev.matchedNetworkName || ev.sourceIpMasked || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 dark:text-[#94A3B8]">
                      {new Date(ev.verifiedAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Network Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingNetwork ? `Edit ${editingNetwork.name}` : 'Add Office Network Candidate'}
        description="Registered networks start inactive and must be verified and approved before authorizing WFO check-ins."
      >
        <form onSubmit={(e) => void handleSaveNetwork(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1">
                Network Name
              </label>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                placeholder="e.g. Airtel Office Internet"
                className="w-full rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1F2937] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1">
                ISP / Provider
              </label>
              <input
                type="text"
                required
                value={formState.provider}
                onChange={(e) => setFormState((s) => ({ ...s, provider: e.target.value }))}
                placeholder="e.g. Bharti Airtel Ltd."
                className="w-full rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1F2937] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1">
                Public IPv4 / IPv6 Address
              </label>
              <input
                type="text"
                required
                value={formState.publicAddress}
                onChange={(e) => setFormState((s) => ({ ...s, publicAddress: e.target.value }))}
                placeholder="e.g. 106.219.144.130"
                className="w-full rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1F2937] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1">
                Office Location
              </label>
              <input
                type="text"
                value={formState.officeLocationId}
                onChange={(e) => setFormState((s) => ({ ...s, officeLocationId: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1F2937] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={formState.sharedNetworkRisk}
                onChange={(e) => setFormState((s) => ({ ...s, sharedNetworkRisk: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>Flagged as shared / possible proxy / CGNAT (requires security review)</span>
            </label>

            {formState.sharedNetworkRisk && (
              <label className="flex items-center gap-2 text-xs text-emerald-700 dark:text-[#34D399] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.securityReviewCompleted}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, securityReviewCompleted: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                <span>Security review completed (confirmed dedicated office egress)</span>
              </label>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1">
              Verification Notes
            </label>
            <textarea
              rows={3}
              value={formState.verificationNotes}
              onChange={(e) => setFormState((s) => ({ ...s, verificationNotes: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1F2937] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingForm}>
              {editingNetwork ? 'Save Changes' : 'Save Candidate'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Approve & Security Review Modal */}
      <Modal
        isOpen={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title={approveTarget ? `Approve ${approveTarget.name}` : 'Approve Office Network'}
        description="Confirm network verification and security checks before activating this egress IP for WFO attendance."
      >
        {approveTarget && (
          <form onSubmit={(e) => void handleConfirmApprove(e)} className="space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#1F2937] p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[#94A3B8]">Provider</span>
                <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {approveTarget.provider}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[#94A3B8]">Public IP</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {approveTarget.publicAddress}
                </span>
              </div>
            </div>

            {approveTarget.sharedNetworkRisk && (
              <div className="rounded-xl border border-rose-200 dark:border-[#EF4444]/30 bg-rose-50 dark:bg-[#EF4444]/10 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-[#F87171]">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Security Review Required (Proxy / Shared-IP Risk)</span>
                </div>
                <p className="text-[11px] text-rose-800/90 dark:text-[#CBD5E1] leading-relaxed">
                  This connection was flagged as a possible public proxy or shared ISP egress. Confirm
                  that it is exclusively controlled by the office before activating.
                </p>
                <label className="flex items-start gap-2 text-xs font-semibold text-rose-900 dark:text-[#F8FAFC] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={approveForm.securityReviewCompleted}
                    onChange={(e) =>
                      setApproveForm((s) => ({ ...s, securityReviewCompleted: e.target.checked }))
                    }
                    className="mt-0.5 h-4 w-4 rounded border-rose-300 text-indigo-600"
                  />
                  <span>Security review completed (confirmed dedicated office egress)</span>
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={approveForm.isStatic}
                  onChange={(e) => setApproveForm((s) => ({ ...s, isStatic: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Static IP confirmed</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={approveForm.isDedicated}
                  onChange={(e) => setApproveForm((s) => ({ ...s, isDedicated: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Dedicated to office confirmed</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1">
                Approval / Review Notes
              </label>
              <textarea
                rows={2}
                value={approveForm.verificationNotes}
                onChange={(e) =>
                  setApproveForm((s) => ({ ...s, verificationNotes: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1F2937] px-3 py-2 text-xs"
              />
            </div>

            {approveForm.error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-[#EF4444]/30 dark:bg-[#EF4444]/15 px-3 py-2 text-xs text-rose-700 dark:text-[#F87171]">
                {approveForm.error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setApproveTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={approvingBusy}
                disabled={approveTarget.sharedNetworkRisk && !approveForm.securityReviewCompleted}
              >
                Confirm &amp; Activate
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
