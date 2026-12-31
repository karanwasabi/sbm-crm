'use client';

import { memo, useEffect, useRef } from 'react';
import { LeadTableTimestamp } from '@/components/crm/lead-timestamp';
import { MarketingContactBadge } from '@/components/comms/marketing-contact-badge';
import { LeadDatabasePagination } from '@/components/crm/lead-database-pagination';
import { LeadDatabaseSelectionControls } from '@/components/crm/lead-database-selection-controls';
import { useLeadDatabaseSelection } from '@/components/crm/lead-database-selection-context';
import { TruncatedContainerTooltip, TruncatedWithTooltip } from '@/components/crm/truncated-with-tooltip';
import { SortableHeader } from '@/components/crm/lead-database-sortable-header';
import { StarBalanceLines } from '@/components/crm/star-balance-lines';
import { MemberKindPill } from '@/components/ui/member-kind-pill';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from '@/components/crm/data-table';
import { ResponsiveList } from '@/components/crm/responsive-list';
import { CrmTableLink } from '@/components/layout/crm/crm-table-link';
import { Card } from '@/components/ui/card';
import { Pill } from '@/components/ui/pill';
import { StagePill } from '@/components/ui/stage-pill';
import { formatAccessUntilCountdown } from '@/lib/access-until-display';
import type { LeadDatabaseFilters } from '@/lib/lead-database-url';
import { leadDatabaseRangeLabel } from '@/lib/lead-display';
import { tagSlugToLabel } from '@/lib/lead-tags';
import { takeControlTierLabel } from '@/lib/take-control-tier';
import type { Lead, LeadListResult, LeadSummary } from '@/types/crm';

type LeadDatabaseTableSectionProps = {
  listResult: LeadListResult;
  summary: LeadSummary;
  filters: LeadDatabaseFilters;
  loadError?: string | null;
};

