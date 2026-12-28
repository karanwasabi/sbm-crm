import type { Automation } from '@/lib/automation-types';
import {
  TRIGGER_LABELS,
  type AutomationChannel,
  type AutomationStatus,
  type AutomationTriggerType,
} from '@/lib/automation-types';
import { COMMS_AUTOMATIONS_HREF } from '@/lib/comms-channel';

export type CommsAutomationSortKey =
  | 'updated_at_desc'
  | 'updated_at_asc'
  | 'created_at_desc'
  | 'created_at_asc'
  | 'name_asc'
  | 'name_desc';

export type CommsAutomationFilters = {
  q: string;
  status: '' | AutomationStatus;
  trigger: '' | AutomationTriggerType;
  channel: '' | AutomationChannel;
  sort: CommsAutomationSortKey;
};

export const COMMS_AUTOMATION_SORT_OPTIONS: { value: CommsAutomationSortKey; label: string }[] = [
  { value: 'updated_at_desc', label: 'Recently edited' },
  { value: 'updated_at_asc', label: 'Least recently edited' },
  { value: 'created_at_desc', label: 'Newest first' },
  { value: 'created_at_asc', label: 'Oldest first' },
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'name_desc', label: 'Name Z–A' },
];

export const COMMS_AUTOMATION_STATUS_OPTIONS: { value: AutomationStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Inactive' },
  { value: 'archived', label: 'Archived' },
];

export const DEFAULT_COMMS_AUTOMATION_FILTERS: CommsAutomationFilters = {
  q: '',
  status: '',
  trigger: '',
  channel: '',
  sort: 'updated_at_desc',
};

const SORT_KEYS: CommsAutomationSortKey[] = COMMS_AUTOMATION_SORT_OPTIONS.map((option) => option.value);
const STATUS_VALUES: AutomationStatus[] = ['draft', 'active', 'paused', 'archived'];
const CHANNEL_VALUES: AutomationChannel[] = ['email', 'whatsapp'];
const TRIGGER_VALUES = Object.keys(TRIGGER_LABELS) as AutomationTriggerType[];

function one(searchParams: Record<string, string | string[] | undefined>, key: string): string {
  const value = searchParams[key];
  if (Array.isArray(value)) return value[0]?.trim() ?? '';
  return value?.trim() ?? '';
}

function parseSort(raw: string): CommsAutomationSortKey {
  return SORT_KEYS.includes(raw as CommsAutomationSortKey) ? (raw as CommsAutomationSortKey) : 'updated_at_desc';
}

function parseStatus(raw: string): CommsAutomationFilters['status'] {
  return STATUS_VALUES.includes(raw as AutomationStatus) ? (raw as AutomationStatus) : '';
}

function parseTrigger(raw: string): CommsAutomationFilters['trigger'] {
  return TRIGGER_VALUES.includes(raw as AutomationTriggerType) ? (raw as AutomationTriggerType) : '';
}

function parseChannel(raw: string): CommsAutomationFilters['channel'] {
  return CHANNEL_VALUES.includes(raw as AutomationChannel) ? (raw as AutomationChannel) : '';
}

export function parseCommsAutomationFilters(
  searchParams: Record<string, string | string[] | undefined>
): CommsAutomationFilters {
  return {
    q: one(searchParams, 'q'),
    status: parseStatus(one(searchParams, 'status')),
    trigger: parseTrigger(one(searchParams, 'trigger')),
    channel: parseChannel(one(searchParams, 'channel')),
    sort: parseSort(one(searchParams, 'sort')),
  };
}

export function mergeCommsAutomationFilters(
  filters: CommsAutomationFilters,
  patch: Partial<CommsAutomationFilters>
): CommsAutomationFilters {
  return { ...filters, ...patch };
}

export function buildCommsAutomationsSearchParams(filters: CommsAutomationFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.status) params.set('status', filters.status);
  if (filters.trigger) params.set('trigger', filters.trigger);
  if (filters.channel) params.set('channel', filters.channel);
  if (filters.sort !== DEFAULT_COMMS_AUTOMATION_FILTERS.sort) params.set('sort', filters.sort);
  return params;
}

export function buildCommsAutomationsHref(
  filters: CommsAutomationFilters,
  patch?: Partial<CommsAutomationFilters>
): string {
  const merged = patch ? mergeCommsAutomationFilters(filters, patch) : filters;
  const query = buildCommsAutomationsSearchParams(merged).toString();
  return query ? `${COMMS_AUTOMATIONS_HREF}?${query}` : COMMS_AUTOMATIONS_HREF;
}

export function hasActiveCommsAutomationFilters(filters: CommsAutomationFilters): boolean {
  return Boolean(filters.q || filters.status || filters.trigger || filters.channel);
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, 'en', { sensitivity: 'base' });
}

function compareDate(a: string, b: string): number {
  return new Date(a).getTime() - new Date(b).getTime();
}

export function filterAndSortAutomations(rows: Automation[], filters: CommsAutomationFilters): Automation[] {
  const query = filters.q.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (filters.status && filters.status !== 'archived' && row.status !== filters.status) return false;
    if (filters.trigger && row.triggerType !== filters.trigger) return false;
    if (filters.channel && row.channel !== filters.channel) return false;
    if (!query) return true;
    const haystack =
      `${row.name} ${row.description} ${TRIGGER_LABELS[row.triggerType] ?? row.triggerType}`.toLowerCase();
    return haystack.includes(query);
  });

  return filtered.sort((left, right) => {
    switch (filters.sort) {
      case 'updated_at_asc':
        return compareDate(left.updatedAt, right.updatedAt);
      case 'created_at_desc':
        return compareDate(right.createdAt, left.createdAt);
      case 'created_at_asc':
        return compareDate(left.createdAt, right.createdAt);
      case 'name_asc':
        return compareText(left.name, right.name);
      case 'name_desc':
        return compareText(right.name, left.name);
      case 'updated_at_desc':
      default:
        return compareDate(right.updatedAt, left.updatedAt);
    }
  });
}
