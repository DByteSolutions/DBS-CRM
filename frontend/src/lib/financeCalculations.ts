/**
 * Dream Byte Solutions — Canonical Financial Calculations
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 *
 * Deterministic integer paise arithmetic, rounding rules, GST tax distribution,
 * payment allocations, and date-safe overdue evaluations.
 */

import {
  MoneyPaise,
  FinancialLineItem,
  FinancialTotals,
  GSTSupplyType,
  InvoiceStatus,
  PaymentStatus,
  PaymentRecord,
} from '@/types/finance';

/**
 * Convert floating-point Rupee amount to integer paise safely
 */
export function rupeesToPaise(rupees: number): MoneyPaise {
  if (isNaN(rupees) || !isFinite(rupees)) return 0;
  return Math.round(rupees * 100);
}

/**
 * Convert integer paise to decimal Rupee amount
 */
export function paiseToRupees(paise: MoneyPaise): number {
  if (isNaN(paise) || !isFinite(paise)) return 0;
  return paise / 100;
}

/**
 * Format paise into Indian Rupee format (₹) with commas and two decimals
 * e.g., 10000000 paise (₹1,00,000) -> "₹1,00,000.00"
 */
export function formatMoneyINR(paise: MoneyPaise, showDecimals: boolean = true): string {
  const rupees = paiseToRupees(paise);
  const formatted = Math.abs(rupees).toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  const prefix = rupees < 0 ? '-₹' : '₹';
  return `${prefix}${formatted}`;
}

/**
 * Format paise into Indian compact words (e.g. ₹1.50 L, ₹2.40 Cr)
 */
export function formatMoneyCompactINR(paise: MoneyPaise): string {
  const rupees = paiseToRupees(paise);
  if (Math.abs(rupees) >= 10000000) {
    return `₹${(rupees / 10000000).toFixed(2)} Cr`;
  }
  if (Math.abs(rupees) >= 100000) {
    return `₹${(rupees / 100000).toFixed(2)} L`;
  }
  return formatMoneyINR(paise, false);
}

/**
 * Compute line item calculations deterministically
 */
export function calculateLineItem(item: {
  quantity: number;
  unitPricePaise: MoneyPaise;
  discountPercent?: number;
  discountAmountPaise?: MoneyPaise;
  taxRatePercent: number;
}): {
  lineSubtotalPaise: MoneyPaise;
  lineDiscountPaise: MoneyPaise;
  lineTaxablePaise: MoneyPaise;
  lineTaxPaise: MoneyPaise;
  lineTotalPaise: MoneyPaise;
} {
  // Explicit validation against negative, non-finite or out-of-range financial inputs
  if (typeof item.quantity !== 'number' || !Number.isFinite(item.quantity) || item.quantity <= 0) {
    throw new Error(
      `Financial validation error: Quantity must be a positive finite number. Received: ${item.quantity}`
    );
  }
  if (
    typeof item.unitPricePaise !== 'number' ||
    !Number.isFinite(item.unitPricePaise) ||
    item.unitPricePaise < 0
  ) {
    throw new Error(
      `Financial validation error: Unit price cannot be negative or non-finite. Received: ${item.unitPricePaise}`
    );
  }
  if (!Number.isSafeInteger(Math.round(item.unitPricePaise))) {
    throw new Error('Financial validation error: Unit price exceeds safe integer limits.');
  }
  if (typeof item.discountPercent === 'number') {
    if (!Number.isFinite(item.discountPercent) || item.discountPercent < 0 || item.discountPercent > 100) {
      throw new Error(
        `Financial validation error: Discount percent must be between 0 and 100. Received: ${item.discountPercent}`
      );
    }
  }
  if (typeof item.discountAmountPaise === 'number') {
    if (!Number.isFinite(item.discountAmountPaise) || item.discountAmountPaise < 0) {
      throw new Error(
        `Financial validation error: Discount amount cannot be negative or non-finite. Received: ${item.discountAmountPaise}`
      );
    }
  }
  if (
    typeof item.taxRatePercent !== 'number' ||
    !Number.isFinite(item.taxRatePercent) ||
    item.taxRatePercent < 0
  ) {
    throw new Error(
      `Financial validation error: Tax rate cannot be negative or non-finite. Received: ${item.taxRatePercent}`
    );
  }

  const qty = item.quantity;
  const unitPrice = Math.round(item.unitPricePaise);

  // 1. Subtotal = quantity * unitPrice
  const lineSubtotalPaise = Math.round(qty * unitPrice);
  if (!Number.isSafeInteger(lineSubtotalPaise)) {
    throw new Error('Financial validation error: Line subtotal exceeds safe integer limits.');
  }

  // 2. Discount: Percentage has precedence if > 0, else fixed amount
  let lineDiscountPaise = 0;
  if (typeof item.discountPercent === 'number' && item.discountPercent > 0) {
    lineDiscountPaise = Math.round((lineSubtotalPaise * item.discountPercent) / 100);
  } else if (
    typeof item.discountAmountPaise === 'number' &&
    item.discountAmountPaise > 0
  ) {
    lineDiscountPaise = Math.min(lineSubtotalPaise, Math.round(item.discountAmountPaise));
  }

  // 3. Taxable Amount = Subtotal - Discount
  const lineTaxablePaise = Math.max(0, lineSubtotalPaise - lineDiscountPaise);

  // 4. Tax = Taxable * taxRatePercent / 100
  const lineTaxPaise = Math.round((lineTaxablePaise * item.taxRatePercent) / 100);

  // 5. Line Total = Taxable + Tax
  const lineTotalPaise = lineTaxablePaise + lineTaxPaise;

  return {
    lineSubtotalPaise,
    lineDiscountPaise,
    lineTaxablePaise,
    lineTaxPaise,
    lineTotalPaise,
  };
}

