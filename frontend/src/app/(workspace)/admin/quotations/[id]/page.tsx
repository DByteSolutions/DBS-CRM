'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  Copy,
  CheckCircle2,
  XCircle,
  FileText,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import {
  QuotationRowItem,
  acceptQuotationApi,
  convertQuotationApi,
  duplicateQuotationApi,
  fetchQuotationDetailApi,
  formatInrExact,
  rejectQuotationApi,
  submitQuotationApi,
} from '@/lib/quotationsApi';
import { downloadQuotationPdf } from '@/components/modules/quotations/QuotationModals';

export default function AdminQuotationDetailPage({ params }: { params: { id: string } }) {
  const { user, effectiveGrants } = useAuth();
  const modules = effectiveGrants?.modules || {};
  const isSuper = user?.primaryRole === 'SUPER_ADMIN';
  const canView = isSuper || Boolean(modules.quotations?.actions?.includes('view'));
  const canCreate = isSuper || Boolean(modules.quotations?.actions?.includes('create'));
  const canEdit = isSuper || Boolean(modules.quotations?.actions?.includes('edit'));
  const canApprove = isSuper || Boolean(modules.quotations?.actions?.includes('approve'));
  const canCreateInvoice = isSuper || Boolean(modules.invoices?.actions?.includes('create'));

  const [quotation, setQuotation] = useState<QuotationRowItem | null>(null);
  const [convertedInvoice, setConvertedInvoice] = useState<{
    id: string;
    invoiceNumber: string;
    status: string;
    grandTotalPaise: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!canView) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const res = await fetchQuotationDetailApi(params.id);
      setQuotation(res.quotation);
      setConvertedInvoice(res.convertedInvoice);
    } catch (err: any) {
      setError(err?.message || 'Unable to load quotation.');
    } finally {
      setLoading(false);
    }
  }, [canView, params.id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (!canView) {
    return (
      <PageContainer>
        <div className="crm-glass-card rounded-2xl p-8 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-[#DC526A] mx-auto" />
          <h1 className="text-base font-bold text-[#202844]">Access Restricted</h1>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/quotations"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4655F5] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Quotations</span>
          </Link>

          {quotation && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => downloadQuotationPdf(quotation)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] font-semibold text-[#202844] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#4655F5]" />
                <span>Download PDF</span>
              </button>
              {canCreate && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setError(null);
                      await duplicateQuotationApi(quotation.id);
                      setBanner(`Duplicated ${quotation.quoteNumber}.`);
                    } catch (err: any) {
                      setError(err?.message || 'Unable to duplicate quotation.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] font-semibold text-[#202844] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicate</span>
                </button>
              )}
              {canEdit && quotation.status === 'Draft' && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setError(null);
                      await submitQuotationApi(quotation.id);
                      setBanner('Submitted quotation.');
                      loadDetail();
                    } catch (err: any) {
                      setError(err?.message || 'Unable to submit quotation.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit</span>
                </button>
              )}
              {canApprove && ['Draft', 'Pending Approval'].includes(quotation.effectiveStatus) && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setError(null);
                        await acceptQuotationApi(quotation.id);
                        setBanner('Accepted quotation.');
                        loadDetail();
                      } catch (err: any) {
                        setError(err?.message || 'Unable to accept quotation.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0CA58A] text-white font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Accept</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const reason = window.prompt('Rejection reason:') || undefined;
                      try {
                        setError(null);
                        await rejectQuotationApi(quotation.id, reason);
                        setBanner('Rejected quotation.');
                        loadDetail();
                      } catch (err: any) {
                        setError(err?.message || 'Unable to reject quotation.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFEAF0] text-[#DC526A] font-semibold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </>
              )}
              {canCreateInvoice &&
                ['Accepted', 'Approved'].includes(quotation.effectiveStatus) &&
                !convertedInvoice && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setError(null);
                        await convertQuotationApi(quotation.id);
                        setBanner('Converted quotation to Draft Invoice.');
                        loadDetail();
                      } catch (err: any) {
                        setError(err?.message || 'Unable to convert quotation to invoice.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Convert to Invoice</span>
                  </button>
                )}
            </div>
          )}
        </div>

        {banner && (
          <div className="px-4 py-2.5 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-xs text-[#202844]">
            {banner}
          </div>
        )}
        {error && (
          <div className="px-4 py-2.5 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-xs text-[#DC526A]">
            {error}
          </div>
        )}

        {loading || !quotation ? (
          <div className="crm-glass-card rounded-2xl p-8 text-center text-xs text-[#64718A]">
            {loading ? 'Loading quotation details...' : 'Quotation not found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 crm-glass-card rounded-2xl p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#E6E9F5]">
                <div>
                  <h1 className="text-lg font-bold text-[#202844]">{quotation.quoteNumber}</h1>
                  <p className="text-[#64718A]">{quotation.title}</p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#EAF0FF] text-[#4655F5] font-bold">
                  {quotation.effectiveStatus}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <div className="text-[#64718A]">Client</div>
                  <div className="font-bold text-[#202844]">{quotation.clientName}</div>
                </div>
                <div>
                  <div className="text-[#64718A]">Opportunity</div>
                  <div className="font-semibold text-[#202844]">{quotation.opportunityName}</div>
                </div>
                <div>
                  <div className="text-[#64718A]">Issue Date</div>
                  <div className="font-semibold text-[#202844]">{quotation.issueDate}</div>
                </div>
                <div>
                  <div className="text-[#64718A]">Valid Till</div>
                  <div className="font-semibold text-[#202844]">{quotation.validUntil}</div>
                </div>
              </div>

              <div className="border border-[#E6E9F5] rounded-xl divide-y divide-[#EEF1FA]">
                {quotation.lineItems.map((it: any, i: number) => (
                  <div key={i} className="p-3 flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-[#202844]">{it.description}</div>
                      <div className="text-[11px] text-[#64718A]">
                        Qty {it.quantity} × {formatInrExact(it.unitPricePaise || 0)} • Disc {it.discountPercent || 0}% • GST {it.taxRatePercent || 0}%
                      </div>
                    </div>
                    <div className="font-bold text-[#202844]">
                      {formatInrExact(it.lineTotalPaise || 0)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] space-y-1">
                <div className="flex justify-between text-[#64718A]">
                  <span>Subtotal</span>
                  <span>{formatInrExact(quotation.subtotalPaise)}</span>
                </div>
                <div className="flex justify-between text-[#64718A]">
                  <span>Discounts</span>
                  <span>-{formatInrExact(quotation.totalDiscountPaise)}</span>
                </div>
                <div className="flex justify-between text-[#64718A]">
                  <span>Taxes ({quotation.supplyType})</span>
                  <span>{formatInrExact(quotation.totalTaxPaise)}</span>
                </div>
                <div className="flex justify-between font-bold text-[#202844] text-sm pt-1 border-t border-[#E6E9F5]">
                  <span>Grand Total</span>
                  <span>{formatInrExact(quotation.grandTotalPaise)}</span>
                </div>
              </div>

              {quotation.termsAndConditions && (
                <div className="text-[11px] text-[#64718A]">
                  <strong className="text-[#202844]">Terms &amp; Conditions:</strong>{' '}
                  {quotation.termsAndConditions}
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-4 text-xs">
              {convertedInvoice && (
                <div className="crm-glass-card rounded-2xl p-4 space-y-1.5">
                  <div className="font-bold text-[#202844]">Linked Converted Invoice</div>
                  <Link
                    href={`/admin/finance?tab=invoices`}
                    className="font-bold text-[#4655F5] hover:underline block"
                  >
                    {convertedInvoice.invoiceNumber} ({convertedInvoice.status})
                  </Link>
                  <div className="text-[#64718A]">
                    Total: {formatInrExact(convertedInvoice.grandTotalPaise)}
                  </div>
                </div>
              )}

              <div className="crm-glass-card rounded-2xl p-4 space-y-2.5">
                <div className="font-bold text-[#202844]">Activity History</div>
                {quotation.activityHistory.length === 0 ? (
                  <p className="text-[#64718A]">No activity history recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {quotation.activityHistory.map((a, idx) => (
                      <div key={idx} className="p-2 rounded-lg bg-[#F8F9FF] border border-[#E6E9F5]">
                        <div className="font-semibold text-[#202844]">{a.action}</div>
                        <div className="text-[10px] text-[#7C879B]">
                          {a.actorName} • {new Date(a.timestamp).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
