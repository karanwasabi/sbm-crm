import { cache } from 'react';
import type { StaffAccessRole } from '@/lib/access';
import { readBulkWhatsAppJobId } from '@/lib/bulk-whatsapp-job';
import { mapLeadListRow } from '@/lib/map-lead-list-row';
import { LOGIN_PRODUCT_CRM } from '@/lib/login-access';
import { buildLeadListSearchParams } from '@/lib/lead-list-query';
import { performanceWindowQueryParam, type PerformanceWindowPreset } from '@/lib/performance-display';
import { tagSlugToLabel } from '@/lib/lead-tags';
import type { Profile, ProfilePatch } from '@/types/profile';
import type { Country, CountryCity } from '@/types/reference';
import type {
  CreateEventInput,
  CreateEventSlotInput,
  CrmEvent,
  EventOption,
  EventRegistration,
  EventSlot,
  EventStatus,
  LeadEventRegistration,
  UpdateEventInput,
  UpdateEventSlotInput,
} from '@/types/events';
import { createClient } from '@/utils/supabase/server';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function getBackendUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:8080';
}

export async function sendLoginOTP(
  email: string,
  product: typeof LOGIN_PRODUCT_CRM,
  extraHeaders: HeadersInit = {}
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${getBackendUrl()}/auth/login/otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...extraHeaders,
      },
      body: JSON.stringify({ email: email.trim().toLowerCase(), product }),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('Could not reach the backend. Is it running?', 503);
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? `Failed to send OTP (${response.status})`, response.status);
  }
}

/** Request-scoped: parallel requireApiFetch calls share one session read. */
const getAccessToken = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
});

async function requireApiFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = await getAccessToken();
  if (!token) {
    throw new ApiError('Not authenticated.', 401);
  }

  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${getBackendUrl()}${path}`, {
      ...init,
      headers,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('Could not reach the backend. Is it running?', 503);
  }

  if (response.status === 401 || response.status === 403) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? `Request failed (${response.status})`, response.status);
  }

  return response;
}

export const getMyAccess = cache(async () => {
  const response = await requireApiFetch('/me/access');
  if (!response.ok) {
    throw new ApiError(`Failed to load access (${response.status})`, response.status);
  }
  return response.json() as Promise<import('@/lib/access').AccessClaims>;
});

export type StaffMember = {
  user_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  roles: (StaffAccessRole | 'superadmin')[];
  promoted?: boolean;
};

export type StaffList = {
  active: StaffMember[];
  inactive: StaffMember[];
};

export async function listStaff(): Promise<StaffList> {
  const response = await requireApiFetch('/admin/staff');
  if (!response.ok) {
    throw new ApiError('Failed to load staff.', response.status);
  }
  return response.json() as Promise<StaffList>;
}

export type CreateStaffInput = {
  first_name: string;
  last_name?: string;
  email: string;
  roles: StaffAccessRole[];
  invite_redirect_to?: string;
};

export async function createStaff(input: CreateStaffInput): Promise<StaffMember> {
  const response = await requireApiFetch('/admin/staff', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to create staff user.', response.status);
  }

  return response.json() as Promise<StaffMember>;
}

export async function updateStaffAccess(userId: string, roles: StaffAccessRole[]): Promise<StaffMember> {
  const response = await requireApiFetch(`/admin/staff/${encodeURIComponent(userId)}/access`, {
    method: 'PATCH',
    body: JSON.stringify({ roles }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update staff access.', response.status);
  }

  return response.json() as Promise<StaffMember>;
}

export async function revokeStaffAccess(userId: string): Promise<void> {
  const response = await requireApiFetch(`/admin/staff/${encodeURIComponent(userId)}/revoke-access`, {
    method: 'POST',
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to revoke staff access.', response.status);
  }
}

export const getLatestProfile = cache(async (): Promise<Profile> => {
  const response = await requireApiFetch('/me');

  if (response.status === 404) {
    throw new ApiError('No profile found for your account.', 404);
  }

  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(`Failed to load profile (${response.status}): ${body}`, response.status);
  }

  return response.json() as Promise<Profile>;
});

export async function patchProfile(body: ProfilePatch): Promise<Profile> {
  const response = await requireApiFetch('/me', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? `Failed to update profile (${response.status})`, response.status);
  }

  return response.json() as Promise<Profile>;
}

export const fetchCountries = cache(async (): Promise<Country[]> => {
  const response = await requireApiFetch('/reference/countries');
  if (!response.ok) {
    throw new ApiError('Failed to load countries.', response.status);
  }
  return response.json() as Promise<Country[]>;
});

export async function fetchCountryCities(countryCode: string): Promise<CountryCity[]> {
  const response = await requireApiFetch(`/reference/countries/${encodeURIComponent(countryCode)}/cities`);
  if (!response.ok) {
    throw new ApiError('Failed to load cities.', response.status);
  }
  return response.json() as Promise<CountryCity[]>;
}

type ApiLeadResponse = {
  id: string;
  first_name: string;
  last_name: string | null;
  email: string;
  phone: string | null;
  location: string;
  country_code: string | null;
  city: string | null;
  stage: import('@/types/crm').LifecycleStage;
  medium: import('@/types/crm').LeadMedium;
  interest: string;
  batch: string;
  system_tags: string[];
  manual_tags: string[];
  tags: string[];
  enriched: boolean;
  dedup: boolean;
  phone_duplicate?: boolean;
  phone_duplicate_count?: number;
  added_at: string;
  updated_at?: string;
  converted_at?: string | null;
  marketing_contact_status?: import('@/types/crm').MarketingContactStatus;
  marketing_contact_synced_at?: string | null;
  marketing_unsubscribed_at?: string | null;
  unseen_suggestion_count?: number;
  source_label?: string;
  manual_source?: import('@/types/crm').ManualLeadSource;
  notes?: string | null;
  custom_fields?: Record<string, { label: string; value: string; display: string }> | null;
  member_user_id?: string | null;
  member_kind?: 'renewal' | 'returnee' | null;
  latest_renewal_plan_key?: string | null;
  latest_renewal_duration?: string | null;
  latest_renewal_category?: string | null;
  created_by?: string | null;
  referrer_coach_name?: string | null;
  stars_earned?: number | null;
  stars_spent?: number | null;
  stars_available?: number | null;
  stars_value?: string | null;
  membership_ends_at?: string | null;
  take_control_tier?: number | null;
  can_mutate?: boolean;
  can_mark_lost?: boolean;
  can_purge?: boolean;
  can_offline_enroll?: boolean;
  can_transfer_membership?: boolean;
  coach_name?: string | null;
  cohort_id?: string | null;
  cohort_name?: string | null;
  referred_by?: {
    referrer_lead_id?: string | null;
    referrer_email: string;
    referrer_name: string;
  } | null;
  care_contacts?: {
    id: string;
    first_name: string;
    last_name: string;
    phone: string;
    country_code?: string | null;
    whatsapp_recipient: 'parent' | 'care_contact' | 'both';
    source_event_slug?: string | null;
  }[];
  payment_pending?: {
    checkout_session_id: string;
    program_name: string;
    cohort_name: string;
    amount_paise: number;
    take_control_tier?: number | null;
  } | null;
  timeline?: {
    id: string;
    kind: 'op' | 'comms';
    title: string;
    body?: string;
    meta: string;
    occurred_at?: string;
    color: string;
  }[];
  attribution?: {
    source: string;
    source_label: string;
    integration: string | null;
    campaign: string | null;
    utm_source: string | null;
    utm_medium: string | null;
    utm_campaign: string | null;
    utm_content: string | null;
    utm_term: string | null;
    form_id: string | null;
    form_name: string | null;
    intake_form_title: string | null;
    intake_form_name: string | null;
    platform: string | null;
    external_id: string | null;
    gclid: string | null;
    fbclid: string | null;
  } | null;
  field_suggestions?: {
    id: number;
    field: 'name' | 'phone' | 'city' | 'country';
    current_value: string;
    suggested_value: string;
    source: import('@/types/crm').FieldSuggestion['source'];
    source_label: string;
    contact_event_id?: number | null;
    editable: boolean;
    status: 'pending' | 'dismissed' | 'applied';
    last_seen_at: string;
    seen_at?: string | null;
  }[];
  contact_duplicates?: {
    link_id: number;
    other_lead_id: string;
    other_lead_name: string;
    other_lead_email: string;
    other_lead_phone: string;
    other_lead_stage: import('@/types/crm').LifecycleStage;
    match_type: 'phone' | 'email';
    match_value: string;
    is_paying_member: boolean;
  }[];
  manual_intake_records?: {
    id: number;
    recorded_at: string;
    mode: 'attach_inquiry' | 'profile';
    source_label: string;
    profile_name?: string;
    profile_email?: string;
    profile_phone?: string;
    profile_city?: string;
    profile_country?: string;
    name_entered?: string;
    email_entered?: string;
    phone_entered?: string;
    city_entered?: string;
    country_entered?: string;
    tags_added?: string[];
    profile_fields_updated?: string[];
    staff_notes?: string;
  }[];
};

function mapLead(row: ApiLeadResponse): import('@/types/crm').Lead {
  return mapLeadListRow(row);
}

export async function createLead(input: import('@/types/crm').CreateLeadInput): Promise<import('@/types/crm').Lead> {
  const response = await requireApiFetch('/admin/leads', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to create lead.', response.status);
  }

  const row = (await response.json()) as ApiLeadResponse;
  return mapLead(row);
}

type ApiIntakeFormField = {
  id: string;
  type: 'radio';
  label: string;
  required: boolean;
  options?: Array<{ value: string; label: string; tags?: string[] }>;
};

type ApiIntakeFormResponse = {
  id: string;
  slug: string;
  name: string;
  title: string;
  description?: string | null;
  form_tag: string;
  extra_tags: string[];
  show_country: boolean;
  show_city: boolean;
  show_notes: boolean;
  fields?: ApiIntakeFormField[];
  thank_you_title?: string | null;
  thank_you_body?: string | null;
  status: 'active' | 'archived';
  public_url: string;
  created_at: string;
  updated_at: string;
  archived_at?: string | null;
  created_by?: string | null;
};

function mapIntakeForm(row: ApiIntakeFormResponse): import('@/types/crm').IntakeForm {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    title: row.title,
    description: row.description ?? undefined,
    formTag: row.form_tag,
    extraTags: row.extra_tags ?? [],
    showCountry: row.show_country,
    showCity: row.show_city,
    showNotes: row.show_notes,
    fields: (row.fields ?? []).map((field) => ({
      id: field.id,
      type: 'radio',
      label: field.label,
      required: Boolean(field.required),
      options: (field.options ?? []).map((option) => ({
        value: option.value,
        label: option.label,
        tags: option.tags ?? [],
      })),
    })),
    thankYouTitle: row.thank_you_title ?? undefined,
    thankYouBody: row.thank_you_body ?? undefined,
    status: row.status,
    publicUrl: row.public_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at ?? undefined,
    createdBy: row.created_by ?? null,
  };
}

export async function listIntakeForms(status?: 'active' | 'archived'): Promise<import('@/types/crm').IntakeForm[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const response = await requireApiFetch(`/admin/intake-forms${query}`);
  if (!response.ok) {
    await parseApiError(response, 'Failed to load intake forms.');
  }
  const rows = (await response.json()) as ApiIntakeFormResponse[];
  return rows.map(mapIntakeForm);
}

export async function getIntakeForm(id: string): Promise<import('@/types/crm').IntakeForm> {
  const response = await requireApiFetch(`/admin/intake-forms/${encodeURIComponent(id)}`);
  if (!response.ok) {
    await parseApiError(response, 'Failed to load intake form.');
  }
  return mapIntakeForm((await response.json()) as ApiIntakeFormResponse);
}

export async function createIntakeForm(
  input: import('@/types/crm').UpsertIntakeFormInput
): Promise<import('@/types/crm').IntakeForm> {
  const response = await requireApiFetch('/admin/intake-forms', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to create intake form.');
  }
  return mapIntakeForm((await response.json()) as ApiIntakeFormResponse);
}

export async function updateIntakeForm(
  id: string,
  input: import('@/types/crm').UpsertIntakeFormInput
): Promise<import('@/types/crm').IntakeForm> {
  const response = await requireApiFetch(`/admin/intake-forms/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to update intake form.');
  }
  return mapIntakeForm((await response.json()) as ApiIntakeFormResponse);
}

export async function archiveIntakeForm(id: string): Promise<import('@/types/crm').IntakeForm> {
  const response = await requireApiFetch(`/admin/intake-forms/${encodeURIComponent(id)}/archive`, {
    method: 'POST',
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to archive intake form.');
  }
  return mapIntakeForm((await response.json()) as ApiIntakeFormResponse);
}

export async function checkIntakeDuplicate(input: {
  first_name: string;
  last_name?: string;
  email: string;
  phone?: string;
  country_code?: string;
  city?: string;
}): Promise<import('@/types/crm').IntakeDuplicateCheckResult> {
  const response = await requireApiFetch('/admin/leads/intake/check-duplicate', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to check duplicate.', response.status);
  }
  const payload = (await response.json()) as {
    match_found: boolean;
    match_type?: 'email' | 'phone';
    existing?: {
      id: string;
      name: string;
      email: string;
      phone: string;
      stage: import('@/types/crm').LifecycleStage;
      is_paying: boolean;
    };
    conflicts?: {
      field: string;
      current_value: string;
      intake_value: string;
      merge_allowed: boolean;
    }[];
    merge_options?: {
      profile_merge_allowed: boolean;
      allowed_fields: string[];
      attach_inquiry_only: boolean;
      block_reason?: string;
      target_is_paying_member: boolean;
    };
  };
  return {
    matchFound: payload.match_found,
    matchType: payload.match_type,
    existing: payload.existing
      ? {
          id: payload.existing.id,
          name: payload.existing.name,
          email: payload.existing.email,
          phone: payload.existing.phone,
          stage: payload.existing.stage,
          isPaying: payload.existing.is_paying,
        }
      : undefined,
    conflicts: payload.conflicts?.map((c) => ({
      field: c.field,
      currentValue: c.current_value,
      intakeValue: c.intake_value,
      mergeAllowed: c.merge_allowed,
    })),
    mergeOptions: payload.merge_options
      ? {
          profileMergeAllowed: payload.merge_options.profile_merge_allowed,
          allowedFields: payload.merge_options.allowed_fields,
          attachInquiryOnly: payload.merge_options.attach_inquiry_only,
          blockReason: payload.merge_options.block_reason,
          targetIsPayingMember: payload.merge_options.target_is_paying_member,
        }
      : undefined,
  };
}

export async function mergeIntakeLead(input: {
  target_lead_id: string;
  mode: 'profile' | 'attach_inquiry';
  first_name: string;
  last_name?: string;
  email: string;
  phone?: string;
  country_code?: string;
  city?: string;
  manual_source: import('@/types/crm').ManualLeadSource;
  manual_tags?: string[];
  notes?: string;
  apply_fields?: string[];
}): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch('/admin/leads/intake/merge', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to merge lead.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function applyLeadFieldSuggestion(
  leadId: string,
  suggestionId: number
): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/suggestions/${suggestionId}/apply`,
    { method: 'POST' }
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to apply suggestion.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function applyManualIntakeSnapshot(
  leadId: string,
  eventId: number,
  field: 'name' | 'phone' | 'city' | 'country'
): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/manual-intake/${eventId}/apply-snapshot`,
    { method: 'POST', body: JSON.stringify({ field }) }
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to apply profile value.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function applyManualIntakeSubmitted(
  leadId: string,
  eventId: number,
  field: 'name' | 'phone' | 'city' | 'country'
): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/manual-intake/${eventId}/apply-submitted`,
    { method: 'POST', body: JSON.stringify({ field }) }
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to apply inquiry value.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function dismissLeadFieldSuggestion(
  leadId: string,
  suggestionId: number
): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/suggestions/${suggestionId}/dismiss`,
    { method: 'POST' }
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to dismiss suggestion.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function markLeadFieldSuggestionsSeen(leadId: string): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/suggestions/mark-seen`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to mark suggestions seen.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function dismissLeadContactDuplicate(
  leadId: string,
  linkId: number
): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/contact-duplicates/${linkId}/dismiss`,
    { method: 'POST' }
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to dismiss duplicate link.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function listLeads(
  filters: import('@/lib/lead-database-url').LeadDatabaseFilters
): Promise<import('@/types/crm').LeadListResult> {
  const params = buildLeadListSearchParams(filters);
  const query = params.toString() ? `?${params.toString()}` : '';
  const response = await requireApiFetch(`/admin/leads${query}`);
  if (!response.ok) {
    throw new ApiError('Failed to load leads.', response.status);
  }
  const payload = (await response.json()) as {
    items: ApiLeadResponse[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
  return {
    items: payload.items.map(mapLead),
    total: payload.total,
    page: payload.page,
    pageSize: payload.page_size,
    totalPages: payload.total_pages,
  };
}

export const getLeadFilterOptions = cache(
  async (includeReferrerCoaches = false): Promise<import('@/types/crm').LeadFilterOptions> => {
    const query = includeReferrerCoaches ? '?include_referrer_coaches=true' : '';
    const response = await requireApiFetch(`/admin/leads/filter-options${query}`);
    if (!response.ok) {
      throw new ApiError('Failed to load lead filter options.', response.status);
    }
    const payload = (await response.json()) as {
      programs: { value: string; count: number }[];
      batches: { value: string; count: number }[];
      geography: { value: string; count: number }[];
      sources: { value: string; count: number }[];
      coaches?: { value: string; label?: string; count: number }[];
      referrer_coaches?: { value: string; label?: string; count: number }[];
      renewal_durations?: { value: string; label?: string; count: number }[];
    };
    return {
      programs: payload.programs ?? [],
      batches: payload.batches ?? [],
      geography: payload.geography ?? [],
      sources: payload.sources ?? [],
      coaches: (payload.coaches ?? []).map((row) => ({
        value: row.value,
        label: row.label,
        count: row.count,
      })),
      referrerCoaches: (payload.referrer_coaches ?? []).map((row) => ({
        value: row.value,
        label: row.label,
        count: row.count,
      })),
      renewalDurations: (payload.renewal_durations ?? []).map((row) => ({
        value: row.value,
        label: row.label,
        count: row.count,
      })),
    };
  }
);

export const listTagSuggestions = cache(async (): Promise<import('@/types/crm').TagSuggestion[]> => {
  const response = await requireApiFetch('/admin/tags');
  if (!response.ok) {
    throw new ApiError('Failed to load tags.', response.status);
  }
  const tags = (await response.json()) as import('@/types/crm').TagSuggestion[];
  return tags.map((tag) => ({
    slug: tag.slug,
    label: tagSlugToLabel(tag.slug),
  }));
});

export async function updateLeadTags(leadId: string, manualTags: string[]): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/tags`, {
    method: 'PATCH',
    body: JSON.stringify({ manual_tags: manualTags }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update tags.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function getLeadSummary(createdByMe = false): Promise<import('@/types/crm').LeadSummary> {
  const query = createdByMe ? '?created_by_me=1' : '';
  const response = await requireApiFetch(`/admin/leads/summary${query}`);
  if (!response.ok) {
    throw new ApiError('Failed to load lead summary.', response.status);
  }
  const payload = (await response.json()) as {
    total: number;
    by_stage: Record<import('@/types/crm').LifecycleStage, number>;
    with_unseen_suggestions?: number;
  };
  return {
    total: payload.total,
    byStage: payload.by_stage,
    withUnseenSuggestions: payload.with_unseen_suggestions ?? 0,
  };
}

function mapFieldSuggestions(
  rows: NonNullable<ApiLeadResponse['field_suggestions']>
): import('@/types/crm').FieldSuggestion[] {
  return rows.map((row) => ({
    id: row.id,
    field: row.field,
    currentValue: row.current_value,
    suggestedValue: row.suggested_value,
    source: row.source,
    sourceLabel: row.source_label,
    contactEventId: row.contact_event_id ?? null,
    editable: row.editable,
    status: row.status,
    lastSeenAt: row.last_seen_at,
    seenAt: row.seen_at ?? null,
  }));
}

function mapContactDuplicates(
  rows: NonNullable<ApiLeadResponse['contact_duplicates']>
): import('@/types/crm').ContactDuplicate[] {
  return rows.map((row) => ({
    linkId: row.link_id,
    otherLeadId: row.other_lead_id,
    otherLeadName: row.other_lead_name,
    otherLeadEmail: row.other_lead_email,
    otherLeadPhone: row.other_lead_phone,
    otherLeadStage: row.other_lead_stage,
    matchType: row.match_type,
    matchValue: row.match_value,
    isPayingMember: row.is_paying_member,
  }));
}

function mapManualIntakeRecords(
  rows: NonNullable<ApiLeadResponse['manual_intake_records']>
): import('@/types/crm').ManualIntakeRecord[] {
  return rows.map((row) => ({
    id: row.id,
    recordedAt: row.recorded_at,
    mode: row.mode,
    sourceLabel: row.source_label,
    profileName: row.profile_name,
    profileEmail: row.profile_email,
    profilePhone: row.profile_phone,
    profileCity: row.profile_city,
    profileCountry: row.profile_country,
    nameEntered: row.name_entered,
    emailEntered: row.email_entered,
    phoneEntered: row.phone_entered,
    cityEntered: row.city_entered,
    countryEntered: row.country_entered,
    tagsAdded: row.tags_added,
    profileFieldsUpdated: row.profile_fields_updated,
    staffNotes: row.staff_notes,
  }));
}

function mapTimelineEvents(rows: NonNullable<ApiLeadResponse['timeline']>): import('@/types/crm').TimelineEvent[] {
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    meta: row.meta,
    occurredAt: row.occurred_at,
    color: row.color,
  }));
}

function mapLeadDetail(row: ApiLeadResponse): import('@/types/crm').LeadDetail {
  const base = mapLead(row);
  const manualSource =
    row.manual_source ?? (row.attribution?.source as import('@/types/crm').ManualLeadSource | undefined) ?? '';
  return {
    ...base,
    manualSource: manualSource as import('@/types/crm').ManualLeadSource,
    notes: row.notes ?? '',
    customFields: row.custom_fields ?? {},
    memberUserId: row.member_user_id ?? null,
    memberKind: row.member_kind === 'renewal' || row.member_kind === 'returnee' ? row.member_kind : null,
    canMutate: row.can_mutate ?? true,
    canMarkLost: row.can_mark_lost ?? false,
    canPurge: row.can_purge ?? false,
    canOfflineEnroll: row.can_offline_enroll ?? false,
    canTransferMembership: row.can_transfer_membership ?? false,
    paymentPending: row.payment_pending
      ? {
          checkoutSessionId: row.payment_pending.checkout_session_id,
          programName: row.payment_pending.program_name,
          cohortName: row.payment_pending.cohort_name,
          amountPaise: row.payment_pending.amount_paise,
          takeControlTier: row.payment_pending.take_control_tier ?? null,
        }
      : null,
    attribution: row.attribution
      ? {
          source: row.attribution.source,
          sourceLabel: row.attribution.source_label ?? row.attribution.source,
          integration: row.attribution.integration,
          campaign: row.attribution.campaign,
          utmSource: row.attribution.utm_source,
          utmMedium: row.attribution.utm_medium,
          utmCampaign: row.attribution.utm_campaign,
          utmContent: row.attribution.utm_content,
          utmTerm: row.attribution.utm_term,
          formId: row.attribution.form_id,
          metaFormName: row.attribution.form_name,
          intakeFormTitle: row.attribution.intake_form_title,
          intakeFormName: row.attribution.intake_form_name,
          platform: row.attribution.platform,
          externalId: row.attribution.external_id,
          gclid: row.attribution.gclid,
          fbclid: row.attribution.fbclid,
        }
      : null,
    fieldSuggestions: row.field_suggestions ? mapFieldSuggestions(row.field_suggestions) : [],
    contactDuplicates: row.contact_duplicates ? mapContactDuplicates(row.contact_duplicates) : [],
    manualIntakeRecords: row.manual_intake_records ? mapManualIntakeRecords(row.manual_intake_records) : [],
    timeline: row.timeline ? mapTimelineEvents(row.timeline) : [],
    coachName: row.coach_name?.trim() || null,
    cohortId: row.cohort_id?.trim() || null,
    cohortName: row.cohort_name?.trim() || null,
    referredBy: row.referred_by
      ? {
          referrerLeadId: row.referred_by.referrer_lead_id?.trim() || null,
          referrerEmail: row.referred_by.referrer_email,
          referrerName: row.referred_by.referrer_name,
        }
      : null,
    careContacts: (row.care_contacts ?? []).map((contact) => {
      const firstName = contact.first_name.trim();
      const lastName = contact.last_name.trim();
      return {
        id: contact.id,
        firstName,
        lastName,
        name: `${firstName} ${lastName}`.trim(),
        phone: contact.phone,
        countryCode: contact.country_code?.trim() || null,
        whatsappRecipient: contact.whatsapp_recipient,
        sourceEventSlug: contact.source_event_slug?.trim() || null,
      };
    }),
  };
}

export async function getLead(id: string): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(id)}`);
  if (response.status === 404) {
    throw new ApiError('Lead not found.', 404);
  }
  if (!response.ok) {
    throw new ApiError('Failed to load lead.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function createLeadContactEvent(
  id: string,
  input: { channel?: 'call'; outcome: import('@/types/crm').ContactOutcome; notes?: string }
): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(id)}/contact-events`, {
    method: 'POST',
    body: JSON.stringify({ channel: 'call', ...input }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to log call.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

export async function markLeadLost(id: string, reason?: string): Promise<import('@/types/crm').LeadDetail> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(id)}/stage`, {
    method: 'PATCH',
    body: JSON.stringify({ stage: 'lost', ...(reason ? { reason } : {}) }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to mark lead as lost.', response.status);
  }
  return mapLeadDetail((await response.json()) as ApiLeadResponse);
}

import type { OfflineEnrollCohort } from '@/types/crm';

export type OfflineEnrollResult = {
  enrollmentId: string;
  cohortName: string;
  programName: string;
  inviteSent: boolean;
  stage: string;
};

export async function listOfflineEnrollCohorts(): Promise<OfflineEnrollCohort[]> {
  const response = await requireApiFetch('/admin/offline-enroll/cohorts');
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load cohorts.', response.status);
  }
  const rows = (await response.json()) as { id: string; name: string; starts_on: string }[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    startsOn: row.starts_on,
  }));
}

export type AppTrialGoals = {
  steps_daily: number;
  exercise_days: number;
  sleep_hours_daily: number;
  nutrition_points_daily: number;
  protein: number;
  fiber: number;
  starch: number;
  dairy: number;
  fun: number;
};

export type AppTrialEnrollInput = {
  duration_days: number;
  goals: AppTrialGoals;
};

export async function getLeadAppTrialGoals(leadId: string): Promise<AppTrialGoals> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/app-trial/goals`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load trial goals.', response.status);
  }
  return (await response.json()) as AppTrialGoals;
}

export async function enrollLeadInAppTrial(leadId: string, input: AppTrialEnrollInput): Promise<void> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/app-trial`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to add this member to the trial.', response.status);
  }
}

export type OfflineEnrollDurationMonths = 1 | 3;

