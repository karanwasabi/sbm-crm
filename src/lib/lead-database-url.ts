import { parseAccessExpiring } from '@/lib/access-expiry';
import { MARKETING_CONTACT_STATUS_LABELS } from '@/lib/email-template-types';
import { formatTagSlugsParam, parseTagSlugsParam } from '@/lib/lead-tags';
import { parseStarBalanceFilter, type StarBalanceFilter } from '@/lib/star-balance';
import { parseTakeControlTierFilters } from '@/lib/take-control-tier';
import type { MarketingContactStatus, TagFilterMode } from '@/types/crm';

export type LeadDatabaseSort = 'created_at' | 'updated_at' | 'name';
export type LeadDatabaseSortOrder = 'asc' | 'desc';

export type LeadDatabaseFilters = {
  stages: string[];
  marketing: string[];
  tags: string[];
  tagMode: TagFilterMode;
  excludeTags: string[];
  q: string;
  programs: string[];
  batches: string[];
  geography: string[];
  sources: string[];
  coaches: string[];
  referrerCoaches: string[];
  addedFrom: string;
  addedTo: string;
  updatedFrom: string;
  updatedTo: string;
  perfSource: string;
  metaCampaignId: string;
  metaCampaignUnattributed: boolean;
  utmContent: string;
  paidFrom: string;
  paidTo: string;
  converted: '' | 'yes' | 'no';
  convertedFrom: string;
  convertedTo: string;
  offlineCrmPaid: boolean;
  purchaseKind: string;
  renewalDurations: string[];
  takeControlTiers: string[];
  eventIds: string[];
  eventSlotIds: string[];
  /** Inclusive start / exclusive end (RFC3339) for event_registrations.created_at. */
  registeredFrom: string;
  registeredTo: string;
  sort: LeadDatabaseSort;
  order: LeadDatabaseSortOrder;
  hasUnseenSuggestions: boolean;
  phoneDuplicates: boolean;
  /** available = stars left; unredeemed = stars left and never redeemed. */
  stars: StarBalanceFilter;
  accessExpiring: string[];
  createdByMe: boolean;
  page: number;
  pageSize: number;
};

export const DEFAULT_LEAD_DATABASE_FILTERS: LeadDatabaseFilters = {
  stages: [],
  marketing: [],
  tags: [],
  tagMode: 'and',
  excludeTags: [],
  q: '',
  programs: [],
  batches: [],
  geography: [],
  sources: [],
  coaches: [],
  referrerCoaches: [],
  addedFrom: '',
  addedTo: '',
  updatedFrom: '',
  updatedTo: '',
  perfSource: '',
  metaCampaignId: '',
  metaCampaignUnattributed: false,
  utmContent: '',
  paidFrom: '',
  paidTo: '',
  converted: '',
  convertedFrom: '',
  convertedTo: '',
  offlineCrmPaid: false,
  purchaseKind: '',
  renewalDurations: [],
  takeControlTiers: [],
  eventIds: [],
  eventSlotIds: [],
  registeredFrom: '',
  registeredTo: '',
  sort: 'created_at',
  order: 'desc',
  hasUnseenSuggestions: false,
  phoneDuplicates: false,
  stars: '',
  accessExpiring: [],
  createdByMe: false,
  page: 1,
  pageSize: 50,
};

export const MARKETING_FILTER_OPTIONS: Array<{ id: MarketingContactStatus; label: string }> = [
  { id: 'active', label: MARKETING_CONTACT_STATUS_LABELS.active },
  { id: 'eligible', label: MARKETING_CONTACT_STATUS_LABELS.eligible },
  { id: 'no_consent', label: MARKETING_CONTACT_STATUS_LABELS.no_consent },
  { id: 'unsubscribed', label: MARKETING_CONTACT_STATUS_LABELS.unsubscribed },
];

const MARKETING_FILTER_IDS = new Set(MARKETING_FILTER_OPTIONS.map((option) => option.id));

function parseMarketingList(raw?: string): string[] {
  return parseCommaList(raw).filter(
    (status) => status !== 'all' && MARKETING_FILTER_IDS.has(status as MarketingContactStatus)
  );
}

function parseConvertedFilter(raw?: string | null): '' | 'yes' | 'no' {
  const value = raw?.trim().toLowerCase();
  if (value === 'yes' || value === 'no') return value;
  return '';
}

