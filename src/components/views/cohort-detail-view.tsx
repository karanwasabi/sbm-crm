'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Archive,
  ArrowRightLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Globe2,
  Lock,
  MapPin,
  MoreVertical,
  Pencil,
  Search,
  Tags,
  Trash2,
  UserRound,
  UserRoundPlus,
  Users,
  X,
} from 'lucide-react';
import { CustomerDetailSkeleton } from '@/components/loading/customer-detail-skeleton';
import { GenericCrmPageSkeleton } from '@/components/loading/crm-page-skeleton';
import { useCrmNavigate } from '@/hooks/use-crm-navigate';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from '@/components/crm/data-table';
import { ResponsiveList } from '@/components/crm/responsive-list';
import { filterPopoverTriggerClass } from '@/components/crm/filter-popover-trigger';
import { StarBalanceFilterPopover } from '@/components/crm/lead-database-unredeemed-stars-filter';
import { StarBalanceLines } from '@/components/crm/star-balance-lines';
import { accessExpiryLabel, matchesAccessExpiry } from '@/lib/access-expiry';
import { cohortMembershipEndsExclusive } from '@/lib/cohort-membership-display';
import { memberMatchesStarFilter, starBalanceFilterLabel } from '@/lib/star-balance';
import { RENEWAL_EXPIRY_FILTERS } from '@/lib/renewal-display';
import { LeadTableTimestamp } from '@/components/crm/lead-timestamp';
import { CohortAssignCoachDialog } from '@/components/programs/cohort-assign-coach-dialog';
import { CohortAutoAssignCoachesDialog } from '@/components/programs/cohort-auto-assign-coaches-dialog';
import { CohortBulkSendButton } from '@/components/programs/cohort-bulk-send-button';
import { CohortEditDialog } from '@/components/programs/cohort-edit-dialog';
import { CohortExportButton } from '@/components/programs/cohort-export-button';
import { CohortPushBroadcastButton } from '@/components/programs/cohort-push-broadcast-button';
import { CohortScheduledPushList } from '@/components/programs/cohort-scheduled-push-list';
import { CohortTransferDialog } from '@/components/programs/cohort-transfer-dialog';
import { TrialMemberTable } from '@/components/programs/trial-member-table';
import { CrmPageLayout } from '@/components/layout/crm/crm-page-layout';
import { ActiveFilterTag } from '@/components/ui/active-filter-tag';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Pill } from '@/components/ui/pill';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SectionHead } from '@/components/ui/section-head';
import { StagePill } from '@/components/ui/stage-pill';
import { useToast } from '@/components/ui/toast';
import {
  archiveCohortAction,
  deleteCohortAction,
  lockCohortAction,
  patchCohortIsDemoAction,
  patchCohortIsLiveAction,
  patchCohortPointAEnabledAction,
} from '@/app/(crm)/programs/actions';
import { cohortHeaderAccent, formatCohortStartDateLong, cohortStartDateReached } from '@/lib/cohort-display';
import { cohortMembershipDurationDisplay, cohortMembershipEndsDisplay } from '@/lib/cohort-membership-display';
import { takeControlTierLabel } from '@/lib/take-control-tier';
import {
  buildCohortDetailHref,
  cohortMemberListQueryKey,
  mergeCohortMemberListQuery,
  type CohortMemberListQuery,
  type CohortMemberSortKey,
  type CohortMemberSortOrder,
} from '@/lib/cohort-member-query';
import { isTrialCohortDetail, partitionTrialMembers } from '@/lib/trial-cohort-display';
import { useDebouncedSearchInput } from '@/hooks/use-debounced-search-input';
import { cn } from '@/lib/cn';
import type { CohortDetail, CohortMember, CohortSummary } from '@/types/crm';
import { MEAL_OPTIONS, SEX_OPTIONS } from '@/types/profile';
import type { EmailTemplate, StaffMember, WhatsAppTemplate } from '@/utils/api';

type CohortDetailViewProps = {
  cohort: CohortDetail;
  members: CohortMember[];
  listQuery: CohortMemberListQuery;
  transferTargets: CohortSummary[];
  coaches: StaffMember[];
  emailTemplates: EmailTemplate[];
  whatsappTemplates: WhatsAppTemplate[];
  whatsappSendsEnabled?: boolean;
  canManagePointA?: boolean;
  canLockCohort?: boolean;
  isSuperadmin?: boolean;
};

const UNSPECIFIED_FILTER = 'unspecified';

const STATUS_FILTER_OPTIONS = [
  { id: 'newbie', label: 'Newbie' },
  { id: 'renewal', label: 'Renewal' },
  { id: 'returnee', label: 'Returnee' },
  { id: 'member', label: 'Member' },
] as const;

const ONBOARDING_FILTER_OPTIONS = [
  { id: 'completed', label: 'Complete' },
  { id: 'incomplete', label: 'Incomplete' },
] as const;

type ActiveStatusId = (typeof STATUS_FILTER_OPTIONS)[number]['id'];
type OnboardingFilterId = (typeof ONBOARDING_FILTER_OPTIONS)[number]['id'];

function activeMemberStatusId(member: CohortMember): ActiveStatusId {
  if (member.memberKind === 'returnee') return 'returnee';
  if (member.memberKind === 'renewal') return 'renewal';
  if (member.lifecycleStage?.trim() === 'newbie') return 'newbie';
  return 'member';
}

function onboardingFilterId(member: CohortMember): OnboardingFilterId {
  return member.onboardingCompletedAt ? 'completed' : 'incomplete';
}

function displayOrDash(value: string): string {
  const trimmed = value.trim();
  return trimmed || '—';
}

function formatBodyMetric(value: number | null | undefined, suffix: string): string {
  if (value == null || value <= 0) return '—';
  return `${value.toFixed(1)} ${suffix}`;
}

function formatHeightFeetInches(member: CohortMember): string {
  if (member.heightFt == null || member.heightIn == null) return '—';
  if (member.heightFt <= 0 && member.heightIn <= 0) return '—';
  return `${member.heightFt}' ${member.heightIn}"`;
}

function mealPreferenceDisplay(member: CohortMember): string {
  const value = member.mealPreference?.trim();
  if (!value) return '';
  return MEAL_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

function countryDisplay(member: CohortMember): string {
  return member.countryName.trim() || member.countryCode.trim();
}

function timezoneDisplay(member: CohortMember): string {
  return member.timezoneLabel.trim() || member.timezoneId.trim();
}

function sexDisplay(member: CohortMember): string {
  const value = member.sex?.trim();
  if (!value) return '';
  return SEX_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

function MemberTableColGroup({ withActions, showBodyMetrics }: { withActions: boolean; showBodyMetrics?: boolean }) {
  return (
    <colgroup>
      <col style={{ minWidth: 40 }} />
      <col style={{ minWidth: 200 }} />
      <col style={{ minWidth: 100 }} />
      <col style={{ minWidth: 110 }} />
      <col style={{ minWidth: 140 }} />
      <col style={{ minWidth: 120 }} />
      <col style={{ minWidth: 120 }} />
      <col style={{ minWidth: 110 }} />
      <col style={{ minWidth: 90 }} />
      <col style={{ minWidth: 120 }} />
      <col style={{ minWidth: 160 }} />
      <col style={{ minWidth: 150 }} />
      <col style={{ minWidth: 140 }} />
      <col style={{ minWidth: 170 }} />
      <col style={{ minWidth: 90 }} />
      <col style={{ minWidth: 120 }} />
      {showBodyMetrics ? (
        <>
          <col style={{ minWidth: 72 }} />
          <col style={{ minWidth: 100 }} />
          <col style={{ minWidth: 110 }} />
          <col style={{ minWidth: 72 }} />
          <col style={{ minWidth: 140 }} />
        </>
      ) : null}
      {withActions ? <col style={{ minWidth: 48 }} /> : null}
    </colgroup>
  );
}

function LocalSortableHeader({
  label,
  sortKey,
  activeKey,
  order,
  onSort,
}: {
  label: string;
  sortKey: CohortMemberSortKey;
  activeKey: CohortMemberSortKey;
  order: CohortMemberSortOrder;
  onSort: (key: CohortMemberSortKey) => void;
}) {
  const active = activeKey === sortKey;
  const Icon = !active ? ArrowUpDown : order === 'asc' ? ArrowUp : ArrowDown;

  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={cn(
        'inline-flex items-center gap-1 transition-colors hover:text-brand',
        active ? 'text-brand' : 'text-slate-600'
      )}
    >
      {label}
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

function ActiveMemberStatus({ member }: { member: CohortMember }) {
  const status = activeMemberStatusId(member);
  if (status === 'returnee') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase"
        style={{ background: '#CCFBF1', color: '#0F766E' }}
      >
        <span className="h-1 w-1 shrink-0 rounded-full" style={{ background: '#0F766E' }} />
        Returnee
      </span>
    );
  }
  if (status === 'renewal') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase"
        style={{ background: '#FFEDD5', color: '#C2410C' }}
      >
        <span className="h-1 w-1 shrink-0 rounded-full" style={{ background: '#C2410C' }} />
        Renewal
      </span>
    );
  }
  if (status === 'newbie') return <StagePill stage="newbie" />;
  return <StagePill stage="member" />;
}

function MemberRowMenu({ onTransfer }: { onTransfer: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        aria-label="More actions"
        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
        onClick={(event) => event.stopPropagation()}
      >
        <MoreVertical className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-40 p-1" onClick={(event) => event.stopPropagation()}>
        <button
          type="button"
          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50"
          onClick={() => {
            setOpen(false);
            onTransfer();
          }}
        >
          <ArrowRightLeft className="h-3.5 w-3.5 text-brand" />
          Transfer
        </button>
      </PopoverContent>
    </Popover>
  );
}