export async function offlineEnrollLead(
  leadId: string,
  cohortId: string,
  durationMonths: OfflineEnrollDurationMonths = 3,
  takeControlTier: 1 | 2 = 2
): Promise<OfflineEnrollResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/offline-enroll`, {
    method: 'POST',
    body: JSON.stringify({
      cohort_id: cohortId,
      duration_months: durationMonths,
      take_control_tier: takeControlTier,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to enroll lead.', response.status);
  }
  const row = (await response.json()) as {
    enrollment_id: string;
    cohort_name: string;
    program_name: string;
    invite_sent: boolean;
    stage: string;
    duration_months?: number;
    access_until?: string;
  };
  return {
    enrollmentId: row.enrollment_id,
    cohortName: row.cohort_name,
    programName: row.program_name,
    inviteSent: row.invite_sent,
    stage: row.stage,
  };
}

type ApiMembershipTransferOverwriteCandidate = {
  current: string | null;
  proposed: string;
  conflict: boolean;
};

type ApiMembershipTransferPreviewResponse = {
  donor: {
    lead_id: string;
    user_id: string | null;
    enrollment_id: string | null;
    cohort_id: string | null;
    cohort_name: string | null;
    access_until: string | null;
    razorpay_customer_ids?: string[];
  };
  match: import('@/types/crm').MembershipTransferMatch;
  overwrite_candidates: {
    first_name: ApiMembershipTransferOverwriteCandidate;
    last_name: ApiMembershipTransferOverwriteCandidate;
    email: ApiMembershipTransferOverwriteCandidate;
    whatsapp: ApiMembershipTransferOverwriteCandidate;
  };
  razorpay_conflict?: {
    customer_id: string;
    status: 'idle' | 'live';
    resolve_required: boolean;
    message?: string | null;
  } | null;
  blocking_errors?: string[];
  can_apply: boolean;
};

type ApiMembershipTransferApplyResponse = {
  status: 'transferred' | 'failed';
  donor_lead_id?: string;
  recipient_lead_id?: string;
  rolled_back?: boolean;
  error?: string | null;
  razorpay?: {
    status: string;
    customer_ids?: string[];
    parked_customer_id?: string | null;
  } | null;
  razorpay_conflict?: {
    customer_id: string;
    status: 'idle' | 'live';
    resolve_required: boolean;
    message?: string | null;
  } | null;
  razorpay_errors?: string[];
};

function mapOverwriteCandidate(
  row: ApiMembershipTransferOverwriteCandidate
): import('@/types/crm').MembershipTransferOverwriteCandidate {
  return {
    current: row.current,
    proposed: row.proposed,
    conflict: row.conflict,
  };
}

function mapRazorpayConflict(
  row: NonNullable<ApiMembershipTransferPreviewResponse['razorpay_conflict']>
): import('@/types/crm').MembershipTransferRazorpayConflict {
  return {
    customerId: row.customer_id,
    status: row.status,
    resolveRequired: row.resolve_required,
    message: row.message ?? null,
  };
}

function mapMembershipTransferPreview(
  row: ApiMembershipTransferPreviewResponse
): import('@/types/crm').MembershipTransferPreviewResponse {
  return {
    donor: {
      leadId: row.donor.lead_id,
      userId: row.donor.user_id,
      enrollmentId: row.donor.enrollment_id,
      cohortId: row.donor.cohort_id,
      cohortName: row.donor.cohort_name,
      accessUntil: row.donor.access_until,
      razorpayCustomerIds: row.donor.razorpay_customer_ids ?? [],
    },
    match: row.match,
    overwriteCandidates: {
      first_name: mapOverwriteCandidate(row.overwrite_candidates.first_name),
      last_name: mapOverwriteCandidate(row.overwrite_candidates.last_name),
      email: mapOverwriteCandidate(row.overwrite_candidates.email),
      whatsapp: mapOverwriteCandidate(row.overwrite_candidates.whatsapp),
    },
    razorpayConflict: row.razorpay_conflict ? mapRazorpayConflict(row.razorpay_conflict) : null,
    blockingErrors: row.blocking_errors ?? [],
    canApply: row.can_apply,
  };
}

function mapMembershipTransferApply(
  row: ApiMembershipTransferApplyResponse
): import('@/types/crm').MembershipTransferApplyResult {
  return {
    status: row.status,
    donorLeadId: row.donor_lead_id,
    recipientLeadId: row.recipient_lead_id,
    rolledBack: row.rolled_back,
    error: row.error ?? null,
    razorpay: row.razorpay
      ? {
          status: row.razorpay.status,
          customerIds: row.razorpay.customer_ids ?? [],
          parkedCustomerId: row.razorpay.parked_customer_id ?? null,
        }
      : null,
    razorpayConflict: row.razorpay_conflict ? mapRazorpayConflict(row.razorpay_conflict) : null,
    razorpayErrors: row.razorpay_errors ?? [],
  };
}

export async function previewMembershipTransfer(
  leadId: string,
  body: import('@/types/crm').MembershipTransferPreviewRequest
): Promise<import('@/types/crm').MembershipTransferPreviewResponse> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/membership-transfer/preview`, {
    method: 'POST',
    body: JSON.stringify({
      first_name: body.firstName,
      last_name: body.lastName,
      email: body.email,
      whatsapp: body.whatsapp,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to preview membership transfer.', response.status);
  }
  return mapMembershipTransferPreview((await response.json()) as ApiMembershipTransferPreviewResponse);
}

export async function applyMembershipTransfer(
  leadId: string,
  body: import('@/types/crm').MembershipTransferApplyRequest
): Promise<import('@/types/crm').MembershipTransferApplyResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/membership-transfer`, {
    method: 'POST',
    body: JSON.stringify({
      first_name: body.firstName,
      last_name: body.lastName,
      email: body.email,
      whatsapp: body.whatsapp,
      overwrite: body.overwrite,
      confirm_existing: body.confirmExisting,
      resolve_razorpay_conflict: body.resolveRazorpayConflict,
    }),
  });
  const payload = (await response.json().catch(() => null)) as
    | ApiMembershipTransferApplyResponse
    | { error?: string }
    | null;
  if (!response.ok) {
    if (payload && typeof payload === 'object' && 'status' in payload && payload.status === 'failed') {
      return mapMembershipTransferApply(payload as ApiMembershipTransferApplyResponse);
    }
    throw new ApiError(
      (payload && 'error' in payload && typeof payload.error === 'string' ? payload.error : null) ??
        'Failed to transfer membership.',
      response.status
    );
  }
  return mapMembershipTransferApply(payload as ApiMembershipTransferApplyResponse);
}

export type LeadCheckoutSyncResult = {
  userId: string;
  enrolled: boolean;
  paymentPending: boolean;
};

export async function syncLeadCheckout(leadId: string): Promise<LeadCheckoutSyncResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/checkout/sync`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to sync checkout payment.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    enrolled: boolean;
    payment_pending: boolean;
  };
  return {
    userId: row.user_id,
    enrolled: row.enrolled,
    paymentPending: row.payment_pending,
  };
}

export type MarkCheckoutPaidOfflineResult = {
  userId: string;
  checkoutSessionId: string;
  enrollmentId: string;
  enrolled: boolean;
  paymentPending: boolean;
  stage: string;
};

export async function markLeadCheckoutPaidOffline(leadId: string): Promise<MarkCheckoutPaidOfflineResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/checkout/mark-paid-offline`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to mark checkout paid offline.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    checkout_session_id: string;
    enrollment_id: string;
    enrolled: boolean;
    payment_pending: boolean;
    stage?: string;
  };
  return {
    userId: row.user_id,
    checkoutSessionId: row.checkout_session_id,
    enrollmentId: row.enrollment_id,
    enrolled: row.enrolled,
    paymentPending: row.payment_pending,
    stage: row.stage ?? '',
  };
}

export type PreviewZohoPaymentResult = {
  razorpayPaymentId: string;
  amountPaise: number;
  currency: string;
  status: string;
  email: string;
  emailMatches: boolean;
  suggestedMonths: number | null;
  canAttach: boolean;
  blockReason: string;
};

export async function previewLeadZohoPayment(
  leadId: string,
  razorpayPaymentId: string
): Promise<PreviewZohoPaymentResult> {
  const params = new URLSearchParams({ razorpay_payment_id: razorpayPaymentId });
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/checkout/zoho-payment?${params.toString()}`
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load Razorpay payment.', response.status);
  }
  const row = (await response.json()) as {
    razorpay_payment_id: string;
    amount_paise: number;
    currency: string;
    status: string;
    email?: string;
    email_matches: boolean;
    suggested_months?: number | null;
    can_attach: boolean;
    block_reason?: string;
  };
  return {
    razorpayPaymentId: row.razorpay_payment_id,
    amountPaise: row.amount_paise,
    currency: row.currency,
    status: row.status,
    email: row.email ?? '',
    emailMatches: Boolean(row.email_matches),
    suggestedMonths: row.suggested_months ?? null,
    canAttach: Boolean(row.can_attach),
    blockReason: row.block_reason ?? '',
  };
}

export type AttachZohoPaymentResult = {
  userId: string;
  enrollmentId: string;
  checkoutSessionId: string;
  razorpayPaymentId: string;
  amountPaise: number;
  months: number;
  accessUntil: string;
  paymentMethodSummary: string;
  renewalPlanKey: string;
  renewalCategory: string;
};

export async function attachLeadZohoPayment(
  leadId: string,
  razorpayPaymentId: string,
  months: number
): Promise<AttachZohoPaymentResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/checkout/attach-zoho-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ razorpay_payment_id: razorpayPaymentId, months }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to attach Zoho payment.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    enrollment_id: string;
    checkout_session_id: string;
    razorpay_payment_id: string;
    amount_paise: number;
    months: number;
    access_until: string;
    payment_method_summary: string;
    renewal_plan_key: string;
    renewal_category: string;
  };
  return {
    userId: row.user_id,
    enrollmentId: row.enrollment_id,
    checkoutSessionId: row.checkout_session_id,
    razorpayPaymentId: row.razorpay_payment_id,
    amountPaise: row.amount_paise,
    months: row.months,
    accessUntil: row.access_until,
    paymentMethodSummary: row.payment_method_summary,
    renewalPlanKey: row.renewal_plan_key,
    renewalCategory: row.renewal_category,
  };
}

export type SetLeadPasswordResult = {
  userId: string;
  updated: boolean;
};

export async function setLeadPassword(leadId: string, password: string): Promise<SetLeadPasswordResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/set-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to set password.', response.status);
  }
  const row = (await response.json()) as { user_id: string; updated: boolean };
  return { userId: row.user_id, updated: row.updated };
}

export type VerifyLeadEmailResult = {
  userId: string;
  verified: boolean;
  alreadyVerified: boolean;
};

export async function verifyLeadEmail(leadId: string): Promise<VerifyLeadEmailResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/verify-email`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to verify email.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    verified: boolean;
    already_verified: boolean;
  };
  return {
    userId: row.user_id,
    verified: row.verified,
    alreadyVerified: row.already_verified,
  };
}

export type CorrectLeadEmailResult = {
  userId: string;
  fromEmail: string;
  toEmail: string;
  updated: boolean;
  unchanged: boolean;
  razorpayCustomersUpdated: number;
};

export async function correctLeadEmail(leadId: string, email: string): Promise<CorrectLeadEmailResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/correct-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to correct email.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    from_email: string;
    to_email: string;
    updated: boolean;
    unchanged: boolean;
    razorpay_customers_updated?: number;
  };
  return {
    userId: row.user_id,
    fromEmail: row.from_email,
    toEmail: row.to_email,
    updated: row.updated,
    unchanged: row.unchanged,
    razorpayCustomersUpdated: row.razorpay_customers_updated ?? 0,
  };
}

export type CorrectLeadNameResult = {
  userId?: string;
  fromName: string;
  toName: string;
  updated: boolean;
  unchanged: boolean;
};

export async function correctLeadName(
  leadId: string,
  firstName: string,
  lastName: string
): Promise<CorrectLeadNameResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/correct-name`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ first_name: firstName, last_name: lastName }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to correct name.', response.status);
  }
  const row = (await response.json()) as {
    user_id?: string;
    from_name: string;
    to_name: string;
    updated: boolean;
    unchanged: boolean;
  };
  return {
    userId: row.user_id,
    fromName: row.from_name,
    toName: row.to_name,
    updated: row.updated,
    unchanged: row.unchanged,
  };
}

export type CorrectLeadPhoneResult = {
  userId?: string;
  fromPhone: string;
  toPhone: string;
  updated: boolean;
  unchanged: boolean;
};

export async function correctLeadPhone(leadId: string, phone: string): Promise<CorrectLeadPhoneResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/correct-phone`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to correct phone.', response.status);
  }
  const row = (await response.json()) as {
    user_id?: string;
    from_phone: string;
    to_phone: string;
    updated: boolean;
    unchanged: boolean;
  };
  return {
    userId: row.user_id,
    fromPhone: row.from_phone,
    toPhone: row.to_phone,
    updated: row.updated,
    unchanged: row.unchanged,
  };
}

export type MemberServingsSnapshot = {
  protein: number;
  fiber: number;
  starch: number;
  dairy: number;
  fun: number;
  weightKgUsed: number;
};

export type ServingAddons = {
  protein: number;
  fiber: number;
  starch: number;
  dairy: number;
  fun: number;
};

export type HabitGoalAddons = {
  stepsDaily: number;
  exerciseDays: number;
  sleepHoursDaily: number;
  nutritionPointsDaily: number;
};

export type HabitGoalCaps = {
  stepsDailyMin: number | null;
  stepsDailyMax: number | null;
  exerciseDaysMin: number | null;
  exerciseDaysMax: number | null;
  sleepHoursDailyMin: number | null;
  sleepHoursDailyMax: number | null;
  nutritionPointsDailyMin: number | null;
  nutritionPointsDailyMax: number | null;
};

export type HabitGoalsSnapshot = {
  stepsDaily: number;
  exerciseDays: number;
  sleepHoursDaily: number;
  nutritionPointsDaily: number;
  stepsWeekly: number;
  sleepHoursWeekly: number;
  nutritionPointsWeekly: number;
};

export type MemberProfile = {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  dateOfBirth: string | null;
  sex: string | null;
  timezoneId: string | null;
  countryCode: string | null;
  city: string | null;
  mealPreference: string | null;
  whatsapp: string | null;
  heightCm: number | null;
  initialWeightKg: number | null;
  currentWeightKg: number | null;
  latestWeightSource: string | null;
  latestWeightLocalDate: string | null;
  onboardingCompletedAt: string | null;
  pointACompleted: boolean;
  pointACompletedAt: string | null;
  parentalConsent: boolean;
  notifyWhatsapp: boolean;
  notifyEmail: boolean;
  notifyPush: boolean;
  soundsEnabled: boolean;
  servingAddons: ServingAddons;
  habitGoalAddons: HabitGoalAddons;
  habitGoalCaps: HabitGoalCaps;
  awaitingStart: boolean;
  programStartsOn: string | null;
  activeWeekStartDate: string | null;
  activeWeekServings: MemberServingsSnapshot | null;
  activeWeekGoals: HabitGoalsSnapshot | null;
  mealPlanWeightBracketOverride: string | null;
  derivedWeightBracket: string;
  effectiveWeightBracket: string;
};

export type NutritionRecalcResult = {
  userId: string;
  weekStartDate: string;
  awaitingStart: boolean;
  initialWeightKg: number | null;
  currentWeightKg: number | null;
  servings: MemberServingsSnapshot | null;
  mealPlansCleared: boolean;
};

function mapServings(
  row:
    | {
        protein: number;
        fiber: number;
        starch: number;
        dairy: number;
        fun: number;
        weight_kg_used: number;
      }
    | null
    | undefined
): MemberServingsSnapshot | null {
  if (!row) return null;
  return {
    protein: row.protein,
    fiber: row.fiber,
    starch: row.starch,
    dairy: row.dairy,
    fun: row.fun,
    weightKgUsed: row.weight_kg_used,
  };
}

export async function getLeadMemberProfile(leadId: string): Promise<MemberProfile> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/member-profile`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load member profile.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    date_of_birth: string | null;
    sex: string | null;
    timezone_id: string | null;
    country_code: string | null;
    city: string | null;
    meal_preference: string | null;
    whatsapp: string | null;
    height_cm: number | null;
    initial_weight_kg: number | null;
    current_weight_kg: number | null;
    latest_weight_source: string | null;
    latest_weight_local_date: string | null;
    onboarding_completed_at: string | null;
    point_a_completed: boolean;
    point_a_completed_at: string | null;
    parental_consent: boolean;
    notify_whatsapp: boolean;
    notify_email: boolean;
    notify_push: boolean;
    sounds_enabled: boolean;
    serving_addons: {
      protein: number;
      fiber: number;
      starch: number;
      dairy: number;
      fun: number;
    };
    habit_goal_addons?: {
      steps_daily: number;
      exercise_days: number;
      sleep_hours_daily: number;
      nutrition_points_daily: number;
    };
    habit_goal_caps?: {
      steps_daily_min: number | null;
      steps_daily_max: number | null;
      exercise_days_min: number | null;
      exercise_days_max: number | null;
      sleep_hours_daily_min: number | null;
      sleep_hours_daily_max: number | null;
      nutrition_points_daily_min: number | null;
      nutrition_points_daily_max: number | null;
    };
    awaiting_start: boolean;
    program_starts_on: string | null;
    active_week_start_date: string | null;
    active_week_servings: {
      protein: number;
      fiber: number;
      starch: number;
      dairy: number;
      fun: number;
      weight_kg_used: number;
    } | null;
    active_week_goals?: {
      steps_daily: number;
      exercise_days: number;
      sleep_hours_daily: number;
      nutrition_points_daily: number;
      steps_weekly: number;
      sleep_hours_weekly: number;
      nutrition_points_weekly: number;
    } | null;
    meal_plan_weight_bracket_override?: string | null;
    derived_weight_bracket?: string;
    effective_weight_bracket?: string;
  };
  return {
    userId: row.user_id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    dateOfBirth: row.date_of_birth,
    sex: row.sex,
    timezoneId: row.timezone_id,
    countryCode: row.country_code,
    city: row.city,
    mealPreference: row.meal_preference,
    whatsapp: row.whatsapp,
    heightCm: row.height_cm,
    initialWeightKg: row.initial_weight_kg,
    currentWeightKg: row.current_weight_kg,
    latestWeightSource: row.latest_weight_source,
    latestWeightLocalDate: row.latest_weight_local_date,
    onboardingCompletedAt: row.onboarding_completed_at,
    pointACompleted: row.point_a_completed,
    pointACompletedAt: row.point_a_completed_at,
    parentalConsent: row.parental_consent,
    notifyWhatsapp: row.notify_whatsapp,
    notifyEmail: row.notify_email,
    notifyPush: row.notify_push,
    soundsEnabled: row.sounds_enabled,
    servingAddons: {
      protein: row.serving_addons?.protein ?? 0,
      fiber: row.serving_addons?.fiber ?? 0,
      starch: row.serving_addons?.starch ?? 0,
      dairy: row.serving_addons?.dairy ?? 0,
      fun: row.serving_addons?.fun ?? 0,
    },
    habitGoalAddons: {
      stepsDaily: row.habit_goal_addons?.steps_daily ?? 0,
      exerciseDays: row.habit_goal_addons?.exercise_days ?? 0,
      sleepHoursDaily: row.habit_goal_addons?.sleep_hours_daily ?? 0,
      nutritionPointsDaily: row.habit_goal_addons?.nutrition_points_daily ?? 0,
    },
    habitGoalCaps: {
      stepsDailyMin: row.habit_goal_caps?.steps_daily_min ?? null,
      stepsDailyMax: row.habit_goal_caps?.steps_daily_max ?? null,
      exerciseDaysMin: row.habit_goal_caps?.exercise_days_min ?? null,
      exerciseDaysMax: row.habit_goal_caps?.exercise_days_max ?? null,
      sleepHoursDailyMin: row.habit_goal_caps?.sleep_hours_daily_min ?? null,
      sleepHoursDailyMax: row.habit_goal_caps?.sleep_hours_daily_max ?? null,
      nutritionPointsDailyMin: row.habit_goal_caps?.nutrition_points_daily_min ?? null,
      nutritionPointsDailyMax: row.habit_goal_caps?.nutrition_points_daily_max ?? null,
    },
    awaitingStart: row.awaiting_start,
    programStartsOn: row.program_starts_on,
    activeWeekStartDate: row.active_week_start_date,
    activeWeekServings: mapServings(row.active_week_servings),
    activeWeekGoals: row.active_week_goals
      ? {
          stepsDaily: row.active_week_goals.steps_daily,
          exerciseDays: row.active_week_goals.exercise_days,
          sleepHoursDaily: row.active_week_goals.sleep_hours_daily,
          nutritionPointsDaily: row.active_week_goals.nutrition_points_daily,
          stepsWeekly: row.active_week_goals.steps_weekly,
          sleepHoursWeekly: row.active_week_goals.sleep_hours_weekly,
          nutritionPointsWeekly: row.active_week_goals.nutrition_points_weekly,
        }
      : null,
    mealPlanWeightBracketOverride: row.meal_plan_weight_bracket_override ?? null,
    derivedWeightBracket: row.derived_weight_bracket ?? '',
    effectiveWeightBracket: row.effective_weight_bracket ?? '',
  };
}

export async function forceLeadNutritionRecalc(leadId: string): Promise<NutritionRecalcResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/force-nutrition-recalc`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to recalculate nutrition.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    week_start_date: string;
    awaiting_start: boolean;
    initial_weight_kg: number | null;
    current_weight_kg: number | null;
    servings: {
      protein: number;
      fiber: number;
      starch: number;
      dairy: number;
      fun: number;
      weight_kg_used: number;
    } | null;
    meal_plans_cleared: boolean;
  };
  return {
    userId: row.user_id,
    weekStartDate: row.week_start_date,
    awaitingStart: row.awaiting_start,
    initialWeightKg: row.initial_weight_kg,
    currentWeightKg: row.current_weight_kg,
    servings: mapServings(row.servings),
    mealPlansCleared: row.meal_plans_cleared,
  };
}

export type ServingAddonsResult = {
  userId: string;
  servingAddons: ServingAddons;
  weekStartDate: string;
  servings: MemberServingsSnapshot | null;
  mealPlansCleared: boolean;
};

export type MealPlanBracketOverrideResult = {
  userId: string;
  mealPlanWeightBracketOverride: string | null;
  derivedWeightBracket: string;
  effectiveWeightBracket: string;
  weekStartDate: string;
  servings: MemberServingsSnapshot | null;
  mealPlansCleared: boolean;
};

export async function putLeadMealPlanBracketOverride(
  leadId: string,
  weightBracket: string
): Promise<MealPlanBracketOverrideResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/meal-plan-bracket-override`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ weight_bracket: weightBracket }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to save meal-plan bracket override.', response.status);
  }
  return mapMealPlanBracketOverrideResult(await response.json());
}

export async function clearLeadMealPlanBracketOverride(leadId: string): Promise<MealPlanBracketOverrideResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/meal-plan-bracket-override`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to clear meal-plan bracket override.', response.status);
  }
  return mapMealPlanBracketOverrideResult(await response.json());
}

function mapMealPlanBracketOverrideResult(row: {
  user_id: string;
  meal_plan_weight_bracket_override: string | null;
  derived_weight_bracket: string;
  effective_weight_bracket: string;
  week_start_date: string;
  servings: {
    protein: number;
    fiber: number;
    starch: number;
    dairy: number;
    fun: number;
    weight_kg_used: number;
  } | null;
  meal_plans_cleared: boolean;
}): MealPlanBracketOverrideResult {
  return {
    userId: row.user_id,
    mealPlanWeightBracketOverride: row.meal_plan_weight_bracket_override,
    derivedWeightBracket: row.derived_weight_bracket,
    effectiveWeightBracket: row.effective_weight_bracket,
    weekStartDate: row.week_start_date,
    servings: mapServings(row.servings),
    mealPlansCleared: row.meal_plans_cleared,
  };
}

export type HabitGoalAddonsResult = {
  userId: string;
  habitGoalAddons: HabitGoalAddons;
  weekStartDate: string;
  goals: HabitGoalsSnapshot | null;
};

export type HabitGoalCapsResult = {
  userId: string;
  habitGoalCaps: HabitGoalCaps;
  weekStartDate: string;
  activeWeekGoals: HabitGoalsSnapshot | null;
};

export async function putLeadServingAddons(leadId: string, addons: ServingAddons): Promise<ServingAddonsResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/serving-addons`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      protein: addons.protein,
      fiber: addons.fiber,
      starch: addons.starch,
      dairy: addons.dairy,
      fun: addons.fun,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to save serving addons.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    serving_addons: ServingAddons;
    week_start_date: string;
    servings: {
      protein: number;
      fiber: number;
      starch: number;
      dairy: number;
      fun: number;
      weight_kg_used: number;
    } | null;
    meal_plans_cleared: boolean;
  };
  return {
    userId: row.user_id,
    servingAddons: {
      protein: row.serving_addons.protein,
      fiber: row.serving_addons.fiber,
      starch: row.serving_addons.starch,
      dairy: row.serving_addons.dairy,
      fun: row.serving_addons.fun,
    },
    weekStartDate: row.week_start_date,
    servings: mapServings(row.servings),
    mealPlansCleared: row.meal_plans_cleared,
  };
}

export async function putLeadHabitGoalAddons(leadId: string, addons: HabitGoalAddons): Promise<HabitGoalAddonsResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/habit-goal-addons`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      steps_daily: addons.stepsDaily,
      exercise_days: addons.exerciseDays,
      sleep_hours_daily: addons.sleepHoursDaily,
      nutrition_points_daily: addons.nutritionPointsDaily,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to save habit goal addons.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    habit_goal_addons: {
      steps_daily: number;
      exercise_days: number;
      sleep_hours_daily: number;
      nutrition_points_daily: number;
    };
    week_start_date: string;
    goals: {
      steps_daily: number;
      exercise_days: number;
      sleep_hours_daily: number;
      nutrition_points_daily: number;
      steps_weekly: number;
      sleep_hours_weekly: number;
      nutrition_points_weekly: number;
    } | null;
  };
  return {
    userId: row.user_id,
    habitGoalAddons: {
      stepsDaily: row.habit_goal_addons.steps_daily,
      exerciseDays: row.habit_goal_addons.exercise_days,
      sleepHoursDaily: row.habit_goal_addons.sleep_hours_daily,
      nutritionPointsDaily: row.habit_goal_addons.nutrition_points_daily,
    },
    weekStartDate: row.week_start_date,
    goals: row.goals
      ? {
          stepsDaily: row.goals.steps_daily,
          exerciseDays: row.goals.exercise_days,
          sleepHoursDaily: row.goals.sleep_hours_daily,
          nutritionPointsDaily: row.goals.nutrition_points_daily,
          stepsWeekly: row.goals.steps_weekly,
          sleepHoursWeekly: row.goals.sleep_hours_weekly,
          nutritionPointsWeekly: row.goals.nutrition_points_weekly,
        }
      : null,
  };
}

export async function putLeadHabitGoalCaps(leadId: string, caps: HabitGoalCaps): Promise<HabitGoalCapsResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/habit-goal-caps`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      steps_daily_min: caps.stepsDailyMin,
      steps_daily_max: caps.stepsDailyMax,
      exercise_days_min: caps.exerciseDaysMin,
      exercise_days_max: caps.exerciseDaysMax,
      sleep_hours_daily_min: caps.sleepHoursDailyMin,
      sleep_hours_daily_max: caps.sleepHoursDailyMax,
      nutrition_points_daily_min: caps.nutritionPointsDailyMin,
      nutrition_points_daily_max: caps.nutritionPointsDailyMax,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to save habit goal caps.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    habit_goal_caps: {
      steps_daily_min: number | null;
      steps_daily_max: number | null;
      exercise_days_min: number | null;
      exercise_days_max: number | null;
      sleep_hours_daily_min: number | null;
      sleep_hours_daily_max: number | null;
      nutrition_points_daily_min: number | null;
      nutrition_points_daily_max: number | null;
    };
    week_start_date: string;
    active_week_goals: {
      steps_daily: number;
      exercise_days: number;
      sleep_hours_daily: number;
      nutrition_points_daily: number;
      steps_weekly: number;
      sleep_hours_weekly: number;
      nutrition_points_weekly: number;
    } | null;
  };
  return {
    userId: row.user_id,
    habitGoalCaps: {
      stepsDailyMin: row.habit_goal_caps.steps_daily_min,
      stepsDailyMax: row.habit_goal_caps.steps_daily_max,
      exerciseDaysMin: row.habit_goal_caps.exercise_days_min,
      exerciseDaysMax: row.habit_goal_caps.exercise_days_max,
      sleepHoursDailyMin: row.habit_goal_caps.sleep_hours_daily_min,
      sleepHoursDailyMax: row.habit_goal_caps.sleep_hours_daily_max,
      nutritionPointsDailyMin: row.habit_goal_caps.nutrition_points_daily_min,
      nutritionPointsDailyMax: row.habit_goal_caps.nutrition_points_daily_max,
    },
    weekStartDate: row.week_start_date,
    activeWeekGoals: row.active_week_goals
      ? {
          stepsDaily: row.active_week_goals.steps_daily,
          exerciseDays: row.active_week_goals.exercise_days,
          sleepHoursDaily: row.active_week_goals.sleep_hours_daily,
          nutritionPointsDaily: row.active_week_goals.nutrition_points_daily,
          stepsWeekly: row.active_week_goals.steps_weekly,
          sleepHoursWeekly: row.active_week_goals.sleep_hours_weekly,
          nutritionPointsWeekly: row.active_week_goals.nutrition_points_weekly,
        }
      : null,
  };
}

export async function correctLeadWeights(
  leadId: string,
  initialWeightKg: number,
  currentWeightKg: number
): Promise<NutritionRecalcResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/correct-weights`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      initial_weight_kg: initialWeightKg,
      current_weight_kg: currentWeightKg,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to correct weights.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    week_start_date: string;
    awaiting_start: boolean;
    initial_weight_kg: number | null;
    current_weight_kg: number | null;
    servings: {
      protein: number;
      fiber: number;
      starch: number;
      dairy: number;
      fun: number;
      weight_kg_used: number;
    } | null;
    meal_plans_cleared: boolean;
  };
  return {
    userId: row.user_id,
    weekStartDate: row.week_start_date,
    awaitingStart: row.awaiting_start,
    initialWeightKg: row.initial_weight_kg,
    currentWeightKg: row.current_weight_kg,
    servings: mapServings(row.servings),
    mealPlansCleared: row.meal_plans_cleared,
  };
}

export type CorrectHeightResult = {
  userId: string;
  heightCm: number;
  initialWeightKg: number | null;
  currentWeightKg: number | null;
  bmi: number | null;
};

export async function correctLeadHeight(leadId: string, heightCm: number): Promise<CorrectHeightResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/correct-height`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ height_cm: heightCm }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to correct height.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    height_cm: number;
    initial_weight_kg?: number | null;
    current_weight_kg?: number | null;
    bmi?: number | null;
  };
  return {
    userId: row.user_id,
    heightCm: row.height_cm,
    initialWeightKg: row.initial_weight_kg ?? null,
    currentWeightKg: row.current_weight_kg ?? null,
    bmi: row.bmi ?? null,
  };
}

export type CorrectTimezoneResult = {
  userId: string;
  timezoneId: string;
};

export async function correctLeadTimezone(leadId: string, timezoneId: string): Promise<CorrectTimezoneResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/correct-timezone`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ timezone_id: timezoneId }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update timezone.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    timezone_id: string;
  };
  return {
    userId: row.user_id,
    timezoneId: row.timezone_id,
  };
}

export type ResetOnboardingPointAResult = {
  userId: string;
  onboardingCompletedAt: string | null;
  pointACompleted: boolean;
  weightLogsCleared: boolean;
  goalsCleared: boolean;
  servingsCleared: boolean;
  mealPlansCleared: boolean;
  pointAAssessmentCleared: boolean;
  pointALifestyleCleared: boolean;
};

export type PointAAssessment = {
  stepsPerDay: number | null;
  exerciseDaysPerWeek: number | null;
  sleepHours: number | null;
  nutritionAnswers: Record<string, string>;
  nutritionInitialScore: number | null;
  completed: boolean;
  completedAt: string | null;
  goalsRegenerated?: boolean;
  awaitingStart?: boolean;
  programWeekOffset?: number;
  firstCompleted?: boolean;
};

export type PutPointAAssessmentInput = {
  stepsPerDay: number;
  exerciseDaysPerWeek: number;
  sleepHours: number;
  nutritionAnswers: Record<string, string>;
};

function mapPointAAssessment(row: {
  steps_per_day: number | null;
  exercise_days_per_week: number | null;
  sleep_hours: number | null;
  nutrition_answers: Record<string, string> | null;
  nutrition_initial_score: number | null;
  completed: boolean;
  completed_at: string | null;
  goals_regenerated?: boolean;
  awaiting_start?: boolean;
  program_week_offset?: number;
  first_completed?: boolean;
}): PointAAssessment {
  return {
    stepsPerDay: row.steps_per_day,
    exerciseDaysPerWeek: row.exercise_days_per_week,
    sleepHours: row.sleep_hours,
    nutritionAnswers: row.nutrition_answers ?? {},
    nutritionInitialScore: row.nutrition_initial_score,
    completed: row.completed,
    completedAt: row.completed_at,
    goalsRegenerated: row.goals_regenerated,
    awaitingStart: row.awaiting_start,
    programWeekOffset: row.program_week_offset,
    firstCompleted: row.first_completed,
  };
}

export async function getLeadPointA(leadId: string): Promise<PointAAssessment> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/point-a`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load Point A assessment.', response.status);
  }
  const row = (await response.json()) as Parameters<typeof mapPointAAssessment>[0];
  return mapPointAAssessment(row);
}

