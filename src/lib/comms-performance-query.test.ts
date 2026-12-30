import { describe, expect, it } from 'vitest';
import {
  buildCommsPerformanceHref,
  clampCommsPerformancePage,
  parseCommsPerformanceFilters,
} from '@/lib/comms-performance-query';

describe('parseCommsPerformanceFilters', () => {
  it('defaults to campaigns over the last 30 days', () => {
    expect(parseCommsPerformanceFilters({})).toMatchObject({
      view: 'campaigns',
      range: '30d',
      sort: 'created_at_desc',
      page: 1,
    });
  });

  it('resets an invalid sort when the view changes', () => {
    const filters = parseCommsPerformanceFilters({ view: 'templates', sort: 'created_at_desc' });
    expect(filters.sort).toBe('send_count_desc');
  });
});

describe('buildCommsPerformanceHref', () => {
  it('omits default campaign filters from the URL', () => {
    expect(buildCommsPerformanceHref(parseCommsPerformanceFilters({}))).toBe('/communications/email/performance');
  });

  it('keeps view and search in the query string', () => {
    const href = buildCommsPerformanceHref(parseCommsPerformanceFilters({}), {
      view: 'sends',
      q: 'welcome',
    });
    expect(href).toContain('view=sends');
    expect(href).toContain('q=welcome');
  });
});

describe('clampCommsPerformancePage', () => {
  it('clamps past the last page', () => {
    expect(clampCommsPerformancePage(9, 50, 25)).toBe(2);
  });
});
