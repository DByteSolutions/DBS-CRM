/**
 * Dream Byte Solutions — CRM Reports Date Calculation Utilities
 * Timezone: Asia/Kolkata (Indian Standard Time, UTC+05:30)
 *
 * Implements strict calendar boundaries, inclusive date-only comparisons,
 * and handles ISO timestamp strings without off-by-one UTC shifts.
 */

import { ReportPeriod, DateRange } from '@/types/reports';

/**
 * Returns current date components formatted in Asia/Kolkata timezone
 */
export function getNowInIST(): Date {
  // Use Intl to format the current wall clock time in Kolkata
  const now = new Date();
  const istFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  });

  const parts = istFormatter.formatToParts(now);
  const partMap: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      partMap[part.type] = parseInt(part.value, 10);
    }
  }

  return new Date(
    partMap.year,
    partMap.month - 1,
    partMap.day,
    partMap.hour || 0,
    partMap.minute || 0,
    partMap.second || 0
  );
}

/**
 * Formats a Date object to YYYY-MM-DD
 */
export function formatDateToYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Calculates start and end dates for a given ReportPeriod in Asia/Kolkata
 */
export function calculatePeriodRange(
  period: ReportPeriod,
  customStart?: string,
  customEnd?: string
): DateRange {
  const nowIST = getNowInIST();
  const todayYMD = formatDateToYMD(nowIST);

  switch (period) {
    case 'today':
      return {
        startDate: todayYMD,
        endDate: todayYMD,
        label: 'Today',
      };

    case 'last_7_days': {
      const past7 = new Date(nowIST);
      past7.setDate(past7.getDate() - 6); // inclusive 7 days: today - 6 days through today
      return {
        startDate: formatDateToYMD(past7),
        endDate: todayYMD,
        label: 'Last 7 Days',
      };
    }

    case 'last_30_days': {
      const past30 = new Date(nowIST);
      past30.setDate(past30.getDate() - 29); // inclusive 30 days
      return {
        startDate: formatDateToYMD(past30),
        endDate: todayYMD,
        label: 'Last 30 Days',
      };
    }

    case 'last_90_days': {
      const past90 = new Date(nowIST);
      past90.setDate(past90.getDate() - 89);
      return {
        startDate: formatDateToYMD(past90),
        endDate: todayYMD,
        label: 'Last 90 Days',
      };
    }

    case 'this_month': {
      const startOfMonth = new Date(nowIST.getFullYear(), nowIST.getMonth(), 1);
      const endOfMonth = new Date(nowIST.getFullYear(), nowIST.getMonth() + 1, 0);
      return {
        startDate: formatDateToYMD(startOfMonth),
        endDate: formatDateToYMD(endOfMonth),
        label: 'This Month',
      };
    }

    case 'this_quarter': {
      const currentMonth = nowIST.getMonth(); // 0-11
      const quarterStartMonth = Math.floor(currentMonth / 3) * 3;
      const startOfQuarter = new Date(nowIST.getFullYear(), quarterStartMonth, 1);
      const endOfQuarter = new Date(nowIST.getFullYear(), quarterStartMonth + 3, 0);
      return {
        startDate: formatDateToYMD(startOfQuarter),
        endDate: formatDateToYMD(endOfQuarter),
        label: 'This Quarter',
      };
    }

    case 'custom': {
      const start = customStart || todayYMD;
      const end = customEnd || todayYMD;
      return {
        startDate: start <= end ? start : end,
        endDate: end >= start ? end : start,
        label: `${start} to ${end}`,
      };
    }
  }
}

/**
 * Checks whether an ISO timestamp or date-only string falls within an inclusive DateRange
 */
export function isDateInRange(
  dateString: string | undefined | null,
  range: DateRange
): boolean {
  if (!dateString) return false;

  try {
    // Extract YYYY-MM-DD
    let ymd = '';
    if (dateString.length >= 10 && dateString.charAt(4) === '-' && dateString.charAt(7) === '-') {
      ymd = dateString.slice(0, 10);
    } else {
      // Parse with Date and convert to IST YMD
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return false;
      const istFormatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      const parts = istFormatter.formatToParts(d);
      let year = '';
      let month = '';
      let day = '';
      for (const p of parts) {
        if (p.type === 'year') year = p.value;
        if (p.type === 'month') month = p.value;
        if (p.type === 'day') day = p.value;
      }
      ymd = `${year}-${month}-${day}`;
    }

    return ymd >= range.startDate && ymd <= range.endDate;
  } catch {
    return false;
  }
}

/**
 * Formats a date string into a friendly IST display (e.g. "24 Nov 2026")
 */
export function formatFriendlyDate(dateStr: string): string {
  try {
    const d = new Date(dateStr.length === 10 ? `${dateStr}T12:00:00+05:30` : dateStr);
    return d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}
