'use client';

import React, { useState } from 'react';
import {
  User,
  Phone,
  Mail,
  Building,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  Star,
  AlertTriangle,
} from 'lucide-react';
import { Client, ClientContact } from '@/types/clients';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useClients } from '@/context/ClientContext';
import { useRolePreview } from '@/context/RolePreviewContext';

interface ClientContactsProps {
  client: Client;
}

export function ClientContacts({ client }: ClientContactsProps) {
  const { addClientContact, updateClientContact, removeClientContact } = useClients();
  const { role } = useRolePreview();

  const canManageContacts = role !== 'HR';

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ClientContact | null>(null);

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [designation, setDesignation] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [error, setError] = useState('');

  // Delete Confirmation State
  const [contactToDelete, setContactToDelete] = useState<ClientContact | null>(null);

  const openAddModal = () => {
    setEditingContact(null);
    setFullName('');
    setDesignation('');
    setEmail('');
    setPhone('');
    setDepartment('Operations');
    setIsPrimary(client.contacts.length === 0);
    setError('');
    setIsModalOpen(true);
  };

  const openEditModal = (contact: ClientContact) => {
    setEditingContact(contact);
    setFullName(contact.fullName);
    setDesignation(contact.designation);
    setEmail(contact.email);
    setPhone(contact.phone);
    setDepartment(contact.department || '');
    setIsPrimary(contact.isPrimary);
    setError('');
    setIsModalOpen(true);
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Contact full name is required.');
      return;
    }
    if (!email.trim() && !phone.trim()) {
      setError('Please provide at least one contact method (email or phone).');
      return;
    }

    if (editingContact) {
      updateClientContact(client.id, editingContact.id, {
        fullName: fullName.trim(),
        designation: designation.trim() || 'Stakeholder',
        email: email.trim(),
        phone: phone.trim(),
        department: department.trim() || 'Management',
        isPrimary,
      });
    } else {
      addClientContact(client.id, {
        fullName: fullName.trim(),
        designation: designation.trim() || 'Stakeholder',
        email: email.trim(),
        phone: phone.trim(),
        department: department.trim() || 'Management',
        isPrimary,
      });
    }

    setIsModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!contactToDelete) return;
    removeClientContact(client.id, contactToDelete.id);
    setContactToDelete(null);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
            <User className="w-4 h-4 text-indigo-600" />
            <span>Stakeholders & Contact Persons</span>
          </h3>
          <p className="text-xs text-slate-500">
            Authorized representatives and key point-of-contacts at {client.companyName}.
          </p>
        </div>

        {canManageContacts && (
          <Button
            variant="outline"
            size="sm"
            onClick={openAddModal}
            className="text-indigo-600 border-indigo-200 hover:bg-indigo-50"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            Add Contact
          </Button>
        )}
      </div>

      {/* Contacts List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {client.contacts.map((contact) => (
          <div
            key={contact.id}
            className={`rounded-xl border p-3.5 transition-all space-y-2.5 ${
              contact.isPrimary
                ? 'bg-indigo-50/40 border-indigo-200 shadow-xs ring-1 ring-indigo-200/60'
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            {/* Top Row: Name, Designation & Primary Badge */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                    contact.isPrimary
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {contact.fullName.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="font-bold text-xs sm:text-sm text-slate-900">
                      {contact.fullName}
                    </h4>
                    {contact.isPrimary && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 border border-indigo-200">
                        <Star className="w-2.5 h-2.5 fill-indigo-600" />
                        Primary Contact
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {contact.designation}
                    {contact.department && ` • ${contact.department}`}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              {canManageContacts && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(contact)}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-md hover:bg-slate-100 transition-colors"
                    title="Edit contact details"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {client.contacts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setContactToDelete(contact)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-colors"
                      title="Remove contact"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Contact Details (Phone & Email) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
              {contact.phone && (
                <a
                  href={`tel:${contact.phone}`}
                  className="flex items-center gap-1.5 text-slate-600 hover:text-indigo-600 transition-colors text-[11px]"
                >
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{contact.phone}</span>
                </a>
              )}
              {contact.email && (
                <a
                  href={`mailto:${contact.email}`}
                  className="flex items-center gap-1.5 text-slate-600 hover:text-indigo-600 transition-colors text-[11px] truncate"
                  title={contact.email}
                >
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{contact.email}</span>
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Contact Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingContact ? 'Edit Contact Person' : 'Add Contact Person'}
        description={`Manage stakeholder contact information for ${client.companyName}.`}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveContact}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              {editingContact ? 'Update Contact' : 'Save Contact'}
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSaveContact} className="space-y-3.5">
          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <FormField label="Full Name" required>
            <Input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Meera Nambiar"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Designation">
              <Input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Director of Procurement"
              />
            </FormField>

            <FormField label="Department">
              <Input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Finance, Tech, Operations"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Phone Number">
              <Input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98201 44599"
              />
            </FormField>

            <FormField label="Email Address">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="meera@acmetech.in"
              />
            </FormField>
          </div>

          <label className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Set as primary business contact for this client</span>
          </label>
        </form>
      </Modal>

      {/* Remove Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!contactToDelete}
        onClose={() => setContactToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Remove Stakeholder Contact"
        message={`Are you sure you want to remove ${contactToDelete?.fullName} from ${client.companyName}? This action cannot be undone.`}
        confirmLabel="Remove Contact"
        isDestructive={true}
      />
    </div>
  );
}
