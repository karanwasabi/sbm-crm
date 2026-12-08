'use client';

import { createClient } from '@/utils/supabase/client';
import type { EmailTemplate, WhatsAppAccountsPayload, WhatsAppTemplate } from '@/utils/api';

function getBackendUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:8080';
}

async function getAccessToken(): Promise<string> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) {
    throw new Error('Not authenticated.');
  }
  return token;
}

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
}) {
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

type EmailTemplatesPagePayload = {
  items?: Parameters<typeof mapEmailTemplate>[0][];
  total?: number;
  page?: number;
  page_size?: number;
};

type WhatsAppTemplatesPagePayload = {
  items?: Parameters<typeof mapWhatsAppTemplate>[0][];
  total?: number;
  page?: number;
  page_size?: number;
};

/** Light paged list for pickers — no html_compiled / content_json. */
export async function fetchEmailTemplatesClient(options?: {
  q?: string;
  status?: EmailTemplate['status'];
}): Promise<EmailTemplate[]> {
  const token = await getAccessToken();
  const pageSize = 100;
  const items: EmailTemplate[] = [];
  let page = 1;
  let total = Infinity;

  while (items.length < total) {
    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
      sort: 'name_asc',
    });
    if (options?.q?.trim()) params.set('q', options.q.trim());
    if (options?.status) params.set('status', options.status);

    const response = await fetch(`${getBackendUrl()}/admin/comms/templates?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error('Failed to load email templates.');
    }
    const payload = (await response.json()) as EmailTemplatesPagePayload;
    const rows = payload.items ?? [];
    items.push(...rows.map(mapEmailTemplate));
    total = payload.total ?? items.length;
    if (rows.length === 0) break;
    page += 1;
    if (page > 50) break;
  }

  return items;
}

export async function fetchWhatsAppAccountsClient(): Promise<WhatsAppAccountsPayload> {
  const token = await getAccessToken();
  const response = await fetch(`${getBackendUrl()}/admin/comms/whatsapp/accounts`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error('Failed to load WhatsApp accounts.');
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

/** Light paged list for pickers — no content / live_content. */
export async function fetchWhatsAppTemplatesClient(
  accountId?: string,
  options?: { q?: string; status?: WhatsAppTemplate['status'] }
): Promise<WhatsAppTemplate[]> {
  const token = await getAccessToken();
  const pageSize = 100;
  const items: WhatsAppTemplate[] = [];
  let page = 1;
  let total = Infinity;

  while (items.length < total) {
    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
      sort: 'name_asc',
    });
    if (accountId) params.set('account_id', accountId);
    if (options?.q?.trim()) params.set('q', options.q.trim());
    if (options?.status) params.set('status', options.status);

    const response = await fetch(`${getBackendUrl()}/admin/comms/whatsapp/templates?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error('Failed to load WhatsApp templates.');
    }
    const payload = (await response.json()) as WhatsAppTemplatesPagePayload;
    const rows = payload.items ?? [];
    items.push(...rows.map(mapWhatsAppTemplate));
    total = payload.total ?? items.length;
    if (rows.length === 0) break;
    page += 1;
    if (page > 50) break;
  }

  return items;
}
