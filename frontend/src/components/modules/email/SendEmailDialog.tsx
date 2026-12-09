'use client';

import React, { useEffect, useState } from 'react';
import { Mail, Send } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  EmailModule,
  fetchEmailTemplates,
  sendManualEmail,
  EmailTemplateInfo,
} from '@/lib/emailApi';

export interface SendEmailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  relatedModule: EmailModule;
  relatedRecordId: string;
  /** Pre-filled recipient address (record's email when known). */
  defaultTo?: string;
  /** Human-readable record label shown as context. */
  recordLabel?: string;
  onSent?: () => void;
}

export function SendEmailDialog({
  isOpen,
  onClose,
  relatedModule,
  relatedRecordId,
  defaultTo = '',
  recordLabel,
  onSent,
}: SendEmailDialogProps) {
  const [to, setTo] = useState(defaultTo);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [templates, setTemplates] = useState<EmailTemplateInfo[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTo(defaultTo);
    setSubject('');
    setMessage('');
    setTemplateId('');
    setError(null);
    setNotice(null);
    fetchEmailTemplates()
      .then(setTemplates)
      .catch(() => setTemplates([]));
  }, [isOpen, defaultTo]);

  const handleSend = async () => {
    setError(null);
    setNotice(null);
    if (!subject.trim() || !message.trim()) {
      setError('Subject and message are required.');
      return;
    }
    setSending(true);
    try {
      const result = await sendManualEmail({
        relatedModule,
        relatedRecordId,
        subject: subject.trim(),
        message: message.trim(),
        templateId: templateId || undefined,
      });
      if (result.sent) {
        setNotice('Email sent successfully.');
        onSent?.();
        setTimeout(onClose, 1200);
      } else if (result.queued) {
        setNotice(
          'Email service is currently disabled; your message was queued and will be delivered once SMTP is configured.'
        );
        onSent?.();
        setTimeout(onClose, 1800);
      } else {
        setError(result.error || 'The email could not be sent. Please try again.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Send Email"
      description={
        recordLabel
          ? `Compose an email related to ${recordLabel}. Sent from the company CRM mailbox.`
          : 'Compose an email sent from the company CRM mailbox.'
      }
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={sending}>
            Cancel
          </Button>
          <Button
            onClick={handleSend}
            isLoading={sending}
            leftIcon={<Send className="w-4 h-4" />}
            disabled={!subject.trim() || !message.trim()}
          >
            Send Email
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              From
            </label>
            <Input value="Dream Byte Solutions" disabled readOnly />
            <p className="mt-1 text-[11px] text-slate-400 font-mono">info@dreambytesolution.com</p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              To
            </label>
            <Input value={to} disabled readOnly />
            <p className="mt-1 text-[11px] text-slate-400">
              Recipient is taken from the CRM record and cannot be changed here.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            Subject
          </label>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Email subject"
            maxLength={300}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            Message
          </label>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your message..."
            rows={7}
            maxLength={20000}
          />
        </div>

        {templates.length > 0 && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Template (optional)
            </label>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1F2937] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">No template — plain message</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
        )}

        <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
          <Mail className="w-3.5 h-3.5" />
          Emails are sent from the configured company sender identity and recorded
          in the CRM activity history.
        </p>
      </div>
    </Modal>
  );
}
