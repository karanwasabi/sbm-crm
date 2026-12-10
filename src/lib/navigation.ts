import {
  Bell,
  Calendar,
  ClipboardList,
  CloudOff,
  Database,
  FileText,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Library,
  MessageSquare,
  RefreshCw,
  Settings,
  Share2,
  Smartphone,
  Tag,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';

export type CrmNavItem = {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
  superadminOnly?: boolean;
  marketingAllowed?: boolean;
  marketingPlusAllowed?: boolean;
};

export type CrmPageMeta = {
  title: string;
  subtitle?: string;
};

export const CRM_NAV_GROUPS: { label?: string; items: CrmNavItem[] }[] = [
  {
    items: [
      { id: 'dashboard', href: '/', label: 'Dashboard', icon: LayoutDashboard, marketingPlusAllowed: true },
      { id: 'leads', href: '/leads', label: 'Lead Intake', icon: UserPlus, marketingAllowed: true },
      { id: 'database', href: '/database', label: 'Lead Database', icon: Database, marketingAllowed: true },
      { id: 'programs', href: '/programs', label: 'Program Management', icon: Calendar },
      { id: 'communications', href: '/communications', label: 'Communications', icon: MessageSquare },
      { id: 'renewals', href: '/renewals', label: 'Renewals', icon: RefreshCw },
      { id: 'revenue', href: '/revenue', label: 'Revenue', icon: IndianRupee },
      { id: 'reports', href: '/reports', label: 'Reports', icon: FileText },
      { id: 'feedback', href: '/feedback', label: 'Feedback', icon: ClipboardList },
      {
        id: 'lifestyle-audit',
        href: '/lifestyle-audit',
        label: 'Lifestyle Audit',
        icon: ClipboardList,
      },
    ],
  },
  {
    label: 'Setup',
    items: [
      { id: 'promos', href: '/promos', label: 'Promo Codes', icon: Tag },
      { id: 'settings', href: '/settings', label: 'Settings', icon: Settings, marketingAllowed: true },
    ],
  },
  {
    label: 'Superadmin',
    items: [
      { id: 'events', href: '/events', label: 'Events', icon: Calendar, superadminOnly: true },
      {
        id: 'resources',
        href: '/resources',
        label: 'Resource Manager',
        icon: Library,
        superadminOnly: true,
      },
      {
        id: 'partners',
        href: '/partners',
        label: 'Partner API',
        icon: KeyRound,
        superadminOnly: true,
      },
      {
        id: 'meta-form-tags',
        href: '/meta-form-tags',
        label: 'Meta form tags',
        icon: Share2,
        superadminOnly: true,
      },
      {
        id: 'push-notifications',
        href: '/push-notifications',
        label: 'Push notifications',
        icon: Bell,
        superadminOnly: true,
      },
      {
        id: 'check-in-syncs',
        href: '/check-in-syncs',
        label: 'Check-in syncs',
        icon: CloudOff,
        superadminOnly: true,
      },
      {
        id: 'app-preview',
        href: '/app-preview',
        label: 'App preview',
        icon: Smartphone,
        superadminOnly: true,
      },
    ],
  },
];

export const CRM_PAGES: Record<string, CrmPageMeta> = {
  '/': { title: 'Dashboard', subtitle: 'Reporting & performance overview' },
  '/leads': { title: 'Lead Intake', subtitle: 'Manual intake, public forms & Meta inbound' },
  '/database': { title: 'Lead Database' },
  '/programs': { title: 'Program Management', subtitle: 'Live, future & test cohorts' },
  '/communications': { title: 'Communications', subtitle: 'Rules, templates & sequences' },
  '/renewals': { title: 'Renewals', subtitle: 'Membership expiry queue' },
  '/revenue': { title: 'Revenue', subtitle: 'Paid collections, sources & retention' },
  '/reports': { title: 'Reports', subtitle: 'Published report snapshots' },
  '/feedback': { title: 'Feedback', subtitle: 'In-app survey results' },
  '/promos': { title: 'Promo Codes', subtitle: 'Discount terms, usage & audit trail' },
  '/events': { title: 'Events', subtitle: 'Public sign-up events, slots & registrations' },
  '/lifestyle-audit': {
    title: 'Lifestyle Audit',
    subtitle: 'Bookings, weekly schedule & journey messages',
  },
  '/resources': { title: 'Resource Manager', subtitle: 'Library content & cohort assignments' },
  '/partners': {
    title: 'Partner API',
    subtitle: 'External marketing API keys and purchase webhooks',
  },
  '/meta-form-tags': {
    title: 'Meta form tags',
    subtitle: 'Extra system tags for Instant Form leads by Meta form ID',
  },
  '/push-notifications': {
    title: 'Push notifications',
    subtitle: 'Habit nudge templates & cohort assignment',
  },
  '/check-in-syncs': {
    title: 'Check-in syncs',
    subtitle: 'Failed flushes, expired outbox & incomplete Sunday goals',
  },
  '/app-preview': {
    title: 'App preview',
    subtitle: 'Home screen as a member sees it. Nothing here changes their account.',
  },
  '/settings': { title: 'Settings', subtitle: 'Profile, team, integrations & purge audit' },
};

/** Canonical staff profile UI lives under Settings → Profile. */
export const SETTINGS_PROFILE_HREF = '/settings?tab=Profile';

export function getPageMeta(pathname: string): CrmPageMeta {
  if (pathname.startsWith('/reports/')) {
    return CRM_PAGES['/reports'];
  }
  if (pathname.startsWith('/feedback/')) {
    return { title: 'Survey results', subtitle: 'Response breakdown and written answers' };
  }
  if (pathname.startsWith('/communications/')) {
    return CRM_PAGES['/communications'];
  }
  if (pathname.startsWith('/programs/cohorts/')) {
    return { title: 'Cohort Detail', subtitle: 'Members & transfers' };
  }
  if (pathname.startsWith('/customers/')) {
    return { title: 'Customer 360', subtitle: 'Unified contact profile' };
  }
  if (pathname.startsWith('/promos/')) {
    return { title: 'Promo Detail', subtitle: 'Terms, history & usage' };
  }
  if (pathname.startsWith('/events/')) {
    return { title: 'Event Detail', subtitle: 'Details, slots & registrations' };
  }
  if (pathname.startsWith('/push-notifications/')) {
    return { title: 'Push template', subtitle: 'Week × day × slot copy' };
  }
  return CRM_PAGES[pathname] ?? { title: 'CRM' };
}