export async function putLeadPointA(leadId: string, input: PutPointAAssessmentInput): Promise<PointAAssessment> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/point-a`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      steps_per_day: input.stepsPerDay,
      exercise_days_per_week: input.exerciseDaysPerWeek,
      sleep_hours: input.sleepHours,
      nutrition_answers: input.nutritionAnswers,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to save Point A assessment.', response.status);
  }
  const row = (await response.json()) as Parameters<typeof mapPointAAssessment>[0];
  return mapPointAAssessment(row);
}

export async function resetLeadOnboardingPointA(leadId: string): Promise<ResetOnboardingPointAResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/reset-onboarding-point-a`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to reset onboarding and Point A.', response.status);
  }
  const row = (await response.json()) as {
    user_id: string;
    onboarding_completed_at: string | null;
    point_a_completed: boolean;
    weight_logs_cleared: boolean;
    goals_cleared: boolean;
    servings_cleared: boolean;
    meal_plans_cleared: boolean;
    point_a_assessment_cleared: boolean;
    point_a_lifestyle_cleared: boolean;
  };
  return {
    userId: row.user_id,
    onboardingCompletedAt: row.onboarding_completed_at,
    pointACompleted: row.point_a_completed,
    weightLogsCleared: row.weight_logs_cleared,
    goalsCleared: row.goals_cleared,
    servingsCleared: row.servings_cleared,
    mealPlansCleared: row.meal_plans_cleared,
    pointAAssessmentCleared: row.point_a_assessment_cleared,
    pointALifestyleCleared: row.point_a_lifestyle_cleared,
  };
}

export type SetMembershipAccessResult = {
  enrollmentId: string;
  checkoutSessionId: string;
  accessUntil: string;
  graceUntil: string;
};

export async function setLeadMembershipAccessUntil(
  leadId: string,
  enrollmentId: string,
  accessUntil: string
): Promise<SetMembershipAccessResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/membership/access-until`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enrollment_id: enrollmentId, access_until: accessUntil }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update membership access.', response.status);
  }
  const row = (await response.json()) as {
    enrollment_id: string;
    checkout_session_id: string;
    access_until: string;
    grace_until: string;
  };
  return {
    enrollmentId: row.enrollment_id,
    checkoutSessionId: row.checkout_session_id,
    accessUntil: row.access_until,
    graceUntil: row.grace_until,
  };
}

export type CancelMembershipOfflineRefundResult = {
  enrollmentId: string;
  checkoutSessionId: string;
  accessUntil: string;
  stage: string;
  refundAmountPaise: number;
  razorpayCancelled: boolean;
  razorpayPaymentId?: string;
  alreadyEndedAccess: boolean;
};

export type RecordMembershipOfflineRefundResult = {
  enrollmentId: string;
  checkoutSessionId: string;
  refundAmountPaise: number;
  razorpayPaymentId?: string;
  alreadyRecorded: boolean;
};

export async function recordLeadMembershipOfflineRefund(
  leadId: string,
  enrollmentId: string
): Promise<RecordMembershipOfflineRefundResult> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/membership/record-offline-refund`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enrollment_id: enrollmentId }),
    }
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to record offline refund.', response.status);
  }
  const row = (await response.json()) as {
    enrollment_id: string;
    checkout_session_id: string;
    refund_amount_paise: number;
    razorpay_payment_id?: string;
    already_recorded?: boolean;
  };
  return {
    enrollmentId: row.enrollment_id,
    checkoutSessionId: row.checkout_session_id,
    refundAmountPaise: row.refund_amount_paise ?? 0,
    razorpayPaymentId: row.razorpay_payment_id,
    alreadyRecorded: Boolean(row.already_recorded),
  };
}

export type CancelMembershipAutopayResult = {
  enrollmentId: string;
  checkoutSessionId: string;
  accessUntil?: string;
  graceUntil?: string;
  cancelAtPeriodEnd: boolean;
  subscriptionStatus: string;
  razorpayCancelled: boolean;
};

export async function cancelLeadMembershipAutopay(
  leadId: string,
  enrollmentId: string
): Promise<CancelMembershipAutopayResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/membership/cancel-autopay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enrollment_id: enrollmentId }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to cancel autopay.', response.status);
  }
  const row = (await response.json()) as {
    enrollment_id: string;
    checkout_session_id: string;
    access_until?: string;
    grace_until?: string;
    cancel_at_period_end: boolean;
    subscription_status: string;
    razorpay_cancelled: boolean;
  };
  return {
    enrollmentId: row.enrollment_id,
    checkoutSessionId: row.checkout_session_id,
    accessUntil: row.access_until,
    graceUntil: row.grace_until,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    subscriptionStatus: row.subscription_status ?? 'cancelling',
    razorpayCancelled: Boolean(row.razorpay_cancelled),
  };
}

export async function cancelLeadMembershipOfflineRefund(
  leadId: string,
  enrollmentId: string
): Promise<CancelMembershipOfflineRefundResult> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/membership/cancel-offline-refund`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enrollment_id: enrollmentId }),
    }
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to mark lost with offline refund.', response.status);
  }
  const row = (await response.json()) as {
    enrollment_id: string;
    checkout_session_id: string;
    access_until: string;
    stage: string;
    refund_amount_paise: number;
    razorpay_cancelled: boolean;
    razorpay_payment_id?: string;
    already_ended_access: boolean;
  };
  return {
    enrollmentId: row.enrollment_id,
    checkoutSessionId: row.checkout_session_id,
    accessUntil: row.access_until,
    stage: row.stage,
    refundAmountPaise: row.refund_amount_paise ?? 0,
    razorpayCancelled: Boolean(row.razorpay_cancelled),
    razorpayPaymentId: row.razorpay_payment_id,
    alreadyEndedAccess: Boolean(row.already_ended_access),
  };
}

export type MembershipPauseResult = {
  id: string;
  enrollmentId: string;
  checkoutSessionId: string;
  status: string;
  pauseStartsOn: string;
  pauseEndsOn: string;
  reason: string;
  daysExtended: number;
  accessUntil?: string;
  graceUntil?: string;
  accessUntilBefore?: string;
};

function mapMembershipPauseResponse(row: {
  id: string;
  enrollment_id: string;
  checkout_session_id: string;
  status: string;
  pause_starts_on: string;
  pause_ends_on: string;
  reason: string;
  days_extended: number;
  access_until?: string;
  grace_until?: string;
  access_until_before?: string;
}): MembershipPauseResult {
  return {
    id: row.id,
    enrollmentId: row.enrollment_id,
    checkoutSessionId: row.checkout_session_id,
    status: row.status,
    pauseStartsOn: row.pause_starts_on,
    pauseEndsOn: row.pause_ends_on,
    reason: row.reason,
    daysExtended: row.days_extended,
    accessUntil: row.access_until,
    graceUntil: row.grace_until,
    accessUntilBefore: row.access_until_before,
  };
}

export async function scheduleMembershipPause(
  leadId: string,
  input: {
    enrollmentId: string;
    pauseStartsOn: string;
    pauseEndsOn: string;
    reason: string;
  }
): Promise<MembershipPauseResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/membership/pause`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      enrollment_id: input.enrollmentId,
      pause_starts_on: input.pauseStartsOn,
      pause_ends_on: input.pauseEndsOn,
      reason: input.reason,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to schedule membership pause.', response.status);
  }
  return mapMembershipPauseResponse(await response.json());
}

export async function cancelMembershipPause(leadId: string, pauseId: string): Promise<MembershipPauseResult> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/membership/pause/${encodeURIComponent(pauseId)}/cancel`,
    { method: 'POST' }
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to cancel scheduled pause.', response.status);
  }
  return mapMembershipPauseResponse(await response.json());
}

export async function endMembershipPauseEarly(leadId: string, pauseId: string): Promise<MembershipPauseResult> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/membership/pause/${encodeURIComponent(pauseId)}/end-early`,
    { method: 'POST' }
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to end pause early.', response.status);
  }
  return mapMembershipPauseResponse(await response.json());
}

export type SetMemberKindResult = {
  leadId: string;
  memberKind: 'renewal' | 'returnee' | null;
};

export async function setLeadMemberKind(
  leadId: string,
  memberKind: 'renewal' | 'returnee' | null
): Promise<SetMemberKindResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/member-kind`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ member_kind: memberKind }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update member kind.', response.status);
  }
  const row = (await response.json()) as {
    lead_id: string;
    member_kind: 'renewal' | 'returnee' | null;
  };
  return {
    leadId: row.lead_id,
    memberKind: row.member_kind === 'renewal' || row.member_kind === 'returnee' ? row.member_kind : null,
  };
}

export type PromoteToMemberResult = {
  enrollmentId: string;
  phase: string;
  stage?: string;
};

export async function promoteLeadToMember(leadId: string, enrollmentId: string): Promise<PromoteToMemberResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/membership/promote-to-member`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enrollment_id: enrollmentId }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to promote to member.', response.status);
  }
  const row = (await response.json()) as {
    enrollment_id: string;
    phase: string;
    stage?: string;
  };
  return {
    enrollmentId: row.enrollment_id,
    phase: row.phase,
    stage: row.stage,
  };
}

export type DemoteToNewbieResult = {
  enrollmentId: string;
  phase: string;
  stage: string;
};

export async function demoteLeadToNewbie(leadId: string, enrollmentId: string): Promise<DemoteToNewbieResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/membership/demote-to-newbie`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enrollment_id: enrollmentId }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to demote to newbie.', response.status);
  }
  const row = (await response.json()) as {
    enrollment_id: string;
    phase: string;
    stage: string;
  };
  return {
    enrollmentId: row.enrollment_id,
    phase: row.phase,
    stage: row.stage,
  };
}

export type LeadPurgeTestSignal = {
  rule: string;
  matched: boolean;
  detail?: string;
};

export type LeadPurgePreview = {
  lead_id: string;
  email: string;
  stage: string;
  member_user_id?: string | null;
  is_production: boolean;
  test_signals: LeadPurgeTestSignal[];
  has_test_signal: boolean;
  blockers: string[];
  checkout_sessions: number;
  razorpay_subscription_ids: string[];
  enrollment_count: number;
  invoice_count: number;
};

export type LeadPurgeInput = {
  confirmationEmail: string;
  reason: string;
};

export async function getLeadPurgePreview(id: string): Promise<LeadPurgePreview> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(id)}/purge-preview`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load purge preview.', response.status);
  }
  return (await response.json()) as LeadPurgePreview;
}

export async function purgeLead(id: string, input: LeadPurgeInput): Promise<{ audit_id: string; email: string }> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(id)}/purge`, {
    method: 'POST',
    body: JSON.stringify({
      confirmation_email: input.confirmationEmail,
      reason: input.reason,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to purge account.', response.status);
  }
  return (await response.json()) as { audit_id: string; email: string };
}

export type PurgeAuditListItem = {
  id: string;
  email: string;
  lead_id: string;
  user_id?: string | null;
  purged_by: string;
  purged_by_name: string;
  purged_at: string;
  environment: string;
  reason: string;
  outcome: 'completed' | 'failed' | 'partial';
  error_message?: string | null;
  total_paid_paise?: number;
  total_upfront_paise?: number;
  total_charged_paise?: number;
};

export type PurgeBillingCheckoutSnapshot = {
  checkout_session_id: string;
  upfront_total_paise: number;
  upfront_base_paise?: number;
  gst_paise?: number;
  paid_at?: string;
  program_name?: string;
  cohort_name?: string;
  access_until?: string;
  razorpay_subscription_id?: string;
  razorpay_payment_id?: string;
  promo_code?: string;
};

export type PurgeBillingChargeSnapshot = {
  razorpay_payment_id?: string;
  amount_paise: number;
  gst_paise?: number;
  status: string;
  charged_at?: string;
};

export type PurgeBillingSnapshot = {
  checkout_session_ids?: string[];
  enrollment_ids?: string[];
  invoice_numbers?: string[];
  total_charged_paise?: number;
  total_upfront_paise?: number;
  total_paid_paise?: number;
  checkouts?: PurgeBillingCheckoutSnapshot[];
  recurring_charges?: PurgeBillingChargeSnapshot[];
};

export type PurgeRazorpaySubscriptionSnapshot = {
  subscription_id: string;
  customer_id?: string;
  final_status: string;
  tokens_revoked?: string[];
};

export type PurgeRazorpaySnapshot = {
  subscription_ids?: string[];
  subscriptions?: PurgeRazorpaySubscriptionSnapshot[];
};

export type PurgeAuditDetail = PurgeAuditListItem & {
  force_override: boolean;
  test_signals: LeadPurgeTestSignal[];
  razorpay_snapshot: PurgeRazorpaySnapshot;
  billing_snapshot: PurgeBillingSnapshot;
};

export type PurgeAuditListResponse = {
  items: PurgeAuditListItem[];
  total: number;
  limit: number;
  offset: number;
};

export async function listPurgeAuditEvents(params?: {
  limit?: number;
  offset?: number;
}): Promise<PurgeAuditListResponse> {
  const search = new URLSearchParams();
  if (params?.limit != null) search.set('limit', String(params.limit));
  if (params?.offset != null) search.set('offset', String(params.offset));
  const query = search.toString();
  const response = await requireApiFetch(`/admin/purge-events${query ? `?${query}` : ''}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load purge audit.', response.status);
  }
  return (await response.json()) as PurgeAuditListResponse;
}

export async function getPurgeAuditEvent(id: string): Promise<PurgeAuditDetail> {
  const response = await requireApiFetch(`/admin/purge-events/${encodeURIComponent(id)}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load purge event.', response.status);
  }
  const raw = (await response.json()) as Omit<
    PurgeAuditDetail,
    'test_signals' | 'razorpay_snapshot' | 'billing_snapshot'
  > & {
    test_signals: LeadPurgeTestSignal[] | unknown;
    razorpay_snapshot: PurgeRazorpaySnapshot | unknown;
    billing_snapshot: PurgeBillingSnapshot | unknown;
  };
  return {
    ...raw,
    test_signals: Array.isArray(raw.test_signals) ? raw.test_signals : [],
    razorpay_snapshot: (raw.razorpay_snapshot ?? {}) as PurgeRazorpaySnapshot,
    billing_snapshot: (raw.billing_snapshot ?? {}) as PurgeBillingSnapshot,
  };
}

type ApiProgramResponse = {
  id: string;
  slug: string;
  name: string;
};

type ApiCohortResponse = {
  id: string;
  program_id: string;
  name: string;
  starts_on: string;
  status: string;
  phase_label: string;
  member_count: number;
  can_edit: boolean;
  can_edit_starts_on: boolean;
  is_live?: boolean;
  color: string;
};

type ApiCohortDetailResponse = ApiCohortResponse & {
  program_name: string;
  program_slug?: string;
  paid_member_count: number;
  point_a_enabled?: boolean;
  point_a_effective?: boolean;
  can_edit_point_a_enabled?: boolean;
  is_demo?: boolean;
  can_edit_is_demo?: boolean;
  can_edit_is_live?: boolean;
  can_delete?: boolean;
  can_archive?: boolean;
  cleanup_blockers?: string[];
};

type ApiCohortMemberResponse = {
  enrollment_id: string;
  user_id: string;
  lead_id?: string | null;
  member_name: string;
  member_initials: string;
  email: string;
  whatsapp?: string | null;
  city?: string | null;
  country_code?: string | null;
  country_name?: string | null;
  sex?: string | null;
  timezone_id?: string | null;
  timezone_label?: string | null;
  enrollment_status: string;
  member_phase: string;
  subscription_state: 'active' | 'grace' | 'paused' | 'lapsed' | 'transferred';
  subscription_status?: string;
  lifecycle_stage?: string | null;
  member_kind?: 'renewal' | 'returnee' | null;
  enrolled_at: string;
  onboarding_completed_at?: string | null;
  coach_user_id?: string | null;
  coach_name?: string | null;
  date_of_birth?: string | null;
  age_years?: number | null;
  meal_preference?: string | null;
  height_cm?: number | null;
  height_ft?: number | null;
  height_in?: number | null;
  initial_weight_kg?: number | null;
  bmi?: number | null;
  checkout_product?: string | null;
  renewal_plan_key?: string | null;
  take_control_tier?: number | null;
  membership_duration?: string | null;
  access_until?: string | null;
  recurring_start_at?: string | null;
  membership_ends_at?: string | null;
  auto_renew_enabled?: boolean;
  cancel_at_period_end?: boolean;
  membership_extended?: boolean;
  stars_earned?: number | null;
  stars_spent?: number | null;
  stars_available?: number | null;
  stars_value?: string | null;
  trial_state?: 'pending' | 'active' | 'lapsed' | 'converted' | null;
  trial_starts_on?: string | null;
  trial_ends_on?: string | null;
  trial_duration_days?: number | null;
};

function mapCohortSummary(row: ApiCohortResponse): import('@/types/crm').CohortSummary {
  return {
    id: row.id,
    programId: row.program_id,
    name: row.name,
    startsOn: row.starts_on,
    status: row.status,
    phaseLabel: row.phase_label,
    memberCount: row.member_count,
    canEdit: row.can_edit,
    canEditStartsOn: row.can_edit_starts_on,
    isLive: Boolean(row.is_live),
    color: row.color,
  };
}

function mapCohortDetail(row: ApiCohortDetailResponse): import('@/types/crm').CohortDetail {
  return {
    ...mapCohortSummary(row),
    programName: row.program_name,
    programSlug: row.program_slug?.trim() || undefined,
    paidMemberCount: row.paid_member_count,
    pointAEnabled: row.point_a_enabled,
    pointAEffective: row.point_a_effective,
    canEditPointAEnabled: row.can_edit_point_a_enabled,
    isDemo: row.is_demo,
    canEditIsDemo: row.can_edit_is_demo,
    canEditIsLive: row.can_edit_is_live,
    canDelete: row.can_delete,
    canArchive: row.can_archive,
    cleanupBlockers: row.cleanup_blockers,
  };
}

function mapCohortMember(row: ApiCohortMemberResponse): import('@/types/crm').CohortMember {
  return {
    enrollmentId: row.enrollment_id,
    userId: row.user_id,
    leadId: row.lead_id ?? undefined,
    memberName: row.member_name,
    memberInitials: row.member_initials,
    email: row.email,
    whatsapp: row.whatsapp?.trim() ?? '',
    city: row.city?.trim() ?? '',
    countryCode: row.country_code?.trim() ?? '',
    countryName: row.country_name?.trim() ?? '',
    sex: row.sex?.trim() || null,
    timezoneId: row.timezone_id?.trim() ?? '',
    timezoneLabel: row.timezone_label?.trim() || row.timezone_id?.trim() || '',
    enrollmentStatus: row.enrollment_status,
    memberPhase: row.member_phase,
    subscriptionState: row.subscription_state,
    subscriptionStatus: row.subscription_status,
    lifecycleStage: row.lifecycle_stage ?? undefined,
    memberKind: row.member_kind === 'renewal' || row.member_kind === 'returnee' ? row.member_kind : undefined,
    enrolledAt: row.enrolled_at,
    onboardingCompletedAt: row.onboarding_completed_at?.trim() || null,
    coachUserId: row.coach_user_id ?? null,
    coachName: row.coach_name ?? null,
    dateOfBirth: row.date_of_birth?.trim() || null,
    ageYears: typeof row.age_years === 'number' ? row.age_years : null,
    mealPreference: row.meal_preference?.trim() || null,
    heightCm: row.height_cm ?? null,
    heightFt: typeof row.height_ft === 'number' ? row.height_ft : null,
    heightIn: typeof row.height_in === 'number' ? row.height_in : null,
    initialWeightKg: row.initial_weight_kg ?? null,
    bmi: row.bmi ?? null,
    checkoutProduct: row.checkout_product ?? null,
    renewalPlanKey: row.renewal_plan_key ?? null,
    takeControlTier: row.take_control_tier ?? null,
    membershipDuration: row.membership_duration?.trim() || '—',
    accessUntil: row.access_until ?? null,
    recurringStartAt: row.recurring_start_at ?? null,
    membershipEndsAt: row.membership_ends_at ?? null,
    autoRenewEnabled: Boolean(row.auto_renew_enabled),
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    membershipExtended: Boolean(row.membership_extended),
    starsEarned: row.stars_earned ?? 0,
    starsSpent: row.stars_spent ?? 0,
    starsAvailable: row.stars_available ?? 0,
    starsValue: row.stars_value?.trim() || '',
    trialState:
      row.trial_state === 'pending' ||
      row.trial_state === 'active' ||
      row.trial_state === 'lapsed' ||
      row.trial_state === 'converted'
        ? row.trial_state
        : undefined,
    trialStartsOn: row.trial_starts_on?.trim() || null,
    trialEndsOn: row.trial_ends_on?.trim() || null,
    trialDurationDays:
      typeof row.trial_duration_days === 'number' && Number.isFinite(row.trial_duration_days)
        ? row.trial_duration_days
        : null,
  };
}

type ApiEnrollmentResponse = {
  id: string;
  program_name: string;
  cohort_name: string;
  status: string;
  phase?: string | null;
  amount: string;
  last_payment_amount?: string | null;
  date: string;
  promo_code?: string | null;
  starts_on?: string | null;
  access_until?: string | null;
  grace_until?: string | null;
  cancel_at_period_end?: boolean | null;
  subscription_status?: string | null;
  recurring_start_at?: string | null;
  auto_renew_enabled?: boolean;
  drives_lifecycle?: boolean;
  checkout_product?: string | null;
  take_control_tier?: number | null;
  renewal_plan_key?: string | null;
  renewal_category?: string | null;
  renewal_duration?: string | null;
  payment_method_summary?: string | null;
  pause_id?: string | null;
  pause_status?: string | null;
  pause_starts_on?: string | null;
  pause_ends_on?: string | null;
  pause_reason?: string | null;
};

export async function listPrograms(): Promise<ApiProgramResponse[]> {
  const response = await requireApiFetch('/admin/programs');
  if (!response.ok) throw new ApiError('Failed to load programs.', response.status);
  return (await response.json()) as ApiProgramResponse[];
}

export async function getProgramCohorts(programId: string): Promise<import('@/types/crm').CohortSummary[]> {
  const response = await requireApiFetch(`/admin/programs/${encodeURIComponent(programId)}/cohorts`);
  if (!response.ok) throw new ApiError('Failed to load cohorts.', response.status);
  const rows = (await response.json()) as ApiCohortResponse[];
  return rows.map(mapCohortSummary);
}

export async function getCohort(cohortId: string): Promise<import('@/types/crm').CohortDetail> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}`);
  if (!response.ok) throw new ApiError('Failed to load cohort.', response.status);
  return mapCohortDetail((await response.json()) as ApiCohortDetailResponse);
}

export async function getCohortMembers(cohortId: string): Promise<import('@/types/crm').CohortMember[]> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/members`);
  if (!response.ok) throw new ApiError('Failed to load cohort members.', response.status);
  const rows = (await response.json()) as ApiCohortMemberResponse[];
  return rows.map(mapCohortMember);
}

export type AppPreviewMember = {
  user_id: string;
  name: string;
  email: string;
  cohort_id: string;
  cohort_name: string;
  cohort_status: string;
  enrollment_status: string;
};

export async function searchAppPreviewMembers(query: string, cohortId: string | null): Promise<AppPreviewMember[]> {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (cohortId) params.set('cohort_id', cohortId);
  const response = await requireApiFetch(`/admin/app-preview/members?${params.toString()}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Could not search members.', response.status);
  }
  const body = (await response.json()) as { members?: AppPreviewMember[] };
  return body.members ?? [];
}

export async function createAppPreview(userId: string): Promise<{ token: string; expires_at: string }> {
  const response = await requireApiFetch('/admin/app-preview', {
    method: 'POST',
    body: JSON.stringify({ user_id: userId }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Could not open preview.', response.status);
  }
  return (await response.json()) as { token: string; expires_at: string };
}

export type PatchCohortInput = {
  name?: string;
  starts_on?: string;
};

export async function patchCohort(
  cohortId: string,
  input: PatchCohortInput
): Promise<import('@/types/crm').CohortDetail> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update cohort.', response.status);
  }
  return mapCohortDetail((await response.json()) as ApiCohortDetailResponse);
}

export async function patchCohortPointAEnabled(
  cohortId: string,
  pointAEnabled: boolean
): Promise<import('@/types/crm').CohortDetail> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/point-a-enabled`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ point_a_enabled: pointAEnabled }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update Point A setting.', response.status);
  }
  return mapCohortDetail((await response.json()) as ApiCohortDetailResponse);
}

export async function patchCohortIsDemo(
  cohortId: string,
  isDemo: boolean
): Promise<import('@/types/crm').CohortDetail> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/is-demo`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_demo: isDemo }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update demo setting.', response.status);
  }
  return mapCohortDetail((await response.json()) as ApiCohortDetailResponse);
}

export async function patchCohortIsLive(
  cohortId: string,
  isLive: boolean
): Promise<import('@/types/crm').CohortDetail> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/is-live`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_live: isLive }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update live setting.', response.status);
  }
  return mapCohortDetail((await response.json()) as ApiCohortDetailResponse);
}

export async function lockCohort(cohortId: string): Promise<{ id: string; status: string; name: string }> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/lock`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to lock cohort.', response.status);
  }
  return (await response.json()) as { id: string; status: string; name: string };
}

export async function archiveCohort(cohortId: string): Promise<{ id: string; archived_at: string }> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/archive`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to archive cohort.', response.status);
  }
  return (await response.json()) as { id: string; archived_at: string };
}

export async function deleteCohort(cohortId: string): Promise<void> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string; suggest?: string } | null;
    const message = payload?.error ?? 'Failed to delete cohort.';
    throw new ApiError(message, response.status);
  }
}

export async function assignCohortCoach(
  cohortId: string,
  input: { enrollment_ids: string[]; coach_user_id: string | null }
): Promise<{ updated: number }> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/members/assign-coach`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to assign coach.', response.status);
  }
  return (await response.json()) as { updated: number };
}

export type CohortPushBroadcastPreview = {
  activeMembers: number;
  reachableMembers: number;
  skippedOptOut: number;
  skippedNoToken: number;
};

export type CohortPushBroadcastResult = CohortPushBroadcastPreview & {
  membersReached: number;
  devicesSent: number;
  staleRemoved: number;
};

export async function getCohortPushBroadcastPreview(
  cohortId: string,
  userIds?: string[]
): Promise<CohortPushBroadcastPreview> {
  const response =
    userIds && userIds.length > 0
      ? await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/push-broadcast/preview`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_ids: userIds }),
        })
      : await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/push-broadcast/preview`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load push broadcast preview.', response.status);
  }
  const row = (await response.json()) as {
    active_members: number;
    reachable_members: number;
    skipped_opt_out: number;
    skipped_no_token: number;
  };
  return {
    activeMembers: row.active_members,
    reachableMembers: row.reachable_members,
    skippedOptOut: row.skipped_opt_out,
    skippedNoToken: row.skipped_no_token,
  };
}

export async function sendCohortPushBroadcast(
  cohortId: string,
  input: { title: string; body: string; userIds?: string[] }
): Promise<CohortPushBroadcastResult> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/push-broadcast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: input.title,
      body: input.body,
      ...(input.userIds && input.userIds.length > 0 ? { user_ids: input.userIds } : {}),
    }),
  });
  const payload = (await response.json().catch(() => null)) as {
    error?: string;
    active_members?: number;
    reachable_members?: number;
    members_reached?: number;
    devices_sent?: number;
    stale_removed?: number;
    skipped_opt_out?: number;
    skipped_no_token?: number;
  } | null;
  if (!response.ok) {
    throw new ApiError(payload?.error ?? 'Failed to send push broadcast.', response.status);
  }
  return {
    activeMembers: payload?.active_members ?? 0,
    reachableMembers: payload?.reachable_members ?? 0,
    skippedOptOut: payload?.skipped_opt_out ?? 0,
    skippedNoToken: payload?.skipped_no_token ?? 0,
    membersReached: payload?.members_reached ?? 0,
    devicesSent: payload?.devices_sent ?? 0,
    staleRemoved: payload?.stale_removed ?? 0,
  };
}

export type CohortPushBroadcastJob = {
  id: string;
  cohortId: string;
  title: string;
  body: string;
  status: 'scheduled' | 'running' | 'completed' | 'failed' | 'cancelled';
  scheduledAt: string;
  createdAt: string;
  completedAt?: string | null;
  selectedCount: number;
  membersReached: number;
  devicesSent: number;
  staleRemoved: number;
  skippedOptOut: number;
  skippedNoToken: number;
  errorMessage?: string | null;
};

export type CohortPushBroadcastScheduleResult = {
  jobId: string;
  scheduledAt: string;
};

