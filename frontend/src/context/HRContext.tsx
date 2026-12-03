'use client';

/**
 * Dream Byte Solutions — HR Context & In-Memory State Management
 * Phase 2 — Step 2.13 Employee HR Records & Confidential Documents Frontend UI
 *
 * Manages confidential employee HR files, document vault records, append-only
 * review histories, compensation revisions, and restricted notes.
 */

import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import {
  EmployeeHRRecord,
  HRDocumentRecord,
  EmploymentStatus,
  HRDocumentStatus,
  CompensationRevision,
  HRConfidentialNote,
  HRReviewEvent,
  HRActivityEvent,
} from '@/types/hr';
import { INITIAL_HR_RECORDS, INITIAL_HR_DOCUMENTS } from '@/mocks/hr';
import { useRolePreview } from '@/context/RolePreviewContext';
import { getCanonicalActorForRole } from '@/lib/chatSelectors';
import { getNowInIST } from '@/lib/reportDateUtils';
import { fetchHrRecordsApi, upsertHrRecordApi } from '@/lib/accountsApi';

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

interface HRContextType {
  hrRecords: EmployeeHRRecord[];
  documents: HRDocumentRecord[];
  isAuthorizedForHR: boolean;
  createHRRecord: (
    record: Omit<EmployeeHRRecord, 'id' | 'activities' | 'updatedAt'>
  ) => Promise<{
    success: boolean;
    recordId?: string;
    error?: string;
  }>;
  updateHRRecord: (
    employeeId: string,
    updates: Partial<EmployeeHRRecord>
  ) => Promise<{ success: boolean; error?: string }>;
  updateEmploymentStatus: (
    employeeId: string,
    newStatus: EmploymentStatus,
    reason?: string
  ) => { success: boolean; error?: string };
  addCompensationRevision: (
    employeeId: string,
    revision: Omit<CompensationRevision, 'id' | 'revisedBy'>
  ) => { success: boolean; error?: string };
  addDocumentRecord: (
    doc: Omit<HRDocumentRecord, 'id' | 'uploadedAt' | 'reviewHistory'>
  ) => { success: boolean; docId?: string; error?: string };
  reviewDocument: (
    docId: string,
    decision: 'Verified' | 'Rejected' | 'Requested Correction',
    notes?: string
  ) => { success: boolean; error?: string };
  addConfidentialNote: (
    employeeId: string,
    content: string
  ) => { success: boolean; error?: string };
  getHRRecordForEmployee: (employeeId: string) => EmployeeHRRecord | undefined;
  getDocumentsForEmployee: (employeeId: string) => HRDocumentRecord[];
}

const HRContext = createContext<HRContextType | undefined>(undefined);

