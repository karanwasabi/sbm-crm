import { commsTabHref } from '@/lib/comms-channel';

export type CommsPerformanceView = 'campaigns' | 'templates' | 'sends' | 'automations' | 'issues';
export type CommsPerformanceRange = '7d' | '30d' | '90d' | 'all';

export type CommsPerformanceFilters = {
  view: CommsPerformanceView;
  range: CommsPerformanceRange;
  q: string;
  status: string;
  classification: string;
  sort: string;
  page: number;
  pageSize: number;
};

export const COMMS_PERFORMANCE_PAGE_SIZE = 25;

export const COMMS_PERFORMANCE_VIEWS: { value: CommsPerformanceView; label: string }[] = [
  { value: 'campaigns', label: 'Campaigns' },
  { value: 'templates', label: 'Templates' },
  { value: 'sends', label: 'Sends' },
  { value: 'automations', label: 'Automations' },
  { value: 'issues', label: 'Issues' },
];

export const COMMS_PERFORMANCE_RANGE_OPTIONS: { value: CommsPerformanceRange; label: string }[] = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: '90d', label: '90d' },
  { value: 'all', label: 'All time' },
];

export const DEFAULT_COMMS_PERFORMANCE_FILTERS: CommsPerformanceFilters = {
  view: 'campaigns',
  range: '30d',
  q: '',
  status: '',
  classification: '',
  sort: 'created_at_desc',
  page: 1,
  pageSize: COMMS_PERFORMANCE_PAGE_SIZE,
};

const VIEWS: CommsPerformanceView[] = ['campaigns', 'templates', 'sends', 'automations', 'issues'];
const RANGES: CommsPerformanceRange[] = ['7d', '30d', '90d', 'all'];

export function defaultCommsPerformanceSort(view: CommsPerformanceView): string {
  switch (view) {
    case 'templates':
      return 'send_count_desc';
    case 'automations':
      return 'updated_at_desc';
    default:
      return 'created_at_desc';
  }
}

export function commsPerformanceSortOptions(view: CommsPerformanceView): { value: string; label: string }[] {
  switch (view) {
    case 'templates':
      return [
        { value: 'send_count_desc', label: 'Most sends' },
        { value: 'send_count_asc', label: 'Fewest sends' },
        { value: 'delivered_desc', label: 'Most delivered' },
        { value: 'opened_desc', label: 'Most opened' },
        { value: 'clicked_desc', label: 'Most clicked' },
        { value: 'name_asc', label: 'Name A–Z' },
        { value: 'name_desc', label: 'Name Z–A' },
      ];
    case 'campaigns':
      return [
        { value: 'created_at_desc', label: 'Newest first' },
        { value: 'created_at_asc', label: 'Oldest first' },
        { value: 'sent_desc', label: 'Most sent' },
        { value: 'delivered_desc', label: 'Most delivered' },
        { value: 'opened_desc', label: 'Most opened' },
        { value: 'clicked_desc', label: 'Most clicked' },
        { value: 'failed_desc', label: 'Most failed' },
        { value: 'template_asc', label: 'Template A–Z' },
        { value: 'template_desc', label: 'Template Z–A' },
      ];
    case 'automations':
      return [
        { value: 'updated_at_desc', label: 'Recently edited' },
        { value: 'enrollments_desc', label: 'Most enrollments' },
        { value: 'name_asc', label: 'Name A–Z' },
        { value: 'name_desc', label: 'Name Z–A' },
      ];
    default:
      return [
        { value: 'created_at_desc', label: 'Newest first' },
        { value: 'created_at_asc', label: 'Oldest first' },
      ];
  }
}

export function commsPerformanceStatusOptions(view: CommsPerformanceView): { value: string; label: string }[] {
  switch (view) {
    case 'campaigns':
      return [
        { value: 'queued', label: 'Queued' },
        { value: 'running', label: 'Running' },
        { value: 'completed', label: 'Completed' },
        { value: 'failed', label: 'Failed' },
      ];
    case 'sends':
      return [
        { value: 'sent', label: 'Sent' },
        { value: 'failed', label: 'Failed' },
        { value: 'skipped', label: 'Skipped' },
        { value: 'queued', label: 'Queued' },
      ];
    case 'issues':
      return [
        { value: 'failed', label: 'Failed' },
        { value: 'skipped', label: 'Skipped' },
      ];
    case 'automations':
      return [
        { value: 'draft', label: 'Draft' },
        { value: 'active', label: 'Active' },
        { value: 'paused', label: 'Inactive' },
      ];
    default:
      return [];
  }
}