function CohortMultiFilterPopover({
  label,
  icon,
  options,
  selected,
  onChange,
  emptyLabel,
}: {
  label: string;
  icon: ReactNode;
  options: { value: string; label: string; count: number }[];
  selected: string[];
  onChange: (next: string[]) => void;
  emptyLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(selected);
  const selectedSet = useMemo(() => new Set(draft), [draft]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(selected);
      }}
    >
      <PopoverTrigger type="button" className={filterPopoverTriggerClass(selected.length > 0)}>
        {icon}
        {label}
        {selected.length > 0 ? ` (${selected.length})` : ''}
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4" align="start">
        <p className="text-sm font-semibold text-slate-800">Filter by {label.toLowerCase()}</p>
        <div className="mt-3 max-h-48 space-y-1 overflow-y-auto">
          {options.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-500">{emptyLabel}</p>
          ) : (
            options.map((option) => {
              const active = selectedSet.has(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm',
                    active ? 'bg-brand/10 font-semibold text-brand' : 'text-slate-700 hover:bg-slate-50'
                  )}
                  onClick={() =>
                    setDraft((current) =>
                      active ? current.filter((value) => value !== option.value) : [...current, option.value]
                    )
                  }
                >
                  <span className="truncate pr-2">{option.label}</span>
                  <span className="shrink-0 text-[10px] text-slate-400">{option.count.toLocaleString('en-IN')}</span>
                </button>
              );
            })
          )}
        </div>
        <div className="mt-4 flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              onChange(draft);
              setOpen(false);
            }}
          >
            Apply
          </Button>
          {selected.length > 0 || draft.length > 0 ? (
            <Button
              variant="light"
              size="sm"
              leftIcon={<X className="h-3.5 w-3.5" />}
              onClick={() => {
                setDraft([]);
                onChange([]);
                setOpen(false);
              }}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function MemberTable({
  title,
  subtitle,
  rows,
  deemphasized,
  transferColumn,
  showTransfer,
  selectedIds,
  onToggle,
  onToggleAll,
  onRowClick,
  onTransfer,
  sortable,
  sortKey,
  sortOrder,
  onSort,
  emptyMessage,
  statusMode,
  toolbar,
  coachTones,
  showBodyMetrics,
}: {
  title: string;
  subtitle: string;
  rows: CohortMember[];
  deemphasized?: boolean;
  transferColumn: boolean;
  showTransfer?: boolean;
  selectedIds: Set<string>;
  onToggle: (enrollmentId: string) => void;
  onToggleAll: (ids: string[], selected: boolean) => void;
  onRowClick: (member: CohortMember) => void;
  onTransfer: (member: CohortMember) => void;
  sortable?: boolean;
  sortKey?: CohortMemberSortKey;
  sortOrder?: CohortMemberSortOrder;
  onSort?: (key: CohortMemberSortKey) => void;
  emptyMessage?: string;
  statusMode: 'lifecycle' | 'grace' | 'paused' | 'lapsed' | 'transferred';
  toolbar?: ReactNode;
  coachTones: Map<string, (typeof COACH_PILL_TONES)[number]>;
  showBodyMetrics?: boolean;
}) {
  const columnCount = 16 + (showBodyMetrics ? 5 : 0) + (transferColumn ? 1 : 0);
  const rowIds = rows.map((row) => row.enrollmentId);
  const allSelected = rowIds.length > 0 && rowIds.every((id) => selectedIds.has(id));

  return (
    <Card padding="none" className={cn('overflow-hidden', deemphasized && 'opacity-75')}>
      <div className="px-5 pt-3 pb-2.5">
        <SectionHead title={title} subtitle={subtitle} className="mb-1.5" />
      </div>
      {toolbar}
      <ResponsiveList
        mobile={
          rows.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">
              {emptyMessage ?? 'No members in this section.'}
            </div>
          ) : (
            <div className="flex flex-col gap-2 px-3 pb-3">
              <div className="flex items-center gap-2 px-1">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(event) => onToggleAll(rowIds, event.target.checked)}
                  aria-label={`Select all in ${title}`}
                />
                <span className="text-[11px] font-semibold text-slate-500">Select page</span>
              </div>
              {rows.map((member) => (
                <button
                  key={member.enrollmentId}
                  type="button"
                  disabled={!member.leadId}
                  onClick={member.leadId ? () => onRowClick(member) : undefined}
                  className={cn(
                    'rounded-2xl border border-slate-100 bg-white p-3 text-left shadow-sm',
                    !member.leadId && 'cursor-default'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 shrink-0 accent-brand"
                      checked={selectedIds.has(member.enrollmentId)}
                      onChange={() => onToggle(member.enrollmentId)}
                      onClick={(event) => event.stopPropagation()}
                      aria-label={`Select ${member.memberName}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-extrabold text-white">
                          {member.memberInitials}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">{member.memberName}</p>
                          <p className="truncate text-[12px] text-slate-500">{member.email}</p>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {statusMode === 'transferred' ? (
                          <Pill tone="neutral">Transferred</Pill>
                        ) : statusMode === 'lapsed' ? (
                          <Pill tone="neutral">Lapsed</Pill>
                        ) : statusMode === 'grace' ? (
                          <Pill tone="warn">Grace</Pill>
                        ) : statusMode === 'paused' ? (
                          <Pill tone="brand">Paused</Pill>
                        ) : (
                          <ActiveMemberStatus member={member} />
                        )}
                        {member.onboardingCompletedAt ? (
                          <Pill tone="success">Onboarded</Pill>
                        ) : (
                          <Pill tone="warn">Onboarding</Pill>
                        )}
                        {takeControlTierLabel(member.takeControlTier) ? (
                          <Pill tone="brand">{takeControlTierLabel(member.takeControlTier)}</Pill>
                        ) : null}
                      </div>
                      {member.whatsapp ? (
                        <p className="mt-2 truncate text-[12px] text-slate-600">{member.whatsapp}</p>
                      ) : null}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )
        }
        desktop={
          <div className="overflow-x-auto">
            <DataTable tableClassName="min-w-[1700px]">
              <MemberTableColGroup withActions={transferColumn} showBodyMetrics={showBodyMetrics} />
              <DataTableHead>
                <DataTableHeaderCell>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(event) => onToggleAll(rowIds, event.target.checked)}
                    aria-label={`Select all in ${title}`}
                  />
                </DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="Member"
                      sortKey="name"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'Member'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>Status</DataTableHeaderCell>
                <DataTableHeaderCell>Onboarding</DataTableHeaderCell>
                <DataTableHeaderCell>Stars</DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="Coach"
                      sortKey="coach"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'Coach'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="WhatsApp"
                      sortKey="whatsapp"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'WhatsApp'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="City"
                      sortKey="city"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'City'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>Sex</DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="Country"
                      sortKey="country"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'Country'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="Timezone"
                      sortKey="timezone"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'Timezone'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="Plan"
                      sortKey="plan"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'Plan'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="Duration"
                      sortKey="duration"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'Duration'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="Membership ends"
                      sortKey="membershipEnds"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'Membership ends'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="Extended"
                      sortKey="extended"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'Extended'
                  )}
                </DataTableHeaderCell>
                <DataTableHeaderCell>
                  {sortable && sortKey && sortOrder && onSort ? (
                    <LocalSortableHeader
                      label="Enrolled"
                      sortKey="enrolled"
                      activeKey={sortKey}
                      order={sortOrder}
                      onSort={onSort}
                    />
                  ) : (
                    'Enrolled'
                  )}
                </DataTableHeaderCell>
                {showBodyMetrics ? (
                  <>
                    <DataTableHeaderCell>Age</DataTableHeaderCell>
                    <DataTableHeaderCell>Height</DataTableHeaderCell>
                    <DataTableHeaderCell>Initial weight</DataTableHeaderCell>
                    <DataTableHeaderCell>BMI</DataTableHeaderCell>
                    <DataTableHeaderCell>Meal preference</DataTableHeaderCell>
                  </>
                ) : null}
                {transferColumn ? <DataTableHeaderCell className="text-right">{'\u00a0'}</DataTableHeaderCell> : null}
              </DataTableHead>
              <DataTableBody>
                {rows.length === 0 ? (
                  <DataTableRow>
                    <DataTableCell colSpan={columnCount} className="py-10 text-center text-sm text-slate-500">
                      {emptyMessage ?? 'No members in this section.'}
                    </DataTableCell>
                  </DataTableRow>
                ) : (
                  rows.map((member) => (
                    <DataTableRow
                      key={member.enrollmentId}
                      onClick={member.leadId ? () => onRowClick(member) : undefined}
                    >
                      <DataTableCell>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(member.enrollmentId)}
                          onChange={() => onToggle(member.enrollmentId)}
                          onClick={(event) => event.stopPropagation()}
                          aria-label={`Select ${member.memberName}`}
                        />
                      </DataTableCell>
                      <DataTableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-extrabold text-white">
                            {member.memberInitials}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-slate-800">{member.memberName}</div>
                            <div className="truncate text-[11px] text-slate-500">{member.email}</div>
                          </div>
                        </div>
                      </DataTableCell>
                      <DataTableCell>
                        {statusMode === 'transferred' ? (
                          <Pill tone="neutral">Transferred</Pill>
                        ) : statusMode === 'lapsed' ? (
                          <Pill tone="neutral">Lapsed</Pill>
                        ) : statusMode === 'grace' ? (
                          <Pill tone="warn">Grace</Pill>
                        ) : statusMode === 'paused' ? (
                          <Pill tone="brand">Paused</Pill>
                        ) : (
                          <ActiveMemberStatus member={member} />
                        )}
                      </DataTableCell>
                      <DataTableCell>
                        {member.onboardingCompletedAt ? (
                          <Pill tone="success">Complete</Pill>
                        ) : (
                          <Pill tone="warn">Incomplete</Pill>
                        )}
                      </DataTableCell>
                      <DataTableCell>
                        <StarBalanceLines
                          earned={member.starsEarned}
                          available={member.starsAvailable}
                          value={member.starsValue}
                        />
                      </DataTableCell>
                      <DataTableCell>
                        <CoachNamePill name={member.coachName} coachUserId={member.coachUserId} tones={coachTones} />
                      </DataTableCell>
                      <DataTableCell className="text-slate-600">{displayOrDash(member.whatsapp)}</DataTableCell>
                      <DataTableCell className="text-slate-600">{displayOrDash(member.city)}</DataTableCell>
                      <DataTableCell className="text-slate-600">{displayOrDash(sexDisplay(member))}</DataTableCell>
                      <DataTableCell className="text-slate-600">{displayOrDash(countryDisplay(member))}</DataTableCell>
                      <DataTableCell className="text-slate-600">
                        <span className="block max-w-[180px] truncate" title={timezoneDisplay(member) || undefined}>
                          {displayOrDash(timezoneDisplay(member))}
                        </span>
                      </DataTableCell>
                      <DataTableCell className="text-slate-600">
                        {takeControlTierLabel(member.takeControlTier) ?? '—'}
                      </DataTableCell>
                      <DataTableCell className="text-slate-600">
                        <span className="block max-w-[160px] truncate" title={cohortMembershipDurationDisplay(member)}>
                          {cohortMembershipDurationDisplay(member)}
                        </span>
                      </DataTableCell>
                      <DataTableCell className="text-slate-600">
                        <span className="block max-w-[190px] truncate" title={cohortMembershipEndsDisplay(member)}>
                          {cohortMembershipEndsDisplay(member)}
                        </span>
                      </DataTableCell>
                      <DataTableCell>
                        {member.membershipExtended ? <Pill tone="success">Yes</Pill> : <Pill tone="neutral">No</Pill>}
                      </DataTableCell>
                      <DataTableCell className="text-slate-600">
                        <LeadTableTimestamp iso={member.enrolledAt} />
                      </DataTableCell>
                      {showBodyMetrics ? (
                        <>
                          <DataTableCell className="text-slate-600 tabular-nums">
                            {member.ageYears != null && member.ageYears >= 0 ? member.ageYears : '—'}
                          </DataTableCell>
                          <DataTableCell className="text-slate-600 tabular-nums">
                            {formatHeightFeetInches(member)}
                          </DataTableCell>
                          <DataTableCell className="text-slate-600 tabular-nums">
                            {formatBodyMetric(member.initialWeightKg, 'kg')}
                          </DataTableCell>
                          <DataTableCell className="text-slate-600 tabular-nums">
                            {member.bmi != null && member.bmi > 0 ? member.bmi.toFixed(1) : '—'}
                          </DataTableCell>
                          <DataTableCell className="text-slate-600">
                            {displayOrDash(mealPreferenceDisplay(member))}
                          </DataTableCell>
                        </>
                      ) : null}
                      {transferColumn ? (
                        <DataTableCell className="text-right">
                          {showTransfer ? <MemberRowMenu onTransfer={() => onTransfer(member)} /> : null}
                        </DataTableCell>
                      ) : null}
                    </DataTableRow>
                  ))
                )}
              </DataTableBody>
            </DataTable>
          </div>
        }
      />
    </Card>
  );
}

function CohortHeaderStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-w-20 flex-col items-center px-5 py-2.5 sm:min-w-24 sm:px-6 sm:py-3">
      <div className="text-2xl font-extrabold tracking-tight text-white tabular-nums sm:text-[26px]">
        {value.toLocaleString('en-IN')}
      </div>
      <div className="mt-0.5 text-[9px] font-bold tracking-[0.16em] text-white/75 uppercase">{label}</div>
    </div>
  );
}

function CohortDetailHeader({
  cohort,
  activeCount,
  graceCount,
  pausedCount,
  lapsedCount,
  transferredCount,
  trialPendingCount,
  trialActiveCount,
  trialEndedCount,
  canManagePointA,
  pointAEnabled,
  pointAEffective,
  pointASaving,
  onRequestTogglePointA,
  isDemo,
  isDemoSaving,
  onRequestToggleIsDemo,
  isLive,
  canEditIsLive,
  isLiveSaving,
  onRequestToggleIsLive,
}: {
  cohort: CohortDetail;
  activeCount: number;
  graceCount: number;
  pausedCount: number;
  lapsedCount: number;
  transferredCount: number;
  trialPendingCount?: number;
  trialActiveCount?: number;
  trialEndedCount?: number;
  canManagePointA?: boolean;
  pointAEnabled: boolean;
  pointAEffective: boolean;
  pointASaving?: boolean;
  onRequestTogglePointA?: (enabled: boolean) => void;
  isDemo: boolean;
  isDemoSaving?: boolean;
  onRequestToggleIsDemo?: (enabled: boolean) => void;
  isLive: boolean;
  canEditIsLive?: boolean;
  isLiveSaving?: boolean;
  onRequestToggleIsLive?: (enabled: boolean) => void;
}) {
  const trialLayout = isTrialCohortDetail(cohort);
  const startDateReached = cohortStartDateReached(cohort.startsOn);
  const showPointAToggle = !startDateReached;
  const showDemoToggle = /demo/i.test(cohort.name);
  const showLiveToggle = Boolean(canEditIsLive);
  const showSettingsRow = Boolean(
    canManagePointA && (showPointAToggle || showDemoToggle || showLiveToggle || startDateReached)
  );

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[28px] border-b-[6px] bg-linear-to-br px-6 py-6 text-white shadow-[0_12px_30px_-8px_rgba(92,101,207,0.30)]',
        cohortHeaderAccent(cohort.status)
      )}
    >
      <div aria-hidden className="absolute -top-12 -right-8 h-60 w-60 rounded-full bg-white/18 blur-[36px]" />
      <div className="relative z-1 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] font-extrabold tracking-tight">{cohort.name}</h1>
            <span className="inline-flex items-center rounded-full border-b-2 border-black/20 bg-black/18 px-3 py-1.25 text-[10px] font-bold tracking-[0.14em] uppercase">
              {cohort.phaseLabel}
            </span>
            <span className="inline-flex items-center rounded-full border-b-2 border-black/20 bg-black/18 px-3 py-1.25 text-[10px] font-bold tracking-[0.14em] uppercase">
              {isLive ? 'Live' : 'Test'}
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-medium text-white/92">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3 w-3 shrink-0" />
              Starts {formatCohortStartDateLong(cohort.startsOn)}
            </span>
            <span className="text-white/75">{cohort.programName}</span>
          </div>
          {showSettingsRow ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {showPointAToggle ? (
                <>
                  <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-white/25 bg-black/18 px-3 py-1.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 rounded border-white/40"
                      checked={pointAEnabled}
                      disabled={pointASaving}
                      onChange={(e) => onRequestTogglePointA?.(e.target.checked)}
                    />
                    Point A enabled
                  </label>
                  {pointAEffective ? (
                    <span className="text-[11px] font-medium text-white/75">Members can take Point A</span>
                  ) : (
                    <span className="text-[11px] font-medium text-white/75">Members wait on home until enabled</span>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center rounded-full border border-white/25 bg-black/18 px-3 py-1.5 text-[11px] font-semibold text-white/90">
                  Point A auto-required (start date reached)
                </span>
              )}
              {showDemoToggle ? (
                <>
                  <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-white/25 bg-black/18 px-3 py-1.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 rounded border-white/40"
                      checked={isDemo}
                      disabled={isDemoSaving}
                      onChange={(e) => onRequestToggleIsDemo?.(e.target.checked)}
                    />
                    Demo cohort
                  </label>
                  {isDemo ? (
                    <span className="text-[11px] font-medium text-white/75">
                      Members can use start-day demo clock in the app
                    </span>
                  ) : null}
                </>
              ) : null}
              {showLiveToggle ? (
                <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-white/25 bg-black/18 px-3 py-1.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 rounded border-white/40"
                    checked={isLive}
                    disabled={isLiveSaving}
                    onChange={(e) => onRequestToggleIsLive?.(e.target.checked)}
                  />
                  Live cohort
                </label>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="inline-flex shrink-0 overflow-hidden rounded-2xl border-b-2 border-black/22 bg-black/16 sm:self-center">
          {trialLayout ? (
            <>
              <CohortHeaderStat label="Pending" value={trialPendingCount ?? 0} />
              <div className="w-px self-stretch bg-white/20" aria-hidden />
              <CohortHeaderStat label="Active" value={trialActiveCount ?? 0} />
              <div className="w-px self-stretch bg-white/20" aria-hidden />
              <CohortHeaderStat label="Ended" value={trialEndedCount ?? 0} />
            </>
          ) : (
            <>
              <CohortHeaderStat label="Active" value={activeCount} />
              <div className="w-px self-stretch bg-white/20" aria-hidden />
              <CohortHeaderStat label="Grace" value={graceCount} />
              <div className="w-px self-stretch bg-white/20" aria-hidden />
              <CohortHeaderStat label="Paused" value={pausedCount} />
              <div className="w-px self-stretch bg-white/20" aria-hidden />
              <CohortHeaderStat label="Lapsed" value={lapsedCount} />
              <div className="w-px self-stretch bg-white/20" aria-hidden />
              <CohortHeaderStat label="Transferred" value={transferredCount} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function CohortSettingConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  body,
  confirmLabel,
  confirmVariant = 'primary',
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  body: string;
  confirmLabel: string;
  confirmVariant?: 'primary' | 'amber' | 'danger';
  pending?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="gap-0 border-b border-slate-100 px-6 py-5 pr-12">
          <DialogTitle className="text-lg font-bold text-slate-900">{title}</DialogTitle>
          <DialogDescription className="sr-only">{description}</DialogDescription>
        </DialogHeader>
        <div className="px-6 py-5">
          <p className="text-sm leading-relaxed text-slate-600">{body}</p>
        </div>
        <DialogFooter className="mx-0 mb-0 border-t border-slate-100 bg-canvas-cool/60 px-6 py-4 sm:justify-end">
          <Button type="button" variant="light" size="sm" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            size="sm"
            loading={pending}
            loadingLabel="Saving…"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Inspired by sbm-app nutrition category card gradients (c → p → deep). */
const COACH_CARD_GRADIENTS = [
  'from-[#16A34A] via-[#15803D] to-[#14532D]', // green
  'from-[#E11D48] via-[#BE123C] to-[#9F1239]', // rose
  'from-[#D97706] via-[#B45309] to-[#92400E]', // amber
  'from-[#818CF8] via-[#6366F1] to-[#4338CA]', // indigo
  'from-[#06B6D4] via-[#0891B2] to-[#155E75]', // cyan
  'from-[#7C3AED] via-[#6D28D9] to-[#5B21B6]', // violet
  'from-[#A18072] via-[#7C5A4A] to-[#57534E]', // stone
  'from-[#E879F9] via-[#C026D3] to-[#A21CAF]', // fuchsia
  'from-[#38BDF8] via-[#0284C7] to-[#075985]', // sky
  'from-[#F87171] via-[#DC2626] to-[#991B1B]', // red
  'from-[#2DD4BF] via-[#0D9488] to-[#115E59]', // teal
  'from-[#FACC15] via-[#CA8A04] to-[#854D0E]', // yellow
] as const;

const COACH_PILL_TONES = [
  { color: '#15803D', tint: '#DCFCE7' }, // green
  { color: '#BE123C', tint: '#FFE4E6' }, // rose
  { color: '#B45309', tint: '#FEF3C7' }, // amber
  { color: '#4F46E5', tint: '#E0E7FF' }, // indigo
  { color: '#0E7490', tint: '#CFFAFE' }, // cyan
  { color: '#6D28D9', tint: '#EDE9FE' }, // violet
  { color: '#7C5A4A', tint: '#E7E5E4' }, // stone
  { color: '#C026D3', tint: '#FAE8FF' }, // fuchsia
  { color: '#0369A1', tint: '#E0F2FE' }, // sky
  { color: '#B91C1C', tint: '#FEE2E2' }, // red
  { color: '#0F766E', tint: '#CCFBF1' }, // teal
  { color: '#A16207', tint: '#FEF9C3' }, // yellow
] as const;

function coachInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function rankedCoachRows(members: CohortMember[]) {
  const counts = new Map<string, { name: string; count: number }>();
  for (const member of members) {
    if (member.subscriptionState === 'transferred') continue;
    if (!member.coachUserId) continue;
    const existing = counts.get(member.coachUserId);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(member.coachUserId, {
        name: member.coachName?.trim() || member.coachUserId,
        count: 1,
      });
    }
  }
  return Array.from(counts.entries())
    .map(([id, row]) => ({ id, name: row.name, count: row.count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
}

function coachToneById(members: CohortMember[]): Map<string, (typeof COACH_PILL_TONES)[number]> {
  const map = new Map<string, (typeof COACH_PILL_TONES)[number]>();
  rankedCoachRows(members).forEach((row, index) => {
    map.set(row.id, COACH_PILL_TONES[index % COACH_PILL_TONES.length]);
  });
  return map;
}

function CoachNamePill({
  name,
  coachUserId,
  tones,
}: {
  name?: string | null;
  coachUserId?: string | null;
  tones: Map<string, (typeof COACH_PILL_TONES)[number]>;
}) {
  const label = name?.trim();
  if (!label || !coachUserId) return <span className="text-slate-400">—</span>;
  const tone = tones.get(coachUserId);
  if (!tone) {
    return (
      <span className="inline-flex max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-slate-600 uppercase">
        {label}
      </span>
    );
  }
  return (
    <span
      className="inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase"
      style={{ background: tone.tint, color: tone.color }}
      title={label}
    >
      <span className="h-1 w-1 shrink-0 rounded-full" style={{ background: tone.color }} />
      <span className="truncate">{label}</span>
    </span>
  );
}

function CoachSummaryCard({ members }: { members: CohortMember[] }) {
  const rows = useMemo(() => rankedCoachRows(members), [members]);

  if (rows.length === 0) return null;

  return (
    <section className="w-full min-w-0">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
        {rows.map((row, index) => (
          <div
            key={row.id}
            className={cn(
              'relative flex overflow-hidden rounded-2xl border-b-[3px] border-black/25 bg-linear-to-br px-4 py-3.5 text-white shadow-[0_10px_24px_-10px_rgba(15,23,42,0.35)]',
              COACH_CARD_GRADIENTS[index % COACH_CARD_GRADIENTS.length]
            )}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -top-6 -right-4 h-20 w-20 rounded-full bg-white/10 blur-2xl"
            />
            <div className="relative z-1 flex w-full min-w-0 gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-extrabold tracking-wide text-white">
                {coachInitials(row.name)}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="line-clamp-2 text-sm leading-snug font-bold tracking-tight">{row.name}</p>
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.12em] text-white/65 uppercase">Students</p>
                  <p className="text-2xl font-extrabold tracking-tight tabular-nums">{row.count}</p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function compareText(a: string, b: string, order: CohortMemberSortOrder): number {
  const aValue = a.trim();
  const bValue = b.trim();
  if (!aValue && !bValue) return 0;
  if (!aValue) return order === 'asc' ? 1 : -1;
  if (!bValue) return order === 'asc' ? -1 : 1;
  const direction = order === 'asc' ? 1 : -1;
  return aValue.localeCompare(bValue, undefined, { sensitivity: 'base' }) * direction;
}

function compareMembers(
  a: CohortMember,
  b: CohortMember,
  sortKey: CohortMemberSortKey,
  order: CohortMemberSortOrder
): number {
  const direction = order === 'asc' ? 1 : -1;
  if (sortKey === 'name') {
    return a.memberName.localeCompare(b.memberName, undefined, { sensitivity: 'base' }) * direction;
  }
  if (sortKey === 'coach') {
    return compareText(a.coachName?.trim() || '', b.coachName?.trim() || '', order);
  }
  if (sortKey === 'whatsapp') {
    return compareText(a.whatsapp, b.whatsapp, order);
  }
  if (sortKey === 'city') {
    return compareText(a.city, b.city, order);
  }
  if (sortKey === 'country') {
    return compareText(countryDisplay(a), countryDisplay(b), order);
  }
  if (sortKey === 'timezone') {
    return compareText(timezoneDisplay(a), timezoneDisplay(b), order);
  }
  if (sortKey === 'plan') {
    return compareText(
      takeControlTierLabel(a.takeControlTier) ?? '',
      takeControlTierLabel(b.takeControlTier) ?? '',
      order
    );
  }
  if (sortKey === 'duration') {
    return compareText(cohortMembershipDurationDisplay(a), cohortMembershipDurationDisplay(b), order);
  }
  if (sortKey === 'membershipEnds') {
    const aTime = a.membershipEndsAt ? new Date(a.membershipEndsAt).getTime() : Number.POSITIVE_INFINITY;
    const bTime = b.membershipEndsAt ? new Date(b.membershipEndsAt).getTime() : Number.POSITIVE_INFINITY;
    if (aTime === bTime) {
      return compareText(cohortMembershipEndsDisplay(a), cohortMembershipEndsDisplay(b), order);
    }
    return (aTime - bTime) * direction;
  }
  if (sortKey === 'extended') {
    return (Number(a.membershipExtended) - Number(b.membershipExtended)) * direction;
  }
  const aTime = new Date(a.enrolledAt).getTime();
  const bTime = new Date(b.enrolledAt).getTime();
  return (aTime - bTime) * direction;
}

function buildGeoFilterOptions(
  members: CohortMember[],
  getValue: (member: CohortMember) => string,
  getLabel: (member: CohortMember, value: string) => string
): { value: string; label: string; count: number }[] {
  const counts = new Map<string, { label: string; count: number }>();
  let unspecified = 0;
  for (const member of members) {
    const value = getValue(member).trim();
    if (!value) {
      unspecified += 1;
      continue;
    }
    const existing = counts.get(value);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(value, { label: getLabel(member, value), count: 1 });
    }
  }
  const named = Array.from(counts.entries())
    .map(([value, row]) => ({ value, label: row.label, count: row.count }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  return [{ value: UNSPECIFIED_FILTER, label: 'Unspecified', count: unspecified }, ...named];
}

function matchesGeoFilter(selected: string[], value: string): boolean {
  if (selected.length === 0) return true;
  const key = value.trim() || UNSPECIFIED_FILTER;
  return selected.includes(key);
}

function normalizePhoneDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function memberMatchesSearch(member: CohortMember, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;

  if (member.memberName.toLowerCase().includes(trimmed)) return true;
  if (member.email.toLowerCase().includes(trimmed)) return true;
  if (member.whatsapp.toLowerCase().includes(trimmed)) return true;

  const queryDigits = normalizePhoneDigits(trimmed);
  if (queryDigits.length >= 3) {
    const phoneDigits = normalizePhoneDigits(member.whatsapp);
    if (phoneDigits.includes(queryDigits)) return true;
  }

  return false;
}

export function CohortDetailView({
  cohort,
  members,
  listQuery: initialListQuery,
  transferTargets,
  coaches,
  emailTemplates,
  whatsappTemplates,
  whatsappSendsEnabled = false,
  canManagePointA = false,
  canLockCohort = false,
  isSuperadmin = false,
}: CohortDetailViewProps) {
  const router = useRouter();
  const { push, isPending, pendingHref } = useCrmNavigate();
  const { toast } = useToast();
  const [listQuery, setListQuery] = useState(initialListQuery);
  const listQueryRef = useRef(listQuery);
  listQueryRef.current = listQuery;
  const initialQueryKey = cohortMemberListQueryKey(initialListQuery);

  useEffect(() => {
    setListQuery(initialListQuery);
    // Restore URL-driven filters when returning from Customer 360 (or a refresh).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialQueryKey captures the committed query
  }, [initialQueryKey]);

  const commitQuery = (patch: Partial<CohortMemberListQuery>) => {
    const next = mergeCohortMemberListQuery(listQueryRef.current, patch);
    listQueryRef.current = next;
    setListQuery(next);
    // Shallow URL sync only — keep filtering client-side so we don't remount/refetch.
    window.history.replaceState(window.history.state, '', buildCohortDetailHref(cohort.id, next));
  };

  const {
    value: searchQuery,
    setValue: setSearchQuery,
    inputRef: searchInputRef,
    onBlur: onSearchBlur,
    onKeyDown: onSearchKeyDown,
  } = useDebouncedSearchInput({
    committedQuery: listQuery.q,
    debounceMs: 400,
    onCommit: (q) => commitQuery({ q }),
  });

  const openCustomer = (leadId: string) => {
    const next = mergeCohortMemberListQuery(listQueryRef.current, { q: searchQuery.trim() });
    listQueryRef.current = next;
    setListQuery(next);
    window.history.replaceState(window.history.state, '', buildCohortDetailHref(cohort.id, next));
    push(`/customers/${leadId}`);
  };

  const statusFilters = listQuery.statuses;
  const onboardingFilters = listQuery.onboarding;
  const coachFilters = listQuery.coaches;
  const cityFilters = listQuery.cities;
  const sexFilters = listQuery.sex;
  const countryFilters = listQuery.countries;
  const timezoneFilters = listQuery.timezones;
  const starFilter = listQuery.stars;
  const accessExpiring = listQuery.accessExpiring;
  const showBodyMetrics = listQuery.showBodyMetrics;
  const sortKey = listQuery.sort;
  const sortOrder = listQuery.order;

  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [autoAssignOpen, setAutoAssignOpen] = useState(false);
  const [transferMember, setTransferMember] = useState<CohortMember | null>(null);
  const [lockPending, setLockPending] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [scheduledPushRefreshKey, setScheduledPushRefreshKey] = useState(0);
  const [pointAEnabled, setPointAEnabled] = useState(Boolean(cohort.pointAEnabled));
  const [pointAEffective, setPointAEffective] = useState(Boolean(cohort.pointAEffective ?? cohort.pointAEnabled));
  const [pointASaving, setPointASaving] = useState(false);
  const [pendingPointAEnabled, setPendingPointAEnabled] = useState<boolean | null>(null);
  const [isDemo, setIsDemo] = useState(Boolean(cohort.isDemo));
  const [isDemoSaving, setIsDemoSaving] = useState(false);
  const [pendingIsDemo, setPendingIsDemo] = useState<boolean | null>(null);
  const [isLive, setIsLive] = useState(Boolean(cohort.isLive));
  const [isLiveSaving, setIsLiveSaving] = useState(false);
  const [pendingIsLive, setPendingIsLive] = useState<boolean | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [cleanupPending, setCleanupPending] = useState(false);

  const showCleanupActions = isSuperadmin && (cohort.canDelete || cohort.canArchive);

  useEffect(() => {
    setPointAEnabled(Boolean(cohort.pointAEnabled));
    setPointAEffective(Boolean(cohort.pointAEffective ?? cohort.pointAEnabled));
  }, [cohort.pointAEnabled, cohort.pointAEffective]);

  useEffect(() => {
    setIsDemo(Boolean(cohort.isDemo));
  }, [cohort.isDemo]);

  useEffect(() => {
    setIsLive(Boolean(cohort.isLive));
  }, [cohort.isLive]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [
    statusFilters,
    onboardingFilters,
    coachFilters,
    cityFilters,
    sexFilters,
    countryFilters,
    timezoneFilters,
    searchQuery,
  ]);

  const handleTogglePointA = async (enabled: boolean) => {
    const prevEnabled = pointAEnabled;
    const prevEffective = pointAEffective;
    setPointAEnabled(enabled);
    setPointASaving(true);
    try {
      const updated = await patchCohortPointAEnabledAction(cohort.id, enabled);
      setPointAEnabled(Boolean(updated.pointAEnabled));
      setPointAEffective(Boolean(updated.pointAEffective ?? updated.pointAEnabled));
      setPendingPointAEnabled(null);
      toast({
        message: enabled ? 'Point A enabled for this cohort' : 'Point A disabled for this cohort',
        variant: 'success',
      });
      router.refresh();
    } catch (error) {
      setPointAEnabled(prevEnabled);
      setPointAEffective(prevEffective);
      toast({
        message: error instanceof Error ? error.message : 'Failed to update Point A setting.',
        variant: 'error',
      });
    } finally {
      setPointASaving(false);
    }
  };

  const handleToggleIsDemo = async (enabled: boolean) => {
    const prev = isDemo;
    setIsDemo(enabled);
    setIsDemoSaving(true);
    try {
      const updated = await patchCohortIsDemoAction(cohort.id, enabled);
      setIsDemo(Boolean(updated.isDemo));
      setPendingIsDemo(null);
      toast({
        message: enabled ? 'Demo clock enabled for this cohort' : 'Demo clock disabled for this cohort',
        variant: 'success',
      });
      router.refresh();
    } catch (error) {
      setIsDemo(prev);
      toast({
        message: error instanceof Error ? error.message : 'Failed to update demo setting.',
        variant: 'error',
      });
    } finally {
      setIsDemoSaving(false);
    }
  };

  const handleToggleIsLive = async (enabled: boolean) => {
    const prev = isLive;
    setIsLive(enabled);
    setIsLiveSaving(true);
    try {
      const updated = await patchCohortIsLiveAction(cohort.id, enabled);
      setIsLive(Boolean(updated.isLive));
      setPendingIsLive(null);
      toast({
        message: enabled ? 'Cohort marked live.' : 'Cohort marked as test.',
        variant: 'success',
      });
      router.refresh();
    } catch (error) {
      setIsLive(prev);
      toast({
        message: error instanceof Error ? error.message : 'Failed to update live setting.',
        variant: 'error',
      });
    } finally {
      setIsLiveSaving(false);
    }
  };

  const handleLockCohort = async () => {
    const confirmed = window.confirm(
      'Lock this cohort? New portal registrations will close. The queued cohort becomes upcoming, and a new batch is queued. Unpaid checkouts for this cohort will expire.'
    );
    if (!confirmed) return;
    setLockPending(true);
    try {
      const { error } = await lockCohortAction(cohort.id);
      if (error) {
        toast({ message: error, variant: 'error' });
        return;
      }
      toast({ message: 'Cohort locked. Registration is closed.', variant: 'success' });
      router.refresh();
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : 'Failed to lock cohort.',
        variant: 'error',
      });
    } finally {
      setLockPending(false);
    }
  };

  const handleArchiveCohort = async () => {
    setCleanupPending(true);
    try {
      const { error } = await archiveCohortAction(cohort.id);
      if (error) {
        toast({ message: error, variant: 'error' });
        return;
      }
      toast({ message: 'Cohort archived.', variant: 'success' });
      setArchiveOpen(false);
      router.push('/programs');
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : 'Failed to archive cohort.',
        variant: 'error',
      });
    } finally {
      setCleanupPending(false);
    }
  };

  const handleDeleteCohort = async () => {
    if (deleteConfirmName.trim() !== cohort.name.trim()) {
      toast({ message: 'Cohort name does not match.', variant: 'error' });
      return;
    }
    setCleanupPending(true);
    try {
      const { error } = await deleteCohortAction(cohort.id);
      if (error) {
        toast({ message: error, variant: 'error' });
        return;
      }
      toast({ message: 'Cohort deleted.', variant: 'success' });
      setDeleteOpen(false);
      router.push('/programs');
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : 'Failed to delete cohort.',
        variant: 'error',
      });
    } finally {
      setCleanupPending(false);
    }
  };

  const trialLayout = isTrialCohortDetail(cohort);

  const geoFilteredMembers = useMemo(() => {
    return members.filter((member) => {
      if (!memberMatchesSearch(member, searchQuery)) return false;
      if (!matchesGeoFilter(cityFilters, member.city)) return false;
      if (!matchesGeoFilter(sexFilters, member.sex ?? '')) return false;
      if (!matchesGeoFilter(countryFilters, member.countryCode)) return false;
      if (!matchesGeoFilter(timezoneFilters, member.timezoneId)) return false;
      if (onboardingFilters.length > 0) {
        if (!onboardingFilters.includes(onboardingFilterId(member))) return false;
      }
      if (!memberMatchesStarFilter(starFilter, member.starsAvailable, member.starsSpent)) return false;
      if (
        !trialLayout &&
        !matchesAccessExpiry({
          windows: accessExpiring,
          endsAt: cohortMembershipEndsExclusive(member),
          inGrace: member.subscriptionState === 'grace',
        })
      ) {
        return false;
      }
      return true;
    });
  }, [
    accessExpiring,
    cityFilters,
    countryFilters,
    members,
    onboardingFilters,
    searchQuery,
    sexFilters,
    starFilter,
    timezoneFilters,
    trialLayout,
  ]);

  const activeMembers = useMemo(
    () => geoFilteredMembers.filter((member) => member.subscriptionState === 'active'),
    [geoFilteredMembers]
  );
  const graceMembers = useMemo(
    () => geoFilteredMembers.filter((member) => member.subscriptionState === 'grace'),
    [geoFilteredMembers]
  );
  const pausedMembers = useMemo(
    () => geoFilteredMembers.filter((member) => member.subscriptionState === 'paused'),
    [geoFilteredMembers]
  );
  const lapsedMembers = useMemo(
    () => geoFilteredMembers.filter((member) => member.subscriptionState === 'lapsed'),
    [geoFilteredMembers]
  );
  const transferredMembers = useMemo(
    () => geoFilteredMembers.filter((member) => member.subscriptionState === 'transferred'),
    [geoFilteredMembers]
  );

  const allActiveMembers = useMemo(() => members.filter((member) => member.subscriptionState === 'active'), [members]);
  const allGraceMembers = useMemo(() => members.filter((member) => member.subscriptionState === 'grace'), [members]);
  const allPausedMembers = useMemo(() => members.filter((member) => member.subscriptionState === 'paused'), [members]);
  const allLapsedMembers = useMemo(() => members.filter((member) => member.subscriptionState === 'lapsed'), [members]);
  const allTransferredMembers = useMemo(
    () => members.filter((member) => member.subscriptionState === 'transferred'),
    [members]
  );

  const allTrialPartitions = useMemo(() => partitionTrialMembers(members), [members]);
  const filteredTrialPartitions = useMemo(() => {
    const coachFiltered =
      coachFilters.length === 0
        ? geoFilteredMembers
        : geoFilteredMembers.filter((member) => {
            const coachId = member.coachUserId || 'unassigned';
            return coachFilters.includes(coachId);
          });
    return partitionTrialMembers(coachFiltered);
  }, [coachFilters, geoFilteredMembers]);

  const cityFilterOptions = useMemo(
    () =>
      buildGeoFilterOptions(
        members,
        (m) => m.city,
        (_m, value) => value
      ),
    [members]
  );
  const sexFilterOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const option of SEX_OPTIONS) counts.set(option.value, 0);
    let unspecified = 0;
    for (const member of members) {
      const value = member.sex?.trim();
      if (!value) {
        unspecified += 1;
        continue;
      }
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    const named = SEX_OPTIONS.map((option) => ({
      value: option.value,
      label: option.label,
      count: counts.get(option.value) ?? 0,
    }));
    return [{ value: UNSPECIFIED_FILTER, label: 'Unspecified', count: unspecified }, ...named];
  }, [members]);
  const countryFilterOptions = useMemo(
    () =>
      buildGeoFilterOptions(
        members,
        (m) => m.countryCode,
        (m, value) => countryDisplay(m) || value
      ),
    [members]
  );
  const timezoneFilterOptions = useMemo(
    () =>
      buildGeoFilterOptions(
        members,
        (m) => m.timezoneId,
        (m, value) => timezoneDisplay(m) || value
      ),
    [members]
  );

  const coachFilterOptions = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    let unassigned = 0;
    for (const member of activeMembers) {
      if (!member.coachUserId) {
        unassigned += 1;
        continue;
      }
      const existing = counts.get(member.coachUserId);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(member.coachUserId, {
          label: member.coachName?.trim() || member.coachUserId,
          count: 1,
        });
      }
    }
    const named = Array.from(counts.entries())
      .map(([value, row]) => ({ value, label: row.label, count: row.count }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
    return [{ value: 'unassigned', label: 'Unassigned', count: unassigned }, ...named];
  }, [activeMembers]);

  const coachLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of coachFilterOptions) {
      map.set(option.value, option.label);
    }
    return map;
  }, [coachFilterOptions]);

  const cityLabelByValue = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of cityFilterOptions) map.set(option.value, option.label);
    return map;
  }, [cityFilterOptions]);

  const sexLabelByValue = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of sexFilterOptions) map.set(option.value, option.label);
    return map;
  }, [sexFilterOptions]);

  const countryLabelByValue = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of countryFilterOptions) map.set(option.value, option.label);
    return map;
  }, [countryFilterOptions]);

  const timezoneLabelByValue = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of timezoneFilterOptions) map.set(option.value, option.label);
    return map;
  }, [timezoneFilterOptions]);

  const filteredActiveMembers = useMemo(() => {
    return activeMembers.filter((member) => {
      if (statusFilters.length > 0) {
        if (!statusFilters.includes(activeMemberStatusId(member))) return false;
      }
      if (coachFilters.length > 0) {
        const coachId = member.coachUserId || 'unassigned';
        if (!coachFilters.includes(coachId)) return false;
      }
      return true;
    });
  }, [activeMembers, coachFilters, statusFilters]);

  const sortedActiveMembers = useMemo(() => {
    return [...filteredActiveMembers].sort((a, b) => compareMembers(a, b, sortKey, sortOrder));
  }, [filteredActiveMembers, sortKey, sortOrder]);

  const sortedLapsedMembers = useMemo(() => {
    return [...lapsedMembers].sort((a, b) => compareMembers(a, b, sortKey, sortOrder));
  }, [lapsedMembers, sortKey, sortOrder]);

  const sortedGraceMembers = useMemo(() => {
    return [...graceMembers].sort((a, b) => compareMembers(a, b, sortKey, sortOrder));
  }, [graceMembers, sortKey, sortOrder]);

  const sortedPausedMembers = useMemo(() => {
    return [...pausedMembers].sort((a, b) => compareMembers(a, b, sortKey, sortOrder));
  }, [pausedMembers, sortKey, sortOrder]);

  const sortedTransferredMembers = useMemo(() => {
    return [...transferredMembers].sort((a, b) => compareMembers(a, b, sortKey, sortOrder));
  }, [sortKey, sortOrder, transferredMembers]);

  const coachTones = useMemo(() => coachToneById(members), [members]);

  const statusCoachFiltersActive =
    (!trialLayout && statusFilters.length > 0) ||
    coachFilters.length > 0 ||
    onboardingFilters.length > 0 ||
    Boolean(starFilter) ||
    (!trialLayout && accessExpiring.length > 0);
  const geoFiltersActive =
    cityFilters.length > 0 || sexFilters.length > 0 || countryFilters.length > 0 || timezoneFilters.length > 0;
  const searchActive = searchQuery.trim().length > 0;
  const filtersActive = statusCoachFiltersActive || geoFiltersActive || searchActive;
  const canTransfer = transferTargets.length > 0;
  const selectedList = useMemo(() => Array.from(selectedIds), [selectedIds]);

  const toggle = (enrollmentId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(enrollmentId)) next.delete(enrollmentId);
      else next.add(enrollmentId);
      return next;
    });
  };

  const toggleAll = (ids: string[], selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (selected) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  const statusFilterOptions = useMemo(() => {
    const counts = new Map<ActiveStatusId, number>();
    for (const option of STATUS_FILTER_OPTIONS) counts.set(option.id, 0);
    for (const member of activeMembers) {
      const id = activeMemberStatusId(member);
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return STATUS_FILTER_OPTIONS.map((option) => ({
      value: option.id,
      label: option.label,
      count: counts.get(option.id) ?? 0,
    }));
  }, [activeMembers]);

  const accessFilterOptions = useMemo(() => {
    return RENEWAL_EXPIRY_FILTERS.map((option) => ({
      value: option.id,
      label: option.label,
      count: members.filter((member) =>
        matchesAccessExpiry({
          windows: [option.id],
          endsAt: cohortMembershipEndsExclusive(member),
          inGrace: member.subscriptionState === 'grace',
        })
      ).length,
    }));
  }, [members]);

  const onboardingFilterOptions = useMemo(() => {
    const counts = new Map<OnboardingFilterId, number>();
    for (const option of ONBOARDING_FILTER_OPTIONS) counts.set(option.id, 0);
    for (const member of members) {
      const id = onboardingFilterId(member);
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return ONBOARDING_FILTER_OPTIONS.map((option) => ({
      value: option.id,
      label: option.label,
      count: counts.get(option.id) ?? 0,
    }));
  }, [members]);

  const handleSort = (key: CohortMemberSortKey) => {
    if (sortKey === key) {
      commitQuery({ order: sortOrder === 'asc' ? 'desc' : 'asc' });
      return;
    }
    commitQuery({ sort: key, order: key === 'enrolled' ? 'desc' : 'asc' });
  };

  const activeFilterToolbar = (
    <>
      <div className="flex flex-wrap items-center gap-2 border-y border-slate-100 bg-canvas-cool px-4 py-3">
        <div className="flex w-full max-w-96 min-w-[220px] flex-1 shrink-0 items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.25 shadow-sm">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onBlur={onSearchBlur}
            onKeyDown={onSearchKeyDown}
            placeholder="Search name, email, or phone"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 border-none bg-transparent text-[13px] font-medium text-slate-700 outline-none placeholder:text-slate-400"
            aria-label="Search members by name, email, or phone"
          />
        </div>
        {!trialLayout ? (
          <CohortMultiFilterPopover
            label="Status"
            icon={<Tags className="h-3.5 w-3.5" />}
            options={statusFilterOptions}
            selected={statusFilters}
            onChange={(statuses) => commitQuery({ statuses })}
            emptyLabel="No statuses yet."
          />
        ) : null}
        <CohortMultiFilterPopover
          label="Onboarding"
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
          options={onboardingFilterOptions}
          selected={onboardingFilters}
          onChange={(onboarding) => commitQuery({ onboarding })}
          emptyLabel="No onboarding states yet."
        />
        <StarBalanceFilterPopover value={starFilter} onChange={(stars) => commitQuery({ stars })} />
        {!trialLayout ? (
          <CohortMultiFilterPopover
            label="Access until"
            icon={<CalendarDays className="h-3.5 w-3.5" />}
            options={accessFilterOptions}
            selected={accessExpiring}
            onChange={(access) => commitQuery({ accessExpiring: access })}
            emptyLabel="No access windows."
          />
        ) : null}
        <CohortMultiFilterPopover
          label="Coach"
          icon={<UserRound className="h-3.5 w-3.5" />}
          options={coachFilterOptions}
          selected={coachFilters}
          onChange={(coaches) => commitQuery({ coaches })}
          emptyLabel="No coaches yet."
        />
        <CohortMultiFilterPopover
          label="City"
          icon={<MapPin className="h-3.5 w-3.5" />}
          options={cityFilterOptions}
          selected={cityFilters}
          onChange={(cities) => commitQuery({ cities })}
          emptyLabel="No cities yet."
        />
        <CohortMultiFilterPopover
          label="Sex"
          icon={<Users className="h-3.5 w-3.5" />}
          options={sexFilterOptions}
          selected={sexFilters}
          onChange={(sex) => commitQuery({ sex })}
          emptyLabel="No sex values yet."
        />
        <CohortMultiFilterPopover
          label="Country"
          icon={<Globe2 className="h-3.5 w-3.5" />}
          options={countryFilterOptions}
          selected={countryFilters}
          onChange={(countries) => commitQuery({ countries })}
          emptyLabel="No countries yet."
        />
        <CohortMultiFilterPopover
          label="Timezone"
          icon={<Clock3 className="h-3.5 w-3.5" />}
          options={timezoneFilterOptions}
          selected={timezoneFilters}
          onChange={(timezones) => commitQuery({ timezones })}
          emptyLabel="No timezones yet."
        />
        {isSuperadmin ? (
          <label className="hidden cursor-pointer items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.25 text-[13px] font-semibold text-slate-700 shadow-sm lg:inline-flex">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 rounded border-slate-300"
              checked={showBodyMetrics}
              onChange={(event) => commitQuery({ showBodyMetrics: event.target.checked })}
            />
            Body metrics
          </label>
        ) : null}
      </div>
      {filtersActive ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-brand/5 px-4 py-2">
          {searchActive ? (
            <ActiveFilterTag label="Search" value={searchQuery.trim()} onDismiss={() => commitQuery({ q: '' })} />
          ) : null}
          {statusFilters.map((stage) => (
            <ActiveFilterTag
              key={`status-${stage}`}
              label="Status"
              value={STATUS_FILTER_OPTIONS.find((option) => option.id === stage)?.label ?? stage}
              onDismiss={() => commitQuery({ statuses: statusFilters.filter((item) => item !== stage) })}
            />
          ))}
          {onboardingFilters.map((state) => (
            <ActiveFilterTag
              key={`onboarding-${state}`}
              label="Onboarding"
              value={ONBOARDING_FILTER_OPTIONS.find((option) => option.id === state)?.label ?? state}
              onDismiss={() => commitQuery({ onboarding: onboardingFilters.filter((item) => item !== state) })}
            />
          ))}
          {starFilter ? (
            <ActiveFilterTag
              label="Stars"
              value={starBalanceFilterLabel(starFilter)}
              onDismiss={() => commitQuery({ stars: '' })}
            />
          ) : null}
          {accessExpiring.map((window) => (
            <ActiveFilterTag
              key={`access-${window}`}
              label="Access until"
              value={accessExpiryLabel(window)}
              onDismiss={() => commitQuery({ accessExpiring: accessExpiring.filter((item) => item !== window) })}
            />
          ))}
          {coachFilters.map((coachId) => (
            <ActiveFilterTag
              key={`coach-${coachId}`}
              label="Coach"
              value={coachLabelById.get(coachId) ?? coachId}
              onDismiss={() => commitQuery({ coaches: coachFilters.filter((item) => item !== coachId) })}
            />
          ))}
          {cityFilters.map((city) => (
            <ActiveFilterTag
              key={`city-${city}`}
              label="City"
              value={cityLabelByValue.get(city) ?? city}
              onDismiss={() => commitQuery({ cities: cityFilters.filter((item) => item !== city) })}
            />
          ))}
          {sexFilters.map((sex) => (
            <ActiveFilterTag
              key={`sex-${sex}`}
              label="Sex"
              value={sexLabelByValue.get(sex) ?? sex}
              onDismiss={() => commitQuery({ sex: sexFilters.filter((item) => item !== sex) })}
            />
          ))}
          {countryFilters.map((country) => (
            <ActiveFilterTag
              key={`country-${country}`}
              label="Country"
              value={countryLabelByValue.get(country) ?? country}
              onDismiss={() => commitQuery({ countries: countryFilters.filter((item) => item !== country) })}
            />
          ))}
          {timezoneFilters.map((timezone) => (
            <ActiveFilterTag
              key={`timezone-${timezone}`}
              label="Timezone"
              value={timezoneLabelByValue.get(timezone) ?? timezone}
              onDismiss={() => commitQuery({ timezones: timezoneFilters.filter((item) => item !== timezone) })}
            />
          ))}
          <button
            type="button"
            onClick={() => {
              commitQuery({
                q: '',
                statuses: [],
                onboarding: [],
                stars: '',
                accessExpiring: [],
                coaches: [],
                cities: [],
                sex: [],
                countries: [],
                timezones: [],
              });
            }}
            className="text-xs font-semibold text-brand"
          >
            Clear all
          </button>
        </div>
      ) : null}
    </>
  );

  if (isPending) {
    if (pendingHref?.startsWith('/customers/')) {
      return <CustomerDetailSkeleton />;
    }
    return <GenericCrmPageSkeleton />;
  }

  return (
    <CrmPageLayout className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/programs"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 no-underline hover:text-slate-700"
        >
          <ArrowLeft size={16} />
          Back to cohorts
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {showCleanupActions ? (
            <>
              {cohort.canArchive ? (
                <Button
                  variant="light"
                  size="sm"
                  onClick={() => setArchiveOpen(true)}
                  leftIcon={<Archive className="h-3.5 w-3.5" />}
                >
                  Archive cohort
                </Button>
              ) : null}
              {cohort.canDelete ? (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setDeleteConfirmName('');
                    setDeleteOpen(true);
                  }}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                >
                  Delete cohort
                </Button>
              ) : null}
            </>
          ) : null}
          {canLockCohort && cohort.status === 'upcoming' ? (
            <Button
              variant="light"
              size="sm"
              disabled={lockPending}
              onClick={() => void handleLockCohort()}
              leftIcon={<Lock className="h-3.5 w-3.5" />}
            >
              {lockPending ? 'Locking…' : 'Lock cohort'}
            </Button>
          ) : null}
          {isSuperadmin ? (
            <CohortPushBroadcastButton
              cohortId={cohort.id}
              cohortName={cohort.name}
              onScheduled={() => setScheduledPushRefreshKey((key) => key + 1)}
            />
          ) : null}
          <Button
            variant="light"
            size="sm"
            onClick={() => setAutoAssignOpen(true)}
            leftIcon={<UserRoundPlus className="h-3.5 w-3.5" />}
          >
            Auto-assign coaches
          </Button>
          {cohort.canEdit && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setEditOpen(true)}
              leftIcon={<Pencil className="h-3.5 w-3.5" />}
            >
              Edit cohort
            </Button>
          )}
        </div>
      </div>

      <CohortDetailHeader
        cohort={cohort}
        activeCount={allActiveMembers.length}
        graceCount={allGraceMembers.length}
        pausedCount={allPausedMembers.length}
        lapsedCount={allLapsedMembers.length}
        transferredCount={allTransferredMembers.length}
        trialPendingCount={allTrialPartitions.pending.length}
        trialActiveCount={allTrialPartitions.active.length}
        trialEndedCount={allTrialPartitions.ended.length}
        canManagePointA={canManagePointA}
        pointAEnabled={pointAEnabled}
        pointAEffective={pointAEffective}
        pointASaving={pointASaving}
        onRequestTogglePointA={(enabled) => setPendingPointAEnabled(enabled)}
        isDemo={isDemo}
        isDemoSaving={isDemoSaving}
        onRequestToggleIsDemo={(enabled) => setPendingIsDemo(enabled)}
        isLive={isLive}
        canEditIsLive={Boolean(cohort.canEditIsLive)}
        isLiveSaving={isLiveSaving}
        onRequestToggleIsLive={(enabled) => setPendingIsLive(enabled)}
      />

      {isSuperadmin ? <CohortScheduledPushList cohortId={cohort.id} refreshKey={scheduledPushRefreshKey} /> : null}

      <CohortSettingConfirmDialog
        open={pendingPointAEnabled !== null}
        onOpenChange={(open) => {
          if (!open && !pointASaving) setPendingPointAEnabled(null);
        }}
        title={pendingPointAEnabled ? 'Enable Point A?' : 'Disable Point A?'}
        description={
          pendingPointAEnabled
            ? 'Confirm enabling Point A for this cohort'
            : 'Confirm disabling Point A for this cohort'
        }
        body={
          pendingPointAEnabled
            ? 'Members in this cohort will be able to take the Point A assessment. Once Point A is required, height and weight lock in the app profile.'
            : 'Members will stay on home without Point A until you enable it again (or the start date auto-requires it). Turn this off only if you intend to delay assessment.'
        }
        confirmLabel={pendingPointAEnabled ? 'Enable Point A' : 'Disable Point A'}
        confirmVariant={pendingPointAEnabled ? 'primary' : 'amber'}
        pending={pointASaving}
        onConfirm={() => {
          if (pendingPointAEnabled === null) return;
          void handleTogglePointA(pendingPointAEnabled);
        }}
      />

      <CohortSettingConfirmDialog
        open={pendingIsDemo !== null}
        onOpenChange={(open) => {
          if (!open && !isDemoSaving) setPendingIsDemo(null);
        }}
        title={pendingIsDemo ? 'Enable demo cohort?' : 'Disable demo cohort?'}
        description={
          pendingIsDemo ? 'Confirm enabling demo clock for this cohort' : 'Confirm disabling demo clock for this cohort'
        }
        body={
          pendingIsDemo
            ? 'Members enrolled in this cohort can use the start-day demo clock in the app. Only use this on intentionally named demo batches.'
            : 'Members will lose access to the demo clock. Their app day will follow the real cohort schedule again.'
        }
        confirmLabel={pendingIsDemo ? 'Enable demo' : 'Disable demo'}
        confirmVariant={pendingIsDemo ? 'amber' : 'primary'}
        pending={isDemoSaving}
        onConfirm={() => {
          if (pendingIsDemo === null) return;
          void handleToggleIsDemo(pendingIsDemo);
        }}
      />

      <CohortSettingConfirmDialog
        open={pendingIsLive !== null}
        onOpenChange={(open) => {
          if (!open && !isLiveSaving) setPendingIsLive(null);
        }}
        title={pendingIsLive ? 'Mark cohort live?' : 'Mark cohort as test?'}
        description={
          pendingIsLive
            ? 'Confirm marking this cohort as live in admin and coach views'
            : 'Confirm marking this cohort as test in admin and coach views'
        }
        body={
          pendingIsLive
            ? 'This cohort will sort with live batches in program management, resource assignment, push notifications, and the coach dashboard. Members never see this classification.'
            : 'This cohort will sort after live batches. Upcoming and queued cohorts cannot be unmarked. Members never see this classification.'
        }
        confirmLabel={pendingIsLive ? 'Mark live' : 'Mark as test'}
        confirmVariant={pendingIsLive ? 'primary' : 'amber'}
        pending={isLiveSaving}
        onConfirm={() => {
          if (pendingIsLive === null) return;
          void handleToggleIsLive(pendingIsLive);
        }}
      />

      <CohortSettingConfirmDialog
        open={archiveOpen}
        onOpenChange={(open) => {
          if (!open && !cleanupPending) setArchiveOpen(false);
        }}
        title="Archive cohort?"
        description="Confirm archiving this empty cohort"
        body="This cohort will be hidden from programs, enrollment, and resource assignment. Billing and checkout history are preserved for audit."
        confirmLabel="Archive cohort"
        confirmVariant="amber"
        pending={cleanupPending}
        onConfirm={() => void handleArchiveCohort()}
      />

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!open && !cleanupPending) {
            setDeleteOpen(false);
            setDeleteConfirmName('');
          }
        }}
      >
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
          <DialogHeader className="gap-0 border-b border-slate-100 px-6 py-5 pr-12">
            <DialogTitle className="text-lg font-bold text-slate-900">Delete cohort permanently?</DialogTitle>
            <DialogDescription className="sr-only">Confirm permanent deletion of this empty cohort</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 px-6 py-5">
            <p className="text-sm leading-relaxed text-slate-600">
              This permanently removes the cohort and its resource assignments, category visibility, and push send
              history. This cannot be undone.
            </p>
            <label
              className="block text-xs font-bold tracking-wide text-slate-500 uppercase"
              htmlFor="delete-cohort-name"
            >
              Type {cohort.name} to confirm
            </label>
            <input
              id="delete-cohort-name"
              type="text"
              value={deleteConfirmName}
              onChange={(event) => setDeleteConfirmName(event.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
              placeholder={cohort.name}
              autoComplete="off"
            />
          </div>
          <DialogFooter className="mx-0 mb-0 border-t border-slate-100 bg-canvas-cool/60 px-6 py-4 sm:justify-end">
            <Button
              type="button"
              variant="light"
              size="sm"
              disabled={cleanupPending}
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={cleanupPending}
              loadingLabel="Deleting…"
              disabled={deleteConfirmName.trim() !== cohort.name.trim()}
              onClick={() => void handleDeleteCohort()}
            >
              Delete cohort
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CoachSummaryCard members={members} />

      {selectedList.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/20 bg-brand/5 px-4 py-3">
          <p className="text-sm font-semibold text-slate-700">
            {selectedList.length} member{selectedList.length === 1 ? '' : 's'} selected
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
              Clear
            </Button>
            <Button variant="primary" size="sm" onClick={() => setAssignOpen(true)}>
              Assign coach
            </Button>
            <CohortBulkSendButton
              cohortId={cohort.id}
              cohortName={cohort.name}
              members={members}
              selectedEnrollmentIds={selectedList}
              emailTemplates={emailTemplates}
              whatsappTemplates={whatsappTemplates}
              whatsappSendsEnabled={whatsappSendsEnabled}
              showPush={isSuperadmin}
              onPushScheduled={() => setScheduledPushRefreshKey((key) => key + 1)}
            />
            <CohortExportButton
              members={members}
              selectedEnrollmentIds={selectedList}
              includeBodyMetrics={showBodyMetrics}
            />
          </div>
        </div>
      ) : null}

      <div className="space-y-4">
        {trialLayout ? (
          <>
            <TrialMemberTable
              title="Trial pending"
              subtitle={`${filteredTrialPartitions.pending.length} member${filteredTrialPartitions.pending.length === 1 ? '' : 's'} enrolled, not yet started`}
              rows={filteredTrialPartitions.pending}
              selectedIds={selectedIds}
              onToggle={toggle}
              onToggleAll={toggleAll}
              onRowClick={(member) => member.leadId && openCustomer(member.leadId)}
              emptyMessage={
                filtersActive ? 'No pending trials match the current filters.' : 'No members in this section.'
              }
              toolbar={activeFilterToolbar}
            />
            <TrialMemberTable
              title="Trial active"
              subtitle={`${filteredTrialPartitions.active.length} member${filteredTrialPartitions.active.length === 1 ? '' : 's'} in an open trial window`}
              rows={filteredTrialPartitions.active}
              selectedIds={selectedIds}
              onToggle={toggle}
              onToggleAll={toggleAll}
              onRowClick={(member) => member.leadId && openCustomer(member.leadId)}
              emptyMessage={filtersActive ? 'No active trials match the current filters.' : undefined}
            />
            <TrialMemberTable
              title="Trial ended"
              subtitle={`${filteredTrialPartitions.ended.length} trial${filteredTrialPartitions.ended.length === 1 ? '' : 's'} closed without conversion`}
              rows={filteredTrialPartitions.ended}
              deemphasized
              selectedIds={selectedIds}
              onToggle={toggle}
              onToggleAll={toggleAll}
              onRowClick={(member) => member.leadId && openCustomer(member.leadId)}
              emptyMessage={filtersActive ? 'No ended trials match the current filters.' : undefined}
            />
          </>
        ) : (
          <>
            <MemberTable
              title="Active subscriptions"
              subtitle={`${filteredActiveMembers.length} member${filteredActiveMembers.length === 1 ? '' : 's'} with live access`}
              rows={sortedActiveMembers}
              transferColumn={canTransfer}
              showTransfer={canTransfer}
              selectedIds={selectedIds}
              onToggle={toggle}
              onToggleAll={toggleAll}
              onRowClick={(member) => member.leadId && openCustomer(member.leadId)}
              onTransfer={setTransferMember}
              sortable
              sortKey={sortKey}
              sortOrder={sortOrder}
              onSort={handleSort}
              emptyMessage={
                filtersActive ? 'No active members match the current filters.' : 'No members in this section.'
              }
              statusMode="lifecycle"
              toolbar={activeFilterToolbar}
              coachTones={coachTones}
              showBodyMetrics={showBodyMetrics}
            />
            <MemberTable
              title="Grace"
              subtitle={`${sortedGraceMembers.length} member${sortedGraceMembers.length === 1 ? '' : 's'} whose access ended, still within grace`}
              rows={sortedGraceMembers}
              transferColumn={canTransfer}
              showTransfer={canTransfer}
              selectedIds={selectedIds}
              onToggle={toggle}
              onToggleAll={toggleAll}
              onRowClick={(member) => member.leadId && openCustomer(member.leadId)}
              onTransfer={setTransferMember}
              sortable
              sortKey={sortKey}
              sortOrder={sortOrder}
              onSort={handleSort}
              emptyMessage={filtersActive ? 'No grace members match the current filters.' : undefined}
              statusMode="grace"
              coachTones={coachTones}
              showBodyMetrics={showBodyMetrics}
            />
            <MemberTable
              title="Paused"
              subtitle={`${sortedPausedMembers.length} member${sortedPausedMembers.length === 1 ? '' : 's'} with an active membership pause`}
              rows={sortedPausedMembers}
              transferColumn={canTransfer}
              showTransfer={canTransfer}
              selectedIds={selectedIds}
              onToggle={toggle}
              onToggleAll={toggleAll}
              onRowClick={(member) => member.leadId && openCustomer(member.leadId)}
              onTransfer={setTransferMember}
              sortable
              sortKey={sortKey}
              sortOrder={sortOrder}
              onSort={handleSort}
              emptyMessage={filtersActive ? 'No paused members match the current filters.' : undefined}
              statusMode="paused"
              coachTones={coachTones}
              showBodyMetrics={showBodyMetrics}
            />
            <MemberTable
              title="Lapsed"
              subtitle={`${sortedLapsedMembers.length} cancelled, halted, or expired member${sortedLapsedMembers.length === 1 ? '' : 's'}`}
              rows={sortedLapsedMembers}
              deemphasized
              transferColumn={false}
              selectedIds={selectedIds}
              onToggle={toggle}
              onToggleAll={toggleAll}
              onRowClick={(member) => member.leadId && openCustomer(member.leadId)}
              onTransfer={() => undefined}
              sortable
              sortKey={sortKey}
              sortOrder={sortOrder}
              onSort={handleSort}
              emptyMessage={filtersActive ? 'No lapsed members match the current filters.' : undefined}
              statusMode="lapsed"
              coachTones={coachTones}
              showBodyMetrics={showBodyMetrics}
            />
            <MemberTable
              title="Transferred"
              subtitle={`${sortedTransferredMembers.length} membership transfer${sortedTransferredMembers.length === 1 ? '' : 's'} out of this batch`}
              rows={sortedTransferredMembers}
              deemphasized
              transferColumn={false}
              selectedIds={selectedIds}
              onToggle={toggle}
              onToggleAll={toggleAll}
              onRowClick={(member) => member.leadId && openCustomer(member.leadId)}
              onTransfer={() => undefined}
              sortable
              sortKey={sortKey}
              sortOrder={sortOrder}
              onSort={handleSort}
              emptyMessage={filtersActive ? 'No transferred members match the current filters.' : undefined}
              statusMode="transferred"
              coachTones={coachTones}
              showBodyMetrics={showBodyMetrics}
            />
          </>
        )}
      </div>

      <CohortEditDialog cohort={cohort} open={editOpen} onOpenChange={setEditOpen} />
      <CohortAssignCoachDialog
        cohortId={cohort.id}
        enrollmentIds={selectedList}
        coaches={coaches}
        open={assignOpen}
        onOpenChange={setAssignOpen}
        onAssigned={() => setSelectedIds(new Set())}
      />
      <CohortAutoAssignCoachesDialog
        cohortId={cohort.id}
        members={members}
        coaches={coaches}
        open={autoAssignOpen}
        onOpenChange={setAutoAssignOpen}
      />
      <CohortTransferDialog
        cohortId={cohort.id}
        member={transferMember}
        targets={transferTargets}
        open={transferMember !== null}
        onOpenChange={(open) => {
          if (!open) setTransferMember(null);
        }}
      />
    </CrmPageLayout>
  );
}