function parseCommaList(raw?: string): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const value = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function parseSort(raw?: string): LeadDatabaseSort {
  if (raw === 'updated_at' || raw === 'name') return raw;
  return 'created_at';
}

function parseOrder(raw?: string): LeadDatabaseSortOrder {
  return raw === 'asc' ? 'asc' : 'desc';
}

function parseStageList(raw?: string): string[] {
  return parseCommaList(raw).filter((stage) => stage !== 'all');
}

export function isStageFilterActive(filters: LeadDatabaseFilters, stageId: string): boolean {
  if (stageId === 'all') {
    return filters.stages.length === 0;
  }
  return filters.stages.includes(stageId);
}

export function toggleStageFilter(filters: LeadDatabaseFilters, stageId: string): Partial<LeadDatabaseFilters> {
  if (stageId === 'all') {
    return { stages: [] };
  }

  if (filters.stages.includes(stageId)) {
    return { stages: filters.stages.filter((stage) => stage !== stageId) };
  }

  return { stages: [...filters.stages, stageId] };
}

export function parseLeadDatabaseFilters(
  params: Record<string, string | string[] | undefined>,
  options?: { defaultCreatedByMe?: boolean }
): LeadDatabaseFilters {
  const get = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };

  const createdByMeRaw = get('created_by_me');
  let createdByMe = options?.defaultCreatedByMe ?? false;
  if (createdByMeRaw === '1' || createdByMeRaw === 'true') {
    createdByMe = true;
  } else if (createdByMeRaw === '0' || createdByMeRaw === 'false') {
    createdByMe = false;
  }

  return {
    stages: parseStageList(get('stage')),
    marketing: parseMarketingList(get('marketing')),
    tags: parseTagSlugsParam(get('tags')),
    tagMode: get('tag_mode')?.trim() === 'or' ? 'or' : 'and',
    excludeTags: parseTagSlugsParam(get('exclude_tags')),
    q: get('q')?.trim() || '',
    programs: parseCommaList(get('programs')),
    batches: parseCommaList(get('batches')),
    geography: parseCommaList(get('geography')),
    sources: parseCommaList(get('sources')),
    coaches: parseCommaList(get('coaches')),
    referrerCoaches: parseCommaList(get('referrer_coaches')),
    addedFrom: get('added_from')?.trim() || '',
    addedTo: get('added_to')?.trim() || '',
    updatedFrom: get('updated_from')?.trim() || '',
    updatedTo: get('updated_to')?.trim() || '',
    sort: parseSort(get('sort')),
    order: parseOrder(get('order')),
    hasUnseenSuggestions: get('has_unseen_suggestions') === 'true',
    phoneDuplicates: get('phone_duplicates') === 'true',
    stars: parseStarBalanceFilter(get('stars')) || (get('stars_unredeemed') === 'true' ? 'unredeemed' : ''),
    accessExpiring: parseAccessExpiring(get('access_expiring')),
    createdByMe,
    perfSource: get('perf_source')?.trim() || '',
    metaCampaignId: get('meta_campaign_id')?.trim() || '',
    metaCampaignUnattributed: get('meta_campaign_unattributed') === 'true',
    utmContent: get('utm_content')?.trim() || '',
    paidFrom: get('paid_from')?.trim() || '',
    paidTo: get('paid_to')?.trim() || '',
    converted: parseConvertedFilter(get('converted')),
    convertedFrom: get('converted_from')?.trim() || '',
    convertedTo: get('converted_to')?.trim() || '',
    offlineCrmPaid: get('offline_crm_paid') === 'true',
    purchaseKind: get('purchase_kind')?.trim() || '',
    renewalDurations: parseCommaList(get('renewal_durations')),
    takeControlTiers: parseTakeControlTierFilters(get('take_control_tiers')),
    eventIds: parseCommaList(get('event_ids')),
    eventSlotIds: parseCommaList(get('event_slot_ids')),
    registeredFrom: get('registered_from')?.trim() || '',
    registeredTo: get('registered_to')?.trim() || '',
    page: parsePositiveInt(get('page'), 1),
    pageSize: parsePositiveInt(get('page_size'), 50),
  };
}

