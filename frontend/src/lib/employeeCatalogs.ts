export const DEFAULT_DEPARTMENTS = [
  'Development',
  'Sales & Business Development',
  'Project Operations',
  'Human Resources',
  'Finance',
  'Design',
];

export const DEFAULT_DESIGNATIONS = [
  'Software Developer',
  'Senior Software Engineer',
  'Full Stack Developer',
  'Frontend Developer',
  'Backend Developer',
  'UI/UX Designer',
  'Project Manager',
  'Business Development Executive',
  'Sales Manager',
  'HR Executive',
  'Accountant',
];

export const DEFAULT_LOCATIONS = ['Gurugram', 'Noida', 'Delhi', 'Remote', 'Hybrid'];

const STORAGE_KEYS = {
  departments: 'dbs_custom_departments',
  designations: 'dbs_custom_designations',
  locations: 'dbs_custom_locations',
} as const;

export type CatalogKind = keyof typeof STORAGE_KEYS;

const DEFAULTS: Record<CatalogKind, string[]> = {
  departments: DEFAULT_DEPARTMENTS,
  designations: DEFAULT_DESIGNATIONS,
  locations: DEFAULT_LOCATIONS,
};

function readStoredList(kind: CatalogKind): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS[kind]);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((v) => String(v).trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

export function getMergedCatalog(kind: CatalogKind, extraItems: Array<string | undefined | null> = []): string[] {
  const merged = new Set<string>(DEFAULTS[kind]);
  for (const item of readStoredList(kind)) {
    if (item) merged.add(item);
  }
  for (const item of extraItems) {
    const trimmed = item?.trim();
    if (trimmed) merged.add(trimmed);
  }
  return Array.from(merged);
}

export function addCustomCatalogItem(kind: CatalogKind, value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed) return getMergedCatalog(kind);
  if (typeof window !== 'undefined') {
    const existing = readStoredList(kind);
    if (!existing.includes(trimmed) && !DEFAULTS[kind].includes(trimmed)) {
      try {
        window.localStorage.setItem(STORAGE_KEYS[kind], JSON.stringify([...existing, trimmed]));
      } catch {
        // Ignore storage quota errors
      }
    }
  }
  return getMergedCatalog(kind, [trimmed]);
}
