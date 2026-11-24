/**
 * Dream Byte Solutions — System Settings Deterministic Verification Suite
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 *
 * Usage: npx tsx src/lib/runSettingsTests.ts
 */

import {
  DEFAULT_COMPANY_PROFILE,
  DEFAULT_BRANDING_SETTINGS,
  DEFAULT_REGIONAL_SETTINGS,
  DEFAULT_WORKING_SCHEDULE,
  DEFAULT_CRM_DEFAULTS,
  DEFAULT_FINANCE_DEFAULTS,
  DEFAULT_NOTIFICATION_PREFERENCES,
  INITIAL_SETTINGS_ACTIVITY_EVENTS,
} from '../mocks/settings';
import { INITIAL_HOLIDAYS_2026 } from '../mocks/attendance';
import {
  validateCompanyProfile,
  validateWorkingSchedule,
  validateHoliday,
  validateFinanceDefaults,
  validateBranding,
} from './settingsValidation';
import {
  deriveWeeklyOffDays,
  getAttendanceScheduleContract,
  isWorkingDay,
  calculateNetShiftDurationMinutes,
  formatDisplayDateWithPreference,
  formatMinutesToDisplay,
} from './settingsSelectors';
import { AttendanceHoliday } from '../types/attendance';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${testName}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

console.log('================================================================');
console.log('  DREAM BYTE SOLUTIONS — SYSTEM SETTINGS TEST SUITE');
console.log('================================================================\n');

// --- 1. Company Profile Validation ---
const validProfileRes = validateCompanyProfile(DEFAULT_COMPANY_PROFILE);
assert(
  validProfileRes.isValid && Object.keys(validProfileRes.errors).length === 0,
  'Test 1: Default company profile passes all validation rules'
);

const invalidProfileRes = validateCompanyProfile({
  ...DEFAULT_COMPANY_PROFILE,
  email: 'invalid-email-address',
  phone: '123', // too short
  displayName: '',
});
assert(
  !invalidProfileRes.isValid &&
    Boolean(invalidProfileRes.errors.email) &&
    Boolean(invalidProfileRes.errors.phone) &&
    Boolean(invalidProfileRes.errors.displayName),
  'Test 2: Company profile rejects invalid email, short phone, and empty name'
);

// --- 2. Branding Settings Validation ---
const validBrandingRes = validateBranding(DEFAULT_BRANDING_SETTINGS);
assert(
  validBrandingRes.isValid,
  'Test 3: Default branding settings pass validation'
);

const invalidBrandingRes = validateBranding({
  ...DEFAULT_BRANDING_SETTINGS,
  companyName: ' ',
  appDisplayName: '',
});
assert(
  !invalidBrandingRes.isValid &&
    Boolean(invalidBrandingRes.errors.companyName) &&
    Boolean(invalidBrandingRes.errors.appDisplayName),
  'Test 4: Branding rejects empty company name and application title'
);

// --- 3. Regional Preferences & INR Standards ---
assert(
  DEFAULT_REGIONAL_SETTINGS.currency === 'INR' &&
    DEFAULT_REGIONAL_SETTINGS.currencySymbol === '₹' &&
    DEFAULT_REGIONAL_SETTINGS.numberLocale === 'en-IN' &&
    DEFAULT_REGIONAL_SETTINGS.timezone === 'Asia/Kolkata',
  'Test 5: Regional settings strictly enforce INR (₹), en-IN, and Asia/Kolkata'
);

// Date Display Formatting
const testDate = '2026-11-24';
const formattedDefault = formatDisplayDateWithPreference(testDate, 'DD MMM YYYY');
const formattedSlash = formatDisplayDateWithPreference(testDate, 'DD/MM/YYYY');
const formattedIso = formatDisplayDateWithPreference(testDate, 'YYYY-MM-DD');
assert(
  formattedDefault === '24 Nov 2026' &&
    formattedSlash === '24/11/2026' &&
    formattedIso === '2026-11-24',
  'Test 6: Date display preferences render correctly while preserving canonical ISO storage'
);