function mapCohortPushBroadcastJob(row: {
  id: string;
  cohort_id: string;
  title: string;
  body: string;
  status: string;
  scheduled_at: string;
  created_at: string;
  completed_at?: string | null;
  selected_count: number;
  members_reached: number;
  devices_sent: number;
  stale_removed: number;
  skipped_opt_out: number;
  skipped_no_token: number;
  error_message?: string | null;
}): CohortPushBroadcastJob {
  return {
    id: row.id,
    cohortId: row.cohort_id,
    title: row.title,
    body: row.body,
    status: row.status as CohortPushBroadcastJob['status'],
    scheduledAt: row.scheduled_at,
    createdAt: row.created_at,
    completedAt: row.completed_at ?? null,
    selectedCount: row.selected_count,
    membersReached: row.members_reached,
    devicesSent: row.devices_sent,
    staleRemoved: row.stale_removed,
    skippedOptOut: row.skipped_opt_out,
    skippedNoToken: row.skipped_no_token,
    errorMessage: row.error_message ?? null,
  };
}

export async function scheduleCohortPushBroadcast(
  cohortId: string,
  input: { title: string; body: string; userIds?: string[]; scheduledAt: string }
): Promise<CohortPushBroadcastScheduleResult> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/push-broadcast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: input.title,
      body: input.body,
      scheduled_at: input.scheduledAt,
      ...(input.userIds && input.userIds.length > 0 ? { user_ids: input.userIds } : {}),
    }),
  });
  const payload = (await response.json().catch(() => null)) as {
    error?: string;
    job_id?: string;
    scheduled_at?: string;
  } | null;
  if (!response.ok) {
    throw new ApiError(payload?.error ?? 'Failed to schedule push broadcast.', response.status);
  }
  return {
    jobId: payload?.job_id ?? '',
    scheduledAt: payload?.scheduled_at ?? input.scheduledAt,
  };
}

export async function listCohortPushBroadcastJobs(cohortId: string): Promise<CohortPushBroadcastJob[]> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/push-broadcasts`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load scheduled pushes.', response.status);
  }
  const rows = (await response.json()) as Array<Parameters<typeof mapCohortPushBroadcastJob>[0]>;
  return rows.map(mapCohortPushBroadcastJob);
}

export async function cancelCohortPushBroadcastJob(cohortId: string, jobId: string): Promise<CohortPushBroadcastJob> {
  const response = await requireApiFetch(
    `/admin/cohorts/${encodeURIComponent(cohortId)}/push-broadcasts/${encodeURIComponent(jobId)}/cancel`,
    { method: 'POST' }
  );
  const payload = (await response.json().catch(() => null)) as
    | ({ error?: string } & Parameters<typeof mapCohortPushBroadcastJob>[0])
    | null;
  if (!response.ok) {
    throw new ApiError(payload?.error ?? 'Failed to cancel scheduled push.', response.status);
  }
  return mapCohortPushBroadcastJob(payload as Parameters<typeof mapCohortPushBroadcastJob>[0]);
}

export async function transferEnrollment(enrollmentId: string, targetCohortId: string): Promise<void> {
  const response = await requireApiFetch(`/admin/enrollments/${encodeURIComponent(enrollmentId)}/transfer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ target_cohort_id: targetCohortId }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to transfer member.', response.status);
  }
}

export async function getMemberEnrollments(userId: string): Promise<import('@/types/crm').ProgramHistoryItem[]> {
  const response = await requireApiFetch(`/admin/users/${encodeURIComponent(userId)}/enrollments`);
  if (!response.ok) throw new ApiError('Failed to load enrollments.', response.status);
  const rows = (await response.json()) as ApiEnrollmentResponse[];
  return rows.map((row) => ({
    id: row.id,
    program: row.program_name,
    batch: row.cohort_name,
    status: row.status.charAt(0).toUpperCase() + row.status.slice(1),
    amount: row.amount,
    lastPaymentAmount: row.last_payment_amount?.trim() || null,
    date: row.date,
    promoCode: row.promo_code ?? null,
    phase: row.phase ?? null,
    startsOn: row.starts_on ?? null,
    accessUntil: row.access_until ?? null,
    graceUntil: row.grace_until ?? null,
    cancelAtPeriodEnd: row.cancel_at_period_end ?? null,
    subscriptionStatus: row.subscription_status ?? null,
    recurringStartAt: row.recurring_start_at ?? null,
    autoRenewEnabled: Boolean(row.auto_renew_enabled),
    drivesLifecycle: Boolean(row.drives_lifecycle),
    checkoutProduct: row.checkout_product?.trim() || null,
    takeControlTier: row.take_control_tier ?? null,
    renewalPlanKey: row.renewal_plan_key?.trim() || null,
    renewalCategory: row.renewal_category?.trim() || null,
    renewalDuration: row.renewal_duration?.trim() || null,
    paymentMethodSummary: row.payment_method_summary?.trim() || null,
    pauseId: row.pause_id?.trim() || null,
    pauseStatus: row.pause_status?.trim() || null,
    pauseStartsOn: row.pause_starts_on?.trim() || null,
    pauseEndsOn: row.pause_ends_on?.trim() || null,
    pauseReason: row.pause_reason?.trim() || null,
  }));
}

export type PromoStatus = 'active' | 'scheduled' | 'ended';

export type PromoListItem = {
  id: string;
  code: string;
  created_at: string;
  current_term_id?: string | null;
  discount_type?: string;
  discount_value?: number;
  applies_to?: string;
  program_slug?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  redemption_count: number;
  applied_count: number;
  redeemed_count: number;
  status: PromoStatus;
};

export type PromoTerm = {
  id: string;
  discount_type: string;
  discount_value: number;
  applies_to: string;
  program_slug?: string | null;
  starts_at: string;
  ends_at?: string | null;
  redemption_count: number;
  applied_count: number;
  redeemed_count: number;
  status: PromoStatus;
};

export type PromoEvent = {
  id: string;
  event_type: string;
  occurred_at: string;
  term_id?: string | null;
  actor_user_id?: string | null;
  snapshot: Record<string, unknown>;
};

export type PromoUsage = {
  id: string;
  status: string;
  user_email: string;
  checkout_session_id: string;
  applied_at: string;
  redeemed_at?: string | null;
  discount_paise?: number | null;
  term_id: string;
};

export type PromoDetail = {
  id: string;
  code: string;
  description?: string | null;
  created_at: string;
  terms: PromoTerm[];
  events: PromoEvent[];
  usages: PromoUsage[];
  current_term?: PromoTerm | null;
  summary: PromoListItem;
};

export type CreatePromoInput = {
  code: string;
  description?: string | null;
  discount_type?: string;
  discount_value: number;
  applies_to?: string;
  program_slug?: string;
  starts_at: string;
  ends_at?: string | null;
};

export type PromoTermInput = {
  discount_type?: string;
  discount_value: number;
  applies_to?: string;
  program_slug?: string;
  starts_at: string;
  ends_at?: string | null;
};

async function parseApiError(response: Response, fallback: string): Promise<never> {
  const payload = (await response.json().catch(() => null)) as { error?: string } | null;
  throw new ApiError(payload?.error ?? fallback, response.status);
}

export async function listPromoCodes(): Promise<PromoListItem[]> {
  const response = await requireApiFetch('/admin/promo-codes');
  if (!response.ok) await parseApiError(response, 'Failed to load promo codes.');
  const payload = (await response.json()) as { items: PromoListItem[] };
  return payload.items;
}

export async function getPromoCode(id: string): Promise<PromoDetail> {
  const response = await requireApiFetch(`/admin/promo-codes/${encodeURIComponent(id)}`);
  if (!response.ok) await parseApiError(response, 'Failed to load promo code.');
  return response.json() as Promise<PromoDetail>;
}

export async function createPromoCode(input: CreatePromoInput): Promise<{ id: string; code: string }> {
  const response = await requireApiFetch('/admin/promo-codes', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) await parseApiError(response, 'Failed to create promo code.');
  return response.json() as Promise<{ id: string; code: string }>;
}

export async function createPromoTerm(promoId: string, input: PromoTermInput): Promise<PromoTerm> {
  const response = await requireApiFetch(`/admin/promo-codes/${encodeURIComponent(promoId)}/terms`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) await parseApiError(response, 'Failed to create promo term.');
  return response.json() as Promise<PromoTerm>;
}

export async function updatePromoTerm(promoId: string, termId: string, input: PromoTermInput): Promise<PromoTerm> {
  const response = await requireApiFetch(
    `/admin/promo-codes/${encodeURIComponent(promoId)}/terms/${encodeURIComponent(termId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    }
  );
  if (!response.ok) await parseApiError(response, 'Failed to update promo term.');
  return response.json() as Promise<PromoTerm>;
}

export async function deactivatePromoCode(promoId: string): Promise<PromoTerm> {
  const response = await requireApiFetch(`/admin/promo-codes/${encodeURIComponent(promoId)}/deactivate`, {
    method: 'POST',
  });
  if (!response.ok) await parseApiError(response, 'Failed to deactivate promo code.');
  return response.json() as Promise<PromoTerm>;
}

export async function deletePromoCode(promoId: string): Promise<void> {
  const response = await requireApiFetch(`/admin/promo-codes/${encodeURIComponent(promoId)}`, {
    method: 'DELETE',
  });
  if (!response.ok) await parseApiError(response, 'Failed to delete promo code.');
}

export async function updatePromoDescription(
  promoId: string,
  description: string | null
): Promise<{ id: string; description?: string | null }> {
  const response = await requireApiFetch(`/admin/promo-codes/${encodeURIComponent(promoId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ description }),
  });
  if (!response.ok) await parseApiError(response, 'Failed to update description.');
  return response.json() as Promise<{ id: string; description?: string | null }>;
}

type ApiRenewalFacetOption = {
  value: string;
  count: number;
};

type ApiRenewalSummaryResponse = {
  expiring_7d?: number;
  expiring_30d?: number;
  in_grace?: number;
  active_or_grace?: number;
  at_risk_count: number;
  at_risk_mrr_paise: number;
  cancelling_count: number;
  payment_issue_count: number;
  churned_count: number;
  churned_this_month: number;
  auto_renewed_this_month: number;
  healthy_count: number;
  next_cancelling_lead_id?: string | null;
  next_cancelling_name?: string | null;
  next_cancelling_access_at?: string | null;
  facets?: {
    products?: ApiRenewalFacetOption[];
    stages?: ApiRenewalFacetOption[];
    member_kinds?: ApiRenewalFacetOption[];
    access?: ApiRenewalFacetOption[];
    buckets?: ApiRenewalFacetOption[];
    batches?: ApiRenewalFacetOption[];
  };
};

type ApiRenewalRowResponse = {
  checkout_session_id: string;
  user_id: string;
  lead_id?: string | null;
  member_name: string;
  member_initials: string;
  program_name: string;
  cohort_name: string;
  next_charge_at?: string | null;
  access_until?: string | null;
  access_until_label?: string;
  monthly_total_paise: number;
  lifetime_paid_paise?: number;
  retention_bucket: import('@/types/crm').RenewalRetentionBucket;
  subscription_status: string;
  cancel_at_period_end: boolean;
  payment_method_summary?: string;
  risk: import('@/types/crm').RenewalRisk;
  days_until_charge?: number | null;
  lifecycle_stage?: string | null;
  member_kind?: string | null;
  checkout_product?: string | null;
  take_control_tier?: number | null;
  renewal_plan_key?: string | null;
  membership_product?: string;
  access_state?: string;
  days_until_access_end?: number | null;
};

function mapRenewalFacets(facets: ApiRenewalSummaryResponse['facets']): import('@/types/crm').RenewalFacets {
  const mapOpts = (rows?: ApiRenewalFacetOption[]) =>
    (rows ?? []).map((row) => ({ value: row.value, count: row.count }));
  return {
    products: mapOpts(facets?.products),
    stages: mapOpts(facets?.stages),
    memberKinds: mapOpts(facets?.member_kinds),
    access: mapOpts(facets?.access),
    buckets: mapOpts(facets?.buckets),
    batches: mapOpts(facets?.batches),
  };
}

function mapRenewalSummary(row: ApiRenewalSummaryResponse): import('@/types/crm').RenewalSummary {
  return {
    expiring7d: row.expiring_7d ?? 0,
    expiring30d: row.expiring_30d ?? 0,
    inGrace: row.in_grace ?? 0,
    activeOrGrace: row.active_or_grace ?? 0,
    atRiskCount: row.at_risk_count,
    atRiskMrrPaise: row.at_risk_mrr_paise,
    cancellingCount: row.cancelling_count,
    paymentIssueCount: row.payment_issue_count,
    churnedCount: row.churned_count,
    churnedThisMonth: row.churned_this_month,
    autoRenewedThisMonth: row.auto_renewed_this_month,
    healthyCount: row.healthy_count,
    nextCancellingLeadId: row.next_cancelling_lead_id,
    nextCancellingName: row.next_cancelling_name,
    nextCancellingAccessAt: row.next_cancelling_access_at,
    facets: mapRenewalFacets(row.facets),
  };
}

function mapRenewalRow(row: ApiRenewalRowResponse): import('@/types/crm').RenewalRow {
  return {
    checkoutSessionId: row.checkout_session_id,
    userId: row.user_id,
    leadId: row.lead_id,
    memberName: row.member_name,
    memberInitials: row.member_initials,
    programName: row.program_name,
    cohortName: row.cohort_name,
    nextChargeAt: row.next_charge_at,
    accessUntil: row.access_until,
    accessUntilLabel: row.access_until_label,
    monthlyTotalPaise: row.monthly_total_paise,
    lifetimePaidPaise: row.lifetime_paid_paise ?? 0,
    retentionBucket: row.retention_bucket,
    subscriptionStatus: row.subscription_status,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    paymentMethodSummary: row.payment_method_summary,
    risk: row.risk,
    daysUntilCharge: row.days_until_charge,
    lifecycleStage: row.lifecycle_stage,
    memberKind: row.member_kind,
    checkoutProduct: row.checkout_product,
    takeControlTier: row.take_control_tier ?? null,
    renewalPlanKey: row.renewal_plan_key,
    membershipProduct: row.membership_product ?? 'fixed',
    accessState: row.access_state ?? 'active',
    daysUntilAccessEnd: row.days_until_access_end,
  };
}

function renewalQueryString(query?: string): string {
  const trimmed = query?.replace(/^\?/, '') ?? '';
  return trimmed ? `?${trimmed}` : '';
}

export async function getRenewalSummary(query?: string): Promise<import('@/types/crm').RenewalSummary> {
  const response = await requireApiFetch(`/admin/renewals/summary${renewalQueryString(query)}`);
  if (!response.ok) throw new ApiError('Failed to load renewal summary.', response.status);
  const payload = (await response.json()) as ApiRenewalSummaryResponse;
  return mapRenewalSummary(payload);
}

export async function listRenewals(query?: string): Promise<import('@/types/crm').RenewalListPage> {
  const response = await requireApiFetch(`/admin/renewals${renewalQueryString(query)}`);
  if (!response.ok) throw new ApiError('Failed to load renewals.', response.status);
  const payload = (await response.json()) as {
    items?: ApiRenewalRowResponse[];
    total?: number;
    page?: number;
    page_size?: number;
    total_pages?: number;
  };
  return {
    items: (payload.items ?? []).map(mapRenewalRow),
    total: payload.total ?? 0,
    page: payload.page ?? 1,
    pageSize: payload.page_size ?? 50,
    totalPages: payload.total_pages ?? 0,
  };
}

export async function listRenewalLeadIds(query?: string): Promise<{ ids: string[]; total: number }> {
  const response = await requireApiFetch(`/admin/renewals/lead-ids${renewalQueryString(query)}`);
  if (!response.ok) throw new ApiError('Failed to load renewal lead ids.', response.status);
  const payload = (await response.json()) as { ids?: string[]; total?: number };
  return { ids: payload.ids ?? [], total: payload.total ?? 0 };
}

export async function getMetaIntegrationStatus(): Promise<import('@/types/crm').MetaIntegrationStatus> {
  const response = await requireApiFetch('/admin/integrations/meta/status');
  if (!response.ok) {
    throw new ApiError('Failed to load integration status.', response.status);
  }
  const payload = (await response.json()) as {
    connected: boolean;
    provider: string | null;
    automation_available: boolean;
    webhook_configured: boolean;
    webhook_url: string;
    leads_today: number;
    last_sync_at: string | null;
    meta_leads_total: number;
    meta_leads_native_total?: number;
    meta_leads_imported_total?: number;
    meta_leads_unknown_total?: number;
    meta_leads_7d: number;
    capi_configured: boolean;
  };
  return {
    connected: payload.connected,
    provider: payload.provider,
    automationAvailable: payload.automation_available,
    webhookConfigured: payload.webhook_configured,
    webhookUrl: payload.webhook_url,
    leadsToday: payload.leads_today,
    lastSyncAt: payload.last_sync_at,
    metaLeadsTotal: payload.meta_leads_total,
    metaLeadsNativeTotal: payload.meta_leads_native_total ?? 0,
    metaLeadsImportedTotal: payload.meta_leads_imported_total ?? 0,
    metaLeadsUnknownTotal: payload.meta_leads_unknown_total ?? 0,
    metaLeads7d: payload.meta_leads_7d,
    capiConfigured: payload.capi_configured,
  };
}

export async function getMetaPurchaseDaily(days = 30): Promise<import('@/types/crm').MetaPurchaseDailyReport> {
  const response = await requireApiFetch(`/admin/integrations/meta/purchase-daily?days=${days}`);
  if (!response.ok) {
    throw new ApiError('Failed to load meta purchase daily report.', response.status);
  }
  const payload = (await response.json()) as {
    timezone: string;
    window_days: number;
    total_purchases: number;
    rows: Array<{
      day: string;
      purchases_new: number;
      purchases_renewal: number;
      purchases_old_students: number;
      capi_sent: number;
      capi_pending_or_failed: number;
      capi_not_recorded: number;
    }>;
  };
  return {
    timezone: payload.timezone,
    windowDays: payload.window_days,
    totalPurchases: payload.total_purchases,
    rows: payload.rows.map((row) => ({
      day: row.day,
      purchasesNew: row.purchases_new ?? 0,
      purchasesRenewal: row.purchases_renewal ?? 0,
      purchasesOldStudents: row.purchases_old_students ?? 0,
      capiSent: row.capi_sent,
      capiPendingOrFailed: row.capi_pending_or_failed,
      capiNotRecorded: row.capi_not_recorded,
    })),
  };
}

export async function getRazorpayIntegrationStatus(): Promise<import('@/types/crm').RazorpayIntegrationStatus> {
  const response = await requireApiFetch('/admin/integrations/razorpay/status');
  if (!response.ok) {
    throw new ApiError('Failed to load Razorpay integration status.', response.status);
  }
  const payload = (await response.json()) as {
    configured: boolean;
    webhook_configured: boolean;
  };
  return {
    configured: payload.configured,
    webhookConfigured: payload.webhook_configured,
  };
}

export async function getMetaInboundLeads(limit = 20): Promise<import('@/types/crm').InboundLead[]> {
  const response = await requireApiFetch(`/admin/integrations/meta/inbound?limit=${limit}`);
  if (!response.ok) {
    throw new ApiError('Failed to load inbound leads.', response.status);
  }
  const rows = (await response.json()) as Array<{
    id: string;
    name: string;
    source: string;
    medium: string;
    campaign: string;
    time: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    source: row.source,
    medium: row.medium,
    campaign: row.campaign || '—',
    time: row.time,
  }));
}

export type MetaLeadFormOption = {
  id: string;
  name: string;
  status?: string;
  source: 'meta' | 'crm' | string;
};

export type MetaFormTagRule = {
  id: string;
  metaFormId: string;
  metaFormName: string;
  extraTags: string[];
  active: boolean;
  eventId?: string;
  slotId?: string;
  createdAt: string;
  updatedAt: string;
};

export type MetaFormTagRuleBackfillResult = {
  ruleId: string;
  scanned: number;
  updated: number;
  skipped: number;
  registered: number;
  registrationSkipped: number;
};

function mapMetaFormTagRule(row: {
  id: string;
  meta_form_id: string;
  meta_form_name?: string;
  extra_tags?: string[];
  active: boolean;
  event_id?: string;
  slot_id?: string;
  created_at: string;
  updated_at: string;
}): MetaFormTagRule {
  return {
    id: row.id,
    metaFormId: row.meta_form_id,
    metaFormName: row.meta_form_name ?? '',
    extraTags: row.extra_tags ?? [],
    active: row.active,
    eventId: row.event_id || undefined,
    slotId: row.slot_id || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listMetaLeadForms(): Promise<MetaLeadFormOption[]> {
  const response = await requireApiFetch('/admin/meta/lead-forms');
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load Meta lead forms.', response.status);
  }
  const payload = (await response.json()) as {
    items?: Array<{ id: string; name?: string; status?: string; source?: string }>;
  };
  return (payload.items ?? []).map((row) => ({
    id: row.id,
    name: row.name ?? '',
    status: row.status,
    source: row.source ?? 'crm',
  }));
}

export async function listMetaFormTagRules(): Promise<MetaFormTagRule[]> {
  const response = await requireApiFetch('/admin/meta/form-tag-rules');
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load Meta form tag rules.', response.status);
  }
  const payload = (await response.json()) as {
    items?: Array<Parameters<typeof mapMetaFormTagRule>[0]>;
  };
  return (payload.items ?? []).map(mapMetaFormTagRule);
}

export async function createMetaFormTagRule(input: {
  metaFormId: string;
  metaFormName?: string;
  extraTags: string[];
  active?: boolean;
  eventId?: string | null;
  slotId?: string | null;
}): Promise<MetaFormTagRule> {
  const response = await requireApiFetch('/admin/meta/form-tag-rules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      meta_form_id: input.metaFormId,
      meta_form_name: input.metaFormName,
      extra_tags: input.extraTags,
      active: input.active ?? true,
      event_id: input.eventId || undefined,
      slot_id: input.slotId || undefined,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to create Meta form tag rule.', response.status);
  }
  return mapMetaFormTagRule((await response.json()) as Parameters<typeof mapMetaFormTagRule>[0]);
}

export async function patchMetaFormTagRule(
  id: string,
  input: {
    metaFormId?: string;
    metaFormName?: string;
    extraTags?: string[];
    active?: boolean;
    eventId?: string | null;
    slotId?: string | null;
  }
): Promise<MetaFormTagRule> {
  const body: Record<string, unknown> = {
    meta_form_id: input.metaFormId,
    meta_form_name: input.metaFormName,
    extra_tags: input.extraTags,
    active: input.active,
  };
  if (input.eventId !== undefined || input.slotId !== undefined) {
    body.event_id = input.eventId ?? '';
    body.slot_id = input.slotId ?? '';
  }
  const response = await requireApiFetch(`/admin/meta/form-tag-rules/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update Meta form tag rule.', response.status);
  }
  return mapMetaFormTagRule((await response.json()) as Parameters<typeof mapMetaFormTagRule>[0]);
}

export async function deleteMetaFormTagRule(id: string): Promise<void> {
  const response = await requireApiFetch(`/admin/meta/form-tag-rules/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to delete Meta form tag rule.', response.status);
  }
}

export async function backfillMetaFormTagRule(id: string): Promise<MetaFormTagRuleBackfillResult> {
  const response = await requireApiFetch(`/admin/meta/form-tag-rules/${encodeURIComponent(id)}/backfill`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to backfill Meta form tag rule.', response.status);
  }
  const payload = (await response.json()) as {
    rule_id: string;
    scanned: number;
    updated: number;
    skipped: number;
    registered?: number;
    registration_skipped?: number;
  };
  return {
    ruleId: payload.rule_id,
    scanned: payload.scanned,
    updated: payload.updated,
    skipped: payload.skipped,
    registered: payload.registered ?? 0,
    registrationSkipped: payload.registration_skipped ?? 0,
  };
}

function performanceDaysQuery(days?: PerformanceWindowPreset): string {
  if (days === undefined) {
    return '';
  }
  return `?days=${performanceWindowQueryParam(days)}`;
}

export async function getSourcePerformance(
  days?: PerformanceWindowPreset
): Promise<import('@/types/crm').SourcePerformanceResult> {
  const query = performanceDaysQuery(days);
  const response = await requireApiFetch(`/admin/analytics/source-performance${query}`);
  if (!response.ok) {
    throw new ApiError('Failed to load source performance.', response.status);
  }
  const payload = (await response.json()) as {
    rows: Array<{
      source: string;
      source_key: string;
      medium: import('@/types/crm').LeadMedium;
      leads: number;
      paid: number;
      paid_new: number;
      paid_renewal: number;
      cvr: number;
      cpl: number | null;
      cac: number | null;
    }>;
    offline_meta_enrollments?: { count: number } | null;
    timezone?: string;
    since?: string;
    until?: string;
  };
  return {
    rows: payload.rows.map((row) => ({
      source: row.source,
      sourceKey: row.source_key,
      medium: row.medium,
      leads: row.leads,
      paid: row.paid,
      paidNew: row.paid_new ?? 0,
      paidRenewal: row.paid_renewal ?? 0,
      cvr: row.cvr,
      cpl: row.cpl,
      cac: row.cac,
    })),
    window: {
      timezone: payload.timezone ?? 'Asia/Kolkata',
      since: payload.since ?? null,
      until: payload.until ?? null,
    },
    offlineMetaEnrollments: payload.offline_meta_enrollments ? { count: payload.offline_meta_enrollments.count } : null,
  };
}

export async function getMetaCampaignPerformance(days?: PerformanceWindowPreset): Promise<{
  rows: import('@/types/crm').MetaCampaignPerformanceRow[];
  window: import('@/types/crm').PerformanceReportMeta;
}> {
  const query = performanceDaysQuery(days);
  const response = await requireApiFetch(`/admin/integrations/meta/campaign-performance${query}`);
  if (!response.ok) {
    throw new ApiError('Failed to load campaign performance.', response.status);
  }
  const payload = (await response.json()) as {
    rows: Array<{
      campaign_id: string;
      campaign_name: string;
      campaign_kind: string;
      health: string;
      leads: number;
      paid: number;
      paid_new: number;
      paid_renewal: number;
      paid_old_students: number;
      spend: number | null;
      impressions: number | null;
      clicks: number | null;
      ctr: number | null;
      cpc: number | null;
      cvr: number;
      cpl: number | null;
      cac: number | null;
      last_activity_at?: string | null;
    }>;
    timezone?: string;
    since?: string;
    until?: string;
  };
  return {
    rows: payload.rows.map((row) => ({
      campaignId: row.campaign_id,
      campaignName: row.campaign_name,
      campaignKind: row.campaign_kind,
      health: row.health,
      leads: row.leads,
      paid: row.paid,
      paidNew: row.paid_new ?? 0,
      paidRenewal: row.paid_renewal ?? 0,
      paidOldStudents: row.paid_old_students ?? 0,
      spend: row.spend,
      impressions: row.impressions,
      clicks: row.clicks,
      ctr: row.ctr,
      cpc: row.cpc,
      cvr: row.cvr,
      cpl: row.cpl,
      cac: row.cac,
      lastActivityAt: row.last_activity_at ?? null,
    })),
    window: {
      timezone: payload.timezone ?? 'Asia/Kolkata',
      since: payload.since ?? null,
      until: payload.until ?? null,
    },
  };
}

export async function getAdPerformance(days?: PerformanceWindowPreset): Promise<{
  rows: import('@/types/crm').AdPerformanceRow[];
  window: import('@/types/crm').PerformanceReportMeta;
}> {
  const query = performanceDaysQuery(days);
  const response = await requireApiFetch(`/admin/analytics/ad-performance${query}`);
  if (!response.ok) {
    throw new ApiError('Failed to load ad performance.', response.status);
  }
  const payload = (await response.json()) as {
    rows: Array<{
      ad_content: string;
      ad_label?: string;
      adset: string;
      program: string;
      campaign: string;
      ad_kind: string;
      health: string;
      leads: number;
      paid: number;
      paid_new: number;
      paid_renewal: number;
      paid_old_students: number;
      cvr: number;
      last_activity_at?: string | null;
    }>;
    timezone?: string;
    since?: string;
    until?: string;
  };
  return {
    rows: payload.rows.map((row) => ({
      adContent: row.ad_content,
      adLabel: row.ad_label?.trim() || row.ad_content,
      adset: row.adset,
      program: row.program,
      campaign: row.campaign,
      adKind: row.ad_kind,
      health: row.health,
      leads: row.leads,
      paid: row.paid,
      paidNew: row.paid_new ?? 0,
      paidRenewal: row.paid_renewal ?? 0,
      paidOldStudents: row.paid_old_students ?? 0,
      cvr: row.cvr,
      lastActivityAt: row.last_activity_at ?? null,
    })),
    window: {
      timezone: payload.timezone ?? 'Asia/Kolkata',
      since: payload.since ?? null,
      until: payload.until ?? null,
    },
  };
}

export async function getRevenueAnalytics(query: string): Promise<import('@/lib/revenue-analytics').RevenueAnalytics> {
  const { mapRevenueAnalytics } = await import('@/lib/revenue-analytics');
  const suffix = query ? `?${query.replace(/^\?/, '')}` : '';
  const response = await requireApiFetch(`/admin/analytics/revenue${suffix}`);
  if (!response.ok) {
    await parseApiError(response, 'Failed to load revenue analytics.');
  }
  return mapRevenueAnalytics((await response.json()) as Record<string, unknown>);
}

