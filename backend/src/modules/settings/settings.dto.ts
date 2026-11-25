import { IHoliday, ISystemSettings } from '../../models/system/index.js';
import { Types } from 'mongoose';

export interface SystemSettingsDTO {
  settingsKey: string;
  version: number;
  effectiveFrom: string;
  companyProfile: ISystemSettings['companyProfile'];
  branding: ISystemSettings['branding'];
  regional: ISystemSettings['regional'];
  workingSchedule: ISystemSettings['workingSchedule'];
  crmDefaults: ISystemSettings['crmDefaults'];
  financeDefaults: ISystemSettings['financeDefaults'];
  notifications: ISystemSettings['notifications'];
  changeHistory: ISystemSettings['changeHistory'];
}

export interface HolidayDTO {
  id: string;
  date: string;
  name: string;
  isMandatory: boolean;
  description?: string;
  year: number;
}

export function toSystemSettingsDTO(doc: ISystemSettings): SystemSettingsDTO {
  return {
    settingsKey: doc.settingsKey,
    version: doc.version,
    effectiveFrom:
      doc.effectiveFrom instanceof Date
        ? doc.effectiveFrom.toISOString()
        : String(doc.effectiveFrom),
    companyProfile: doc.companyProfile,
    branding: doc.branding,
    regional: doc.regional,
    workingSchedule: doc.workingSchedule,
    crmDefaults: doc.crmDefaults,
    financeDefaults: doc.financeDefaults,
    notifications: doc.notifications,
    changeHistory: doc.changeHistory ?? [],
  };
}

export function toHolidayDTO(doc: IHoliday & { _id: Types.ObjectId }): HolidayDTO {
  return {
    id: String(doc._id),
    date: doc.date,
    name: doc.name,
    isMandatory: doc.isMandatory,
    description: doc.description,
    year: doc.year,
  };
}
