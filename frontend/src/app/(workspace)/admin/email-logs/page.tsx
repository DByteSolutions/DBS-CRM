'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Mail,
  RefreshCw,
  RotateCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { useRolePreview } from '@/context/RolePreviewContext';
import {
  EmailLogRecord,
  EmailLogStatus,
  fetchEmailLogDetail,
  fetchEmailLogs,
  retryEmailLog,
} from '@/lib/emailApi';

const STATUS_VARIANT: Record<EmailLogStatus, 'success' | 'warning' | 'danger' | 'info' | 'default'> = {
  ACCEPTED: 'success',
  PENDING: 'warning',
  PROCESSING: 'info',
  FAILED: 'danger',
  DEAD_LETTER: 'danger',
};

const STATUS_OPTIONS: (EmailLogStatus | '')[] = [
  '',
  'PENDING',
  'PROCESSING',
  'ACCEPTED',
  'FAILED',
  'DEAD_LETTER',
];

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString();
}

export default function EmailLogsPage() {
  const { role } = useRolePreview();
  const isAuthorized = role === 'SUPER_ADMIN';

  const [items, setItems] = useState<EmailLogRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<EmailLogStatus | ''>('');
  const [direction, setDirection] = useState<'' | 'AUTOMATIC' | 'MANUAL'>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [detail, setDetail] = useState<EmailLogRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchEmailLogs({
        page,
        limit: pageSize,
        status: status || undefined,
        direction: direction || undefined,
        search: search || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      setItems(res.items);
      setTotalCount(res.pagination.totalCount);
      setTotalPages(res.pagination.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load email logs.');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, status, direction, search, from, to]);

  useEffect(() => {
    if (isAuthorized) void load();
  }, [isAuthorized, load]);

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const log = await fetchEmailLogDetail(id);
      setDetail(log);
    } catch {
      // fall back to list record
      const found = items.find((i) => i.id === id);
      if (found) setDetail(found);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRetry = async (id: string) => {
    setRetryingId(id);
    try {
      await retryEmailLog(id);
      await load();
      if (detail?.id === id) {
        const refreshed = await fetchEmailLogDetail(id).catch(() => null);
        if (refreshed) setDetail(refreshed);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed.');
    } finally {
      setRetryingId(null);
    }
  };

  const canRetry = (log: EmailLogRecord) =>
    ['FAILED', 'DEAD_LETTER', 'PENDING'].includes(log.status) &&
    !['AUTHENTICATION', 'RECIPIENT_REJECTED', 'TLS', 'CONFIGURATION'].includes(
      log.lastFailureCategory ?? ''
    );

  if (!isAuthorized) {
    return (
      <PageContainer>
        <PageHeader title="Email Logs" />
        <Card>
          <CardContent className="py-10 text-center">
            <ShieldAlert className="w-10 h-10 mx-auto text-amber-500 mb-3" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Access Restricted
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Only Super Administrators can view email delivery logs.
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
          title="Email Logs"
          description="Outbound email submission history — status reflects provider acceptance, not guaranteed inbox delivery."
          actions={
            <Button variant="outline" size="sm" onClick={load} isLoading={loading} leftIcon={<RefreshCw className="w-4 h-4" />}>
              Refresh
            </Button>
          }
        />

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        )}

        {/* Filters */}
        <Card>
          <CardContent className="py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  className="pl-9"
                  placeholder="Search recipient, subject..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                />
              </div>
              <select
                value={status}
                onChange={(e) => { setStatus(e.target.value as EmailLogStatus | ''); setPage(1); }}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1F2937] text-slate-900 dark:text-slate-100"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s || 'All statuses'}</option>
                ))}
              </select>
              <select
                value={direction}
                onChange={(e) => { setDirection(e.target.value as typeof direction); setPage(1); }}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1F2937] text-slate-900 dark:text-slate-100"
              >
                <option value="">All directions</option>
                <option value="AUTOMATIC">Automatic</option>
                <option value="MANUAL">Manual</option>
              </select>
              <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
              <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Attempts</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-10 text-sm text-slate-500">
                        Loading email logs...
                      </TableCell>
                    </TableRow>
                  ) : items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-10">
                        <Mail className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                        <p className="text-sm text-slate-500">No email log entries found.</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="whitespace-nowrap text-xs">{formatDate(log.createdAt)}</TableCell>
                        <TableCell className="text-sm max-w-[200px] truncate">{log.recipient}</TableCell>
                        <TableCell className="text-sm max-w-[240px] truncate">{log.subject}</TableCell>
                        <TableCell>
                          <Badge variant={log.direction === 'MANUAL' ? 'purple' : 'info'} size="sm">
                            {log.direction === 'MANUAL' ? 'Manual' : 'Automatic'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {log.relatedModule ?? '—'}
                          {log.relatedRecordId ? ` / ${log.relatedRecordId.slice(-6)}` : ''}
                        </TableCell>
                        <TableCell>
                          <Badge variant={STATUS_VARIANT[log.status] ?? 'default'} size="sm">
                            {log.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">{log.attemptCount}/{log.maxAttempts}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button variant="ghost" size="sm" onClick={() => openDetail(log.id)}>
                              Details
                            </Button>
                            {canRetry(log) && (
                              <Button
                                variant="outline"
                                size="sm"
                                isLoading={retryingId === log.id}
                                leftIcon={<RotateCw className="w-3.5 h-3.5" />}
                                onClick={() => handleRetry(log.id)}
                              >
                                Retry
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <div className="px-4 pb-3">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
                totalItems={totalCount}
                pageSize={pageSize}
                onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detail modal */}
      <Modal
        isOpen={detail !== null}
        onClose={() => setDetail(null)}
        title="Email Log Details"
        maxWidth="lg"
      >
        {detailLoading ? (
          <p className="text-sm text-slate-500 py-6 text-center">Loading details...</p>
        ) : detail ? (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              <div><span className="text-slate-500">Recipient:</span> <strong>{detail.recipient}</strong></div>
              <div><span className="text-slate-500">Status:</span> <Badge variant={STATUS_VARIANT[detail.status] ?? 'default'} size="sm">{detail.status}</Badge></div>
              <div className="col-span-2"><span className="text-slate-500">Subject:</span> {detail.subject}</div>
              <div><span className="text-slate-500">Type:</span> {detail.direction} / {detail.messageType}</div>
              <div><span className="text-slate-500">Source:</span> {detail.relatedModule ?? '—'}{detail.relatedRecordId ? ` (${detail.relatedRecordId})` : ''}</div>
              <div><span className="text-slate-500">Submitted:</span> {formatDate(detail.createdAt)}</div>
              <div><span className="text-slate-500">Last attempt:</span> {formatDate(detail.lastAttemptAt)}</div>
              <div><span className="text-slate-500">Attempts:</span> {detail.attemptCount}/{detail.maxAttempts}</div>
              <div><span className="text-slate-500">Failure category:</span> {detail.lastFailureCategory ?? '—'}</div>
              <div><span className="text-slate-500">Provider message ID:</span> {detail.providerMessageId ?? '—'}</div>
              <div><span className="text-slate-500">Created by:</span> {detail.createdByName ?? 'System'}</div>
              {detail.hasAttachments && (
                <div className="col-span-2">
                  <span className="text-slate-500">Attachments:</span>{' '}
                  {(detail.attachmentMeta ?? []).map((a) => a.filename).join(', ') || 'Yes'}
                </div>
              )}
              {detail.lastError && (
                <div className="col-span-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">
                  {detail.lastError}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {canRetry(detail) && (
                <Button
                  size="sm"
                  isLoading={retryingId === detail.id}
                  onClick={() => handleRetry(detail.id)}
                >
                  Retry Delivery
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setDetail(null)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </PageContainer>
  );
}