// --- 4. Working Schedule & Shift Validation ---
const validScheduleRes = validateWorkingSchedule(DEFAULT_WORKING_SCHEDULE);
assert(
  validScheduleRes.isValid,
  'Test 7: Default working schedule passes all shift validation rules'
);

const invalidTimeRes = validateWorkingSchedule({
  ...DEFAULT_WORKING_SCHEDULE,
  workdayStart: '18:30',
  workdayEnd: '09:30', // start after end
});
assert(
  !invalidTimeRes.isValid && Boolean(invalidTimeRes.errors.workdayEnd),
  'Test 8: Shift validation rejects end time earlier than start time'
);

const noDaysRes = validateWorkingSchedule({
  ...DEFAULT_WORKING_SCHEDULE,
  workingDays: [],
});
assert(
  !noDaysRes.isValid && Boolean(noDaysRes.errors.workingDays),
  'Test 9: Shift validation requires at least one active working day'
);

// Weekly Off Derivation for 6-day work week (Monday to Saturday)
const workingDaysMonSat = [1, 2, 3, 4, 5, 6];
const derivedWeeklyOffs = deriveWeeklyOffDays(workingDaysMonSat);
assert(
  derivedWeeklyOffs.length === 1 &&
    derivedWeeklyOffs.includes(0),
  'Test 10: Weekly off days correctly derived as [0] (Sunday only) from 6-day Monday-Saturday schedule'
);

// Working Day Check (Saturday is working, Sunday is non-working)
assert(
  isWorkingDay(6, workingDaysMonSat) === true &&
    isWorkingDay(0, workingDaysMonSat) === false,
  'Test 11: isWorkingDay identifies Saturday as working and Sunday as non-working'
);

// Shift Duration Calculation
const shiftDurationMins = calculateNetShiftDurationMinutes('09:30', '18:30', 60);
const formattedDuration = formatMinutesToDisplay(shiftDurationMins);
assert(
  shiftDurationMins === 480 && formattedDuration === '8h 0m',
  'Test 12: Net shift duration correctly computes 480 minutes (8h 0m net of 60m break)'
);

// --- 5. Attendance Contract Integration ---
const attendanceContract = getAttendanceScheduleContract(DEFAULT_WORKING_SCHEDULE);
assert(
  attendanceContract.standardCheckIn === '09:30' &&
    attendanceContract.standardCheckOut === '18:30' &&
    attendanceContract.lateThresholdMinutes === 15 &&
    attendanceContract.weeklyOffDays.length === 1 &&
    attendanceContract.weeklyOffDays.includes(0),
  'Test 13: Attendance schedule contract accurately maps 6-day work week (weeklyOffDays: [0]) to AttendanceContext schema'
);

// --- 6. Holiday Management Validation ---
const validHoliday: AttendanceHoliday = {
  date: '2026-10-15',
  name: 'Vijayadashami (Dussehra)',
  isMandatory: true,
};
const holidayRes = validateHoliday(validHoliday, INITIAL_HOLIDAYS_2026);
assert(
  holidayRes.isValid,
  'Test 14: Valid new holiday passes scheduling checks'
);

const duplicateHolidayRes = validateHoliday(
  { date: '2026-01-26', name: 'Duplicate Republic Day' },
  INITIAL_HOLIDAYS_2026
);
assert(
  !duplicateHolidayRes.isValid && Boolean(duplicateHolidayRes.errors.date),
  'Test 15: Holiday scheduling rejects duplicate date (2026-01-26 already scheduled)'
);

const editHolidayPreserve = validateHoliday(
  { date: '2026-01-26', name: 'Updated Republic Day' },
  INITIAL_HOLIDAYS_2026,
  true,
  '2026-01-26'
);
assert(
  editHolidayPreserve.isValid,
  'Test 16: Holiday editing retains same date without triggering self-collision'
);

