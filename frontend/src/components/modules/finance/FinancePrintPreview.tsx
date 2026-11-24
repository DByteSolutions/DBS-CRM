'use client';

/**
 * Dream Byte Solutions — Sample Printable Preview Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React from 'react';
import { Printer, X, Shield, Info } from 'lucide-react';
import { Quotation, Invoice, SupplierCompanyProfile } from '@/types/finance';
import { formatMoneyINR } from '@/lib/financeCalculations';

interface FinancePrintPreviewProps {
  document: Quotation | Invoice;
  documentType: 'Quotation' | 'Invoice';
  supplier: SupplierCompanyProfile;
  isOpen: boolean;
  onClose: () => void;
}

export function FinancePrintPreview({
  document,
  documentType,
  supplier,
  isOpen,
  onClose,
}: FinancePrintPreviewProps) {
  if (!isOpen) return null;

  const isInvoice = documentType === 'Invoice';
  const docNumber = isInvoice
    ? (document as Invoice).invoiceNumber
    : (document as Quotation).quotationNumber;
  const docDate = isInvoice
    ? (document as Invoice).issueDate
    : (document as Quotation).quotationDate;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Modal Controls Bar (Hidden during print) */}
        <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/80 print:hidden shrink-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Printable Preview: {docNumber}</span>
            <span className="text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 px-2 py-0.5 rounded font-bold">
              Demo Sample Document
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-8 space-y-6 overflow-y-auto bg-white text-slate-900 text-xs">
          {/* Watermark / Sample Banner */}
          <div className="p-3 rounded-lg bg-amber-50 border-2 border-amber-300 text-[11px] text-amber-900 text-center font-bold uppercase tracking-wider print:border-slate-400">
            DEMO DOCUMENT — NOT A VALID TAX INVOICE. This is a generated software demonstration document and does not constitute a legally binding tax invoice under the Goods and Services Tax Act.
          </div>

          {/* Document Header */}
          <div className="flex justify-between items-start border-b pb-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-blue-700">
                {supplier.legalName}
              </h2>
              <div className="text-slate-600 text-[11px] mt-1 space-y-0.5">
                <p>{supplier.addressLine1}, {supplier.addressLine2}</p>
                <p>{supplier.city}, {supplier.state} — {supplier.pincode}</p>
                <p>GSTIN: <span className="font-mono font-semibold">{supplier.gstin}</span> • PAN: <span className="font-mono font-semibold">{supplier.pan}</span></p>
                <p>Email: {supplier.email} • Web: {supplier.website}</p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-lg font-extrabold uppercase tracking-wider text-slate-800 block">
                {isInvoice ? 'TAX INVOICE' : 'COMMERCIAL QUOTATION'}
              </span>
              <div className="text-slate-600 text-[11px] mt-1 space-y-0.5 font-mono">
                <p><span className="text-slate-500 font-sans">Doc #:</span> <span className="font-bold text-slate-900">{docNumber}</span></p>
                <p><span className="text-slate-500 font-sans">Date:</span> {docDate}</p>
                {isInvoice ? (
                  <p><span className="text-slate-500 font-sans">Due Date:</span> {(document as Invoice).dueDate}</p>
                ) : (
                  <p><span className="text-slate-500 font-sans">Valid Until:</span> {(document as Quotation).validUntil}</p>
                )}
                <p><span className="text-slate-500 font-sans">Place of Supply:</span> {document.placeOfSupply}</p>
              </div>
            </div>
          </div>

          {/* Billed To / Client Info */}
          <div className="grid grid-cols-2 gap-4 border-b pb-4">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Billed To (Client):
              </span>
              <div className="font-bold text-sm text-slate-900">
                {document.clientName}
              </div>
              <div className="text-slate-600 text-[11px] mt-1 space-y-0.5">
                <p>{document.clientBillingAddress || 'Office Address on file'}</p>
                {document.clientGstin && (
                  <p>Client GSTIN: <span className="font-mono font-semibold">{document.clientGstin}</span></p>
                )}
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Commercial Reference:
              </span>
              <div className="text-slate-700 text-[11px] space-y-0.5">
                {!isInvoice && (document as Quotation).dealTitle && (
                  <p><span className="text-slate-500">Won Deal:</span> {(document as Quotation).dealTitle}</p>
                )}
                {isInvoice && (document as Invoice).quotationNumber && (
                  <p><span className="text-slate-500">Quotation Ref:</span> {(document as Invoice).quotationNumber}</p>
                )}
                {isInvoice && (document as Invoice).projectName && (
                  <p><span className="text-slate-500">Project:</span> {(document as Invoice).projectName}</p>
                )}
                <p><span className="text-slate-500">Payment Terms:</span> {document.paymentTerms}</p>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div>
            <table className="w-full text-left text-xs border border-slate-200">
              <thead className="bg-slate-100 border-b text-[10px] font-bold uppercase tracking-wider text-slate-700">
                <tr>
                  <th className="p-2 w-8 text-center">#</th>
                  <th className="p-2">Item Description</th>
                  <th className="p-2 text-center">HSN/SAC</th>
                  <th className="p-2 text-center">Qty</th>
                  <th className="p-2 text-right">Unit Price</th>
                  <th className="p-2 text-right">Taxable</th>
                  <th className="p-2 text-right">GST</th>
                  <th className="p-2 text-right">Total (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {document.lineItems.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="p-2 text-center text-slate-500">{idx + 1}</td>
                    <td className="p-2">
                      <div className="font-semibold text-slate-900">{item.description}</div>
                      {item.discountAmountPaise ? (
                        <span className="text-[10px] text-emerald-600">
                          (Discount: {formatMoneyINR(item.lineDiscountPaise)})
                        </span>
                      ) : null}
                    </td>
                    <td className="p-2 text-center font-mono text-[11px] text-slate-600">
                      {item.hsnSacCode || '998313'}
                    </td>
                    <td className="p-2 text-center">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="p-2 text-right font-mono">
                      {formatMoneyINR(item.unitPricePaise)}
                    </td>
                    <td className="p-2 text-right font-mono font-medium">
                      {formatMoneyINR(item.lineTaxablePaise)}
                    </td>
                    <td className="p-2 text-right font-mono">
                      {item.taxRatePercent}% ({formatMoneyINR(item.lineTaxPaise)})
                    </td>
                    <td className="p-2 text-right font-mono font-bold text-slate-900">
                      {formatMoneyINR(item.lineTotalPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Section */}
          <div className="flex justify-between items-start pt-2">
            {/* Bank details & Terms */}
            <div className="w-1/2 pr-4 space-y-2 text-[11px] text-slate-600">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 block text-[10px] uppercase tracking-wider">
                  Remittance Bank Details:
                </span>
                <p>Bank: <span className="font-semibold">{supplier.bankDetails.bankName}</span></p>
                <p>A/C Name: <span className="font-semibold">{supplier.bankDetails.accountName}</span></p>
                <p>A/C No: <span className="font-mono font-bold text-slate-900">{supplier.bankDetails.accountNumber}</span></p>
                <p>IFSC: <span className="font-mono font-bold text-slate-900">{supplier.bankDetails.ifscCode}</span></p>
                <p>Branch: {supplier.bankDetails.branch}</p>
                <p>UPI ID: <span className="font-mono font-bold text-blue-700">{supplier.bankDetails.upiId}</span></p>
              </div>

              {document.termsAndConditions && (
                <div className="text-[10px] text-slate-500 leading-relaxed">
                  <span className="font-bold text-slate-700">Terms & Conditions:</span> {document.termsAndConditions}
                </div>
              )}
            </div>

            {/* Calculations Breakdown */}
            <div className="w-1/2 pl-4 space-y-1 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 font-mono">
                <div className="flex justify-between text-slate-700">
                  <span className="font-sans">Subtotal:</span>
                  <span>{formatMoneyINR(document.totals.subtotalPaise)}</span>
                </div>
                {document.totals.totalDiscountPaise > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span className="font-sans">Discount:</span>
                    <span>-{formatMoneyINR(document.totals.totalDiscountPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-700 font-semibold border-t pt-1">
                  <span className="font-sans">Taxable Amount:</span>
                  <span>{formatMoneyINR(document.totals.taxableAmountPaise)}</span>
                </div>
                {document.supplyType === 'Intra-State' ? (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span className="font-sans">CGST (Central Tax):</span>
                      <span>{formatMoneyINR(document.totals.cgstPaise)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span className="font-sans">SGST (State Tax):</span>
                      <span>{formatMoneyINR(document.totals.sgstPaise)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-slate-600">
                    <span className="font-sans">IGST (Integrated Tax):</span>
                    <span>{formatMoneyINR(document.totals.igstPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-900 font-extrabold text-sm border-t-2 pt-1.5">
                  <span className="font-sans">Grand Total:</span>
                  <span className="text-blue-700">{formatMoneyINR(document.totals.grandTotalPaise)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Signature Footnote */}
          <div className="pt-6 border-t flex justify-between items-end text-[11px] text-slate-500">
            <div>
              <p>Dream Byte Solutions Private Limited</p>
              <p className="text-[10px]">Computer generated demonstration sample preview.</p>
            </div>
            <div className="text-right">
              <div className="h-10 w-32 border-b border-slate-300 ml-auto mb-1"></div>
              <p className="font-semibold text-slate-800">Authorized Signatory</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
