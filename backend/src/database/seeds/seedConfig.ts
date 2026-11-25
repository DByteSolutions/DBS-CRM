export const SEED_VERSION = '3.4.0';

export interface SeedRunOptions {
  dryRun?: boolean;
  allowInTest?: boolean;
}

export interface SeedSummary {
  seedVersion: string;
  dryRun: boolean;
  roles: { inserted: number; existing: number };
  employees: { inserted: number; existing: number };
  teams: { inserted: number; existing: number };
  roleAssignments: { inserted: number; existing: number };
  settings: { inserted: number; existing: number };
  holidays: { inserted: number; existing: number };
  counters: { inserted: number; existing: number };
}