export async function getDashboardAnalytics(
  days?: PerformanceWindowPreset
): Promise<import('@/types/crm').DashboardAnalytics> {
  const query = performanceDaysQuery(days === undefined ? 90 : days);
  const response = await requireApiFetch(`/admin/analytics/dashboard${query}`);
  if (!response.ok) {
    throw new ApiError('Failed to load dashboard analytics.', response.status);
  }
  const payload = (await response.json()) as {
    kpis: {
      new_leads_7d: number;
      new_leads_prev_7d: number;
      total_leads: number;
      conversion_rate: number;
      active_members: number;
      active_cohorts: number;
      revenue_mtd_paise: number;
      revenue_prev_mtd_paise: number;
      renewals_at_risk: number;
    };
    new_leads_sparkline: number[];
    funnel: Array<{ stage: string; label: string; count: number }>;
    revenue_weekly: Array<{ week_label: string; revenue_lakhs: number }>;
    geo: Array<{ label: string; count: number; pct: number }>;
    timezone?: string;
    since?: string;
    until?: string;
  };
  return {
    kpis: {
      newLeads7d: payload.kpis.new_leads_7d,
      newLeadsPrev7d: payload.kpis.new_leads_prev_7d,
      totalLeads: payload.kpis.total_leads,
      conversionRate: payload.kpis.conversion_rate,
      activeMembers: payload.kpis.active_members,
      activeCohorts: payload.kpis.active_cohorts,
      revenueMtdPaise: payload.kpis.revenue_mtd_paise,
      revenuePrevMtdPaise: payload.kpis.revenue_prev_mtd_paise,
      renewalsAtRisk: payload.kpis.renewals_at_risk,
    },
    newLeadsSparkline: payload.new_leads_sparkline,
    funnel: payload.funnel,
    revenueWeekly: payload.revenue_weekly.map((row) => ({
      weekLabel: row.week_label,
      revenueLakhs: row.revenue_lakhs,
    })),
    geo: payload.geo,
    window: {
      timezone: payload.timezone ?? 'Asia/Kolkata',
      since: payload.since ?? null,
      until: payload.until ?? null,
    },
  };
}

export type EmailTemplate = {
  id: string;
  name: string;
  classification: 'transactional' | 'marketing';
  layout: 'simple' | 'hero' | 'cta' | 'two_column' | 'receipt' | 'digest';
  subject: string;
  fromName?: string | null;
  fromLocalPart?: string | null;
  contentJson: import('@/lib/email-template-types').GrapesProjectData;
  htmlCompiled: string;
  textCompiled: string;
  status: 'draft' | 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
};

export type MarketingContactsSummary = {
  used: number;
  activeSubscribers: number;
  limit: number;
  percentUsed: number;
  source: 'resend' | 'local';
};

function mapEmailTemplate(row: {
  id: string;
  name: string;
  classification: string;
  layout: string;
  subject: string;
  from_name?: string | null;
  from_local_part?: string | null;
  content_json?: unknown;
  html_compiled?: string;
  text_compiled?: string;
  status: string;
  created_at: string;
  updated_at: string;
}): EmailTemplate {
  const contentJson =
    row.content_json && typeof row.content_json === 'object' && !Array.isArray(row.content_json)
      ? (row.content_json as EmailTemplate['contentJson'])
      : {};

  return {
    id: row.id,
    name: row.name,
    classification: row.classification as EmailTemplate['classification'],
    layout: row.layout as EmailTemplate['layout'],
    subject: row.subject,
    fromName: row.from_name ?? null,
    fromLocalPart: row.from_local_part ?? null,
    contentJson,
    htmlCompiled: row.html_compiled ?? '',
    textCompiled: row.text_compiled ?? '',
    status: row.status as EmailTemplate['status'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type EmailTemplatesPage = {
  items: EmailTemplate[];
  total: number;
  page: number;
  pageSize: number;
};

/** Light list for pickers/send UIs — no html_compiled / content_json. Full body via getEmailTemplate. */
export async function listEmailTemplates(): Promise<EmailTemplate[]> {
  const pageSize = 100;
  const items: EmailTemplate[] = [];
  let page = 1;
  let total = Infinity;
  while (items.length < total) {
    const query = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
      sort: 'name_asc',
    });
    const result = await listEmailTemplatesPaged(query);
    items.push(...result.items);
    total = result.total;
    if (result.items.length === 0) break;
    page += 1;
    if (page > 50) break;
  }
  return items;
}

export async function listEmailTemplatesPaged(query: URLSearchParams): Promise<EmailTemplatesPage> {
  const response = await requireApiFetch(`/admin/comms/templates?${query.toString()}`);
  if (!response.ok) {
    throw new ApiError('Failed to load email templates.', response.status);
  }
  const payload = (await response.json()) as {
    items: Parameters<typeof mapEmailTemplate>[0][];
    total: number;
    page: number;
    page_size: number;
  };
  return {
    items: (payload.items ?? []).map(mapEmailTemplate),
    total: payload.total ?? 0,
    page: payload.page ?? 1,
    pageSize: payload.page_size ?? 25,
  };
}

export async function getEmailTemplate(id: string): Promise<EmailTemplate> {
  const response = await requireApiFetch(`/admin/comms/templates/${id}`);
  if (!response.ok) {
    throw new ApiError('Failed to load email template.', response.status);
  }
  return mapEmailTemplate((await response.json()) as Parameters<typeof mapEmailTemplate>[0]);
}

export async function createEmailTemplate(input: {
  name: string;
  classification: EmailTemplate['classification'];
  layout: EmailTemplate['layout'];
  subject: string;
  fromName?: string | null;
  fromLocalPart?: string | null;
  contentJson: EmailTemplate['contentJson'];
  htmlCompiled: string;
  textCompiled: string;
  status: EmailTemplate['status'];
}): Promise<EmailTemplate> {
  const response = await requireApiFetch('/admin/comms/templates', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      classification: input.classification,
      layout: input.layout,
      subject: input.subject,
      from_name: input.fromName ?? '',
      from_local_part: input.fromLocalPart ?? '',
      content_json: input.contentJson,
      html_compiled: input.htmlCompiled,
      text_compiled: input.textCompiled,
      status: input.status,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to create template.', response.status);
  }
  return mapEmailTemplate((await response.json()) as Parameters<typeof mapEmailTemplate>[0]);
}

export async function updateEmailTemplate(
  id: string,
  input: {
    name: string;
    classification: EmailTemplate['classification'];
    layout: EmailTemplate['layout'];
    subject: string;
    fromName?: string | null;
    fromLocalPart?: string | null;
    contentJson: EmailTemplate['contentJson'];
    htmlCompiled: string;
    textCompiled: string;
    status: EmailTemplate['status'];
  }
): Promise<EmailTemplate> {
  const response = await requireApiFetch(`/admin/comms/templates/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: input.name,
      classification: input.classification,
      layout: input.layout,
      subject: input.subject,
      from_name: input.fromName ?? '',
      from_local_part: input.fromLocalPart ?? '',
      content_json: input.contentJson,
      html_compiled: input.htmlCompiled,
      text_compiled: input.textCompiled,
      status: input.status,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update template.', response.status);
  }
  return mapEmailTemplate((await response.json()) as Parameters<typeof mapEmailTemplate>[0]);
}

export async function sendEmailTemplateTest(id: string, toEmail: string): Promise<void> {
  const response = await requireApiFetch(`/admin/comms/templates/${id}/send-test`, {
    method: 'POST',
    body: JSON.stringify({ to_email: toEmail }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to send test email.', response.status);
  }
}

export async function sendLeadEmail(leadId: string, templateId: string): Promise<void> {
  const response = await requireApiFetch(`/admin/comms/leads/${leadId}/send`, {
    method: 'POST',
    body: JSON.stringify({ template_id: templateId }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to send email.', response.status);
  }
}

export type EmailTemplatePreview = {
  from: string;
  subject: string;
  html: string;
  missing: string[];
  leadId: string;
  leadName: string;
  leadEmail: string;
  starBalanceWarning?: string;
};

export async function previewEmailTemplate(templateId: string, leadId: string): Promise<EmailTemplatePreview> {
  const response = await requireApiFetch(`/admin/comms/email/templates/${encodeURIComponent(templateId)}/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lead_id: leadId }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to preview email.', response.status);
  }
  const row = (await response.json()) as {
    from: string;
    subject: string;
    html: string;
    missing?: string[];
    lead_id: string;
    lead_name: string;
    lead_email: string;
    star_balance_warning?: string;
  };
  return {
    from: row.from,
    subject: row.subject,
    html: row.html,
    missing: row.missing ?? [],
    leadId: row.lead_id,
    leadName: row.lead_name,
    leadEmail: row.lead_email,
    starBalanceWarning: row.star_balance_warning || undefined,
  };
}

export type BulkLeadEmailPreview = {
  template_id: string;
  classification: 'transactional' | 'marketing';
  selected: number;
  will_send: number;
  already_sent: number;
  will_send_if_skip_duplicates: number;
  skipped: {
    no_consent: number;
    unsubscribed: number;
    no_email: number;
    marketing_contact_cap: number;
    already_sent: number;
  };
  example_lead_id?: string;
  star_balance_warning?: string;
};

export type BulkLeadEmailSendJob = {
  id: string;
  template_id: string;
  template_name?: string;
  template_classification?: 'transactional' | 'marketing';
  sent_by_name?: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  selected: number;
  sent: number;
  skipped: number;
  failed: number;
  skip_breakdown: BulkLeadEmailPreview['skipped'];
  error_message?: string | null;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
};

export type BulkLeadEmailSendRow = {
  id: string;
  lead_id?: string;
  recipient_email: string;
  subject_rendered: string;
  status: 'queued' | 'sent' | 'failed' | 'skipped';
  skip_reason?: string;
  created_at: string;
  sent_at?: string | null;
};

export type BulkLeadEmailSendList = {
  items: BulkLeadEmailSendRow[];
  total: number;
};

