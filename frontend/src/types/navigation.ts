import { UserRole } from '@dream-byte/shared';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  iconName: string;
  description: string;
  section: 'main' | 'admin';
  badge?: string;
  allowedRoles: readonly UserRole[];
}

export interface NavSection {
  title: string;
  description?: string;
  items: NavItem[];
}
