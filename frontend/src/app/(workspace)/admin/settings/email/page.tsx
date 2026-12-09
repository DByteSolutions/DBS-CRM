'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useRolePreview } from '@/context/RolePreviewContext';
import {
  EmailConfigStatus,
  EmailNotificationSettings,
  EmailTemplateInfo,
  fetchEmailConfigStatus,
  fetchEmailTemplates,
  fetchNotificationSettings,
  sendTestEmail,
  updateNotificationSettings,
  verifyEmailConnection,
} from '@/lib/emailApi';

function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <Badge variant={ok ? 'success' : 'danger'}>
      {ok ? <CheckCircle2 className="w-3 h-3 mr-1" /> : <XCircle className="w-3 h-3 mr-1" />}
      {label}
    </Badge>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 text-right break-all">
        {value ?? '—'}
      </span>
    </div>
  );
}

export default function EmailConfigurationPage() {
  const { role } = useRolePreview();
  const isAuthorized = role === 'SUPER_ADMIN';

  const [status, setStatus] = useState<EmailConfigStatus | null>(null);
  const [templates, setTemplates] = useState<EmailTemplateInfo[]>([]);
  const [notifSettings, setNotifSettings] = useState<EmailNotificationSettings | null>(null);
  const [savingNotif, setSavingNotif] = useState(false);
  const [notifSaved, setNotifSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{ ok: boolean; error?: string } | null>(null);

  const [testOpen, setTestOpen] = useState(false);
  const [testRecipient, setTestRecipient] = useState('');
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [config, tpls, notif] = await Promise.all([
        fetchEmailConfigStatus(),
        fetchEmailTemplates().catch(() => [] as EmailTemplateInfo[]),
        fetchNotificationSettings().catch(() => null),
      ]);
      setStatus(config);
      setTemplates(tpls);
      setNotifSettings(notif);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load email configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthorized) void load();
  }, [isAuthorized, load]);

  const handleVerify = async () => {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await verifyEmailConnection();
      setVerifyResult({ ok: res.verification.ok, error: res.verification.error });
      await load();
    } catch (err) {
      setVerifyResult({
        ok: false,
        error: err instanceof Error ? err.message : 'Verification request failed.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const toggleTemplate = (id: string) => {
    setNotifSaved(false);
    setNotifSettings((prev) => {
      if (!prev) return prev;
      const disabled = prev.disabledTemplateIds.includes(id)
        ? prev.disabledTemplateIds.filter((t) => t !== id)
        : [...prev.disabledTemplateIds, id];
      return { ...prev, disabledTemplateIds: disabled };
    });
  };

  const handleSaveNotificationSettings = async () => {
    if (!notifSettings) return;
    setSavingNotif(true);
    setError(null);
    try {
      const saved = await updateNotificationSettings(notifSettings);
      setNotifSettings(saved);
      setNotifSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save notification settings.');
    } finally {
      setSavingNotif(false);
    }
  };

  const handleTestSend = async () => {
    if (!testRecipient.trim()) return;
    setTestSending(true);
    setTestResult(null);
    try {
      const res = await sendTestEmail(testRecipient.trim());
      setTestResult({
        ok: res.sent,
        message: res.sent
          ? `Test email accepted by the provider for ${res.accepted.join(', ')}.`
          : 'Test email could not be sent.',
      });
      await load();
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Test email failed.',
      });
    } finally {
      setTestSending(false);
    }
  };

  if (!isAuthorized) {
    return (
      <PageContainer>
        <PageHeader title="Email Configuration" />
        <Card>
          <CardContent className="py-10 text-center">
            <ShieldAlert className="w-10 h-10 mx-auto text-amber-500 mb-3" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Access Restricted
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Only Super Administrators can manage email configuration.
            </p>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="space-y-6">
        <PageHeader
          title="Email Configuration"
          description="SMTP provider settings, connection verification, test delivery, and notification templates. SMTP credentials are managed via server environment variables and are never exposed here."
          actions={
            <Link href="/admin/email-logs">
              <Button variant="outline" size="sm">
                View Email Logs
              </Button>
            </Link>
          }
        />

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-slate-500">
              Loading email configuration...
            </CardContent>
          </Card>
        ) : status ? (
          <>
            {/* Section A — Provider */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Email Provider (SMTP)</CardTitle>
                <StatusBadge ok={status.enabled && status.configured} label={status.enabled ? 'Enabled' : 'Disabled'} />
              </CardHeader>
              <CardContent>
                <Field label="Provider" value={`${status.providerLabel} (SMTP)`} />
                <Field label="SMTP Host" value={status.host ?? 'Not configured'} />
                <Field label="Port" value={status.port} />
                <Field
                  label="TLS Mode"
                  value={
                    <span className="inline-flex items-center gap-2">
                      {status.tlsMode}
                      {status.secure ? '(implicit)' : status.requireTLS ? '(STARTTLS required)' : ''}
                    </span>
                  }
                />
                <Field label="Authentication" value={status.authConfigured ? `Configured (${status.user ?? 'credentials'})` : 'Not configured'} />
                <Field label="Sender Name" value={status.fromName} />
                <Field label="Sender Address" value={status.fromAddress ?? 'Not configured'} />
                <Field label="Reply-To" value={status.replyTo ?? '—'} />
                <Field
                  label="Last Verification"
                  value={
                    status.lastVerification ? (
                      <span className="inline-flex items-center gap-2">
                        {new Date(status.lastVerification.at).toLocaleString()}
                        {status.lastVerification.ok ? (
                          <Badge variant="success" size="sm">OK</Badge>
                        ) : (
                          <Badge variant="danger" size="sm">Failed</Badge>
                        )}
                      </span>
                    ) : (
                      'Never run'
                    )
                  }
                />
                {status.testMode && (
                  <div className="mt-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                    EMAIL_TEST_MODE is enabled — outbound mail behavior may be restricted by provider policy.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Section B — Connection Testing */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Connection Testing</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-slate-500">
                  Test Connection verifies SMTP connectivity and authentication with the
                  provider. Send Test Email delivers a single message to an authorized
                  recipient you specify.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="outline"
                    onClick={handleVerify}
                    isLoading={verifying}
                    leftIcon={<RefreshCw className="w-4 h-4" />}
                    disabled={!status.enabled}
                  >
                    Test Connection
                  </Button>
                  <Button
                    onClick={() => setTestOpen(true)}
                    leftIcon={<Send className="w-4 h-4" />}
                    disabled={!status.enabled}
                  >
                    Send Test Email
                  </Button>
                </div>
                {verifyResult && (
                  <div
                    className={`p-3 rounded-lg border text-sm ${
                      verifyResult.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {verifyResult.ok
                      ? 'SMTP connection verified successfully.'
                      : verifyResult.error || 'SMTP connection verification failed.'}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Section C — Automatic Notifications */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Automatic Notifications</CardTitle>
                {notifSettings && (
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      checked={notifSettings.automaticEnabled}
                      onChange={(e) => {
                        setNotifSaved(false);
                        setNotifSettings({ ...notifSettings, automaticEnabled: e.target.checked });
                      }}
                    />
                    Automatic emails {notifSettings.automaticEnabled ? 'enabled' : 'disabled'}
                  </label>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-slate-500">
                  Automatic emails are triggered only by persisted CRM events and are
                  queued in Email Logs. The master switch stays off until you explicitly
                  enable it — no historical notifications are sent on activation.
                  Account invitations and password-reset links are transactional security
                  emails and are not affected by these toggles.
                </p>
                {notifSettings ? (
                  <>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                      {templates.map((t) => {
                        const disabled = notifSettings.disabledTemplateIds.includes(t.id);
                        const transactional =
                          t.id === 'account_invitation' ||
                          t.id === 'account_activation' ||
                          t.id === 'password_reset';
                        return (
                          <label
                            key={t.id}
                            className="flex items-center justify-between py-2.5 cursor-pointer"
                          >
                            <div>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 capitalize">
                                {t.id.replace(/_/g, ' ')}
                              </p>
                              <p className="text-xs text-slate-400">{t.id}</p>
                            </div>
                            <input
                              type="checkbox"
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                              checked={!disabled}
                              disabled={transactional}
                              onChange={() => toggleTemplate(t.id)}
                              title={transactional ? 'Transactional security email — always sent' : undefined}
                            />
                          </label>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-3">
                      <Button
                        size="sm"
                        onClick={handleSaveNotificationSettings}
                        isLoading={savingNotif}
                      >
                        Save Notification Settings
                      </Button>
                      {notifSaved && (
                        <span className="text-xs text-emerald-600 font-semibold">
                          Saved — takes effect within 30 seconds.
                        </span>
                      )}
                      {notifSettings.updatedByName && (
                        <span className="text-[11px] text-slate-400">
                          Last updated by {notifSettings.updatedByName}
                          {notifSettings.updatedAt
                            ? ` on ${new Date(notifSettings.updatedAt).toLocaleString()}`
                            : ''}
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">Notification settings unavailable.</p>
                )}
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>

      <Modal
        isOpen={testOpen}
        onClose={() => {
          setTestOpen(false);
          setTestResult(null);
        }}
        title="Send Test Email"
        description="Send a single SMTP test message to verify end-to-end delivery."
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setTestOpen(false)}
              disabled={testSending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleTestSend}
              isLoading={testSending}
              leftIcon={<Mail className="w-4 h-4" />}
              disabled={!testRecipient.includes('@')}
            >
              Send Test
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {testResult && (
            <div
              className={`p-3 rounded-lg border text-sm ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {testResult.message}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                From
              </label>
              <Input
                value={`${status?.fromName ?? 'Dream Byte Solutions'} <${status?.fromAddress ?? 'info@dreambytesolution.com'}>`}
                disabled
                readOnly
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Recipient Email
              </label>
              <Input
                type="email"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                placeholder="admin@dreambytesolutions.com"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-400 -mt-2">
            Use an authorized mailbox you control — this sends a real message through
            the configured provider.
          </p>
        </div>
      </Modal>
    </PageContainer>
  );
}