export async function previewBulkLeadEmailSend(templateId: string, leadIds: string[]): Promise<BulkLeadEmailPreview> {
  const response = await requireApiFetch('/admin/comms/leads/bulk-send/preview', {
    method: 'POST',
    body: JSON.stringify({ template_id: templateId, lead_ids: leadIds }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to preview bulk send.', response.status);
  }
  return (await response.json()) as BulkLeadEmailPreview;
}

export async function startBulkLeadEmailSend(
  templateId: string,
  leadIds: string[],
  options?: { skipAlreadySent?: boolean }
): Promise<{ job_id: string }> {
  const response = await requireApiFetch('/admin/comms/leads/bulk-send', {
    method: 'POST',
    body: JSON.stringify({
      template_id: templateId,
      lead_ids: leadIds,
      skip_already_sent: options?.skipAlreadySent ?? false,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to start bulk send.', response.status);
  }
  return (await response.json()) as { job_id: string };
}

export async function getBulkLeadEmailSendJob(jobId: string): Promise<BulkLeadEmailSendJob> {
  const response = await requireApiFetch(`/admin/comms/bulk-send/${encodeURIComponent(jobId)}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load bulk send job.', response.status);
  }
  const row = (await response.json()) as BulkLeadEmailSendJob;
  return row;
}

export async function listBulkLeadEmailSendJobs(limit = 50): Promise<BulkLeadEmailSendJob[]> {
  const response = await requireApiFetch(`/admin/comms/bulk-send?limit=${encodeURIComponent(String(limit))}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to list bulk send jobs.', response.status);
  }
  return (await response.json()) as BulkLeadEmailSendJob[];
}

export async function listBulkLeadEmailSendJobSends(
  jobId: string,
  options?: { limit?: number; offset?: number }
): Promise<BulkLeadEmailSendList> {
  const params = new URLSearchParams();
  if (options?.limit != null) {
    params.set('limit', String(options.limit));
  }
  if (options?.offset != null) {
    params.set('offset', String(options.offset));
  }
  const query = params.toString();
  const response = await requireApiFetch(
    `/admin/comms/bulk-send/${encodeURIComponent(jobId)}/sends${query ? `?${query}` : ''}`
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load bulk send recipients.', response.status);
  }
  return (await response.json()) as BulkLeadEmailSendList;
}

export async function retryBulkLeadEmailSendFailures(
  jobId: string
): Promise<{ job_id: string; status: string; requeued_failures: number }> {
  const response = await requireApiFetch(`/admin/comms/bulk-send/${encodeURIComponent(jobId)}/retry-failures`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to retry bulk send failures.', response.status);
  }
  return (await response.json()) as { job_id: string; status: string; requeued_failures: number };
}

export type WhatsAppAccount = {
  id: string;
  slug: string;
  displayName: string;
  phoneE164?: string;
  kind: string;
  isDefault: boolean;
  active: boolean;
  linkedUserId?: string;
  channelsGroupId: string;
  channelId: string;
};

export type WhatsAppAccountsPayload = {
  accounts: WhatsAppAccount[];
  defaultAccountId: string;
  accountLocked: boolean;
};

export type WhatsAppTemplateParamMapping = {
  paramName: string;
  leadField: string;
  defaultValue: string;
};

export type WhatsAppTemplate = {
  id: string;
  accountId?: string;
  convoniteId?: string;
  name: string;
  status: import('@/lib/whatsapp-template-types').WhatsAppTemplateStatus;
  category: import('@/lib/whatsapp-template-types').WhatsAppTemplateCategory;
  language: string;
  purpose: import('@/lib/whatsapp-template-types').WhatsAppTemplatePurpose;
  runtimeParams: unknown;
  content: unknown;
  liveContent?: unknown | null;
  paramMappings?: WhatsAppTemplateParamMapping[];
  rating?: string;
  lastSyncedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

function mapWhatsAppAccount(row: {
  id: string;
  slug: string;
  display_name: string;
  phone_e164?: string;
  kind: string;
  is_default: boolean;
  active: boolean;
  linked_user_id?: string;
  channels_group_id: string;
  channel_id: string;
}): WhatsAppAccount {
  return {
    id: row.id,
    slug: row.slug,
    displayName: row.display_name,
    phoneE164: row.phone_e164,
    kind: row.kind,
    isDefault: row.is_default,
    active: row.active,
    linkedUserId: row.linked_user_id,
    channelsGroupId: row.channels_group_id,
    channelId: row.channel_id,
  };
}

function mapWhatsAppTemplate(row: {
  id: string;
  account_id?: string;
  convonite_id?: string;
  name: string;
  status: string;
  category: string;
  language: string;
  purpose: string;
  runtime_params?: unknown;
  content?: unknown;
  live_content?: unknown;
  param_mappings?: Array<{
    param_name?: string;
    lead_field?: string;
    default_value?: string;
  }>;
  rating?: string;
  last_synced_at?: string | null;
  created_at: string;
  updated_at: string;
}): WhatsAppTemplate {
  return {
    id: row.id,
    accountId: row.account_id,
    convoniteId: row.convonite_id,
    name: row.name,
    status: row.status as WhatsAppTemplate['status'],
    category: row.category as WhatsAppTemplate['category'],
    language: row.language,
    purpose: row.purpose as WhatsAppTemplate['purpose'],
    runtimeParams: row.runtime_params ?? [],
    content: row.content ?? {},
    liveContent: row.live_content ?? null,
    paramMappings: (row.param_mappings ?? [])
      .filter((mapping) => typeof mapping.param_name === 'string' && mapping.param_name.trim())
      .map((mapping) => ({
        paramName: mapping.param_name!.trim(),
        leadField: typeof mapping.lead_field === 'string' ? mapping.lead_field.trim() : '',
        defaultValue: typeof mapping.default_value === 'string' ? mapping.default_value : '',
      })),
    rating: row.rating,
    lastSyncedAt: row.last_synced_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type WhatsAppTemplatesPage = {
  items: WhatsAppTemplate[];
  total: number;
  page: number;
  pageSize: number;
};

export type WhatsAppFlags = {
  templatesEnabled: boolean;
  sendsEnabled: boolean;
};

export const getWhatsAppFlags = cache(async (): Promise<WhatsAppFlags> => {
  const response = await requireApiFetch('/admin/comms/whatsapp/flags');
  if (!response.ok) {
    throw new ApiError('Failed to load WhatsApp settings.', response.status);
  }
  const row = (await response.json()) as { templates_enabled: boolean; sends_enabled: boolean };
  return {
    templatesEnabled: row.templates_enabled,
    sendsEnabled: row.sends_enabled,
  };
});

export async function listWhatsAppAccounts(): Promise<WhatsAppAccountsPayload> {
  const response = await requireApiFetch('/admin/comms/whatsapp/accounts');
  if (!response.ok) {
    throw new ApiError('Failed to load WhatsApp accounts.', response.status);
  }
  const row = (await response.json()) as {
    accounts: Parameters<typeof mapWhatsAppAccount>[0][];
    default_account_id: string;
    account_locked: boolean;
  };
  return {
    accounts: row.accounts.map(mapWhatsAppAccount),
    defaultAccountId: row.default_account_id ?? '',
    accountLocked: row.account_locked ?? false,
  };
}

/** Light list for pickers — no content / live_content. Full body via getWhatsAppTemplate or client fetch. */
export async function listWhatsAppTemplates(options?: {
  accountId?: string;
  status?: WhatsAppTemplate['status'];
  purpose?: WhatsAppTemplate['purpose'];
}): Promise<WhatsAppTemplate[]> {
  const pageSize = 100;
  const items: WhatsAppTemplate[] = [];
  let page = 1;
  let total = Infinity;
  while (items.length < total) {
    const query = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
      sort: 'name_asc',
    });
    if (options?.accountId) query.set('account_id', options.accountId);
    if (options?.status) query.set('status', options.status);
    if (options?.purpose) query.set('purpose', options.purpose);
    const result = await listWhatsAppTemplatesPaged(query);
    items.push(...result.items);
    total = result.total;
    if (result.items.length === 0) break;
    page += 1;
    if (page > 50) break;
  }
  return items;
}

export async function listWhatsAppTemplatesPaged(query: URLSearchParams): Promise<WhatsAppTemplatesPage> {
  const response = await requireApiFetch(`/admin/comms/whatsapp/templates?${query.toString()}`);
  if (!response.ok) {
    throw new ApiError('Failed to load WhatsApp templates.', response.status);
  }
  const payload = (await response.json()) as {
    items: Parameters<typeof mapWhatsAppTemplate>[0][];
    total: number;
    page: number;
    page_size: number;
  };
  return {
    items: (payload.items ?? []).map(mapWhatsAppTemplate),
    total: payload.total ?? 0,
    page: payload.page ?? 1,
    pageSize: payload.page_size ?? 25,
  };
}

export async function getWhatsAppTemplate(id: string): Promise<WhatsAppTemplate> {
  const response = await requireApiFetch(`/admin/comms/whatsapp/templates/${id}`);
  if (!response.ok) {
    throw new ApiError('Failed to load WhatsApp template.', response.status);
  }
  return mapWhatsAppTemplate((await response.json()) as Parameters<typeof mapWhatsAppTemplate>[0]);
}

export async function createWhatsAppTemplate(input: {
  name: string;
  category: WhatsAppTemplate['category'];
  language: string;
  purpose: WhatsAppTemplate['purpose'];
  runtimeParams: unknown;
  content: unknown;
  accountId?: string;
}): Promise<WhatsAppTemplate> {
  const response = await requireApiFetch('/admin/comms/whatsapp/templates', {
    method: 'POST',
    body: JSON.stringify({
      account_id: input.accountId,
      name: input.name,
      category: input.category,
      language: input.language,
      purpose: input.purpose,
      runtime_params: input.runtimeParams,
      content: input.content,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to create WhatsApp template.', response.status);
  }
  return mapWhatsAppTemplate((await response.json()) as Parameters<typeof mapWhatsAppTemplate>[0]);
}

export async function updateWhatsAppTemplate(
  id: string,
  input: {
    name: string;
    category: WhatsAppTemplate['category'];
    language: string;
    purpose: WhatsAppTemplate['purpose'];
    runtimeParams: unknown;
    content: unknown;
  }
): Promise<WhatsAppTemplate> {
  const response = await requireApiFetch(`/admin/comms/whatsapp/templates/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: input.name,
      category: input.category,
      language: input.language,
      purpose: input.purpose,
      runtime_params: input.runtimeParams,
      content: input.content,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update WhatsApp template.', response.status);
  }
  return mapWhatsAppTemplate((await response.json()) as Parameters<typeof mapWhatsAppTemplate>[0]);
}

export type WhatsAppTemplateParamMappingInput = {
  paramName: string;
  leadField: string;
  defaultValue?: string;
};

export async function updateWhatsAppTemplateParamMappings(
  id: string,
  mappings: WhatsAppTemplateParamMappingInput[]
): Promise<{ mappings: WhatsAppTemplateParamMappingInput[] }> {
  const response = await requireApiFetch(`/admin/comms/whatsapp/templates/${id}/param-mappings`, {
    method: 'PUT',
    body: JSON.stringify({
      mappings: mappings.map((mapping) => ({
        param_name: mapping.paramName,
        lead_field: mapping.leadField,
        default_value: mapping.defaultValue ?? '',
      })),
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update WhatsApp template mappings.', response.status);
  }
  const payload = (await response.json()) as {
    mappings?: { param_name?: string; lead_field?: string; default_value?: string }[];
  };
  return {
    mappings: (payload.mappings ?? []).map((mapping) => ({
      paramName: mapping.param_name ?? '',
      leadField: mapping.lead_field ?? '',
      defaultValue: mapping.default_value ?? '',
    })),
  };
}

async function postWhatsAppTemplateAction(
  id: string,
  action: 'submit' | 'activate' | 'deactivate'
): Promise<WhatsAppTemplate> {
  const response = await requireApiFetch(`/admin/comms/whatsapp/templates/${id}/${action}`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? `Failed to ${action} WhatsApp template.`, response.status);
  }
  return mapWhatsAppTemplate((await response.json()) as Parameters<typeof mapWhatsAppTemplate>[0]);
}

export function submitWhatsAppTemplate(id: string): Promise<WhatsAppTemplate> {
  return postWhatsAppTemplateAction(id, 'submit');
}

export function activateWhatsAppTemplate(id: string): Promise<WhatsAppTemplate> {
  return postWhatsAppTemplateAction(id, 'activate');
}

export function deactivateWhatsAppTemplate(id: string): Promise<WhatsAppTemplate> {
  return postWhatsAppTemplateAction(id, 'deactivate');
}

export type WhatsAppTemplateSyncAccountResult = {
  slug: string;
  synced: number;
  error?: string;
};

export async function syncWhatsAppTemplates(): Promise<{
  synced: number;
  accounts?: WhatsAppTemplateSyncAccountResult[];
}> {
  const response = await requireApiFetch('/admin/comms/whatsapp/templates/sync', {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to sync WhatsApp templates.', response.status);
  }
  const row = (await response.json()) as {
    synced: number;
    accounts?: { slug: string; synced: number; error?: string }[];
  };
  return {
    synced: row.synced,
    accounts: row.accounts?.map((account) => ({
      slug: account.slug,
      synced: account.synced,
      error: account.error,
    })),
  };
}

export async function sendWhatsAppTemplateTest(id: string, toPhone: string): Promise<void> {
  const response = await requireApiFetch(`/admin/comms/whatsapp/templates/${id}/send-test`, {
    method: 'POST',
    body: JSON.stringify({ to_phone: toPhone }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to send test WhatsApp.', response.status);
  }
}

export async function sendLeadWhatsApp(
  leadId: string,
  templateId: string,
  params?: Record<string, string>,
  accountId?: string
): Promise<void> {
  const response = await requireApiFetch(`/admin/comms/leads/${leadId}/whatsapp/send`, {
    method: 'POST',
    body: JSON.stringify({
      template_id: templateId,
      params: params ?? undefined,
      account_id: accountId,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to send WhatsApp.', response.status);
  }
}

export type WhatsAppTemplateParamsPreview = {
  params: Record<string, string>;
  missing: string[];
  previewText: string;
  starBalanceWarning?: string;
};

export async function previewWhatsAppTemplateParams(
  templateId: string,
  options?: { leadId?: string; params?: Record<string, string> }
): Promise<WhatsAppTemplateParamsPreview> {
  const response = await requireApiFetch(`/admin/comms/whatsapp/templates/${templateId}/preview-params`, {
    method: 'POST',
    body: JSON.stringify({
      lead_id: options?.leadId,
      params: options?.params,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to preview WhatsApp params.', response.status);
  }
  const row = (await response.json()) as {
    params: Record<string, string>;
    missing: string[];
    preview_text: string;
    star_balance_warning?: string;
  };
  return {
    params: row.params ?? {},
    missing: row.missing ?? [],
    previewText: row.preview_text ?? '',
    starBalanceWarning: row.star_balance_warning || undefined,
  };
}

export type LeadWhatsAppChat = {
  deepLink: string;
  unreadCount: number;
  contactId?: string;
  chatId?: string;
};

export async function getLeadWhatsAppChat(
  leadId: string,
  options?: { clearUnread?: boolean }
): Promise<LeadWhatsAppChat> {
  const qs = options?.clearUnread ? '?clear_unread=true' : '';
  const response = await requireApiFetch(`/admin/comms/leads/${leadId}/whatsapp/chat${qs}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load WhatsApp chat.', response.status);
  }
  const row = (await response.json()) as {
    deep_link: string;
    unread_count: number;
    contact_id?: string;
    chat_id?: string;
  };
  return {
    deepLink: row.deep_link,
    unreadCount: row.unread_count,
    contactId: row.contact_id,
    chatId: row.chat_id,
  };
}

export type WhatsAppSend = {
  id: string;
  templateId: string;
  templateName: string;
  leadId: string;
  recipientPhone: string;
  status: string;
  skipReason?: string;
  convoniteMessageId?: string;
  createdAt: string;
  sentAt?: string | null;
};

export async function listWhatsAppSends(options?: { limit?: number; offset?: number }): Promise<WhatsAppSend[]> {
  const params = new URLSearchParams();
  if (options?.limit != null) {
    params.set('limit', String(options.limit));
  }
  if (options?.offset != null) {
    params.set('offset', String(options.offset));
  }
  const query = params.toString();
  const response = await requireApiFetch(`/admin/comms/whatsapp/sends${query ? `?${query}` : ''}`);
  if (!response.ok) {
    throw new ApiError('Failed to load WhatsApp sends.', response.status);
  }
  const rows = (await response.json()) as Array<{
    id: string;
    template_id: string;
    template_name: string;
    lead_id: string;
    recipient_phone: string;
    status: string;
    skip_reason?: string;
    convonite_message_id?: string;
    created_at: string;
    sent_at?: string | null;
  }>;
  return rows.map((row) => ({
    id: row.id,
    templateId: row.template_id,
    templateName: row.template_name,
    leadId: row.lead_id,
    recipientPhone: row.recipient_phone,
    status: row.status,
    skipReason: row.skip_reason,
    convoniteMessageId: row.convonite_message_id,
    createdAt: row.created_at,
    sentAt: row.sent_at,
  }));
}

export type WhatsAppAnalyticsTotals = {
  queued: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  rejected: number;
  skipped: number;
};

export type WhatsAppTemplatePerformance = {
  templateId: string;
  templateName: string;
  category: string;
  sendCount: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  rejectedCount: number;
  skippedCount: number;
  queuedCount: number;
};

export type WhatsAppSendRow = {
  id: string;
  templateId?: string;
  templateName: string;
  leadId?: string;
  recipientPhone: string;
  status: string;
  skipReason?: string;
  createdAt: string;
  sentAt?: string | null;
};

export type WhatsAppCommsAnalytics = {
  totals: WhatsAppAnalyticsTotals;
  templates: WhatsAppTemplatePerformance[];
  recentSends: WhatsAppSendRow[];
  recentIssues: WhatsAppSendRow[];
  webhookUrl: string;
  webhookEnabled: boolean;
};

export type WhatsAppUnreadSummary = {
  count: number;
  channelId?: string;
  inboxUrl: string;
};

export async function getWhatsAppCommsAnalytics(): Promise<WhatsAppCommsAnalytics> {
  const response = await requireApiFetch('/admin/comms/whatsapp/analytics');
  if (!response.ok) {
    throw new ApiError('Failed to load WhatsApp analytics.', response.status);
  }
  const payload = (await response.json()) as {
    totals: {
      queued: number;
      sent: number;
      delivered: number;
      read: number;
      failed: number;
      rejected: number;
      skipped: number;
    };
    templates: Array<{
      template_id: string;
      template_name: string;
      category: string;
      send_count: number;
      sent_count: number;
      delivered_count: number;
      read_count: number;
      failed_count: number;
      rejected_count: number;
      skipped_count: number;
      queued_count: number;
    }>;
    recent_sends: Array<{
      id: string;
      template_id?: string;
      template_name: string;
      lead_id?: string;
      recipient_phone: string;
      status: string;
      skip_reason?: string;
      created_at: string;
      sent_at?: string | null;
    }>;
    recent_issues: Array<{
      id: string;
      template_id?: string;
      template_name: string;
      lead_id?: string;
      recipient_phone: string;
      status: string;
      skip_reason?: string;
      created_at: string;
      sent_at?: string | null;
    }>;
    webhook_url: string;
    webhook_enabled: boolean;
  };
  const mapRow = (row: (typeof payload.recent_sends)[number]): WhatsAppSendRow => ({
    id: row.id,
    templateId: row.template_id,
    templateName: row.template_name,
    leadId: row.lead_id,
    recipientPhone: row.recipient_phone,
    status: row.status,
    skipReason: row.skip_reason,
    createdAt: row.created_at,
    sentAt: row.sent_at,
  });
  return {
    totals: {
      queued: payload.totals.queued,
      sent: payload.totals.sent,
      delivered: payload.totals.delivered,
      read: payload.totals.read,
      failed: payload.totals.failed,
      rejected: payload.totals.rejected,
      skipped: payload.totals.skipped,
    },
    templates: payload.templates.map((row) => ({
      templateId: row.template_id,
      templateName: row.template_name,
      category: row.category,
      sendCount: row.send_count,
      sentCount: row.sent_count,
      deliveredCount: row.delivered_count,
      readCount: row.read_count,
      failedCount: row.failed_count,
      rejectedCount: row.rejected_count,
      skippedCount: row.skipped_count,
      queuedCount: row.queued_count,
    })),
    recentSends: payload.recent_sends.map(mapRow),
    recentIssues: payload.recent_issues.map(mapRow),
    webhookUrl: payload.webhook_url,
    webhookEnabled: payload.webhook_enabled,
  };
}

export async function getWhatsAppUnreadSummary(): Promise<WhatsAppUnreadSummary> {
  const response = await requireApiFetch('/admin/comms/whatsapp/unread');
  if (!response.ok) {
    throw new ApiError('Failed to load WhatsApp unread count.', response.status);
  }
  const row = (await response.json()) as { count: number; channel_id?: string; inbox_url: string };
  return {
    count: row.count ?? 0,
    channelId: row.channel_id,
    inboxUrl: row.inbox_url ?? 'https://on.convonite.com',
  };
}

export type BulkLeadWhatsAppPreview = {
  template_id: string;
  category: string;
  selected: number;
  will_send: number;
  already_sent: number;
  will_send_if_skip_duplicates: number;
  skipped: {
    no_consent: number;
    no_phone: number;
    invalid_phone: number;
    opted_out: number;
    notify_whatsapp_disabled: number;
    already_sent: number;
    template_not_active: number;
    whatsapp_not_configured: number;
    missing_param?: number;
  };
  star_balance_warning?: string;
};

export type BulkLeadWhatsAppSendJob = {
  id: string;
  template_id: string;
  template_name?: string;
  template_category?: string;
  sent_by_name?: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  selected: number;
  sent: number;
  skipped: number;
  failed: number;
  skip_breakdown: BulkLeadWhatsAppPreview['skipped'];
  error_message?: string | null;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
};

export type BulkLeadWhatsAppSendRow = {
  id: string;
  lead_id?: string;
  recipient_phone: string;
  status: 'queued' | 'sent' | 'failed' | 'skipped';
  skip_reason?: string;
  created_at: string;
  sent_at?: string | null;
};

export type BulkLeadWhatsAppSendList = {
  items: BulkLeadWhatsAppSendRow[];
  total: number;
};

export async function previewBulkLeadWhatsAppSend(
  templateId: string,
  leadIds: string[]
): Promise<BulkLeadWhatsAppPreview> {
  const response = await requireApiFetch('/admin/comms/leads/bulk-whatsapp/preview', {
    method: 'POST',
    body: JSON.stringify({ template_id: templateId, lead_ids: leadIds }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to preview bulk WhatsApp send.', response.status);
  }
  return (await response.json()) as BulkLeadWhatsAppPreview;
}

export async function startBulkLeadWhatsAppSend(
  templateId: string,
  leadIds: string[],
  options?: { skipAlreadySent?: boolean; paramOverrides?: Record<string, string> }
): Promise<BulkLeadWhatsAppSendJob> {
  const response = await requireApiFetch('/admin/comms/leads/bulk-whatsapp', {
    method: 'POST',
    body: JSON.stringify({
      template_id: templateId,
      lead_ids: leadIds,
      skip_already_sent: options?.skipAlreadySent ?? false,
      param_overrides: options?.paramOverrides ?? undefined,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to start bulk WhatsApp send.', response.status);
  }
  const payload = (await response.json()) as Partial<BulkLeadWhatsAppSendJob> & { job_id?: string };
  const jobId = readBulkWhatsAppJobId(payload);
  if (!jobId) {
    throw new ApiError('The send did not return a job id.', response.status);
  }
  if (payload.status) {
    return { ...(payload as BulkLeadWhatsAppSendJob), id: jobId };
  }
  return getBulkLeadWhatsAppSendJob(jobId);
}

export async function getBulkLeadWhatsAppSendJob(jobId: string): Promise<BulkLeadWhatsAppSendJob> {
  if (!readBulkWhatsAppJobId({ id: jobId })) {
    throw new ApiError('The send did not return a job id.', 400);
  }
  const response = await requireApiFetch(`/admin/comms/bulk-whatsapp/${encodeURIComponent(jobId)}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load bulk WhatsApp send job.', response.status);
  }
  return (await response.json()) as BulkLeadWhatsAppSendJob;
}

export async function listBulkLeadWhatsAppSendJobs(limit = 50): Promise<BulkLeadWhatsAppSendJob[]> {
  const response = await requireApiFetch(`/admin/comms/bulk-whatsapp?limit=${encodeURIComponent(String(limit))}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to list bulk WhatsApp send jobs.', response.status);
  }
  return (await response.json()) as BulkLeadWhatsAppSendJob[];
}

export async function listBulkLeadWhatsAppSendJobSends(
  jobId: string,
  options?: { limit?: number; offset?: number }
): Promise<BulkLeadWhatsAppSendList> {
  if (!readBulkWhatsAppJobId({ id: jobId })) {
    throw new ApiError('The send did not return a job id.', 400);
  }
  const params = new URLSearchParams();
  if (options?.limit != null) {
    params.set('limit', String(options.limit));
  }
  if (options?.offset != null) {
    params.set('offset', String(options.offset));
  }
  const query = params.toString();
  const response = await requireApiFetch(
    `/admin/comms/bulk-whatsapp/${encodeURIComponent(jobId)}/sends${query ? `?${query}` : ''}`
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to load bulk WhatsApp send recipients.', response.status);
  }
  return (await response.json()) as BulkLeadWhatsAppSendList;
}

export const getMarketingContactsSummary = cache(async (): Promise<MarketingContactsSummary> => {
  const response = await requireApiFetch('/admin/comms/contacts/summary');
  if (!response.ok) {
    throw new ApiError('Failed to load marketing contact summary.', response.status);
  }
  const payload = (await response.json()) as {
    used: number;
    active_subscribers: number;
    limit: number;
    percent_used: number;
    source: 'resend' | 'local';
  };
  return {
    used: payload.used,
    activeSubscribers: payload.active_subscribers,
    limit: payload.limit,
    percentUsed: payload.percent_used,
    source: payload.source,
  };
});

export type CommsAnalyticsTotals = {
  sent: number;
  delivered: number;
  bounced: number;
  suppressed: number;
  pending: number;
  stalePending: number;
  opened: number;
  clicked: number;
  failed: number;
  skipped: number;
};

export type CommsTemplatePerformance = {
  templateId?: string;
  templateName: string;
  classification: 'transactional' | 'marketing';
  sendCount: number;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  deliveredCount: number;
  clickedCount: number;
  openedCount: number;
  bouncedCount: number;
  suppressedCount: number;
  pendingCount: number;
  openRate?: number;
  clickRate?: number;
};

export type CommsSendIssue = {
  id: string;
  templateId?: string;
  templateName: string;
  classification: string;
  recipientEmail: string;
  status: string;
  skipReason?: string;
  subjectRendered: string;
  createdAt: string;
  sentAt?: string;
};

export type CommsSend = CommsSendIssue & {
  resendEmailId?: string;
};

export type CommsAutomationStats = {
  automationId: string;
  name: string;
  status: string;
  triggerType: string;
  activeCount: number;
  waitingCount: number;
  completedCount: number;
  failedCount: number;
  totalEnrollments: number;
};

export type CommsAnalytics = {
  totals: CommsAnalyticsTotals;
  templates: CommsTemplatePerformance[];
  automations: CommsAutomationStats[];
  recentSends: CommsSend[];
  recentIssues: CommsSendIssue[];
  webhookUrl: string;
  webhookEnabled: boolean;
};

export type CommsAnalyticsSummary = {
  totals: CommsAnalyticsTotals;
  activeAutomations: number;
  webhookUrl: string;
  webhookEnabled: boolean;
};

export type CommsPerformancePage<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type CommsCampaignPerformance = {
  id: string;
  templateId: string;
  templateName: string;
  templateClassification: 'transactional' | 'marketing';
  sentByName?: string;
  status: string;
  selected: number;
  sent: number;
  skipped: number;
  failed: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  suppressed: number;
  pending: number;
  openRate?: number;
  clickRate?: number;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
};

export type CommsPerformanceTotals = {
  totals: CommsAnalyticsTotals;
  webhookUrl: string;
  webhookEnabled: boolean;
};

export const getCommsAnalyticsSummary = cache(async (): Promise<CommsAnalyticsSummary> => {
  const response = await requireApiFetch('/admin/comms/analytics/summary');
  if (!response.ok) {
    throw new ApiError('Failed to load email analytics.', response.status);
  }
  const payload = (await response.json()) as {
    totals: {
      sent: number;
      delivered: number;
      bounced: number;
      suppressed: number;
      pending: number;
      stale_pending: number;
      opened: number;
      clicked: number;
      failed: number;
      skipped: number;
    };
    active_automations: number;
    webhook_url: string;
    webhook_enabled: boolean;
  };
  return {
    totals: {
      sent: payload.totals.sent,
      delivered: payload.totals.delivered,
      bounced: payload.totals.bounced,
      suppressed: payload.totals.suppressed,
      pending: payload.totals.pending,
      stalePending: payload.totals.stale_pending,
      opened: payload.totals.opened,
      clicked: payload.totals.clicked,
      failed: payload.totals.failed,
      skipped: payload.totals.skipped,
    },
    activeAutomations: payload.active_automations,
    webhookUrl: payload.webhook_url,
    webhookEnabled: payload.webhook_enabled,
  };
});

export const getCommsAnalytics = cache(async (): Promise<CommsAnalytics> => {
  const response = await requireApiFetch('/admin/comms/analytics');
  if (!response.ok) {
    throw new ApiError('Failed to load email analytics.', response.status);
  }
  const payload = (await response.json()) as {
    totals: {
      sent: number;
      delivered: number;
      bounced: number;
      suppressed: number;
      pending: number;
      stale_pending: number;
      opened: number;
      clicked: number;
      failed: number;
      skipped: number;
    };
    templates: Array<{
      template_id?: string;
      template_name: string;
      classification: 'transactional' | 'marketing';
      send_count: number;
      sent_count: number;
      failed_count: number;
      skipped_count: number;
      delivered_count: number;
      clicked_count: number;
      opened_count: number;
      bounced_count: number;
      suppressed_count: number;
      pending_count: number;
      open_rate?: number;
      click_rate?: number;
    }>;
    recent_issues: Array<{
      id: string;
      template_id?: string;
      template_name: string;
      classification: string;
      recipient_email: string;
      status: string;
      skip_reason?: string;
      subject_rendered: string;
      created_at: string;
      sent_at?: string;
    }>;
    automations: Array<{
      automation_id: string;
      name: string;
      status: string;
      trigger_type: string;
      active_count: number;
      waiting_count: number;
      completed_count: number;
      failed_count: number;
      total_enrollments: number;
    }>;
    recent_sends: Array<{
      id: string;
      template_id?: string;
      template_name: string;
      classification: string;
      recipient_email: string;
      status: string;
      skip_reason?: string;
      subject_rendered: string;
      resend_email_id?: string;
      created_at: string;
      sent_at?: string;
    }>;
    webhook_url: string;
    webhook_enabled: boolean;
  };

  const mapSendRow = (row: {
    id: string;
    template_id?: string;
    template_name: string;
    classification: string;
    recipient_email: string;
    status: string;
    skip_reason?: string;
    subject_rendered: string;
    resend_email_id?: string;
    created_at: string;
    sent_at?: string;
  }): CommsSend => ({
    id: row.id,
    templateId: row.template_id,
    templateName: row.template_name,
    classification: row.classification,
    recipientEmail: row.recipient_email,
    status: row.status,
    skipReason: row.skip_reason,
    subjectRendered: row.subject_rendered,
    resendEmailId: row.resend_email_id,
    createdAt: row.created_at,
    sentAt: row.sent_at,
  });

  return {
    totals: {
      sent: payload.totals.sent,
      delivered: payload.totals.delivered,
      bounced: payload.totals.bounced,
      suppressed: payload.totals.suppressed,
      pending: payload.totals.pending,
      stalePending: payload.totals.stale_pending,
      opened: payload.totals.opened,
      clicked: payload.totals.clicked,
      failed: payload.totals.failed,
      skipped: payload.totals.skipped,
    },
    templates: payload.templates.map((row) => ({
      templateId: row.template_id,
      templateName: row.template_name,
      classification: row.classification,
      sendCount: row.send_count,
      sentCount: row.sent_count,
      failedCount: row.failed_count,
      skippedCount: row.skipped_count,
      deliveredCount: row.delivered_count,
      clickedCount: row.clicked_count,
      openedCount: row.opened_count,
      bouncedCount: row.bounced_count,
      suppressedCount: row.suppressed_count,
      pendingCount: row.pending_count,
      openRate: row.open_rate,
      clickRate: row.click_rate,
    })),
    automations: (payload.automations ?? []).map((row) => ({
      automationId: row.automation_id,
      name: row.name,
      status: row.status,
      triggerType: row.trigger_type,
      activeCount: row.active_count,
      waitingCount: row.waiting_count,
      completedCount: row.completed_count,
      failedCount: row.failed_count,
      totalEnrollments: row.total_enrollments,
    })),
    recentSends: (payload.recent_sends ?? []).map(mapSendRow),
    recentIssues: (payload.recent_issues ?? []).map((row) => mapSendRow(row)),
    webhookUrl: payload.webhook_url,
    webhookEnabled: payload.webhook_enabled,
  };
});

function mapCommsTotals(payload: {
  sent: number;
  delivered: number;
  bounced: number;
  suppressed: number;
  pending: number;
  stale_pending: number;
  opened: number;
  clicked: number;
  failed: number;
  skipped: number;
}): CommsAnalyticsTotals {
  return {
    sent: payload.sent,
    delivered: payload.delivered,
    bounced: payload.bounced,
    suppressed: payload.suppressed,
    pending: payload.pending,
    stalePending: payload.stale_pending,
    opened: payload.opened,
    clicked: payload.clicked,
    failed: payload.failed,
    skipped: payload.skipped,
  };
}

function mapCommsTemplatePerformance(row: {
  template_id?: string;
  template_name: string;
  classification: 'transactional' | 'marketing';
  send_count: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  delivered_count: number;
  clicked_count: number;
  opened_count: number;
  bounced_count: number;
  suppressed_count: number;
  pending_count: number;
  open_rate?: number;
  click_rate?: number;
}): CommsTemplatePerformance {
  return {
    templateId: row.template_id,
    templateName: row.template_name,
    classification: row.classification,
    sendCount: row.send_count,
    sentCount: row.sent_count,
    failedCount: row.failed_count,
    skippedCount: row.skipped_count,
    deliveredCount: row.delivered_count,
    clickedCount: row.clicked_count,
    openedCount: row.opened_count,
    bouncedCount: row.bounced_count,
    suppressedCount: row.suppressed_count,
    pendingCount: row.pending_count,
    openRate: row.open_rate,
    clickRate: row.click_rate,
  };
}

function mapCommsSendRow(row: {
  id: string;
  template_id?: string;
  template_name: string;
  classification: string;
  recipient_email: string;
  status: string;
  skip_reason?: string;
  subject_rendered: string;
  resend_email_id?: string;
  created_at: string;
  sent_at?: string;
}): CommsSend {
  return {
    id: row.id,
    templateId: row.template_id,
    templateName: row.template_name,
    classification: row.classification,
    recipientEmail: row.recipient_email,
    status: row.status,
    skipReason: row.skip_reason,
    subjectRendered: row.subject_rendered,
    resendEmailId: row.resend_email_id,
    createdAt: row.created_at,
    sentAt: row.sent_at,
  };
}

export async function getCommsPerformanceTotals(query: URLSearchParams): Promise<CommsPerformanceTotals> {
  const response = await requireApiFetch(`/admin/comms/analytics/totals?${query.toString()}`);
  if (!response.ok) {
    throw new ApiError('Failed to load email analytics.', response.status);
  }
  const payload = (await response.json()) as {
    totals: Parameters<typeof mapCommsTotals>[0];
    webhook_url: string;
    webhook_enabled: boolean;
  };
  return {
    totals: mapCommsTotals(payload.totals),
    webhookUrl: payload.webhook_url,
    webhookEnabled: payload.webhook_enabled,
  };
}

export async function listCommsCampaignPerformance(
  query: URLSearchParams
): Promise<CommsPerformancePage<CommsCampaignPerformance>> {
  const response = await requireApiFetch(`/admin/comms/analytics/campaigns?${query.toString()}`);
  if (!response.ok) {
    throw new ApiError('Failed to load campaign performance.', response.status);
  }
  const payload = (await response.json()) as {
    items: Array<{
      id: string;
      template_id: string;
      template_name: string;
      template_classification: 'transactional' | 'marketing';
      sent_by_name?: string;
      status: string;
      selected: number;
      sent: number;
      skipped: number;
      failed: number;
      delivered: number;
      opened: number;
      clicked: number;
      bounced: number;
      suppressed: number;
      pending: number;
      open_rate?: number;
      click_rate?: number;
      created_at: string;
      started_at?: string;
      completed_at?: string;
    }>;
    total: number;
    page: number;
    page_size: number;
  };
  return {
    items: (payload.items ?? []).map((row) => ({
      id: row.id,
      templateId: row.template_id,
      templateName: row.template_name,
      templateClassification: row.template_classification,
      sentByName: row.sent_by_name,
      status: row.status,
      selected: row.selected,
      sent: row.sent,
      skipped: row.skipped,
      failed: row.failed,
      delivered: row.delivered,
      opened: row.opened,
      clicked: row.clicked,
      bounced: row.bounced,
      suppressed: row.suppressed,
      pending: row.pending,
      openRate: row.open_rate,
      clickRate: row.click_rate,
      createdAt: row.created_at,
      startedAt: row.started_at,
      completedAt: row.completed_at,
    })),
    total: payload.total ?? 0,
    page: payload.page ?? 1,
    pageSize: payload.page_size ?? 25,
  };
}

export async function listCommsTemplatePerformance(
  query: URLSearchParams
): Promise<CommsPerformancePage<CommsTemplatePerformance>> {
  const response = await requireApiFetch(`/admin/comms/analytics/templates?${query.toString()}`);
  if (!response.ok) {
    throw new ApiError('Failed to load template performance.', response.status);
  }
  const payload = (await response.json()) as {
    items: Parameters<typeof mapCommsTemplatePerformance>[0][];
    total: number;
    page: number;
    page_size: number;
  };
  return {
    items: (payload.items ?? []).map(mapCommsTemplatePerformance),
    total: payload.total ?? 0,
    page: payload.page ?? 1,
    pageSize: payload.page_size ?? 25,
  };
}

export async function listCommsPerformanceSends(query: URLSearchParams): Promise<CommsPerformancePage<CommsSend>> {
  const response = await requireApiFetch(`/admin/comms/sends?${query.toString()}`);
  if (!response.ok) {
    throw new ApiError('Failed to load email sends.', response.status);
  }
  const payload = (await response.json()) as {
    items: Parameters<typeof mapCommsSendRow>[0][];
    total: number;
    page: number;
    page_size: number;
  };
  return {
    items: (payload.items ?? []).map(mapCommsSendRow),
    total: payload.total ?? 0,
    page: payload.page ?? 1,
    pageSize: payload.page_size ?? 25,
  };
}

export async function listCommsPerformanceIssues(
  query: URLSearchParams
): Promise<CommsPerformancePage<CommsSendIssue>> {
  const response = await requireApiFetch(`/admin/comms/analytics/issues?${query.toString()}`);
  if (!response.ok) {
    throw new ApiError('Failed to load email send issues.', response.status);
  }
  const payload = (await response.json()) as {
    items: Parameters<typeof mapCommsSendRow>[0][];
    total: number;
    page: number;
    page_size: number;
  };
  return {
    items: (payload.items ?? []).map(mapCommsSendRow),
    total: payload.total ?? 0,
    page: payload.page ?? 1,
    pageSize: payload.page_size ?? 25,
  };
}

export async function listCommsAutomationPerformance(
  query: URLSearchParams
): Promise<CommsPerformancePage<CommsAutomationStats>> {
  const response = await requireApiFetch(`/admin/comms/analytics/automations?${query.toString()}`);
  if (!response.ok) {
    throw new ApiError('Failed to load automation performance.', response.status);
  }
  const payload = (await response.json()) as {
    items: Array<{
      automation_id: string;
      name: string;
      status: string;
      trigger_type: string;
      active_count: number;
      waiting_count: number;
      completed_count: number;
      failed_count: number;
      total_enrollments: number;
    }>;
    total: number;
    page: number;
    page_size: number;
  };
  return {
    items: (payload.items ?? []).map((row) => ({
      automationId: row.automation_id,
      name: row.name,
      status: row.status,
      triggerType: row.trigger_type,
      activeCount: row.active_count,
      waitingCount: row.waiting_count,
      completedCount: row.completed_count,
      failedCount: row.failed_count,
      totalEnrollments: row.total_enrollments,
    })),
    total: payload.total ?? 0,
    page: payload.page ?? 1,
    pageSize: payload.page_size ?? 25,
  };
}

export type Automation = import('@/lib/automation-types').Automation;

export async function listAutomationEnrollments(
  automationId: string
): Promise<import('@/lib/automation-types').AutomationEnrollment[]> {
  const response = await requireApiFetch(`/admin/comms/automations/${automationId}/enrollments`);
  if (!response.ok) {
    throw new ApiError('Failed to load enrollments.', response.status);
  }
  const rows = (await response.json()) as Array<{
    id: string;
    automation_id: string;
    lead_id: string;
    lead_name: string;
    lead_email: string;
    lifecycle_stage: string;
    status: string;
    current_node_id: string;
    next_run_at?: string;
    enrolled_at: string;
    completed_at?: string;
    failure_reason?: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    automationId: row.automation_id,
    leadId: row.lead_id,
    leadName: row.lead_name,
    leadEmail: row.lead_email,
    lifecycleStage: row.lifecycle_stage,
    status: row.status,
    currentNodeId: row.current_node_id,
    nextRunAt: row.next_run_at,
    enrolledAt: row.enrolled_at,
    completedAt: row.completed_at,
    failureReason: row.failure_reason,
  }));
}

function mapAutomation(row: {
  id: string;
  name: string;
  description: string;
  channel?: string;
  trigger_type: string;
  trigger_config: unknown;
  graph_json: unknown;
  status: string;
  graph_version: number;
  created_at: string;
  updated_at: string;
}): Automation {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    channel: (row.channel === 'whatsapp' ? 'whatsapp' : 'email') as Automation['channel'],
    triggerType: row.trigger_type as Automation['triggerType'],
    triggerConfig:
      row.trigger_config && typeof row.trigger_config === 'object' && !Array.isArray(row.trigger_config)
        ? (row.trigger_config as Record<string, unknown>)
        : {},
    graphJson:
      row.graph_json && typeof row.graph_json === 'object' && !Array.isArray(row.graph_json)
        ? (row.graph_json as Automation['graphJson'])
        : { nodes: [], edges: [] },
    status: row.status as Automation['status'],
    graphVersion: row.graph_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listAutomations(
  channelOrOptions?: Automation['channel'] | { channel?: Automation['channel']; status?: Automation['status'] }
): Promise<Automation[]> {
  const options = typeof channelOrOptions === 'string' ? { channel: channelOrOptions } : (channelOrOptions ?? {});
  const params = new URLSearchParams();
  if (options.channel) params.set('channel', options.channel);
  if (options.status) params.set('status', options.status);
  const query = params.size > 0 ? `?${params.toString()}` : '';
  const response = await requireApiFetch(`/admin/comms/automations${query}`);
  if (!response.ok) {
    throw new ApiError('Failed to load automations.', response.status);
  }
  const rows = (await response.json()) as Parameters<typeof mapAutomation>[0][];
  return rows.map(mapAutomation);
}

export async function getAutomation(id: string): Promise<Automation> {
  const response = await requireApiFetch(`/admin/comms/automations/${id}`);
  if (!response.ok) {
    throw new ApiError('Failed to load automation.', response.status);
  }
  return mapAutomation((await response.json()) as Parameters<typeof mapAutomation>[0]);
}

export async function createAutomation(input: {
  name: string;
  description: string;
  channel?: Automation['channel'];
  triggerType: Automation['triggerType'];
  triggerConfig: Record<string, unknown>;
  graphJson: Automation['graphJson'];
  status: Automation['status'];
}): Promise<Automation> {
  const response = await requireApiFetch('/admin/comms/automations', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      description: input.description,
      channel: input.channel ?? 'email',
      trigger_type: input.triggerType,
      trigger_config: input.triggerConfig,
      graph_json: input.graphJson,
      status: input.status,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to create automation.', response.status);
  }
  return mapAutomation((await response.json()) as Parameters<typeof mapAutomation>[0]);
}

export async function updateAutomation(
  id: string,
  input: {
    name: string;
    description: string;
    channel?: Automation['channel'];
    triggerType: Automation['triggerType'];
    triggerConfig: Record<string, unknown>;
    graphJson: Automation['graphJson'];
    status: Automation['status'];
  }
): Promise<Automation> {
  const response = await requireApiFetch(`/admin/comms/automations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: input.name,
      description: input.description,
      channel: input.channel ?? 'email',
      trigger_type: input.triggerType,
      trigger_config: input.triggerConfig,
      graph_json: input.graphJson,
      status: input.status,
    }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to update automation.', response.status);
  }
  return mapAutomation((await response.json()) as Parameters<typeof mapAutomation>[0]);
}

export async function activateAutomation(id: string): Promise<Automation> {
  const response = await requireApiFetch(`/admin/comms/automations/${id}/activate`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to activate automation.', response.status);
  }
  return mapAutomation((await response.json()) as Parameters<typeof mapAutomation>[0]);
}

export type AutomationValidationIssue = {
  node_id: string;
  message: string;
};

export type AutomationValidationResult = {
  valid: boolean;
  errors: AutomationValidationIssue[];
};

export async function validateAutomation(id: string): Promise<AutomationValidationResult> {
  const response = await requireApiFetch(`/admin/comms/automations/${id}/validate`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to validate automation.', response.status);
  }
  return normalizeValidationResult(await response.json());
}

function normalizeValidationResult(raw: unknown): AutomationValidationResult {
  const payload = (raw ?? {}) as Record<string, unknown>;
  const errors = Array.isArray(payload.errors) ? payload.errors : [];
  return {
    valid: Boolean(payload.valid),
    errors: errors.map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      return {
        node_id: String(row.node_id ?? row.nodeId ?? ''),
        message: String(row.message ?? 'This step needs attention.'),
      };
    }),
  };
}

/** @deprecated Use activateAutomation */
export async function publishAutomation(id: string): Promise<Automation> {
  return activateAutomation(id);
}

export async function deactivateAutomation(id: string): Promise<Automation> {
  const response = await requireApiFetch(`/admin/comms/automations/${id}/deactivate`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to deactivate automation.', response.status);
  }
  return mapAutomation((await response.json()) as Parameters<typeof mapAutomation>[0]);
}

export async function archiveAutomation(id: string): Promise<Automation> {
  const response = await requireApiFetch(`/admin/comms/automations/${id}/archive`, {
    method: 'POST',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to archive automation.', response.status);
  }
  return mapAutomation((await response.json()) as Parameters<typeof mapAutomation>[0]);
}

export async function deleteAutomation(id: string): Promise<void> {
  const response = await requireApiFetch(`/admin/comms/automations/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(payload?.error ?? 'Failed to delete automation.', response.status);
  }
}

export async function getAutomationEnrollmentLog(
  enrollmentId: string
): Promise<import('@/lib/automation-types').AutomationRunLogEntry[]> {
  const response = await requireApiFetch(`/admin/comms/automation-enrollments/${enrollmentId}/log`);
  if (!response.ok) {
    throw new ApiError('Failed to load enrollment run log.', response.status);
  }
  const rows = (await response.json()) as Array<{
    id: number;
    node_id: string;
    node_type: string;
    outcome: string;
    details: Record<string, unknown> | null;
    created_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    nodeId: row.node_id,
    nodeType: row.node_type,
    outcome: row.outcome,
    details: row.details ?? {},
    createdAt: row.created_at,
  }));
}

export type ResourceCategory = 'plans' | 'webinars' | 'worksheets' | 'exercise' | 'guides' | 'recipes' | 'faqs';
export type ResourceKind = 'pdf' | 'youtube';

export type ResourceCitation = {
  text: string;
  url?: string | null;
};

export type RelatedAdminResource = {
  id: string;
  slug: string;
  title: string;
  category: ResourceCategory;
  kind: string;
  thumbnailUrl: string | null;
};

export type AdminResourceLiveCohort = {
  id: string;
  name: string;
};

export type AdminResource = {
  id: string;
  slug: string;
  category: ResourceCategory;
  kind: ResourceKind | string;
  title: string;
  tag: string;
  meta: string;
  summary: string;
  thumbnailLabel: string;
  thumbnailUrl: string | null;
  speaker: string | null;
  duration: string | null;
  youtubeVideoId: string | null;
  pdfStoragePath: string | null;
  citations: ResourceCitation[];
  relatedResources: RelatedAdminResource[];
  deepLink: string;
  deepLinkId: string;
  published: boolean;
  isFeatured?: boolean;
  sortOrder?: number;
  liveCohorts: AdminResourceLiveCohort[];
  createdAt: string;
  updatedAt: string;
};

export type CohortResourceCategory = {
  id: ResourceCategory;
  label: string;
  visible: boolean;
};

export type CreateAdminResourceInput = {
  slug?: string | null;
  category: ResourceCategory;
  kind: ResourceKind;
  title: string;
  tag: string;
  summary?: string | null;
  thumbnail_url?: string | null;
  speaker?: string | null;
  duration?: string | null;
  youtube_url?: string | null;
  youtube_video_id?: string | null;
  pdf_storage_path?: string | null;
  citations?: ResourceCitation[];
  related_resource_ids?: string[];
  published?: boolean;
};

export type PatchAdminResourceInput = Partial<CreateAdminResourceInput>;

export type ResourceUploadPurpose = 'pdf' | 'thumbnail';

export type ResourceUploadUrl = {
  path: string;
  uploadUrl: string;
  token: string;
  purpose: ResourceUploadPurpose;
  publicUrl?: string;
};

export type CohortResourceAssignmentInput = {
  resource_id: string;
  sort_order: number;
  is_featured: boolean;
};

type ApiResourceResponse = {
  id: string;
  slug?: string;
  category: string;
  kind: string;
  title: string;
  tag: string;
  meta?: string;
  summary?: string;
  thumbnail_label?: string;
  thumbnail_url?: string | null;
  speaker?: string | null;
  duration?: string | null;
  youtube_video_id?: string | null;
  pdf_storage_path?: string | null;
  citations?: Array<{ text?: string; url?: string | null }> | null;
  related_resources?: Array<{
    id?: string;
    slug?: string;
    title?: string;
    category?: string;
    kind?: string;
    thumbnail_url?: string | null;
  }> | null;
  deep_link?: string | null;
  deep_link_id?: string | null;
  published?: boolean | null;
  is_featured?: boolean | null;
  sort_order?: number | null;
  live_cohorts?: Array<{ id?: string; name?: string }> | null;
  created_at?: string | null;
  updated_at?: string | null;
};

function mapAdminResource(row: ApiResourceResponse): AdminResource {
  return {
    id: row.id,
    slug: row.slug ?? '',
    category: row.category as ResourceCategory,
    kind: row.kind,
    title: row.title,
    tag: row.tag,
    meta: row.meta ?? '',
    summary: row.summary ?? '',
    thumbnailLabel: row.thumbnail_label ?? '',
    thumbnailUrl: row.thumbnail_url ?? null,
    speaker: row.speaker ?? null,
    duration: row.duration ?? null,
    youtubeVideoId: row.youtube_video_id ?? null,
    pdfStoragePath: row.pdf_storage_path ?? null,
    citations: (row.citations ?? [])
      .map((c) => ({
        text: (c.text ?? '').trim(),
        url: c.url?.trim() || null,
      }))
      .filter((c) => c.text.length > 0),
    relatedResources: (row.related_resources ?? [])
      .filter((r) => Boolean(r.id))
      .map((r) => ({
        id: r.id!,
        slug: r.slug ?? '',
        title: r.title ?? '',
        category: (r.category ?? 'guides') as ResourceCategory,
        kind: r.kind ?? '',
        thumbnailUrl: r.thumbnail_url ?? null,
      })),
    deepLink: row.deep_link ?? '',
    deepLinkId: row.deep_link_id ?? '',
    published: row.published ?? true,
    isFeatured: row.is_featured ?? undefined,
    sortOrder: row.sort_order ?? undefined,
    liveCohorts: (row.live_cohorts ?? [])
      .filter((cohort) => Boolean(cohort.id))
      .map((cohort) => ({
        id: cohort.id!,
        name: cohort.name ?? '',
      })),
    createdAt: row.created_at ?? '',
    updatedAt: row.updated_at ?? '',
  };
}

export async function listAdminResources(category?: ResourceCategory): Promise<AdminResource[]> {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  const response = await requireApiFetch(`/admin/resources${query}`);
  if (!response.ok) {
    await parseApiError(response, 'Failed to load resources.');
  }
  const payload = (await response.json()) as { resources: ApiResourceResponse[] };
  return (payload.resources ?? []).map(mapAdminResource);
}

export async function listAdminResourceCohortOptions(): Promise<
  {
    id: string;
    name: string;
    cohorts: { id: string; name: string; startsOn: string; status: string; isLive: boolean }[];
  }[]
> {
  const response = await requireApiFetch('/admin/resources/cohort-options');
  if (!response.ok) {
    await parseApiError(response, 'Failed to load cohort options.');
  }
  const payload = (await response.json()) as {
    items?: {
      id: string;
      name: string;
      cohorts?: { id: string; name: string; starts_on?: string; status?: string; is_live?: boolean }[];
    }[];
  };
  return (payload.items ?? []).map((program) => ({
    id: program.id,
    name: program.name,
    cohorts: (program.cohorts ?? []).map((cohort) => ({
      id: cohort.id,
      name: cohort.name,
      startsOn: cohort.starts_on ?? '',
      status: cohort.status ?? '',
      isLive: Boolean(cohort.is_live),
    })),
  }));
}

export async function createAdminResource(input: CreateAdminResourceInput): Promise<AdminResource> {
  const response = await requireApiFetch('/admin/resources', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to create resource.');
  }
  return mapAdminResource((await response.json()) as ApiResourceResponse);
}

export async function patchAdminResource(id: string, input: PatchAdminResourceInput): Promise<AdminResource> {
  const response = await requireApiFetch(`/admin/resources/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to update resource.');
  }
  return mapAdminResource((await response.json()) as ApiResourceResponse);
}

export async function deleteAdminResource(id: string): Promise<void> {
  const response = await requireApiFetch(`/admin/resources/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to delete resource.');
  }
}

export async function createResourceUploadUrl(
  filename: string,
  purpose: ResourceUploadPurpose = 'pdf'
): Promise<ResourceUploadUrl> {
  const response = await requireApiFetch('/admin/resources/upload-url', {
    method: 'POST',
    body: JSON.stringify({ filename, purpose }),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to create upload URL.');
  }
  const payload = (await response.json()) as {
    path: string;
    upload_url: string;
    token: string;
    purpose?: ResourceUploadPurpose;
    public_url?: string;
  };
  return {
    path: payload.path,
    uploadUrl: payload.upload_url,
    token: payload.token,
    purpose: payload.purpose ?? purpose,
    publicUrl: payload.public_url,
  };
}

export async function getCohortResources(cohortId: string): Promise<{
  cohortId: string;
  featured: AdminResource | null;
  resources: AdminResource[];
}> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/resources`);
  if (!response.ok) {
    await parseApiError(response, 'Failed to load cohort resources.');
  }
  const payload = (await response.json()) as {
    cohort_id: string;
    featured: ApiResourceResponse | null;
    resources: ApiResourceResponse[];
  };
  return {
    cohortId: payload.cohort_id,
    featured: payload.featured ? mapAdminResource(payload.featured) : null,
    resources: (payload.resources ?? []).map(mapAdminResource),
  };
}

export async function putCohortResources(
  cohortId: string,
  assignments: CohortResourceAssignmentInput[]
): Promise<{
  cohortId: string;
  featured: AdminResource | null;
  resources: AdminResource[];
}> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/resources`, {
    method: 'PUT',
    body: JSON.stringify(assignments),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to save cohort resources.');
  }
  const payload = (await response.json()) as {
    cohort_id: string;
    featured: ApiResourceResponse | null;
    resources: ApiResourceResponse[];
  };
  return {
    cohortId: payload.cohort_id,
    featured: payload.featured ? mapAdminResource(payload.featured) : null,
    resources: (payload.resources ?? []).map(mapAdminResource),
  };
}

export async function assignAdminResourceCohorts(
  resourceId: string,
  cohortIds: string[]
): Promise<{ resourceId: string; cohortCount: number }> {
  const response = await requireApiFetch(`/admin/resources/${encodeURIComponent(resourceId)}/cohort-assignments`, {
    method: 'POST',
    body: JSON.stringify({ cohort_ids: cohortIds }),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to assign resource to cohorts.');
  }
  const payload = (await response.json()) as { resource_id?: string; cohort_count?: number };
  return {
    resourceId: payload.resource_id ?? resourceId,
    cohortCount: payload.cohort_count ?? cohortIds.length,
  };
}

export async function getCohortResourceCategories(cohortId: string): Promise<{
  cohortId: string;
  categories: CohortResourceCategory[];
}> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/resource-categories`);
  if (!response.ok) {
    await parseApiError(response, 'Failed to load cohort resource categories.');
  }
  const payload = (await response.json()) as {
    cohort_id: string;
    categories: { id: string; label: string; visible?: boolean }[];
  };
  return {
    cohortId: payload.cohort_id,
    categories: (payload.categories ?? []).map((row) => ({
      id: row.id as ResourceCategory,
      label: row.label,
      visible: row.visible ?? true,
    })),
  };
}

export type CohortResourceCategoryInput = {
  category: ResourceCategory;
  visible: boolean;
};

export async function putCohortResourceCategories(
  cohortId: string,
  categories: CohortResourceCategoryInput[]
): Promise<{
  cohortId: string;
  categories: CohortResourceCategory[];
}> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/resource-categories`, {
    method: 'PUT',
    body: JSON.stringify(categories),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to save cohort resource categories.');
  }
  const payload = (await response.json()) as {
    cohort_id: string;
    categories: { id: string; label: string; visible?: boolean }[];
  };
  return {
    cohortId: payload.cohort_id,
    categories: (payload.categories ?? []).map((row) => ({
      id: row.id as ResourceCategory,
      label: row.label,
      visible: row.visible ?? true,
    })),
  };
}

export type PushSlot = 'am_9' | 'pm_3' | 'pm_8' | 'pm_9' | 'noon' | 'pm_6';
export type PushTemplateStatus = 'draft' | 'active' | 'archived';

export type PushTemplate = {
  id: string;
  name: string;
  status: PushTemplateStatus;
  maxWeek: number;
  totalSlots: number;
  readySlots: number;
  createdAt: string;
  updatedAt: string;
};

export type PushTemplateEntry = {
  weekIndex: number;
  dayIndex: number;
  slot: PushSlot;
  title: string;
  body: string;
};

export type PushTemplateDetail = PushTemplate & {
  entries: PushTemplateEntry[];
};

export type CohortPushAssignment = {
  cohortId: string;
  cohortName: string;
  startsOn: string;
  status: string;
  programId: string;
  programName: string;
  isLive: boolean;
  templateId: string | null;
  templateName: string | null;
  templateStatus: PushTemplateStatus | null;
};

function mapPushTemplate(row: {
  id: string;
  name: string;
  status: PushTemplateStatus;
  max_week: number;
  total_slots?: number;
  ready_slots?: number;
  created_at: string;
  updated_at: string;
}): PushTemplate {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    maxWeek: row.max_week,
    totalSlots: row.total_slots ?? 0,
    readySlots: row.ready_slots ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPushTemplateDetail(row: {
  id: string;
  name: string;
  status: PushTemplateStatus;
  max_week: number;
  total_slots?: number;
  ready_slots?: number;
  created_at: string;
  updated_at: string;
  entries: { week_index: number; day_index: number; slot: PushSlot; title: string; body: string }[];
}): PushTemplateDetail {
  return {
    ...mapPushTemplate(row),
    entries: (row.entries ?? []).map((e) => ({
      weekIndex: e.week_index,
      dayIndex: e.day_index,
      slot: e.slot,
      title: e.title,
      body: e.body,
    })),
  };
}

export async function listPushTemplates(): Promise<PushTemplate[]> {
  const response = await requireApiFetch('/admin/push-templates');
  if (!response.ok) {
    await parseApiError(response, 'Failed to list push templates.');
  }
  const rows = (await response.json()) as Parameters<typeof mapPushTemplate>[0][];
  return rows.map(mapPushTemplate);
}

export async function getPushTemplate(id: string): Promise<PushTemplateDetail> {
  const response = await requireApiFetch(`/admin/push-templates/${encodeURIComponent(id)}`);
  if (!response.ok) {
    await parseApiError(response, 'Failed to load push template.');
  }
  return mapPushTemplateDetail(await response.json());
}

export async function createPushTemplate(name: string): Promise<PushTemplateDetail> {
  const response = await requireApiFetch('/admin/push-templates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to create push template.');
  }
  return mapPushTemplateDetail(await response.json());
}

export async function patchPushTemplate(
  id: string,
  input: { name?: string; status?: PushTemplateStatus }
): Promise<PushTemplateDetail> {
  const response = await requireApiFetch(`/admin/push-templates/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to update push template.');
  }
  return mapPushTemplateDetail(await response.json());
}

export async function deletePushTemplate(id: string): Promise<void> {
  const response = await requireApiFetch(`/admin/push-templates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to delete push template.');
  }
}

export async function putPushTemplateEntries(id: string, entries: PushTemplateEntry[]): Promise<PushTemplateDetail> {
  const response = await requireApiFetch(`/admin/push-templates/${encodeURIComponent(id)}/entries`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      entries: entries.map((e) => ({
        week_index: e.weekIndex,
        day_index: e.dayIndex,
        slot: e.slot,
        title: e.title,
        body: e.body,
      })),
    }),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to save push template entries.');
  }
  return mapPushTemplateDetail(await response.json());
}

export async function addPushTemplateWeek(id: string): Promise<PushTemplateDetail> {
  const response = await requireApiFetch(`/admin/push-templates/${encodeURIComponent(id)}/weeks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to add week.');
  }
  return mapPushTemplateDetail(await response.json());
}

export async function removePushTemplateLastWeek(id: string): Promise<PushTemplateDetail> {
  const response = await requireApiFetch(`/admin/push-templates/${encodeURIComponent(id)}/remove-last-week`, {
    method: 'POST',
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to remove week.');
  }
  return mapPushTemplateDetail(await response.json());
}

export async function listCohortPushAssignments(): Promise<CohortPushAssignment[]> {
  const response = await requireApiFetch('/admin/push-template-assignments');
  if (!response.ok) {
    await parseApiError(response, 'Failed to list cohort push assignments.');
  }
  const rows = (await response.json()) as {
    cohort_id: string;
    cohort_name: string;
    starts_on: string;
    status: string;
    program_id: string;
    program_name: string;
    is_live?: boolean;
    template_id: string | null;
    template_name: string | null;
    template_status: PushTemplateStatus | null;
  }[];
  return rows.map((row) => ({
    cohortId: row.cohort_id,
    cohortName: row.cohort_name,
    startsOn: row.starts_on,
    status: row.status,
    programId: row.program_id,
    programName: row.program_name,
    isLive: Boolean(row.is_live),
    templateId: row.template_id,
    templateName: row.template_name,
    templateStatus: row.template_status,
  }));
}

export async function patchCohortPushTemplate(cohortId: string, templateId: string | null): Promise<void> {
  const response = await requireApiFetch(`/admin/cohorts/${encodeURIComponent(cohortId)}/push-template`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ template_id: templateId }),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to update cohort push template.');
  }
}

export type CheckInServingsSnapshot = {
  protein: number;
  fiber: number;
  starch: number;
  dairy: number;
  fun: number;
};

export type CheckInWeekOption = {
  offset: number;
  weekStartDate: string;
  weekNumber: number;
  label: string;
};

export type CheckInDayOption = {
  date: string;
  status: string;
  selectable: boolean;
};

export type CheckInSchedule = {
  timezoneId?: string;
  currentProgramDay: string;
  programStartMonday?: string;
  startsOn?: string;
  maxOffset: number;
  weekOffset: number;
  awaitingStart: boolean;
  pointAComplete: boolean;
  weeks: CheckInWeekOption[];
  days: CheckInDayOption[];
  recommendedServings?: CheckInServingsSnapshot;
};

export type CheckInDay = {
  exists: boolean;
  localDate: string;
  steps?: number;
  sleepHours?: number;
  exercised?: boolean;
  exerciseOutcome?: 'yes' | 'missed' | 'rest';
  exerciseType?: string;
  exerciseIntensity?: string;
  nutritionAnswers?: Record<string, string>;
  nutritionScore?: number;
  stars?: number;
  servingsSnapshot: CheckInServingsSnapshot;
  updatedAt?: string;
  updatedBy?: string;
};

export type PutCheckInInput = {
  localDate: string;
  steps: number;
  sleepHours: number;
  exercised: boolean;
  exerciseOutcome?: 'yes' | 'missed' | 'rest';
  exerciseType?: string;
  exerciseIntensity?: string;
  nutritionAnswers: Record<string, string>;
};

export type PutCheckInResult = {
  localDate: string;
  steps: number;
  sleepHours: number;
  exercised: boolean;
  exerciseType?: string;
  exerciseIntensity?: string;
  nutritionAnswers: Record<string, string>;
  nutritionScore: number;
  stars: number;
  goalsRebuilt: boolean;
};

function mapCheckInServings(row: {
  protein: number;
  fiber: number;
  starch: number;
  dairy: number;
  fun: number;
}): CheckInServingsSnapshot {
  return {
    protein: row.protein,
    fiber: row.fiber,
    starch: row.starch,
    dairy: row.dairy,
    fun: row.fun,
  };
}

export async function getLeadCheckInSchedule(leadId: string, weekOffset = 0): Promise<CheckInSchedule> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/check-ins/schedule?week_offset=${weekOffset}`
  );
  if (!response.ok) {
    await parseApiError(response, 'Failed to load check-in schedule.');
  }
  const row = (await response.json()) as {
    timezone_id?: string;
    current_program_day: string;
    program_start_monday?: string;
    starts_on?: string;
    max_offset: number;
    week_offset: number;
    awaiting_start: boolean;
    point_a_complete: boolean;
    weeks: { offset: number; week_start_date: string; week_number: number; label: string }[];
    days: { date: string; status: string; selectable: boolean }[];
    recommended_servings?: { protein: number; fiber: number; starch: number; dairy: number; fun: number };
  };
  return {
    timezoneId: row.timezone_id,
    currentProgramDay: row.current_program_day,
    programStartMonday: row.program_start_monday,
    startsOn: row.starts_on,
    maxOffset: row.max_offset,
    weekOffset: row.week_offset,
    awaitingStart: row.awaiting_start,
    pointAComplete: row.point_a_complete,
    weeks: row.weeks.map((w) => ({
      offset: w.offset,
      weekStartDate: w.week_start_date,
      weekNumber: w.week_number,
      label: w.label,
    })),
    days: row.days.map((d) => ({
      date: d.date,
      status: d.status,
      selectable: d.selectable,
    })),
    recommendedServings: row.recommended_servings ? mapCheckInServings(row.recommended_servings) : undefined,
  };
}

export async function getLeadCheckIn(leadId: string, localDate: string): Promise<CheckInDay> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/check-ins?local_date=${encodeURIComponent(localDate)}`
  );
  if (!response.ok) {
    await parseApiError(response, 'Failed to load check-in.');
  }
  const row = (await response.json()) as {
    exists: boolean;
    local_date: string;
    steps?: number;
    sleep_hours?: number;
    exercised?: boolean;
    exercise_outcome?: 'yes' | 'missed' | 'rest';
    exercise_type?: string;
    exercise_intensity?: string;
    nutrition_answers?: Record<string, string>;
    nutrition_score?: number;
    stars?: number;
    servings_snapshot: { protein: number; fiber: number; starch: number; dairy: number; fun: number };
    updated_at?: string;
    updated_by?: string;
  };
  return {
    exists: row.exists,
    localDate: row.local_date,
    steps: row.steps,
    sleepHours: row.sleep_hours,
    exercised: row.exercised,
    exerciseOutcome: row.exercise_outcome,
    exerciseType: row.exercise_type,
    exerciseIntensity: row.exercise_intensity,
    nutritionAnswers: row.nutrition_answers,
    nutritionScore: row.nutrition_score,
    stars: row.stars,
    servingsSnapshot: mapCheckInServings(row.servings_snapshot),
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}

export async function putLeadCheckIn(leadId: string, input: PutCheckInInput): Promise<PutCheckInResult> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/check-ins`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      local_date: input.localDate,
      steps: input.steps,
      sleep_hours: input.sleepHours,
      exercised: input.exercised,
      exercise_outcome: input.exerciseOutcome,
      exercise_type: input.exerciseType,
      exercise_intensity: input.exerciseIntensity,
      nutrition_answers: input.nutritionAnswers,
    }),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to save check-in.');
  }
  const row = (await response.json()) as {
    local_date: string;
    steps: number;
    sleep_hours: number;
    exercised: boolean;
    exercise_type?: string;
    exercise_intensity?: string;
    nutrition_answers: Record<string, string>;
    nutrition_score: number;
    stars: number;
    goals_rebuilt: boolean;
  };
  return {
    localDate: row.local_date,
    steps: row.steps,
    sleepHours: row.sleep_hours,
    exercised: row.exercised,
    exerciseType: row.exercise_type,
    exerciseIntensity: row.exercise_intensity,
    nutritionAnswers: row.nutrition_answers,
    nutritionScore: row.nutrition_score,
    stars: row.stars,
    goalsRebuilt: row.goals_rebuilt,
  };
}

export type SprintDaySummary = {
  localDate: string;
  weekday: string;
  sprintWeek: number;
  logged: boolean;
  points?: number;
};

export type SprintOverview = {
  startsOn: string;
  endsOn: string;
  eligible: boolean;
  ineligibleReason?: string;
  onboardingComplete: boolean;
  days: SprintDaySummary[];
};

export type SprintDaySpec = {
  localDate: string;
  sprintWeek: number;
  weekday: string;
  stepTarget: number;
  baseActions: { id: string; label: string }[];
  bonus1: { id: string; title: string; subtitle?: string; options: { label: string; points: number }[] };
  bonus2: { id: string; title: string; subtitle?: string; options: { label: string; points: number }[] };
};

export type SprintDayLog = {
  localDate: string;
  sprintWeek: number;
  baseSteps: boolean;
  baseProteinVeg: boolean;
  baseUndereat: boolean;
  baseNoSnacking: boolean;
  bonus1Level: number;
  bonus2Level: number;
  points: number;
  submittedAt: string;
  updatedAt: string;
};

export type SprintDayDetail = {
  exists: boolean;
  localDate: string;
  spec?: SprintDaySpec;
  log?: SprintDayLog;
};

export type PutSprintDayInput = {
  localDate: string;
  baseSteps: boolean;
  baseProteinVeg: boolean;
  baseUndereat: boolean;
  baseNoSnacking: boolean;
  bonus1Level: number;
  bonus2Level: number;
};

function mapSprintDaySpec(row: {
  local_date: string;
  sprint_week: number;
  weekday: string;
  step_target: number;
  base_actions: { id: string; label: string }[];
  bonus1: { id: string; title: string; subtitle?: string; options: { label: string; points: number }[] };
  bonus2: { id: string; title: string; subtitle?: string; options: { label: string; points: number }[] };
}): SprintDaySpec {
  return {
    localDate: row.local_date,
    sprintWeek: row.sprint_week,
    weekday: row.weekday,
    stepTarget: row.step_target,
    baseActions: row.base_actions ?? [],
    bonus1: row.bonus1,
    bonus2: row.bonus2,
  };
}

function mapSprintDayLog(row: {
  local_date: string;
  sprint_week: number;
  base_steps: boolean;
  base_protein_veg: boolean;
  base_undereat: boolean;
  base_no_snacking: boolean;
  bonus1_level: number;
  bonus2_level: number;
  points: number;
  submitted_at: string;
  updated_at: string;
}): SprintDayLog {
  return {
    localDate: row.local_date,
    sprintWeek: row.sprint_week,
    baseSteps: row.base_steps,
    baseProteinVeg: row.base_protein_veg,
    baseUndereat: row.base_undereat,
    baseNoSnacking: row.base_no_snacking,
    bonus1Level: row.bonus1_level,
    bonus2Level: row.bonus2_level,
    points: row.points,
    submittedAt: row.submitted_at,
    updatedAt: row.updated_at,
  };
}

export async function getLeadSprint(leadId: string): Promise<SprintOverview> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/sprint`);
  if (!response.ok) {
    await parseApiError(response, 'Failed to load sprint overview.');
  }
  const row = (await response.json()) as {
    starts_on: string;
    ends_on: string;
    eligible: boolean;
    ineligible_reason?: string;
    onboarding_complete: boolean;
    days: {
      local_date: string;
      weekday: string;
      sprint_week: number;
      logged: boolean;
      points?: number;
    }[];
  };
  return {
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    eligible: row.eligible,
    ineligibleReason: row.ineligible_reason,
    onboardingComplete: row.onboarding_complete,
    days: (row.days ?? []).map((d) => ({
      localDate: d.local_date,
      weekday: d.weekday,
      sprintWeek: d.sprint_week,
      logged: d.logged,
      points: d.points,
    })),
  };
}

export async function getLeadSprintDay(leadId: string, localDate: string): Promise<SprintDayDetail> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/sprint/days?local_date=${encodeURIComponent(localDate)}`
  );
  if (!response.ok) {
    await parseApiError(response, 'Failed to load sprint day.');
  }
  const row = (await response.json()) as {
    exists: boolean;
    local_date: string;
    spec?: Parameters<typeof mapSprintDaySpec>[0];
    log?: Parameters<typeof mapSprintDayLog>[0];
  };
  return {
    exists: row.exists,
    localDate: row.local_date,
    spec: row.spec ? mapSprintDaySpec(row.spec) : undefined,
    log: row.log ? mapSprintDayLog(row.log) : undefined,
  };
}

export async function putLeadSprintDay(
  leadId: string,
  input: PutSprintDayInput
): Promise<{ log: SprintDayLog; spec: SprintDaySpec }> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/sprint/days`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      local_date: input.localDate,
      base_steps: input.baseSteps,
      base_protein_veg: input.baseProteinVeg,
      base_undereat: input.baseUndereat,
      base_no_snacking: input.baseNoSnacking,
      bonus1_level: input.bonus1Level,
      bonus2_level: input.bonus2Level,
    }),
  });
  if (!response.ok) {
    await parseApiError(response, 'Failed to save sprint day.');
  }
  const row = (await response.json()) as {
    log: Parameters<typeof mapSprintDayLog>[0];
    spec: Parameters<typeof mapSprintDaySpec>[0];
  };
  return { log: mapSprintDayLog(row.log), spec: mapSprintDaySpec(row.spec) };
}

export async function deleteLeadSprintDay(
  leadId: string,
  localDate: string
): Promise<{ deleted: boolean; localDate: string }> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/sprint/days?local_date=${encodeURIComponent(localDate)}`,
    { method: 'DELETE' }
  );
  if (!response.ok) {
    await parseApiError(response, 'Failed to reset sprint day.');
  }
  const row = (await response.json()) as { deleted: boolean; local_date: string };
  return { deleted: row.deleted, localDate: row.local_date };
}

export type CheckInTelemetryEvent = {
  id: string;
  eventType: string;
  step?: number;
  detail: Record<string, unknown>;
  createdAt: string;
};

export type CheckInServerDraft = {
  step: number;
  steps?: number;
  sleepHours?: number;
  exercised?: boolean;
  exerciseType?: string;
  exerciseIntensity?: string;
  nutritionAnswers: Record<string, string>;
  clientUpdatedAt?: string;
  updatedAt: string;
};

export type CheckInSyncIssue = {
  userId: string;
  localDate: string;
  status: string;
  attempts: number;
  lastError?: string;
  lastHttp?: number;
  enqueuedAt?: string;
  lastAttemptAt?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  detail: Record<string, unknown>;
  updatedAt: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  leadId?: string;
};

export type CheckInTelemetry = {
  localDate: string;
  events: CheckInTelemetryEvent[];
  draft?: CheckInServerDraft;
  checkIn?: { exists: boolean };
  syncIssue?: CheckInSyncIssue;
};

function mapSyncIssue(row: {
  user_id: string;
  local_date: string;
  status: string;
  attempts: number;
  last_error?: string;
  last_http?: number;
  enqueued_at?: string;
  last_attempt_at?: string;
  resolved_at?: string;
  resolved_by?: string;
  detail?: Record<string, unknown>;
  updated_at: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  lead_id?: string;
}): CheckInSyncIssue {
  return {
    userId: row.user_id,
    localDate: row.local_date,
    status: row.status,
    attempts: row.attempts,
    lastError: row.last_error,
    lastHttp: row.last_http,
    enqueuedAt: row.enqueued_at,
    lastAttemptAt: row.last_attempt_at,
    resolvedAt: row.resolved_at,
    resolvedBy: row.resolved_by,
    detail: row.detail ?? {},
    updatedAt: row.updated_at,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    leadId: row.lead_id,
  };
}

export async function getLeadCheckInTelemetry(leadId: string, localDate: string): Promise<CheckInTelemetry> {
  const response = await requireApiFetch(
    `/admin/leads/${encodeURIComponent(leadId)}/check-in-telemetry?local_date=${encodeURIComponent(localDate)}`
  );
  if (!response.ok) {
    await parseApiError(response, 'Failed to load check-in activity.');
  }
  const row = (await response.json()) as {
    local_date: string;
    events: {
      id: string;
      event_type: string;
      step?: number;
      detail?: Record<string, unknown>;
      created_at: string;
    }[];
    draft?: {
      step: number;
      steps?: number;
      sleep_hours?: number;
      exercised?: boolean;
      exercise_type?: string;
      exercise_intensity?: string;
      nutrition_answers?: Record<string, string>;
      client_updated_at?: string;
      updated_at: string;
    };
    check_in?: { exists: boolean };
    sync_issue?: Parameters<typeof mapSyncIssue>[0];
  };
  return {
    localDate: row.local_date,
    events: (row.events ?? []).map((e) => ({
      id: e.id,
      eventType: e.event_type,
      step: e.step,
      detail: e.detail ?? {},
      createdAt: e.created_at,
    })),
    draft: row.draft
      ? {
          step: row.draft.step,
          steps: row.draft.steps,
          sleepHours: row.draft.sleep_hours,
          exercised: row.draft.exercised,
          exerciseType: row.draft.exercise_type,
          exerciseIntensity: row.draft.exercise_intensity,
          nutritionAnswers: row.draft.nutrition_answers ?? {},
          clientUpdatedAt: row.draft.client_updated_at,
          updatedAt: row.draft.updated_at,
        }
      : undefined,
    checkIn: row.check_in,
    syncIssue: row.sync_issue ? mapSyncIssue(row.sync_issue) : undefined,
  };
}

export async function listCheckInSyncIssues(status?: string): Promise<{ count: number; issues: CheckInSyncIssue[] }> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  const response = await requireApiFetch(`/admin/check-in-sync-issues${qs}`);
  if (!response.ok) {
    await parseApiError(response, 'Failed to load check-in sync issues.');
  }
  const row = (await response.json()) as {
    count: number;
    issues: Parameters<typeof mapSyncIssue>[0][];
  };
  return {
    count: row.count,
    issues: (row.issues ?? []).map(mapSyncIssue),
  };
}

