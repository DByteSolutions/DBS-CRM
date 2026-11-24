'use client';

import React, { useState } from 'react';
import {
  FileText,
  Phone,
  Users,
  MessageSquare,
  Mail,
  Calendar,
  AlertCircle,
  Clock,
  ArrowRight,
} from 'lucide-react';
import Link from 'next/link';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Client } from '@/types/clients';
import { useClients } from '@/context/ClientContext';

interface ClientNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: Client | null;
}

const CHANNELS = [
  { id: 'Meeting', label: 'In-Person / Video Meeting', icon: Users },
  { id: 'Phone Call', label: 'Phone Call', icon: Phone },
  { id: 'WhatsApp', label: 'WhatsApp', icon: MessageSquare },
  { id: 'Email', label: 'Email Communication', icon: Mail },
  { id: 'System Note', label: 'Internal Account Note', icon: FileText },
] as const;

export function ClientNotesModal({
  isOpen,
  onClose,
  client,
}: ClientNotesModalProps) {
  const { addClientNote } = useClients();

  const [channel, setChannel] = useState<'Phone Call' | 'Meeting' | 'WhatsApp' | 'Email' | 'System Note'>('Meeting');
  const [details, setDetails] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;

    if (!details.trim()) {
      setError('Please provide a summary of the discussion or note.');
      return;
    }

    addClientNote(client.id, {
      channel,
      details: details.trim(),
      nextAction: nextAction.trim() || undefined,
      followUpDate: followUpDate || undefined,
    });

    // Reset state & close
    setDetails('');
    setNextAction('');
    setFollowUpDate('');
    setError('');
    onClose();
  };

  if (!client) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Record Note / Activity — ${client.companyName}`}
      description={`Add a meeting summary, discussion note, or follow-up item for ${client.clientCode}.`}
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-indigo-500" />
            <span>Need to schedule a formal event?</span>
            <Link
              href="/calendar"
              className="text-indigo-600 hover:underline font-semibold inline-flex items-center gap-0.5"
            >
              <span>Calendar</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSubmit}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
            >
              Save Note to Timeline
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Communication Channel Selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 block">
            Interaction Type / Channel
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CHANNELS.map((ch) => {
              const Icon = ch.icon;
              const isSelected = channel === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannel(ch.id)}
                  className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                    isSelected
                      ? 'bg-indigo-50 border-indigo-400 text-indigo-700 font-semibold ring-1 ring-indigo-400'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <span className="truncate">{ch.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Discussion Summary (Required) */}
        <FormField label="Discussion Summary / Notes" required error={error}>
          <Textarea
            value={details}
            onChange={(e) => {
              setDetails(e.target.value);
              if (error) setError('');
            }}
            placeholder="Record key meeting outcomes, feedback, scope clarifications, or client requests..."
            rows={4}
          />
        </FormField>

        {/* Next Action & Follow-up Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Next Action Item (Optional)">
            <Input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="e.g. Deliver revised architecture diagram"
            />
          </FormField>

          <FormField label="Target Follow-up Date (Optional)">
            <Input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
            />
          </FormField>
        </div>
      </form>
    </Modal>
  );
}
