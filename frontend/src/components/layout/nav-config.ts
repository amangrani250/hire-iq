import { getEnabledFeatures } from '../../config/features';

export interface NavLinkItem {
  to: string;
  label: string;
}

export interface NavGroup {
  label: string;
  to?: string;
  items?: NavLinkItem[];
  /** Extra routes that should highlight the parent menu. */
  match?: string[];
}

const enabledPaths = new Set(getEnabledFeatures().map((feature) => feature.path));

export const PRACTICE_ITEMS: NavLinkItem[] = [
  { to: '/upload', label: 'Resume interview' },
  { to: '/tech-interview', label: 'Technical round' },
  { to: '/job-prep', label: 'Job prep' },
].filter((item) => item.to === '/upload' || enabledPaths.has(item.to));

export const RESUME_ITEMS: NavLinkItem[] = [
  { to: '/builder', label: 'Resume builder' },
  { to: '/saved', label: 'Saved resumes' },
].filter((item) => enabledPaths.has(item.to));

/**
 * Primary application menus. Shared by the in-app navbar and the marketing
 * header so both surfaces expose the same destinations.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Practice',
    items: PRACTICE_ITEMS,
    match: ['/upload', '/tech-interview', '/job-prep', '/job-roadmap'],
  },
  {
    label: 'Resume',
    items: RESUME_ITEMS,
    match: ['/builder', '/saved'],
  },
  ...(enabledPaths.has('/hera') ? [{ label: 'HERA', to: '/hera' }] : []),
  ...(enabledPaths.has('/coding-lab') ? [{ label: 'Code Lab', to: '/coding-lab' }] : []),
].filter((group) => (group.items?.length ?? 0) > 0 || group.to);

export function groupIsActive(group: NavGroup, pathname: string): boolean {
  if (group.to) return pathname === group.to;
  if (group.match?.includes(pathname)) return true;
  return group.items?.some((item) => pathname === item.to || pathname.startsWith(`${item.to}/`)) ?? false;
}