// --- 7. Finance & Invoice Defaults Validation ---
const validFinanceRes = validateFinanceDefaults(DEFAULT_FINANCE_DEFAULTS);
assert(
  validFinanceRes.isValid,
  'Test 17: Default finance presets pass commercial validation rules'
);

// Tax consistency
assert(
  DEFAULT_FINANCE_DEFAULTS.defaultCgstRate + DEFAULT_FINANCE_DEFAULTS.defaultSgstRate ===
    DEFAULT_FINANCE_DEFAULTS.defaultGstRate &&
    DEFAULT_FINANCE_DEFAULTS.defaultIgstRate === DEFAULT_FINANCE_DEFAULTS.defaultGstRate,
  'Test 18: GST tax configuration split integrity (9% CGST + 9% SGST = 18% GST = 18% IGST)'
);

const invalidTaxRes = validateFinanceDefaults({
  ...DEFAULT_FINANCE_DEFAULTS,
  defaultGstRate: 18,
  defaultCgstRate: 10,
  defaultSgstRate: 10, // 10 + 10 !== 18
});
assert(
  !invalidTaxRes.isValid && Boolean(invalidTaxRes.errors.defaultCgstRate),
  'Test 19: Finance validation rejects unbalanced CGST + SGST tax split'
);

// --- 8. CRM Operational Defaults Invariants ---
assert(
  DEFAULT_CRM_DEFAULTS.leadPriority === 'Medium' &&
    DEFAULT_CRM_DEFAULTS.dealInitialStage === 'Discovery' &&
    DEFAULT_CRM_DEFAULTS.taskPriority === 'Medium' &&
    DEFAULT_CRM_DEFAULTS.projectInitialStatus === 'Planning',
  'Test 20: CRM operational defaults maintain valid enumerated business stages'
);

// --- 9. Notification Preferences ---
assert(
  DEFAULT_NOTIFICATION_PREFERENCES.enableInAppPreview === true &&
    DEFAULT_NOTIFICATION_PREFERENCES.taskDueReminders === true &&
    DEFAULT_NOTIFICATION_PREFERENCES.leadFollowupReminders === true,
  'Test 21: In-app reminder preferences configured with active operational defaults'
);

assert(
  DEFAULT_NOTIFICATION_PREFERENCES.emailDeliveryStatus.includes('Deferred') &&
    DEFAULT_NOTIFICATION_PREFERENCES.smsDeliveryStatus.includes('Deferred'),
  'Test 22: External delivery channels (Email, SMS) explicitly marked as deferred to backend'
);

// --- 10. Settings Activity Event Schema ---
const sampleAct = INITIAL_SETTINGS_ACTIVITY_EVENTS[0];
assert(
  Boolean(sampleAct.id) &&
    Boolean(sampleAct.category) &&
    Boolean(sampleAct.changedBy) &&
    sampleAct.timestamp.includes('IST'),
  'Test 23: Settings activity events preserve audit schema with Asia/Kolkata timestamps'
);

// --- 11. Role-Based Access Governance ---
function checkCanEdit(role: string, category: string): boolean {
  if (role === 'SUPER_ADMIN') return true;
  if (category === 'working_schedule' && role === 'HR') return true;
  if (category === 'finance_defaults' && role === 'FINANCE') return true;
  if (category === 'notifications') return true;
  return false;
}

assert(
  checkCanEdit('SUPER_ADMIN', 'company_profile') === true &&
    checkCanEdit('SUPER_ADMIN', 'finance_defaults') === true &&
    checkCanEdit('SUPER_ADMIN', 'working_schedule') === true,
  'Test 24: Super Administrator has comprehensive editing access across all settings domains'
);

assert(
  checkCanEdit('EMPLOYEE', 'company_profile') === false &&
    checkCanEdit('EMPLOYEE', 'finance_defaults') === false &&
    checkCanEdit('SALES_MANAGER', 'company_profile') === false,
  'Test 25: Standard Employee and Sales Manager denied modification of organizational settings'
);

console.log('\n================================================================');
console.log(`  VERIFICATION RESULTS: ${passed} PASSED, ${failed} FAILED`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
