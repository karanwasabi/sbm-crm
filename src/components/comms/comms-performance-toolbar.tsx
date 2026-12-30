'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useTransition } from 'react';
import { ActiveFilterTag } from '@/components/ui/active-filter-tag';
import { Card } from '@/components/ui/card';
import { FilterChip } from '@/components/ui/filter-chip';
import { useDebouncedSearchInput } from '@/hooks/use-debounced-search-input';
import { cn } from '@/lib/cn';
import {
  buildCommsPerformanceHref,
  COMMS_PERFORMANCE_RANGE_OPTIONS,
  COMMS_PERFORMANCE_VIEWS,
  commsPerformanceSortOptions,
  commsPerformanceStatusOptions,
  DEFAULT_COMMS_PERFORMANCE_FILTERS,
  type CommsPerformanceFilters,
} from '@/lib/comms-performance-query';

type CommsPerformanceToolbarProps = {
  filters: CommsPerformanceFilters;
  total: number;
};

export function CommsPerformanceToolbar({ filters, total }: CommsPerformanceToolbarProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const navigate = useCallback(
    (href: string) => {
      startTransition(() => {
        router.push(href);
      });
    },
    [router]
  );

  const pushPatch = useCallback(
    (patch: Partial<CommsPerformanceFilters>) => {
      navigate(buildCommsPerformanceHref(filters, patch));
    },
    [filters, navigate]
  );

  const onCommitSearch = useCallback(
    (trimmedQuery: string) => {
      navigate(buildCommsPerformanceHref(filters, { q: trimmedQuery }));
    },
    [filters, navigate]
  );

  const {
    value: draftQ,
    setValue: setDraftQ,
    inputRef,
    onBlur,
    onKeyDown,
  } = useDebouncedSearchInput({
    committedQuery: filters.q,
    debounceMs: 400,
    onCommit: onCommitSearch,
  });

  const statusOptions = commsPerformanceStatusOptions(filters.view);
  const sortOptions = commsPerformanceSortOptions(filters.view);
  const showClassification = filters.view === 'campaigns' || filters.view === 'templates' || filters.view === 'sends';
  const secondaryActive = Boolean(filters.q || filters.status || filters.classification);

  const searchPlaceholder =
    filters.view === 'sends' || filters.view === 'issues'
      ? 'Search recipient, subject, or template…'
      : filters.view === 'automations'
        ? 'Search workflow name…'
        : 'Search template or sender…';

  return (
    <Card padding="none" className={cn('mb-4 overflow-hidden', pending && 'opacity-70')}>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-canvas-cool px-4 py-3">
        {COMMS_PERFORMANCE_VIEWS.map((view) => (
          <FilterChip
            key={view.value}
            active={filters.view === view.value}
            onClick={() => pushPatch({ view: view.value })}
          >
            {view.label}
          </FilterChip>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex w-full max-w-96 min-w-[220px] flex-1 items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.25 shadow-sm">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="search"
            value={draftQ}
            onChange={(event) => setDraftQ(event.target.value)}
            onBlur={onBlur}
            onKeyDown={onKeyDown}
            placeholder={searchPlaceholder}
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 border-none bg-transparent text-[13px] font-medium text-slate-700 outline-none placeholder:text-slate-400"
          />
        </div>

        {filters.view !== 'automations' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {COMMS_PERFORMANCE_RANGE_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                active={filters.range === option.value}
                onClick={() => pushPatch({ range: option.value })}
              >
                {option.label}
              </FilterChip>
            ))}
          </div>
        ) : null}

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          Sort
          <select
            value={filters.sort}
            onChange={(event) => pushPatch({ sort: event.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[13px] font-medium text-slate-700 outline-none"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <p className="ml-auto shrink-0 text-xs font-semibold text-slate-500">
          {total.toLocaleString('en-IN')} matching
        </p>
      </div>

      {statusOptions.length > 0 || showClassification ? (
        <div className="flex flex-wrap items-center gap-3 bg-white px-4 py-2.5">
          {statusOptions.length > 0 ? (
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
              <FilterChip active={filters.status === ''} onClick={() => pushPatch({ status: '' })}>
                All
              </FilterChip>
              {statusOptions.map((option) => (
                <FilterChip
                  key={option.value}
                  active={filters.status === option.value}
                  onClick={() => pushPatch({ status: option.value })}
                >
                  {option.label}
                </FilterChip>
              ))}
            </div>
          ) : null}
          {showClassification ? (
            <div className="flex items-center gap-1.5">
              <FilterChip active={filters.classification === ''} onClick={() => pushPatch({ classification: '' })}>
                All types
              </FilterChip>
              <FilterChip
                active={filters.classification === 'marketing'}
                onClick={() => pushPatch({ classification: 'marketing' })}
              >
                Marketing
              </FilterChip>
              <FilterChip
                active={filters.classification === 'transactional'}
                onClick={() => pushPatch({ classification: 'transactional' })}
              >
                Transactional
              </FilterChip>
            </div>
          ) : null}
        </div>
      ) : null}

      {secondaryActive ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-2.5">
          {filters.q ? (
            <ActiveFilterTag label="Search" value={filters.q} onDismiss={() => pushPatch({ q: '' })} />
          ) : null}
          {filters.status ? (
            <ActiveFilterTag label="Status" value={filters.status} onDismiss={() => pushPatch({ status: '' })} />
          ) : null}
          {filters.classification ? (
            <ActiveFilterTag
              label="Type"
              value={filters.classification}
              onDismiss={() => pushPatch({ classification: '' })}
            />
          ) : null}
          <button
            type="button"
            className="text-xs font-semibold text-brand"
            onClick={() =>
              navigate(
                buildCommsPerformanceHref({
                  ...DEFAULT_COMMS_PERFORMANCE_FILTERS,
                  view: filters.view,
                  range: filters.range,
                })
              )
            }
          >
            Clear filters
          </button>
        </div>
      ) : null}
    </Card>
  );
}
