import { describe, expect, it } from 'vitest';
import type { Automation } from '@/lib/automation-types';
import {
  buildCommsAutomationsHref,
  filterAndSortAutomations,
  parseCommsAutomationFilters,
} from '@/lib/comms-automations-query';

function automation(partial: Partial<Automation> & Pick<Automation, 'id' | 'name'>): Automation {
  return {
    description: '',
    channel: 'email',
    triggerType: 'lead_created',
    triggerConfig: {},
    graphJson: { nodes: [], edges: [] },
    status: 'draft',
    graphVersion: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...partial,
  };
}

describe('parseCommsAutomationFilters', () => {
  it('parses search, status, trigger, channel, and sort', () => {
    expect(
      parseCommsAutomationFilters({
        q: 'welcome',
        status: 'active',
        trigger: 'stage_changed',
        channel: 'whatsapp',
        sort: 'name_asc',
      })
    ).toEqual({
      q: 'welcome',
      status: 'active',
      trigger: 'stage_changed',
      channel: 'whatsapp',
      sort: 'name_asc',
    });
  });

  it('falls back to recently edited when sort is unknown', () => {
    expect(parseCommsAutomationFilters({ sort: 'nope' }).sort).toBe('updated_at_desc');
  });
});

describe('filterAndSortAutomations', () => {
  const rows = [
    automation({
      id: '1',
      name: 'Welcome email',
      description: 'New member',
      triggerType: 'stage_changed',
      status: 'active',
      updatedAt: '2026-12-10T00:00:00Z',
    }),
    automation({
      id: '2',
      name: 'Checkout nudge',
      channel: 'whatsapp',
      triggerType: 'checkout_started',
      status: 'draft',
      updatedAt: '2026-12-20T00:00:00Z',
    }),
  ];

  it('searches name, description, and trigger label', () => {
    expect(filterAndSortAutomations(rows, parseCommsAutomationFilters({ q: 'member' })).map((row) => row.id)).toEqual([
      '1',
    ]);
    expect(
      filterAndSortAutomations(rows, parseCommsAutomationFilters({ q: 'checkout started' })).map((row) => row.id)
    ).toEqual(['2']);
  });

  it('filters by status, trigger, and channel', () => {
    expect(
      filterAndSortAutomations(rows, parseCommsAutomationFilters({ status: 'draft', channel: 'whatsapp' })).map(
        (row) => row.id
      )
    ).toEqual(['2']);
  });

  it('sorts by name and recently edited', () => {
    expect(
      filterAndSortAutomations(rows, parseCommsAutomationFilters({ sort: 'name_asc' })).map((row) => row.name)
    ).toEqual(['Checkout nudge', 'Welcome email']);
    expect(filterAndSortAutomations(rows, parseCommsAutomationFilters({})).map((row) => row.id)).toEqual(['2', '1']);
  });
});

describe('buildCommsAutomationsHref', () => {
  it('omits the default sort', () => {
    expect(buildCommsAutomationsHref(parseCommsAutomationFilters({ q: 'welcome' }))).toBe(
      '/communications/automations?q=welcome'
    );
  });
});