function one(searchParams: Record<string, string | string[] | undefined>, key: string): string {
  const value = searchParams[key];
  if (Array.isArray(value)) return value[0]?.trim() ?? '';
  return value?.trim() ?? '';
}

function parseView(raw: string): CommsPerformanceView {
  return VIEWS.includes(raw as CommsPerformanceView) ? (raw as CommsPerformanceView) : 'campaigns';
}

function parseRange(raw: string): CommsPerformanceRange {
  return RANGES.includes(raw as CommsPerformanceRange) ? (raw as CommsPerformanceRange) : '30d';
}

function parsePage(raw: string): number {
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

export function parseCommsPerformanceFilters(
  searchParams: Record<string, string | string[] | undefined>
): CommsPerformanceFilters {
  const view = parseView(one(searchParams, 'view'));
  const sortOptions = commsPerformanceSortOptions(view).map((option) => option.value);
  const rawSort = one(searchParams, 'sort');
  return {
    view,
    range: parseRange(one(searchParams, 'range')),
    q: one(searchParams, 'q'),
    status: one(searchParams, 'status'),
    classification: one(searchParams, 'classification'),
    sort: sortOptions.includes(rawSort) ? rawSort : defaultCommsPerformanceSort(view),
    page: parsePage(one(searchParams, 'page')),
    pageSize: COMMS_PERFORMANCE_PAGE_SIZE,
  };
}

export function mergeCommsPerformanceFilters(
  filters: CommsPerformanceFilters,
  patch: Partial<CommsPerformanceFilters>
): CommsPerformanceFilters {
  const next = { ...filters, ...patch };
  if (patch.view && patch.view !== filters.view) {
    next.sort = defaultCommsPerformanceSort(patch.view);
    next.status = '';
    next.page = 1;
  }
  const paginationOnly = Object.keys(patch).length > 0 && Object.keys(patch).every((key) => key === 'page');
  if (!paginationOnly && patch.page == null) {
    next.page = 1;
  }
  const allowedSorts = commsPerformanceSortOptions(next.view).map((option) => option.value);
  if (!allowedSorts.includes(next.sort)) {
    next.sort = defaultCommsPerformanceSort(next.view);
  }
  return next;
}

export function buildCommsPerformanceSearchParams(filters: CommsPerformanceFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.view !== 'campaigns') params.set('view', filters.view);
  if (filters.range !== '30d') params.set('range', filters.range);
  if (filters.q) params.set('q', filters.q);
  if (filters.status) params.set('status', filters.status);
  if (filters.classification) params.set('classification', filters.classification);
  if (filters.sort !== defaultCommsPerformanceSort(filters.view)) params.set('sort', filters.sort);
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

export function buildCommsPerformanceHref(
  filters: CommsPerformanceFilters,
  patch?: Partial<CommsPerformanceFilters>
): string {
  const merged = patch ? mergeCommsPerformanceFilters(filters, patch) : filters;
  const query = buildCommsPerformanceSearchParams(merged).toString();
  const base = commsTabHref('email', 'performance');
  return query ? `${base}?${query}` : base;
}

export function commsPerformanceRangeBounds(range: CommsPerformanceRange): { from?: string; to?: string } {
  if (range === 'all') return {};
  const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
  return { from: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString() };
}

export function buildCommsPerformanceApiQuery(filters: CommsPerformanceFilters): URLSearchParams {
  const params = new URLSearchParams();
  params.set('page', String(filters.page));
  params.set('page_size', String(filters.pageSize));
  params.set('sort', filters.sort);
  if (filters.q) params.set('q', filters.q);
  if (filters.status) params.set('status', filters.status);
  if (filters.classification) params.set('classification', filters.classification);
  const bounds = commsPerformanceRangeBounds(filters.range);
  if (bounds.from) params.set('from', bounds.from);
  if (bounds.to) params.set('to', bounds.to);
  return params;
}

export function commsPerformanceTotalPages(total: number, pageSize: number): number {
  const size = pageSize > 0 ? pageSize : COMMS_PERFORMANCE_PAGE_SIZE;
  return Math.max(1, Math.ceil(Math.max(total, 0) / size));
}

export function clampCommsPerformancePage(page: number, total: number, pageSize: number): number {
  const maxPage = commsPerformanceTotalPages(total, pageSize);
  if (!Number.isFinite(page) || page < 1) return 1;
  if (page > maxPage) return maxPage;
  return page;
}

export function commsPerformanceRangeLabel(range: CommsPerformanceRange): string {
  switch (range) {
    case '7d':
      return 'Last 7 days';
    case '90d':
      return 'Last 90 days';
    case 'all':
      return 'All time';
    default:
      return 'Last 30 days';
  }
}