export async function resolveCheckInSyncIssue(userId: string, localDate: string): Promise<void> {
  const response = await requireApiFetch(
    `/admin/check-in-sync-issues/${encodeURIComponent(userId)}/${encodeURIComponent(localDate)}/resolve`,
    { method: 'POST' }
  );
  if (!response.ok) {
    await parseApiError(response, 'Failed to resolve sync issue.');
  }
}

export type {
  SurveyListItem,
  SurveyOption,
  SurveyQuestion,
  SurveyDetail,
  SurveyOptionCount,
  SurveyQuestionResult,
  SurveyResults,
  SurveyOtherAnswer,
  SurveyOtherAnswersList,
} from '@/lib/survey-types';
import type { SurveyListItem, SurveyDetail, SurveyResults, SurveyOtherAnswersList } from '@/lib/survey-types';

export async function listSurveys(): Promise<SurveyListItem[]> {
  const response = await requireApiFetch('/admin/surveys');
  if (!response.ok) await parseApiError(response, 'Failed to load surveys.');
  return (await response.json()) as SurveyListItem[];
}

export async function getSurvey(id: string): Promise<SurveyDetail> {
  const response = await requireApiFetch(`/admin/surveys/${encodeURIComponent(id)}`);
  if (!response.ok) await parseApiError(response, 'Failed to load survey.');
  return (await response.json()) as SurveyDetail;
}