export function HRProvider({ children }: { children: React.ReactNode }) {
  const { role } = useRolePreview();
  const currentActor = useMemo(() => getCanonicalActorForRole(role), [role]);

  // Both SUPER_ADMIN and HR are permitted to access confidential HR administration
  const isAuthorizedForHR = role === 'SUPER_ADMIN' || role === 'HR';

  const [hrRecords, setHrRecords] = useState<EmployeeHRRecord[]>(INITIAL_HR_RECORDS);
  const [documents, setDocuments] = useState<HRDocumentRecord[]>(INITIAL_HR_DOCUMENTS);

  useEffect(() => {
    if (!isAuthorizedForHR) return;
    let active = true;
    fetchHrRecordsApi()
      .then((res) => {
        if (!active) return;
        const dbRecords: EmployeeHRRecord[] = res.records || [];
        if (dbRecords.length > 0) {
          const dbEmpIds = new Set(dbRecords.map((r) => r.employeeId));
          setHrRecords([
            ...dbRecords,
            ...INITIAL_HR_RECORDS.filter((m) => !dbEmpIds.has(m.employeeId)),
          ]);
        }
      })
      .catch(() => {
        // Keep initial records if unauthenticated or offline
      });
    return () => {
      active = false;
    };
  }, [isAuthorizedForHR]);

  const getNowFormattedIST = useCallback(() => {
    const d = getNowInIST();
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }) + ' IST';
  }, []);

  const getHRRecordForEmployee = useCallback(
    (employeeId: string) => {
      return hrRecords.find((r) => r.employeeId === employeeId);
    },
    [hrRecords]
  );

  const getDocumentsForEmployee = useCallback(
    (employeeId: string) => {
      return documents.filter((d) => d.employeeId === employeeId);
    },
    [documents]
  );

  // 1. Create HR Record
  const createHRRecord = useCallback(
    async (recordData: Omit<EmployeeHRRecord, 'id' | 'activities' | 'updatedAt'>) => {
      if (!isAuthorizedForHR) {
        return { success: false, error: 'Unauthorized: Access restricted to HR & Super Admin.' };
      }

      // Check for duplicate HR record
      const existing = hrRecords.find((r) => r.employeeId === recordData.employeeId);
      if (existing) {
        return { success: false, error: 'An HR record already exists for this employee.' };
      }

      if (OBJECT_ID_RE.test(recordData.employeeId)) {
        try {
          const res = await upsertHrRecordApi(
            recordData.employeeId,
            {
              employmentStatus: recordData.employmentStatus,
              workArrangement: recordData.workArrangement,
              leaveStatus: recordData.leaveStatus,
              employmentType: recordData.employmentType,
              dateOfJoining: recordData.dateOfJoining,
              probationEndDate: recordData.probationEndDate,
              noticePeriodDays: recordData.noticePeriodDays,
              workLocation: recordData.workLocation,
              annualCtcINR: recordData.currentCompensation.annualCtcINR,
              monthlyGrossINR: recordData.currentCompensation.monthlyGrossINR,
            },
            false
          );
          if (res?.record) {
            setHrRecords((prev) => [
              res.record,
              ...prev.filter((r) => r.employeeId !== recordData.employeeId),
            ]);
            return { success: true, recordId: res.record.id };
          }
        } catch (err: any) {
          return { success: false, error: err?.message || 'Failed to persist HR record.' };
        }
      }

      const timestamp = getNowFormattedIST();
      const newRecordId = `hr-${recordData.employeeId}`;

      const initialActivity: HRActivityEvent = {
        id: `act-${Date.now()}-init`,
        employeeId: recordData.employeeId,
        actorName: currentActor.name,
        action: `HR Record created with status '${recordData.employmentStatus}'`,
        timestamp,
      };

      const newRecord: EmployeeHRRecord = {
        ...recordData,
        id: newRecordId,
        activities: [initialActivity],
        updatedAt: new Date().toISOString().slice(0, 10),
      };

      setHrRecords((prev) => [newRecord, ...prev]);
      return { success: true, recordId: newRecordId };
    },
    [isAuthorizedForHR, hrRecords, getNowFormattedIST, currentActor.name]
  );

  // 2. Update HR Record
  const updateHRRecord = useCallback(
    async (employeeId: string, updates: Partial<EmployeeHRRecord>) => {
      if (!isAuthorizedForHR) {
        return { success: false, error: 'Unauthorized: Access restricted to HR & Super Admin.' };
      }

      const target = hrRecords.find((r) => r.employeeId === employeeId);
      if (!target) {
        return { success: false, error: 'HR record not found.' };
      }

      const merged = { ...target, ...updates };
      if (OBJECT_ID_RE.test(employeeId)) {
        try {
          const res = await upsertHrRecordApi(
            employeeId,
            {
              employmentStatus: merged.employmentStatus,
              workArrangement: merged.workArrangement,
              leaveStatus: merged.leaveStatus,
              employmentType: merged.employmentType,
              dateOfJoining: merged.dateOfJoining,
              probationEndDate: merged.probationEndDate,
              noticePeriodDays: merged.noticePeriodDays,
              workLocation: merged.workLocation,
              annualCtcINR: merged.currentCompensation.annualCtcINR,
              monthlyGrossINR: merged.currentCompensation.monthlyGrossINR,
            },
            true
          );
          if (res?.record) {
            setHrRecords((prev) =>
              prev.map((r) => (r.employeeId === employeeId ? res.record : r))
            );
            return { success: true };
          }
        } catch (err: any) {
          return { success: false, error: err?.message || 'Failed to update HR record.' };
        }
      }

      const timestamp = getNowFormattedIST();
      const activity: HRActivityEvent = {
        id: `act-${Date.now()}-update`,
        employeeId,
        actorName: currentActor.name,
        action: 'Employment details updated',
        timestamp,
      };

      setHrRecords((prev) =>
        prev.map((r) => {
          if (r.employeeId !== employeeId) return r;
          return {
            ...r,
            ...updates,
            activities: [activity, ...r.activities],
            updatedAt: new Date().toISOString().slice(0, 10),
          };
        })
      );

      return { success: true };
    },
    [isAuthorizedForHR, hrRecords, getNowFormattedIST, currentActor.name]
  );

  // 3. Update Employment Status
  const updateEmploymentStatus = useCallback(
    (employeeId: string, newStatus: EmploymentStatus, reason?: string) => {
      if (!isAuthorizedForHR) {
        return { success: false, error: 'Unauthorized: Access restricted to HR & Super Admin.' };
      }

      const target = hrRecords.find((r) => r.employeeId === employeeId);
      if (!target) {
        return { success: false, error: 'HR record not found.' };
      }

      const prevStatus = target.employmentStatus;
      if (prevStatus === newStatus) {
        return { success: true };
      }

      const timestamp = getNowFormattedIST();
      const activity: HRActivityEvent = {
        id: `act-${Date.now()}-status`,
        employeeId,
        actorName: currentActor.name,
        action: `Employment status changed from '${prevStatus}' to '${newStatus}'`,
        timestamp,
        details: reason,
      };

      setHrRecords((prev) =>
        prev.map((r) => {
          if (r.employeeId !== employeeId) return r;
          return {
            ...r,
            employmentStatus: newStatus,
            activities: [activity, ...r.activities],
            updatedAt: new Date().toISOString().slice(0, 10),
          };
        })
      );

      return { success: true };
    },
    [isAuthorizedForHR, hrRecords, getNowFormattedIST, currentActor.name]
  );

  // 4. Add Compensation Revision
  const addCompensationRevision = useCallback(
    (employeeId: string, revision: Omit<CompensationRevision, 'id' | 'revisedBy'>) => {
      if (!isAuthorizedForHR) {
        return { success: false, error: 'Unauthorized: Access restricted to HR & Super Admin.' };
      }

      const target = hrRecords.find((r) => r.employeeId === employeeId);
      if (!target) {
        return { success: false, error: 'HR record not found.' };
      }

      const timestamp = getNowFormattedIST();
      const revId = `comp-${Date.now()}`;
      const newRev: CompensationRevision = {
        ...revision,
        id: revId,
        revisedBy: currentActor.name,
      };

      const activity: HRActivityEvent = {
        id: `act-${Date.now()}-comp`,
        employeeId,
        actorName: currentActor.name,
        action: `Compensation revised to Annual CTC ₹${revision.annualCtcINR.toLocaleString('en-IN')}`,
        timestamp,
        details: revision.notes,
      };

      setHrRecords((prev) =>
        prev.map((r) => {
          if (r.employeeId !== employeeId) return r;
          return {
            ...r,
            currentCompensation: {
              monthlyGrossINR: revision.monthlyGrossINR,
              annualCtcINR: revision.annualCtcINR,
              effectiveDate: revision.effectiveDate,
            },
            compensationHistory: [newRev, ...r.compensationHistory],
            activities: [activity, ...r.activities],
            updatedAt: new Date().toISOString().slice(0, 10),
          };
        })
      );

      return { success: true };
    },
    [isAuthorizedForHR, hrRecords, getNowFormattedIST, currentActor.name]
  );

  // 5. Add Document Record
  const addDocumentRecord = useCallback(
    (docData: Omit<HRDocumentRecord, 'id' | 'uploadedAt' | 'reviewHistory'>) => {
      if (!isAuthorizedForHR) {
        return { success: false, error: 'Unauthorized: Access restricted to HR & Super Admin.' };
      }

      const docId = `doc-${Date.now()}`;
      const nowYMD = new Date().toISOString().slice(0, 10);
      const timestamp = getNowFormattedIST();

      const newDoc: HRDocumentRecord = {
        ...docData,
        id: docId,
        uploadedAt: nowYMD,
        reviewHistory: [],
      };

      const activity: HRActivityEvent = {
        id: `act-${Date.now()}-doc-add`,
        employeeId: docData.employeeId,
        actorName: currentActor.name,
        action: `Document '${docData.title}' (${docData.category}) added to vault`,
        timestamp,
      };

      setDocuments((prev) => [newDoc, ...prev]);

      setHrRecords((prev) =>
        prev.map((r) => {
          if (r.employeeId !== docData.employeeId) return r;
          return {
            ...r,
            activities: [activity, ...r.activities],
            updatedAt: nowYMD,
          };
        })
      );

      return { success: true, docId };
    },
    [isAuthorizedForHR, getNowFormattedIST, currentActor.name]
  );

  // 6. Review Document
  const reviewDocument = useCallback(
    (
      docId: string,
      decision: 'Verified' | 'Rejected' | 'Requested Correction',
      notes?: string
    ) => {
      if (!isAuthorizedForHR) {
        return { success: false, error: 'Unauthorized: Access restricted to HR & Super Admin.' };
      }

      const doc = documents.find((d) => d.id === docId);
      if (!doc) {
        return { success: false, error: 'Document not found.' };
      }

      const prevStatus = doc.verificationStatus;
      const newStatus: HRDocumentStatus =
        decision === 'Verified'
          ? 'Verified'
          : decision === 'Rejected'
          ? 'Rejected'
          : 'Pending Review';

      const timestamp = getNowFormattedIST();
      const nowYMD = new Date().toISOString().slice(0, 10);

      const reviewEvent: HRReviewEvent = {
        id: `rev-${Date.now()}`,
        action: decision,
        previousStatus: prevStatus,
        newStatus,
        reviewedBy: currentActor.name,
        timestamp,
        notes,
      };

      const activity: HRActivityEvent = {
        id: `act-${Date.now()}-doc-rev`,
        employeeId: doc.employeeId,
        actorName: currentActor.name,
        action: `Document '${doc.title}' marked as '${newStatus}' (${decision})`,
        timestamp,
        details: notes,
      };

      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== docId) return d;
          return {
            ...d,
            verificationStatus: newStatus,
            reviewedBy: currentActor.name,
            reviewedAt: nowYMD,
            reviewNotes: notes,
            reviewHistory: [reviewEvent, ...d.reviewHistory],
          };
        })
      );

      setHrRecords((prev) =>
        prev.map((r) => {
          if (r.employeeId !== doc.employeeId) return r;
          return {
            ...r,
            activities: [activity, ...r.activities],
            updatedAt: nowYMD,
          };
        })
      );

      return { success: true };
    },
    [isAuthorizedForHR, documents, getNowFormattedIST, currentActor.name]
  );

  // 7. Add Confidential Note
  const addConfidentialNote = useCallback(
    (employeeId: string, content: string) => {
      if (!isAuthorizedForHR) {
        return { success: false, error: 'Unauthorized: Access restricted to HR & Super Admin.' };
      }

      const target = hrRecords.find((r) => r.employeeId === employeeId);
      if (!target) {
        return { success: false, error: 'HR record not found.' };
      }

      const timestamp = getNowFormattedIST();
      const note: HRConfidentialNote = {
        id: `note-${Date.now()}`,
        employeeId,
        authorName: currentActor.name,
        authorRole: role === 'SUPER_ADMIN' ? 'Super Admin' : 'HR Lead',
        content,
        createdAt: timestamp,
      };

      const activity: HRActivityEvent = {
        id: `act-${Date.now()}-note`,
        employeeId,
        actorName: currentActor.name,
        action: 'Confidential HR note added',
        timestamp,
      };

      setHrRecords((prev) =>
        prev.map((r) => {
          if (r.employeeId !== employeeId) return r;
          return {
            ...r,
            confidentialNotes: [note, ...r.confidentialNotes],
            activities: [activity, ...r.activities],
            updatedAt: new Date().toISOString().slice(0, 10),
          };
        })
      );

      return { success: true };
    },
    [isAuthorizedForHR, hrRecords, getNowFormattedIST, currentActor.name, role]
  );

  const value = useMemo(
    () => ({
      hrRecords,
      documents,
      isAuthorizedForHR,
      createHRRecord,
      updateHRRecord,
      updateEmploymentStatus,
      addCompensationRevision,
      addDocumentRecord,
      reviewDocument,
      addConfidentialNote,
      getHRRecordForEmployee,
      getDocumentsForEmployee,
    }),
    [
      hrRecords,
      documents,
      isAuthorizedForHR,
      createHRRecord,
      updateHRRecord,
      updateEmploymentStatus,
      addCompensationRevision,
      addDocumentRecord,
      reviewDocument,
      addConfidentialNote,
      getHRRecordForEmployee,
      getDocumentsForEmployee,
    ]
  );

  return <HRContext.Provider value={value}>{children}</HRContext.Provider>;
}

export function useHR() {
  const context = useContext(HRContext);
  if (!context) {
    throw new Error('useHR must be used within an HRProvider');
  }
  return context;
}
