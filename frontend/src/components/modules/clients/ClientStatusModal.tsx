'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  PauseCircle,
  Archive,
  UserCheck,
  ShieldAlert,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Textarea } from '@/components/ui/Textarea';
import { Client, ClientStatus, CLIENT_STATUSES } from '@/types/clients';
import { useClients } from '@/context/ClientContext';

interface ClientStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: Client | null;
}

export function ClientStatusModal({
  isOpen,
  onClose,
  client,
}: ClientStatusModalProps) {
  const { changeClientStatus } = useClients();

  const [newStatus, setNewStatus] = useState<ClientStatus>(client?.status || 'Active');
  const [reason, setReason] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);

  // Sync state with selected client
  React.useEffect(() => {
    if (client) {
      setNewStatus(client.status);
      setReason('');
      setConfirmArchive(false);
    }
  }, [client]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;

    if (newStatus === 'Archived' && !confirmArchive) {
      return;
    }

    changeClientStatus(client.id, newStatus, reason.trim() || undefined);
    onClose();
  };

  if (!client) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Update Client Status — ${client.companyName}`}
      description={`Change the operational account lifecycle status for ${client.clientCode}.`}
      maxWidth="md"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            disabled={newStatus === 'Archived' && !confirmArchive}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
          >
            Apply Status Change
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Status Options */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700 block">
            Select New Lifecycle Status
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CLIENT_STATUSES.map((st) => {
              const isSelected = newStatus === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setNewStatus(st);
                    if (st !== 'Archived') setConfirmArchive(false);
                  }}
                  className={`flex items-center justify-between p-3 rounded-lg border text-xs font-semibold transition-all text-left ${
                    isSelected
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-xs ring-1 ring-indigo-500'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{st}</span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-600" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reason for Status Change */}
        <FormField label="Reason / Notes for Status Change (Optional)">
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Completed initial onboarding checklist, paused due to client internal restructuring, or client requested renewal hold..."
            rows={3}
          />
        </FormField>

        {/* Archival Safety Warning */}
        {newStatus === 'Archived' && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2.5">
            <div className="flex items-start gap-2 text-amber-900 text-xs font-bold">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>Confirming Account Archival</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Archiving this client account removes it from active daily operations but safely preserves all historical activity, contact rosters, documents, and financial records. No data is permanently deleted.
            </p>
            <label className="flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={confirmArchive}
                onChange={(e) => setConfirmArchive(e.target.checked)}
                className="w-4 h-4 rounded border-amber-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>I confirm archiving {client.companyName}</span>
            </label>
          </div>
        )}
      </form>
    </Modal>
  );
}