/**
 * Calculate grand document totals across line items with GST distribution
 */
export function calculateDocumentTotals(
  lineItems: FinancialLineItem[],
  supplyType: GSTSupplyType = 'Intra-State'
): FinancialTotals {
  let subtotalPaise = 0;
  let totalDiscountPaise = 0;
  let taxableAmountPaise = 0;
  let totalTaxPaise = 0;

  for (const item of lineItems) {
    subtotalPaise += item.lineSubtotalPaise;
    totalDiscountPaise += item.lineDiscountPaise;
    taxableAmountPaise += item.lineTaxablePaise;
    totalTaxPaise += item.lineTaxPaise;
  }

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (supplyType === 'Intra-State') {
    // Half CGST, half SGST, ensuring sum exactly equals totalTaxPaise
    cgstPaise = Math.floor(totalTaxPaise / 2);
    sgstPaise = totalTaxPaise - cgstPaise;
  } else {
    // Inter-State gets full IGST
    igstPaise = totalTaxPaise;
  }

  const grandTotalPaise = taxableAmountPaise + totalTaxPaise;

  return {
    subtotalPaise,
    totalDiscountPaise,
    taxableAmountPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalTaxPaise,
    grandTotalPaise,
  };
}

/**
 * Calculate invoice payments and remaining outstanding balance
 */
export function calculateInvoiceBalance(
  invoiceGrandTotalPaise: MoneyPaise,
  payments: PaymentRecord[]
): {
  paidAmountPaise: MoneyPaise;
  outstandingPaise: MoneyPaise;
} {
  // Only valid payments count toward settled balance
  const validPayments = payments.filter((p) => p.status === 'Valid');
  const paidAmountPaise = validPayments.reduce((acc, p) => acc + p.amountPaise, 0);
  const outstandingPaise = Math.max(0, invoiceGrandTotalPaise - paidAmountPaise);

  return {
    paidAmountPaise,
    outstandingPaise,
  };
}

/**
 * Check if a date string YYYY-MM-DD is overdue relative to Asia/Kolkata current date.
 * A date is NOT overdue on the day it is due; only past midnight at end of due day.
 */
export function isInvoicePastDue(dueDateStr: string, asOfDateStr?: string): boolean {
  if (!dueDateStr) return false;

  // Use asOfDateStr or current date in Asia/Kolkata
  let todayYmd: string;
  if (asOfDateStr) {
    todayYmd = asOfDateStr;
  } else {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    todayYmd = formatter.format(new Date());
  }

  // YYYY-MM-DD string comparison: if todayYmd > dueDateStr, it is strictly past due
  return todayYmd > dueDateStr;
}

/**
 * Calculate days overdue
 */
export function getDaysOverdue(dueDateStr: string, asOfDateStr?: string): number {
  if (!isInvoicePastDue(dueDateStr, asOfDateStr)) return 0;

  const due = new Date(`${dueDateStr}T23:59:59+05:30`).getTime();
  let asOfTime: number;
  if (asOfDateStr) {
    asOfTime = new Date(`${asOfDateStr}T00:00:00+05:30`).getTime();
  } else {
    asOfTime = Date.now();
  }

  const diffMs = asOfTime - due;
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Derive payment status according to invoice status, payments and due date
 */
export function deriveInvoicePaymentStatus(
  invoiceStatus: InvoiceStatus,
  dueDate: string,
  grandTotalPaise: MoneyPaise,
  paidAmountPaise: MoneyPaise,
  asOfDateStr?: string
): PaymentStatus {
  if (invoiceStatus === 'Void') {
    return 'Void';
  }

  if (invoiceStatus === 'Draft') {
    return 'Unpaid';
  }

  // If grand total is 0 or fully paid
  if (grandTotalPaise <= 0 || paidAmountPaise >= grandTotalPaise) {
    return 'Paid';
  }

  // Not fully paid: check overdue
  const overdue = isInvoicePastDue(dueDate, asOfDateStr);

  if (overdue) {
    return 'Overdue';
  }

  if (paidAmountPaise > 0) {
    return 'Partially Paid';
  }

  return 'Unpaid';
}