function LeadDatabaseTableColGroup({
  showReferrerCoach,
  showEventRegistered,
}: {
  showReferrerCoach: boolean;
  showEventRegistered: boolean;
}) {
  if (!showReferrerCoach && !showEventRegistered) {
    return (
      <colgroup>
        <col style={{ width: '2%' }} />
        <col style={{ width: '11%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '7%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '7%' }} />
        <col style={{ width: '7%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '10%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '5%' }} />
      </colgroup>
    );
  }

  if (!showReferrerCoach && showEventRegistered) {
    return (
      <colgroup>
        <col style={{ width: '2%' }} />
        <col style={{ width: '11%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '10%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '6%' }} />
      </colgroup>
    );
  }

  if (showReferrerCoach && !showEventRegistered) {
    return (
      <colgroup>
        <col style={{ width: '2%' }} />
        <col style={{ width: '10%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '6%' }} />
        <col style={{ width: '12%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '5%' }} />
      </colgroup>
    );
  }

  return (
    <colgroup>
      <col style={{ width: '2%' }} />
      <col style={{ width: '10%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '4%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '6%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '6%' }} />
      <col style={{ width: '6%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '11%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '5%' }} />
      <col style={{ width: '5%' }} />
    </colgroup>
  );
}

const leadDbHeaderCell = 'px-2 py-2';
const leadDbCell = 'overflow-hidden px-2 py-2.5';

export function LeadDatabaseTableSection({
  listResult,
  summary,
  filters,
  loadError = null,
}: LeadDatabaseTableSectionProps) {
  const { items: leads, total, page, pageSize, totalPages } = listResult;
  const { togglePage, pageSelectionState, isSelected, toggleLead } = useLeadDatabaseSelection();
  const pageState = pageSelectionState(leads);
  const showReferrerCoach = filters.referrerCoaches.length > 0;
  const showEventRegistered =
    filters.eventSlotIds.length > 0 ||
    filters.eventIds.length > 0 ||
    Boolean(filters.registeredFrom || filters.registeredTo);
  const columnCount = 16 + (showReferrerCoach ? 1 : 0) + (showEventRegistered ? 1 : 0);

  return (
    <>
      {loadError ? (
        <Card className="border-danger-press/30 bg-danger/5 p-4 text-sm text-danger-press">
          Could not load leads: {loadError}. Your data is still in the database — this is usually a backend or migration
          issue, not deleted records.
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <p className="text-[13px] font-semibold text-slate-600">
          {leadDatabaseRangeLabel(total, page, pageSize)}
          {total !== summary.total ? (
            <span className="ml-1 font-normal text-slate-500">
              ({summary.total.toLocaleString('en-IN')} total in database)
            </span>
          ) : null}
        </p>
        <LeadDatabaseSelectionControls filters={filters} filteredTotal={total} />
      </div>

      <ResponsiveList
        mobile={
          leads.length === 0 ? (
            <Card className="py-10 text-center text-sm text-slate-500">No leads match these filters.</Card>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 px-1">
                <PageSelectCheckbox
                  checked={pageState === 'all'}
                  indeterminate={pageState === 'some'}
                  disabled={leads.length === 0}
                  onChange={(checked) => togglePage(leads, checked)}
                />
                <span className="text-[11px] font-semibold text-slate-500">Select page</span>
              </div>
              {leads.map((lead) => (
                <LeadMobileCard
                  key={lead.id}
                  lead={lead}
                  showEventRegistered={showEventRegistered}
                  selected={isSelected(lead.id)}
                  onToggle={toggleLead}
                />
              ))}
            </div>
          )
        }
        desktop={
          <Card padding="none">
            <DataTable tableClassName="w-full min-w-[1280px] table-fixed">
              <LeadDatabaseTableColGroup
                showReferrerCoach={showReferrerCoach}
                showEventRegistered={showEventRegistered}
              />
              <DataTableHead>
                <DataTableHeaderCell className={`${leadDbHeaderCell} pl-3`}>
                  <PageSelectCheckbox
                    checked={pageState === 'all'}
                    indeterminate={pageState === 'some'}
                    disabled={leads.length === 0}
                    onChange={(checked) => togglePage(leads, checked)}
                  />
                </DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>
                  <SortableHeader label="Name" sortKey="name" filters={filters} />
                </DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Stage</DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Marketing</DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Program</DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Plan</DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Batch</DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Stars</DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Access until</DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Geography</DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Source</DataTableHeaderCell>
                {showReferrerCoach ? (
                  <DataTableHeaderCell className={leadDbHeaderCell}>Referrer&apos;s coach</DataTableHeaderCell>
                ) : null}
                <DataTableHeaderCell className={leadDbHeaderCell}>Tags</DataTableHeaderCell>
                {showEventRegistered ? (
                  <DataTableHeaderCell className={leadDbHeaderCell}>Registered</DataTableHeaderCell>
                ) : null}
                <DataTableHeaderCell className={leadDbHeaderCell}>
                  <SortableHeader label="Added" sortKey="created_at" filters={filters} />
                </DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>Converted</DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>
                  <SortableHeader label="Updated" sortKey="updated_at" filters={filters} />
                </DataTableHeaderCell>
                <DataTableHeaderCell className={leadDbHeaderCell}>{'\u00a0'}</DataTableHeaderCell>
              </DataTableHead>
              <DataTableBody>
                {leads.length === 0 ? (
                  <DataTableRow>
                    <DataTableCell colSpan={columnCount} className="py-10 text-center text-sm text-slate-500">
                      No leads match these filters.
                    </DataTableCell>
                  </DataTableRow>
                ) : (
                  leads.map((lead) => (
                    <LeadRow
                      key={lead.id}
                      lead={lead}
                      showReferrerCoach={showReferrerCoach}
                      showEventRegistered={showEventRegistered}
                      selected={isSelected(lead.id)}
                      onToggle={toggleLead}
                    />
                  ))
                )}
              </DataTableBody>
            </DataTable>
          </Card>
        }
      />

      <LeadDatabasePagination filters={filters} total={total} page={page} pageSize={pageSize} totalPages={totalPages} />
    </>
  );
}

function PageSelectCheckbox({
  checked,
  indeterminate,
  disabled,
  onChange,
}: {
  checked: boolean;
  indeterminate: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={inputRef}
      type="checkbox"
      className="h-3.5 w-3.5 accent-brand"
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
      aria-label="Select all leads on this page"
    />
  );
}

const LeadMobileCard = memo(function LeadMobileCard({
  lead,
  showEventRegistered,
  selected,
  onToggle,
}: {
  lead: Lead;
  showEventRegistered: boolean;
  selected: boolean;
  onToggle: (lead: Lead) => void;
}) {
  return (
    <Card className="p-3">
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 shrink-0 accent-brand"
          checked={selected}
          onChange={() => onToggle(lead)}
          aria-label={`Select ${lead.name}`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-slate-800">{lead.name}</p>
              <p className="truncate text-[12px] text-slate-500">{lead.email}</p>
              {lead.phone ? <p className="truncate text-[12px] text-slate-500">{lead.phone}</p> : null}
            </div>
            <StagePill stage={lead.stage} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {lead.batch ? <Pill tone="neutral">{lead.batch}</Pill> : null}
            {takeControlTierLabel(lead.takeControlTier) ? (
              <Pill tone="brand">{takeControlTierLabel(lead.takeControlTier)}</Pill>
            ) : null}
            {lead.memberKind === 'renewal' || lead.memberKind === 'returnee' ? (
              <MemberKindPill kind={lead.memberKind} />
            ) : null}
            {lead.unseenSuggestionCount > 0 ? (
              <span className="text-[10px] font-bold text-brand">{lead.unseenSuggestionCount} unseen</span>
            ) : null}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            {showEventRegistered && lead.eventRegisteredAt ? (
              <LeadTableTimestamp iso={lead.eventRegisteredAt} />
            ) : (
              <LeadTableTimestamp iso={lead.updatedAt} />
            )}
            <CrmTableLink
              href={`/customers/${lead.id}`}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border-b-2 border-b-slate-200 bg-white px-3 py-2 text-[12px] font-semibold text-brand no-underline shadow-sm"
            >
              View
            </CrmTableLink>
          </div>
        </div>
      </div>
    </Card>
  );
});

const LeadRow = memo(function LeadRow({
  lead,
  showReferrerCoach,
  showEventRegistered,
  selected,
  onToggle,
}: {
  lead: Lead;
  showReferrerCoach: boolean;
  showEventRegistered: boolean;
  selected: boolean;
  onToggle: (lead: Lead) => void;
}) {
  const referrerCoachLabel = lead.referrerCoachName?.trim() || 'Unassigned';

  return (
    <DataTableRow>
      <DataTableCell className={`${leadDbCell} pl-3`}>
        <input
          type="checkbox"
          className="h-3.5 w-3.5 accent-brand"
          checked={selected}
          onChange={() => onToggle(lead)}
          aria-label={`Select ${lead.name}`}
        />
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <TruncatedWithTooltip text={lead.name} className="font-semibold text-slate-800" />
        {lead.memberKind === 'renewal' || lead.memberKind === 'returnee' || lead.latestRenewalDuration ? (
          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            {lead.memberKind === 'renewal' || lead.memberKind === 'returnee' ? (
              <MemberKindPill kind={lead.memberKind} />
            ) : null}
            {lead.latestRenewalDuration ? (
              <Pill tone="brand" className="text-[10px] tracking-wide normal-case">
                Renewed · {lead.latestRenewalDuration}
              </Pill>
            ) : null}
          </div>
        ) : null}
        <TruncatedWithTooltip text={lead.email} className="text-[11px] text-slate-500" />
        {lead.dedup && <span className="text-[10px] font-bold text-danger-press">Possible duplicate</span>}
        {lead.phoneDuplicate && (
          <span className="text-[10px] font-bold text-danger-press">
            Phone duplicate{lead.phoneDuplicateCount > 1 ? ` (${lead.phoneDuplicateCount})` : ''}
          </span>
        )}
        {lead.unseenSuggestionCount > 0 && (
          <span className="text-[10px] font-bold text-brand">{lead.unseenSuggestionCount} unseen update(s)</span>
        )}
        {!lead.enriched && lead.medium !== 'offline' && (
          <span className="text-[10px] font-bold text-motivation">Needs enrichment</span>
        )}
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <StagePill stage={lead.stage} />
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <MarketingContactBadge status={lead.marketingContactStatus} />
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <TruncatedWithTooltip text={lead.interest} className="font-semibold" />
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        {takeControlTierLabel(lead.takeControlTier) ? (
          <Pill tone="brand" className="max-w-full truncate tracking-wide normal-case">
            {takeControlTierLabel(lead.takeControlTier)}
          </Pill>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <TruncatedWithTooltip text={lead.batch} />
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <StarBalanceLines earned={lead.starsEarned} available={lead.starsAvailable} value={lead.starsValue} />
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <TruncatedWithTooltip
          text={formatAccessUntilCountdown(lead.membershipEndsAt)}
          className={lead.membershipEndsAt ? undefined : 'text-slate-400'}
        />
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <TruncatedWithTooltip text={lead.location || '—'} className={lead.location ? undefined : 'text-slate-400'} />
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <TruncatedWithTooltip
          text={lead.sourceLabel || '—'}
          className={lead.sourceLabel ? undefined : 'text-slate-400'}
        />
      </DataTableCell>
      {showReferrerCoach ? (
        <DataTableCell className={leadDbCell}>
          <TruncatedWithTooltip
            text={referrerCoachLabel}
            className={lead.referrerCoachName ? 'font-semibold text-slate-700' : 'text-slate-400'}
          />
        </DataTableCell>
      ) : null}
      <DataTableCell className={`${leadDbCell} align-top`}>
        <TruncatedContainerTooltip className="flex flex-wrap gap-1" tooltip={lead.tags.map(tagSlugToLabel).join(' · ')}>
          {lead.tags.length === 0 ? (
            <span className="text-[10px] text-slate-400">—</span>
          ) : (
            lead.tags.map((tag) => (
              <Pill key={tag} tone="brand" className="px-2 py-0.5 text-[9px] tracking-wide">
                {tagSlugToLabel(tag)}
              </Pill>
            ))
          )}
        </TruncatedContainerTooltip>
      </DataTableCell>
      {showEventRegistered ? (
        <DataTableCell className={leadDbCell}>
          {lead.eventRegisteredAt ? (
            <LeadTableTimestamp iso={lead.eventRegisteredAt} />
          ) : (
            <span className="text-slate-400">—</span>
          )}
        </DataTableCell>
      ) : null}
      <DataTableCell className={leadDbCell}>
        <LeadTableTimestamp iso={lead.addedAt} />
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        {lead.convertedAt ? <LeadTableTimestamp iso={lead.convertedAt} /> : <span className="text-slate-400">—</span>}
      </DataTableCell>
      <DataTableCell className={leadDbCell}>
        <LeadTableTimestamp iso={lead.updatedAt} />
      </DataTableCell>
      <DataTableCell className={`${leadDbCell} pr-3 text-right`}>
        <CrmTableLink
          href={`/customers/${lead.id}`}
          className="inline-flex items-center justify-center rounded-xl border-b-2 border-b-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-brand no-underline shadow-sm hover:bg-slate-50"
        >
          View
        </CrmTableLink>
      </DataTableCell>
    </DataTableRow>
  );
});
