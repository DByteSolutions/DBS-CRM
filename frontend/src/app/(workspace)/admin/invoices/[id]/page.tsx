'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  Printer,
  Copy,
  CheckCircle2,
  Wallet,
  XCircle,
  ShieldCheck,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import {
  FinanceInvoiceItem,
  fetchFinanceInvoiceDetail,
  issueFinanceInvoiceApi,
  voidFinanceInvoiceApi,
} from '@/lib/financeApi';
import {
  downloadInvoicePdf,
  duplicateInvoiceApi,
  formatInrExact,
} from '@/lib/invoicesApi';
import { RecordPaymentModal } from '@/components/modules/finance/FinanceModals';

export default function AdminInvoiceDetailPage({ params }: { params: { id: string } }) {
  const { user, effectiveGrants } = useAuth();
  const modules = effectiveGrants?.modules || {};
  const sensitive = effectiveGrants?.sensitiveGrants || [];
  const isSuper = user?.primaryRole === 'SUPER_ADMIN';

  const canView = isSuper || Boolean(modules.invoices?.actions?.includes('view'));
  const canCreate = isSuper || Boolean(modules.invoices?.actions?.includes('create'));
  const canIssue = isSuper || sensitive.includes('finance:issue_invoice');
  const canVoid = isSuper || Boolean(modules.invoices?.actions?.includes('manage'));
  const canRecordPayment =
    isSuper || (Boolean(modules.payments?.actions?.includes('create')) && sensitive.includes('finance:record_payment'));
  const canVerifyPayment = isSuper || Boolean(modules.payments?.actions?.includes('approve'));

  const [detail, setDetail] = useState<Awaited<ReturnType<typeof fetchFinanceInvoiceDetail>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [isPayOpen, setIsPayOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!canView) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const res = await fetchFinanceInvoiceDetail(params.id);
      setDetail(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load invoice.');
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

  const inv = detail?.invoice;

  return (
    <PageContainer>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/invoices"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4655F5] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Invoices &amp; Billing</span>
          </Link>

          {inv && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => downloadInvoicePdf(inv)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] font-semibold text-[#202844] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#4655F5]" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] font-semibold text-[#202844] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              {canCreate && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setError(null);
                      await duplicateInvoiceApi(inv.id);
                      setBanner(`Duplicated ${inv.invoiceNumber} as a new Draft.`);
                    } catch (err: any) {
                      setError(err?.message || 'Unable to duplicate invoice.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] font-semibold text-[#202844] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicate</span>
                </button>
              )}
              {canIssue && inv.status === 'Draft' && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setError(null);
                      await issueFinanceInvoiceApi(inv.id);
                      setBanner(`Issued invoice ${inv.invoiceNumber}.`);
                      loadDetail();
                    } catch (err: any) {
                      setError(err?.message || 'Unable to issue invoice.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Issue Invoice</span>
                </button>
              )}
              {canRecordPayment && inv.status === 'Issued' && inv.balanceDuePaise > 0 && (
                <button
                  type="button"
                  onClick={() => setIsPayOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0CA58A] text-white font-semibold cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Record Payment</span>
                </button>
              )}
              {canVoid && inv.status !== 'Void' && inv.paidAmountPaise === 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const reason = window.prompt('Enter void reason:');
                    if (!reason || reason.trim().length < 3) return;
                    try {
                      setError(null);
                      await voidFinanceInvoiceApi(inv.id, reason.trim());
                      setBanner(`Voided invoice ${inv.invoiceNumber}.`);
                      loadDetail();
                    } catch (err: any) {
                      setError(err?.message || 'Unable to void invoice.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFEAF0] text-[#DC526A] font-semibold cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Void</span>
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

        {loading || !inv ? (
          <div className="crm-glass-card rounded-2xl p-8 text-center text-xs text-[#64718A]">
            {loading ? 'Loading invoice details...' : 'Invoice not found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 crm-glass-card rounded-2xl p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#E6E9F5]">
                <div>
                  <h1 className="text-lg font-bold text-[#202844]">{inv.invoiceNumber}</h1>
                  <p className="text-[#64718A]">
                    Client: <strong>{inv.clientName}</strong>
                    {inv.quotationNumber ? ` • Linked Quotation: ${inv.quotationNumber}` : ''}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#EAF0FF] text-[#4655F5] font-bold">
                  {inv.displayStatus}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <div className="text-[#64718A]">Issue Date</div>
                  <div className="font-semibold text-[#202844]">{inv.issueDate}</div>
                </div>
                <div>
                  <div className="text-[#64718A]">Due Date</div>
                  <div className="font-semibold text-[#202844]">{inv.dueDate}</div>
                </div>
                <div>
                  <div className="text-[#64718A]">Grand Total</div>
                  <div className="font-bold text-[#202844]">{formatInrExact(inv.grandTotalPaise)}</div>
                </div>
                <div>
                  <div className="text-[#64718A]">Balance Due</div>
                  <div className="font-bold text-[#DC526A]">{formatInrExact(inv.balanceDuePaise)}</div>
                </div>
              </div>

              <div className="border border-[#E6E9F5] rounded-xl divide-y divide-[#EEF1FA]">
                {inv.lineItems.map((it: any, idx: number) => (
                  <div key={idx} className="p-3 flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-[#202844]">{it.description}</div>
                      <div className="text-[11px] text-[#64718A]">
                        Qty {it.quantity} × {formatInrExact(it.unitPricePaise || 0)} • GST {it.taxRatePercent || 0}%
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
                  <span>{formatInrExact(inv.subtotalPaise)}</span>
                </div>
                <div className="flex justify-between text-[#64718A]">
                  <span>Discounts</span>
                  <span>-{formatInrExact(inv.totalDiscountPaise)}</span>
                </div>
                <div className="flex justify-between text-[#64718A]">
                  <span>
                    Taxes ({inv.supplyType === 'Intra-State' ? 'CGST + SGST' : 'IGST'})
                  </span>
                  <span>{formatInrExact(inv.totalTaxPaise)}</span>
                </div>
                <div className="flex justify-between text-[#0CA58A] font-semibold">
                  <span>Paid Amount</span>
                  <span>-{formatInrExact(inv.paidAmountPaise)}</span>
                </div>
                <div className="flex justify-between font-bold text-[#202844] text-sm pt-1 border-t border-[#E6E9F5]">
                  <span>Balance Due</span>
                  <span>{formatInrExact(inv.balanceDuePaise)}</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 crm-glass-card rounded-2xl p-4 space-y-3 text-xs">
              <div className="font-bold text-[#202844]">Payment History</div>
              {detail.payments.length === 0 ? (
                <p className="text-[#64718A]">No payments recorded against this invoice.</p>
              ) : (
                <div className="space-y-2">
                  {detail.payments.map((p) => (
                    <div key={p.id} className="p-2.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5]">
                      <div className="flex justify-between font-bold text-[#202844]">
                        <span>{p.paymentNumber}</span>
                        <span className="text-[#0CA58A]">{formatInrExact(p.amountPaise)}</span>
                      </div>
                      <div className="text-[11px] text-[#64718A] mt-0.5">
                        {p.paymentDate} • {p.paymentMethod} • {p.isReversed ? 'Reversed' : p.verificationStatus}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {inv && (
        <RecordPaymentModal
          open={isPayOpen}
          invoices={[inv as unknown as FinanceInvoiceItem]}
          preselectedInvoiceId={inv.id}
          canVerify={canVerifyPayment}
          onClose={() => setIsPayOpen(false)}
          onRecorded={(msg) => {
            setBanner(msg);
            loadDetail();
          }}
        />
      )}
    </PageContainer>
  );
}
