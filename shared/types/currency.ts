/**
 * Dream Byte Solutions — CRM Currency Architecture & Formatting Standards
 * Default Corporate Currency: Indian Rupee (INR / ₹)
 * Standard Locale: en-IN (Indian numbering system: Lakhs, Crores)
 */

export const DEFAULT_CURRENCY = 'INR' as const;
export const DEFAULT_CURRENCY_SYMBOL = '₹' as const;
export const DEFAULT_LOCALE = 'en-IN' as const;

/**
 * Formats an amount in Indian Rupees (INR) using Indian numbering system (lakhs, crores).
 * Accepts amount in major units (Rupees, ₹).
 *
 * @param amount Amount in Rupees (e.g. 125000)
 * @returns Formatted currency string (e.g. "₹1,25,000")
 *
 * Examples:
 * formatINR(10000) => "₹10,000"
 * formatINR(125000) => "₹1,25,000"
 * formatINR(1250000) => "₹12,50,000"
 * formatINR(12500000) => "₹1,25,00,000"
 * formatINR(25500.50) => "₹25,500.50"
 */
export const formatINR = (amount: number): string => {
  return new Intl.NumberFormat(DEFAULT_LOCALE, {
    style: 'currency',
    currency: DEFAULT_CURRENCY,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
};

/**
 * Formats an integer amount stored in minor units (paise) into an INR currency string.
 * Explicitly separates paise conversion to prevent accidental 100x multiplication or division errors.
 *
 * @param paise Amount in paise (integer, e.g. 1000000 for ₹10,000)
 * @returns Formatted currency string (e.g. "₹10,000")
 */
export const formatINRFromPaise = (paise: number): string => {
  return formatINR(paise / 100);
};

/**
 * Explicit conversion boundary: converts minor currency units (paise) to major currency units (rupees).
 */
export const paiseToRupees = (paise: number): number => {
  return paise / 100;
};

/**
 * Explicit conversion boundary: converts major currency units (rupees) to minor currency units (paise).
 * Used when preparing payloads for database storage where money is stored in integer minor units.
 */
export const rupeesToPaise = (rupees: number): number => {
  return Math.round(rupees * 100);
};

/**
 * Formats an amount with standard Indian compact suffix (k, L, Cr).
 * Useful for concise UI spaces like metric cards, chart axes, or compact badges.
 *
 * Examples:
 * formatCompactINR(485000) => "₹4.85 L"
 * formatCompactINR(12500000) => "₹1.25 Cr"
 * formatCompactINR(64000) => "₹64k"
 */
export const formatCompactINR = (amount: number): string => {
  const absAmount = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (absAmount >= 10000000) {
    const cr = absAmount / 10000000;
    const formatted = cr % 1 === 0 ? cr.toString() : cr.toFixed(2);
    return `${sign}₹${formatted} Cr`;
  }
  if (absAmount >= 100000) {
    const l = absAmount / 100000;
    const formatted = l % 1 === 0 ? l.toString() : l.toFixed(2);
    return `${sign}₹${formatted} L`;
  }
  if (absAmount >= 1000) {
    const k = absAmount / 1000;
    const formatted = k % 1 === 0 ? k.toString() : k.toFixed(1);
    return `${sign}₹${formatted}k`;
  }
  return formatINR(amount);
};