export async function getSurveyResults(id: string, cohortIds: string[] = []): Promise<SurveyResults> {
  const params = new URLSearchParams();
  if (cohortIds.length > 0) params.set('cohort_ids', cohortIds.join(','));
  const query = params.toString() ? `?${params.toString()}` : '';
  const response = await requireApiFetch(`/admin/surveys/${encodeURIComponent(id)}/results${query}`);
  if (!response.ok) await parseApiError(response, 'Failed to load survey results.');
  return (await response.json()) as SurveyResults;
}

export async function listSurveyOtherAnswers(
  id: string,
  options?: { cohortIds?: string[]; dayIndex?: number; questionId?: string; limit?: number; offset?: number }
): Promise<SurveyOtherAnswersList> {
  const params = new URLSearchParams();
  if (options?.cohortIds && options.cohortIds.length > 0) {
    params.set('cohort_ids', options.cohortIds.join(','));
  }
  if (options?.dayIndex != null) params.set('day_index', String(options.dayIndex));
  if (options?.questionId) params.set('question_id', options.questionId);
  if (options?.limit != null) params.set('limit', String(options.limit));
  if (options?.offset != null) params.set('offset', String(options.offset));
  const query = params.toString() ? `?${params.toString()}` : '';
  const response = await requireApiFetch(`/admin/surveys/${encodeURIComponent(id)}/other-answers${query}`);
  if (!response.ok) await parseApiError(response, 'Failed to load Other answers.');
  return (await response.json()) as SurveyOtherAnswersList;
}

export type PartnerAPIClient = {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  webhook_url?: string | null;
  has_webhook: boolean;
  ip_allowlist: string[];
  rate_limit_rpm: number;
  active: boolean;
  created_at: string;
  updated_at: string;
  api_key?: string;
  webhook_secret?: string;
};

export type CreatePartnerAPIClientInput = {
  name: string;
  webhook_url?: string;
  ip_allowlist?: string[];
  rate_limit_rpm?: number;
};

export type PatchPartnerAPIClientInput = {
  name?: string;
  webhook_url?: string;
  clear_webhook?: boolean;
  ip_allowlist?: string[];
  rate_limit_rpm?: number;
};

export async function listPartnerAPIClients(): Promise<PartnerAPIClient[]> {
  const response = await requireApiFetch('/admin/partner-api-clients');
  if (!response.ok) await parseApiError(response, 'Failed to load partner API clients.');
  const payload = (await response.json()) as { items?: PartnerAPIClient[] };
  return payload.items ?? [];
}

export async function createPartnerAPIClient(input: CreatePartnerAPIClientInput): Promise<PartnerAPIClient> {
  const response = await requireApiFetch('/admin/partner-api-clients', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) await parseApiError(response, 'Failed to create partner API client.');
  return (await response.json()) as PartnerAPIClient;
}

export async function patchPartnerAPIClient(id: string, input: PatchPartnerAPIClientInput): Promise<PartnerAPIClient> {
  const response = await requireApiFetch(`/admin/partner-api-clients/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  if (!response.ok) await parseApiError(response, 'Failed to update partner API client.');
  return (await response.json()) as PartnerAPIClient;
}

export async function activatePartnerAPIClient(id: string): Promise<PartnerAPIClient> {
  const response = await requireApiFetch(`/admin/partner-api-clients/${encodeURIComponent(id)}/activate`, {
    method: 'POST',
  });
  if (!response.ok) await parseApiError(response, 'Failed to activate partner API client.');
  return (await response.json()) as PartnerAPIClient;
}

export async function deactivatePartnerAPIClient(id: string): Promise<PartnerAPIClient> {
  const response = await requireApiFetch(`/admin/partner-api-clients/${encodeURIComponent(id)}/deactivate`, {
    method: 'POST',
  });
  if (!response.ok) await parseApiError(response, 'Failed to deactivate partner API client.');
  return (await response.json()) as PartnerAPIClient;
}

export async function rotatePartnerAPIClientKey(id: string): Promise<PartnerAPIClient> {
  const response = await requireApiFetch(`/admin/partner-api-clients/${encodeURIComponent(id)}/rotate-api-key`, {
    method: 'POST',
  });
  if (!response.ok) await parseApiError(response, 'Failed to rotate API key.');
  return (await response.json()) as PartnerAPIClient;
}

export async function rotatePartnerWebhookSecret(id: string): Promise<PartnerAPIClient> {
  const response = await requireApiFetch(`/admin/partner-api-clients/${encodeURIComponent(id)}/rotate-webhook-secret`, {
    method: 'POST',
  });
  if (!response.ok) await parseApiError(response, 'Failed to rotate webhook secret.');
  return (await response.json()) as PartnerAPIClient;
}

type ApiEventSlot = {
  id: string;
  event_id: string;
  label: string;
  starts_at: string;
  sort_order?: number;
  is_active?: boolean;
  registration_count?: number;
  paid_count?: number;
  pending_count?: number;
};

type ApiEvent = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  status: EventStatus;
  public_url?: string;
  price_paise?: number;
  booking_closes_at?: string | null;
  registration_count?: number;
  paid_count?: number;
  pending_count?: number;
  cancelled_count?: number;
  cancelled_refund_paise?: number;
  slots?: ApiEventSlot[];
  created_at: string;
  updated_at: string;
};

type ApiEventRegistration = {
  id: string;
  event_id: string;
  slot_id: string;
  slot_label: string;
  lead_id: string;
  lead_name: string;
  lead_email: string;
  lifecycle_stage: string;
  payment_status?: EventRegistration['paymentStatus'];
  amount_paise?: number;
  paid_at?: string | null;
  is_test?: boolean;
  created_at: string;
  updated_at: string;
};

type ApiLeadEventRegistration = {
  id: string;
  event_id: string;
  event_name: string;
  event_slug: string;
  event_status: string;
  slot_id: string;
  slot_label: string;
  slot_starts_at: string;
  payment_status?: LeadEventRegistration['paymentStatus'];
  amount_paise?: number;
  paid_at?: string | null;
  is_test?: boolean;
  created_at: string;
  updated_at: string;
};

type ApiEventOption = {
  id: string;
  name: string;
  slug: string;
  status: EventStatus;
  slots?: { id: string; label: string; starts_at: string; is_active?: boolean }[];
};

function mapEventSlot(row: ApiEventSlot): EventSlot {
  return {
    id: row.id,
    eventId: row.event_id,
    label: row.label,
    startsAt: row.starts_at,
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active ?? true,
    registrationCount: row.registration_count ?? 0,
    paidCount: row.paid_count ?? undefined,
    pendingCount: row.pending_count ?? undefined,
  };
}

function mapEvent(row: ApiEvent): CrmEvent {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? '',
    status: row.status,
    publicUrl: row.public_url ?? '',
    pricePaise: row.price_paise ?? 0,
    bookingClosesAt: row.booking_closes_at ?? null,
    registrationCount: row.registration_count ?? 0,
    paidCount: row.paid_count ?? undefined,
    pendingCount: row.pending_count ?? undefined,
    cancelledCount: row.cancelled_count ?? undefined,
    cancelledRefundPaise: row.cancelled_refund_paise ?? undefined,
    slots: (row.slots ?? []).map(mapEventSlot),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEventRegistration(row: ApiEventRegistration): EventRegistration {
  return {
    id: row.id,
    eventId: row.event_id,
    slotId: row.slot_id,
    slotLabel: row.slot_label,
    leadId: row.lead_id,
    leadName: row.lead_name,
    leadEmail: row.lead_email,
    lifecycleStage: row.lifecycle_stage,
    paymentStatus: row.payment_status ?? 'not_required',
    amountPaise: row.amount_paise ?? 0,
    paidAt: row.paid_at ?? null,
    isTest: Boolean(row.is_test),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function eventSlotRequestBody(input: UpdateEventSlotInput): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (input.label !== undefined) body.label = input.label;
  if (input.startsAt !== undefined) body.starts_at = input.startsAt;
  if (input.sortOrder !== undefined) body.sort_order = input.sortOrder;
  if (input.isActive !== undefined) body.is_active = input.isActive;
  return body;
}

export async function listEvents(): Promise<CrmEvent[]> {
  const response = await requireApiFetch('/admin/events');
  if (!response.ok) await parseApiError(response, 'Failed to load events.');
  const payload = (await response.json()) as ApiEvent[] | null;
  return (payload ?? []).map(mapEvent);
}

export async function getEvent(id: string): Promise<CrmEvent> {
  const response = await requireApiFetch(`/admin/events/${encodeURIComponent(id)}`);
  if (!response.ok) await parseApiError(response, 'Failed to load event.');
  return mapEvent((await response.json()) as ApiEvent);
}

export async function createEvent(input: CreateEventInput): Promise<CrmEvent> {
  const response = await requireApiFetch('/admin/events', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      slug: input.slug || undefined,
      description: input.description,
      status: input.status,
    }),
  });
  if (!response.ok) await parseApiError(response, 'Failed to create event.');
  return mapEvent((await response.json()) as ApiEvent);
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<CrmEvent> {
  const response = await requireApiFetch(`/admin/events/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  if (!response.ok) await parseApiError(response, 'Failed to update event.');
  return mapEvent((await response.json()) as ApiEvent);
}

export async function createEventSlot(eventId: string, input: CreateEventSlotInput): Promise<EventSlot> {
  const response = await requireApiFetch(`/admin/events/${encodeURIComponent(eventId)}/slots`, {
    method: 'POST',
    body: JSON.stringify(eventSlotRequestBody(input)),
  });
  if (!response.ok) await parseApiError(response, 'Failed to create slot.');
  return mapEventSlot((await response.json()) as ApiEventSlot);
}

export async function updateEventSlot(
  eventId: string,
  slotId: string,
  input: UpdateEventSlotInput
): Promise<EventSlot> {
  const response = await requireApiFetch(
    `/admin/events/${encodeURIComponent(eventId)}/slots/${encodeURIComponent(slotId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(eventSlotRequestBody(input)),
    }
  );
  if (!response.ok) await parseApiError(response, 'Failed to update slot.');
  return mapEventSlot((await response.json()) as ApiEventSlot);
}

export async function listEventRegistrations(eventId: string): Promise<EventRegistration[]> {
  const response = await requireApiFetch(`/admin/events/${encodeURIComponent(eventId)}/registrations`);
  if (!response.ok) await parseApiError(response, 'Failed to load registrations.');
  const payload = (await response.json()) as ApiEventRegistration[] | null;
  return (payload ?? []).map(mapEventRegistration);
}

export async function listLeadEventRegistrations(leadId: string): Promise<LeadEventRegistration[]> {
  const response = await requireApiFetch(`/admin/leads/${encodeURIComponent(leadId)}/event-registrations`);
  if (!response.ok) await parseApiError(response, 'Failed to load event registrations.');
  const payload = (await response.json()) as ApiLeadEventRegistration[] | null;
  return (payload ?? []).map((row) => ({
    id: row.id,
    eventId: row.event_id,
    eventName: row.event_name,
    eventSlug: row.event_slug,
    eventStatus: row.event_status,
    slotId: row.slot_id,
    slotLabel: row.slot_label,
    slotStartsAt: row.slot_starts_at,
    paymentStatus: row.payment_status ?? 'not_required',
    amountPaise: row.amount_paise ?? 0,
    paidAt: row.paid_at ?? null,
    isTest: Boolean(row.is_test),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function createPaidEventTestBookerLink(): Promise<{ url: string; expiresAt: string }> {
  const response = await requireApiFetch('/admin/paid-events/test-booker-link', { method: 'POST' });
  if (!response.ok) await parseApiError(response, 'Failed to open the test booker.');
  const payload = (await response.json()) as { url: string; expires_at: string };
  return { url: payload.url, expiresAt: payload.expires_at };
}

export async function createEventTestBookerLink(eventId: string): Promise<{ url: string; expiresAt: string }> {
  const response = await requireApiFetch(`/admin/events/${encodeURIComponent(eventId)}/test-booker-link`, {
    method: 'POST',
  });
  if (!response.ok) await parseApiError(response, 'Failed to open the test booker.');
  const payload = (await response.json()) as { url: string; expires_at: string };
  return { url: payload.url, expiresAt: payload.expires_at };
}

export const listEventOptions = cache(async (): Promise<EventOption[]> => {
  const response = await requireApiFetch('/admin/events/options');
  if (!response.ok) await parseApiError(response, 'Failed to load events.');
  const payload = (await response.json()) as ApiEventOption[] | null;
  return (payload ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status,
    slots: (row.slots ?? []).map((slot) => ({
      id: slot.id,
      label: slot.label,
      startsAt: slot.starts_at,
      isActive: slot.is_active !== false,
    })),
  }));
});

type ApiLifestyleAuditSettings = {
  price_paise: number;
  duration_minutes: number;
  timezone: string;
  operating_weekdays: number[];
  booking_horizon_days: number;
  hold_ttl_minutes: number;
  min_lead_hours?: number;
  confirmation_email_template_id?: string | null;
  confirmation_whatsapp_template_id?: string | null;
  abandon_email_template_id?: string | null;
  abandon_whatsapp_template_id?: string | null;
  reschedule_confirmation_email_template_id?: string | null;
  reschedule_confirmation_whatsapp_template_id?: string | null;
  advance_reminder_email_template_id?: string | null;
  advance_reminder_whatsapp_template_id?: string | null;
  missed_call_email_template_id?: string | null;
  missed_call_whatsapp_template_id?: string | null;
  day3_whatsapp_template_id?: string | null;
  day7_email_template_id?: string | null;
  day7_whatsapp_template_id?: string | null;
  day8_email_template_id?: string | null;
  day8_whatsapp_template_id?: string | null;
  updated_at?: string;
};

type ApiLifestyleAuditScheduleSlot = {
  local_time: string;
  sort_order: number;
  is_active?: boolean | null;
  coach_user_ids: string[];
};

type ApiLifestyleAuditSchedule = {
  settings: ApiLifestyleAuditSettings;
  slots: ApiLifestyleAuditScheduleSlot[];
};

type ApiLifestyleAuditCoachOption = {
  user_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
};

type ApiLifestyleAuditBooking = {
  id: string;
  lead_id: string | null;
  full_name: string;
  email: string;
  whatsapp: string;
  slot_date: string;
  local_time: string;
  starts_at: string;
  ends_at: string;
  coach_user_id: string;
  coach_email: string;
  coach_first_name: string | null;
  coach_last_name: string | null;
  status: string;
  amount_paise: number;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  hold_expires_at: string | null;
  google_calendar_event_id: string | null;
  google_meet_link: string | null;
  calendar_sync_status: string | null;
  calendar_conflict?: boolean;
  created_at: string;
  confirmed_at: string | null;
  cancelled_at: string | null;
  outcome?: 'attended' | 'no_show' | null;
  outcome_marked_at?: string | null;
  reschedule_used_at?: string | null;
  is_test?: boolean;
};

function mapLifestyleAuditSettings(
  row: ApiLifestyleAuditSettings
): import('@/types/lifestyle-audit').LifestyleAuditSettings {
  return {
    pricePaise: row.price_paise,
    durationMinutes: row.duration_minutes,
    timezone: row.timezone,
    operatingWeekdays: row.operating_weekdays ?? [],
    bookingHorizonDays: row.booking_horizon_days,
    holdTtlMinutes: row.hold_ttl_minutes,
    minLeadHours: row.min_lead_hours ?? 12,
    confirmationEmailTemplateId: row.confirmation_email_template_id ?? null,
    confirmationWhatsappTemplateId: row.confirmation_whatsapp_template_id ?? null,
    abandonEmailTemplateId: row.abandon_email_template_id ?? null,
    abandonWhatsappTemplateId: row.abandon_whatsapp_template_id ?? null,
    rescheduleConfirmationEmailTemplateId: row.reschedule_confirmation_email_template_id ?? null,
    rescheduleConfirmationWhatsappTemplateId: row.reschedule_confirmation_whatsapp_template_id ?? null,
    advanceReminderEmailTemplateId: row.advance_reminder_email_template_id ?? null,
    advanceReminderWhatsappTemplateId: row.advance_reminder_whatsapp_template_id ?? null,
    missedCallEmailTemplateId: row.missed_call_email_template_id ?? null,
    missedCallWhatsappTemplateId: row.missed_call_whatsapp_template_id ?? null,
    day3WhatsappTemplateId: row.day3_whatsapp_template_id ?? null,
    day7EmailTemplateId: row.day7_email_template_id ?? null,
    day7WhatsappTemplateId: row.day7_whatsapp_template_id ?? null,
    day8EmailTemplateId: row.day8_email_template_id ?? null,
    day8WhatsappTemplateId: row.day8_whatsapp_template_id ?? null,
    updatedAt: row.updated_at,
  };
}

function mapLifestyleAuditBooking(
  row: ApiLifestyleAuditBooking
): import('@/types/lifestyle-audit').LifestyleAuditBooking {
  return {
    id: row.id,
    leadId: row.lead_id,
    fullName: row.full_name,
    email: row.email,
    whatsapp: row.whatsapp,
    slotDate: row.slot_date,
    localTime: row.local_time,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    coachUserId: row.coach_user_id,
    coachEmail: row.coach_email,
    coachFirstName: row.coach_first_name,
    coachLastName: row.coach_last_name,
    status: row.status,
    amountPaise: row.amount_paise,
    razorpayOrderId: row.razorpay_order_id,
    razorpayPaymentId: row.razorpay_payment_id,
    holdExpiresAt: row.hold_expires_at,
    googleCalendarEventId: row.google_calendar_event_id,
    googleMeetLink: row.google_meet_link,
    calendarSyncStatus: row.calendar_sync_status,
    calendarConflict: Boolean(row.calendar_conflict),
    createdAt: row.created_at,
    confirmedAt: row.confirmed_at,
    cancelledAt: row.cancelled_at,
    outcome: row.outcome ?? null,
    outcomeMarkedAt: row.outcome_marked_at ?? null,
    rescheduleUsedAt: row.reschedule_used_at ?? null,
    isTest: Boolean(row.is_test),
  };
}

export async function createLifestyleAuditTestBookerLink(): Promise<{ url: string; expiresAt: string }> {
  const response = await requireApiFetch('/admin/lifestyle-audit/test-booker-link', { method: 'POST' });
  if (!response.ok) await parseApiError(response, 'Failed to open Lifestyle Audit test booker.');
  const payload = (await response.json()) as { url: string; expires_at: string };
  return { url: payload.url, expiresAt: payload.expires_at };
}

export async function getLifestyleAuditSchedule(): Promise<import('@/types/lifestyle-audit').LifestyleAuditSchedule> {
  const response = await requireApiFetch('/admin/lifestyle-audit/schedule');
  if (!response.ok) await parseApiError(response, 'Failed to load Lifestyle Audit schedule.');
  const payload = (await response.json()) as ApiLifestyleAuditSchedule;
  return {
    settings: mapLifestyleAuditSettings(payload.settings),
    slots: (payload.slots ?? []).map((slot) => ({
      localTime: slot.local_time,
      sortOrder: slot.sort_order,
      isActive: slot.is_active !== false,
      coachUserIds: slot.coach_user_ids ?? [],
    })),
  };
}

export async function putLifestyleAuditSchedule(input: {
  operatingWeekdays: number[];
  slots: Array<{
    localTime: string;
    sortOrder?: number;
    isActive?: boolean;
    coachUserIds: string[];
  }>;
}): Promise<import('@/types/lifestyle-audit').LifestyleAuditSchedule> {
  const response = await requireApiFetch('/admin/lifestyle-audit/schedule', {
    method: 'PUT',
    body: JSON.stringify({
      operating_weekdays: input.operatingWeekdays,
      slots: input.slots.map((slot, index) => ({
        local_time: slot.localTime,
        sort_order: slot.sortOrder ?? (index + 1) * 10,
        is_active: slot.isActive !== false,
        coach_user_ids: slot.coachUserIds,
      })),
    }),
  });
  if (!response.ok) await parseApiError(response, 'Failed to save Lifestyle Audit schedule.');
  const payload = (await response.json()) as ApiLifestyleAuditSchedule;
  return {
    settings: mapLifestyleAuditSettings(payload.settings),
    slots: (payload.slots ?? []).map((slot) => ({
      localTime: slot.local_time,
      sortOrder: slot.sort_order,
      isActive: slot.is_active !== false,
      coachUserIds: slot.coach_user_ids ?? [],
    })),
  };
}

const LIFESTYLE_AUDIT_TEMPLATE_FIELDS: Record<import('@/types/lifestyle-audit').LifestyleAuditTemplateField, string> = {
  confirmationEmailTemplateId: 'confirmation_email_template_id',
  confirmationWhatsappTemplateId: 'confirmation_whatsapp_template_id',
  abandonEmailTemplateId: 'abandon_email_template_id',
  abandonWhatsappTemplateId: 'abandon_whatsapp_template_id',
  rescheduleConfirmationEmailTemplateId: 'reschedule_confirmation_email_template_id',
  rescheduleConfirmationWhatsappTemplateId: 'reschedule_confirmation_whatsapp_template_id',
  advanceReminderEmailTemplateId: 'advance_reminder_email_template_id',
  advanceReminderWhatsappTemplateId: 'advance_reminder_whatsapp_template_id',
  missedCallEmailTemplateId: 'missed_call_email_template_id',
  missedCallWhatsappTemplateId: 'missed_call_whatsapp_template_id',
  day3WhatsappTemplateId: 'day3_whatsapp_template_id',
  day7EmailTemplateId: 'day7_email_template_id',
  day7WhatsappTemplateId: 'day7_whatsapp_template_id',
  day8EmailTemplateId: 'day8_email_template_id',
  day8WhatsappTemplateId: 'day8_whatsapp_template_id',
};

export async function patchLifestyleAuditSettings(
  input: import('@/types/lifestyle-audit').LifestyleAuditSettingsPatch
): Promise<import('@/types/lifestyle-audit').LifestyleAuditSettings> {
  const body: Record<string, unknown> = {};
  for (const [key, snake] of Object.entries(LIFESTYLE_AUDIT_TEMPLATE_FIELDS)) {
    const value = input[key as keyof typeof LIFESTYLE_AUDIT_TEMPLATE_FIELDS];
    if (value !== undefined) {
      // Backend flags are set_<field>_template (no trailing _id).
      body[`set_${snake.replace(/_id$/, '')}`] = true;
      body[snake] = value;
    }
  }
  if (input.minLeadHours !== undefined) body.min_lead_hours = input.minLeadHours;
  if (input.holdTtlMinutes !== undefined) body.hold_ttl_minutes = input.holdTtlMinutes;
  const response = await requireApiFetch('/admin/lifestyle-audit/settings', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
  if (!response.ok) await parseApiError(response, 'Failed to update Lifestyle Audit settings.');
  return mapLifestyleAuditSettings((await response.json()) as ApiLifestyleAuditSettings);
}

export async function listLifestyleAuditCoachOptions(): Promise<
  import('@/types/lifestyle-audit').LifestyleAuditCoachOption[]
> {
  const response = await requireApiFetch('/admin/lifestyle-audit/coach-options');
  if (!response.ok) await parseApiError(response, 'Failed to load coaches.');
  const payload = (await response.json()) as { coaches?: ApiLifestyleAuditCoachOption[] };
  return (payload.coaches ?? []).map((row) => ({
    userId: row.user_id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
  }));
}

type ApiLifestyleAuditBookedConflict = {
  booking_id: string;
  full_name: string;
  email: string;
  slot_date: string;
  local_time: string;
  starts_at: string;
  ends_at: string;
  status: string;
  is_test?: boolean;
  coach_user_id: string;
  coach_email: string;
  coach_first_name: string | null;
  coach_last_name: string | null;
};

type ApiLifestyleAuditSlotCapacityRisk = {
  slot_date: string;
  local_time: string;
  starts_at: string;
  ends_at: string;
  assigned_count: number;
  busy_count: number;
  all_coaches_busy: boolean;
  busy_coaches?: Array<{
    user_id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
  }>;
};

export async function getLifestyleAuditCalendarConflicts(params?: {
  from?: string;
  to?: string;
}): Promise<import('@/types/lifestyle-audit').LifestyleAuditCalendarConflicts> {
  const qs = new URLSearchParams();
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const response = await requireApiFetch(`/admin/lifestyle-audit/calendar-conflicts${suffix}`);
  if (!response.ok) await parseApiError(response, 'Failed to load calendar conflicts.');
  const payload = (await response.json()) as {
    from?: string;
    to?: string;
    timezone?: string;
    calendar_sync?: boolean;
    booked?: ApiLifestyleAuditBookedConflict[];
    slot_capacity?: ApiLifestyleAuditSlotCapacityRisk[];
    conflict_count?: number;
  };
  return {
    from: payload.from ?? '',
    to: payload.to ?? '',
    timezone: payload.timezone ?? 'Asia/Kolkata',
    calendarSync: Boolean(payload.calendar_sync),
    booked: (payload.booked ?? []).map((row) => ({
      bookingId: row.booking_id,
      fullName: row.full_name,
      email: row.email,
      slotDate: row.slot_date,
      localTime: row.local_time,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      status: row.status,
      isTest: Boolean(row.is_test),
      coachUserId: row.coach_user_id,
      coachEmail: row.coach_email,
      coachFirstName: row.coach_first_name,
      coachLastName: row.coach_last_name,
    })),
    slotCapacity: (payload.slot_capacity ?? []).map((row) => ({
      slotDate: row.slot_date,
      localTime: row.local_time,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      assignedCount: row.assigned_count,
      busyCount: row.busy_count,
      allCoachesBusy: Boolean(row.all_coaches_busy),
      busyCoaches: (row.busy_coaches ?? []).map((coach) => ({
        userId: coach.user_id,
        email: coach.email,
        firstName: coach.first_name,
        lastName: coach.last_name,
      })),
    })),
    conflictCount: payload.conflict_count ?? 0,
  };
}

export async function listLifestyleAuditBookings(params?: {
  from?: string;
  to?: string;
  status?: string;
  coachUserId?: string;
  limit?: number;
  offset?: number;
}): Promise<import('@/types/lifestyle-audit').LifestyleAuditBookingsPage> {
  const qs = new URLSearchParams();
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  if (params?.status) qs.set('status', params.status);
  if (params?.coachUserId) qs.set('coach_user_id', params.coachUserId);
  if (params?.limit != null) qs.set('limit', String(params.limit));
  if (params?.offset != null) qs.set('offset', String(params.offset));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const response = await requireApiFetch(`/admin/lifestyle-audit/bookings${suffix}`);
  if (!response.ok) await parseApiError(response, 'Failed to load Lifestyle Audit bookings.');
  const payload = (await response.json()) as {
    bookings?: ApiLifestyleAuditBooking[];
    total?: number;
    limit?: number;
    offset?: number;
  };
  return {
    bookings: (payload.bookings ?? []).map(mapLifestyleAuditBooking),
    total: payload.total ?? 0,
    limit: payload.limit ?? 50,
    offset: payload.offset ?? 0,
  };
}

export async function cancelLifestyleAuditBooking(id: string): Promise<{ id: string; status: string }> {
  const response = await requireApiFetch(`/admin/lifestyle-audit/bookings/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
  });
  if (!response.ok) await parseApiError(response, 'Failed to cancel booking.');
  return (await response.json()) as { id: string; status: string };
}

export async function syncLifestyleAuditBookingCalendar(
  id: string
): Promise<import('@/types/lifestyle-audit').LifestyleAuditBooking> {
  const response = await requireApiFetch(`/admin/lifestyle-audit/bookings/${encodeURIComponent(id)}/calendar-sync`, {
    method: 'POST',
  });
  if (!response.ok) await parseApiError(response, 'Failed to sync calendar.');
  return mapLifestyleAuditBooking((await response.json()) as ApiLifestyleAuditBooking);
}

export async function getLifestyleAuditReassignOptions(
  id: string
): Promise<import('@/types/lifestyle-audit').LifestyleAuditReassignOption[]> {
  const response = await requireApiFetch(`/admin/lifestyle-audit/bookings/${encodeURIComponent(id)}/reassign-options`);
  if (!response.ok) await parseApiError(response, 'Failed to load coach options.');
  const payload = (await response.json()) as {
    coaches?: Array<{
      user_id: string;
      email: string;
      first_name: string | null;
      last_name: string | null;
      available: boolean;
    }>;
  };
  return (payload.coaches ?? []).map((row) => ({
    userId: row.user_id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    available: Boolean(row.available),
  }));
}

export async function reassignLifestyleAuditBooking(
  id: string,
  coachUserId: string
): Promise<import('@/types/lifestyle-audit').LifestyleAuditBooking> {
  const response = await requireApiFetch(`/admin/lifestyle-audit/bookings/${encodeURIComponent(id)}/reassign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ coach_user_id: coachUserId }),
  });
  if (!response.ok) await parseApiError(response, 'Failed to reassign coach.');
  return mapLifestyleAuditBooking((await response.json()) as ApiLifestyleAuditBooking);
}

export async function setLifestyleAuditBookingOutcome(
  id: string,
  outcome: import('@/types/lifestyle-audit').LifestyleAuditBookingOutcome
): Promise<import('@/types/lifestyle-audit').LifestyleAuditBooking> {
  const response = await requireApiFetch(`/admin/lifestyle-audit/bookings/${encodeURIComponent(id)}/outcome`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ outcome }),
  });
  if (!response.ok) await parseApiError(response, 'Failed to update booking outcome.');
  return mapLifestyleAuditBooking((await response.json()) as ApiLifestyleAuditBooking);
}