export function mergeLeadDatabaseFilters(
  filters: LeadDatabaseFilters,
  patch: Partial<LeadDatabaseFilters>,
  options?: { resetPage?: boolean }
): LeadDatabaseFilters {
  const next = { ...filters, ...patch };
  if (options?.resetPage !== false) {
    const paginationOnly =
      Object.keys(patch).length > 0 && Object.keys(patch).every((key) => key === 'page' || key === 'pageSize');
    if (!paginationOnly) {
      next.page = 1;
    }
  }
  return next;
}

export function buildLeadDatabaseHref(filters: LeadDatabaseFilters, patch?: Partial<LeadDatabaseFilters>): string {
  const merged = patch ? mergeLeadDatabaseFilters(filters, patch) : filters;
  const params = new URLSearchParams();

  if (merged.stages.length > 0) params.set('stage', merged.stages.join(','));
  if (merged.marketing.length > 0) params.set('marketing', merged.marketing.join(','));
  if (merged.tags.length > 0) {
    params.set('tags', formatTagSlugsParam(merged.tags));
    if (merged.tagMode === 'or') params.set('tag_mode', 'or');
  }
  if (merged.excludeTags.length > 0) {
    params.set('exclude_tags', formatTagSlugsParam(merged.excludeTags));
  }
  if (merged.q) params.set('q', merged.q);
  if (merged.programs.length > 0) params.set('programs', merged.programs.join(','));
  if (merged.batches.length > 0) params.set('batches', merged.batches.join(','));
  if (merged.geography.length > 0) params.set('geography', merged.geography.join(','));
  if (merged.sources.length > 0) params.set('sources', merged.sources.join(','));
  if (merged.coaches.length > 0) params.set('coaches', merged.coaches.join(','));
  if (merged.referrerCoaches.length > 0) params.set('referrer_coaches', merged.referrerCoaches.join(','));
  if (merged.addedFrom) params.set('added_from', merged.addedFrom);
  if (merged.addedTo) params.set('added_to', merged.addedTo);
  if (merged.updatedFrom) params.set('updated_from', merged.updatedFrom);
  if (merged.updatedTo) params.set('updated_to', merged.updatedTo);
  if (merged.sort !== 'created_at') params.set('sort', merged.sort);
  if (merged.order !== 'desc') params.set('order', merged.order);
  if (merged.hasUnseenSuggestions) params.set('has_unseen_suggestions', 'true');
  if (merged.phoneDuplicates) params.set('phone_duplicates', 'true');
  if (merged.stars) params.set('stars', merged.stars);
  if (merged.accessExpiring.length > 0) params.set('access_expiring', merged.accessExpiring.join(','));
  if (merged.createdByMe) params.set('created_by_me', '1');
  if (merged.perfSource) params.set('perf_source', merged.perfSource);
  if (merged.metaCampaignId) params.set('meta_campaign_id', merged.metaCampaignId);
  if (merged.metaCampaignUnattributed) params.set('meta_campaign_unattributed', 'true');
  if (merged.utmContent) params.set('utm_content', merged.utmContent);
  if (merged.paidFrom) params.set('paid_from', merged.paidFrom);
  if (merged.paidTo) params.set('paid_to', merged.paidTo);
  if (merged.converted) params.set('converted', merged.converted);
  if (merged.converted !== 'no' && merged.convertedFrom) params.set('converted_from', merged.convertedFrom);
  if (merged.converted !== 'no' && merged.convertedTo) params.set('converted_to', merged.convertedTo);
  if (merged.offlineCrmPaid) params.set('offline_crm_paid', 'true');
  if (merged.purchaseKind) params.set('purchase_kind', merged.purchaseKind);
  if (merged.renewalDurations.length > 0) params.set('renewal_durations', merged.renewalDurations.join(','));
  if (merged.takeControlTiers.length > 0) params.set('take_control_tiers', merged.takeControlTiers.join(','));
  if (merged.eventIds.length > 0) params.set('event_ids', merged.eventIds.join(','));
  if (merged.eventSlotIds.length > 0) params.set('event_slot_ids', merged.eventSlotIds.join(','));
  if (merged.registeredFrom) params.set('registered_from', merged.registeredFrom);
  if (merged.registeredTo) params.set('registered_to', merged.registeredTo);
  if (merged.page > 1) params.set('page', String(merged.page));
  if (merged.pageSize !== 50) params.set('page_size', String(merged.pageSize));

  const query = params.toString();
  return query ? `/database?${query}` : '/database';
}
