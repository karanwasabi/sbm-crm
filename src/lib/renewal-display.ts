import type { RenewalRetentionBucket, RenewalRow, RenewalSummary } from '@/types/crm';
import { formatInclusiveAccessEndDate, daysUntilInclusiveAccessEnd } from '@/lib/access-until-display';
import { formatInrFromPaise } from '@/lib/money';
import { buildRenewalsHref, DEFAULT_RENEWAL_FILTERS } from '@/lib/renewal-query';
import { renewalDurationFilterLabel } from '@/lib/renewal-duration';

export type RenewalBucketFilter = 'at_risk' | RenewalRetentionBucket | 'all';

export function renewalBucketHref(bucket: RenewalBucketFilter): string {
  if (bucket === 'all') return '/renewals';
  return buildRenewalsHref(DEFAULT_RENEWAL_FILTERS, { bucket: bucket === 'at_risk' ? 'at_risk' : bucket });
}

export const RENEWAL_BUCKET_FILTERS: { id: RenewalBucketFilter; label: string }[] = [
  { id: 'all', label: 'Members' },
  { id: 'at_risk', label: 'At Risk' },
  { id: 'cancelling', label: 'Cancelling' },
  { id: 'payment_issue', label: 'Payment Issue' },
  { id: 'churned', label: 'Churned' },
  { id: 'healthy', label: 'Healthy' },
];

export const RENEWAL_PRODUCT_FILTERS: { id: string; label: string }[] = [
  { id: 'trial_1m', label: 'Enroll 1' },
  { id: 'trial_3m', label: 'Enroll 3m' },
  { id: 'renewal', label: 'Renewal' },
  { id: 'fixed', label: 'Fixed term' },
  { id: 'subscription', label: 'Subscription' },
];

export const RENEWAL_STATUS_FILTERS: { id: string; label: string }[] = [
  { id: 'newbie', label: 'Newbie' },
  { id: 'renewal', label: 'Renewal' },
  { id: 'returnee', label: 'Returnee' },
  { id: 'member', label: 'Member' },
];

export type RenewalMemberStatus = (typeof RENEWAL_STATUS_FILTERS)[number]['id'];

export function renewalMemberStatusId(row: Pick<RenewalRow, 'memberKind' | 'lifecycleStage'>): RenewalMemberStatus {
  if (row.memberKind === 'returnee') return 'returnee';
  if (row.memberKind === 'renewal') return 'renewal';
  if (row.lifecycleStage?.trim() === 'newbie') return 'newbie';
  return 'member';
}

export function statusLabel(status: string): string {
  return RENEWAL_STATUS_FILTERS.find((option) => option.id === status)?.label ?? status;
}

export const RENEWAL_EXPIRY_FILTERS: { id: string; label: string }[] = [
  { id: '7d', label: 'Next 7 days' },
  { id: '14d', label: 'Next 14 days' },
  { id: '30d', label: 'Next 30 days' },
  { id: '60d', label: 'Next 60 days' },
  { id: 'grace', label: 'In grace' },
  { id: 'expired', label: 'Already expired' },
  { id: 'later', label: 'Later than 60 days' },
];

export const RENEWAL_ACCESS_FILTERS: { id: string; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'grace', label: 'Grace' },
  { id: 'expired', label: 'Expired' },
];

export function renewalSubtitle(summary: RenewalSummary): string {
  const members = summary.activeOrGrace;
  const expiring = summary.expiring7d;
  const memberLabel = members === 1 ? '1 member with access' : `${members} members with access`;
  if (expiring === 0) {
    return `${memberLabel} · none ending in 7 days`;
  }
  const endingLabel = expiring === 1 ? '1 ending in 7 days' : `${expiring} ending in 7 days`;
  return `${memberLabel} · ${endingLabel}`;
}

export function formatRenewalDate(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatAccessExpiryLabel(row: RenewalRow): string {
  const date = row.accessUntilLabel || (row.accessUntil ? formatInclusiveAccessEndDate(row.accessUntil) : '—');
  const days = row.daysUntilAccessEnd ?? (row.accessUntil ? daysUntilInclusiveAccessEnd(row.accessUntil) : null);
  if (!row.accessUntil) return '—';
  if (days == null) return date;
  if (days < 0) return `${date} · ended`;
  if (days === 0) return `${date} · today`;
  if (days === 1) return `${date} · in 1d`;
  return `${date} · in ${days}d`;
}

export function formatChargeLabel(row: RenewalRow): string {
  return formatAccessExpiryLabel(row);
}

export function takeControlTierLabel(tier?: number | null): string | null {
  if (tier === 1) return 'Coach Guided · Tier 1';
  if (tier === 2) return 'Coach Led · Tier 2';
  return null;
}

export function membershipProductLabel(row: RenewalRow): string {
  let base = 'Fixed term';
  switch (row.membershipProduct) {
    case 'trial_1m':
      base = 'Enroll 1';
      break;
    case 'trial_3m':
      base = 'Enroll 3m';
      break;
    case 'renewal':
      base = row.renewalPlanKey ? `Renewal · ${renewalDurationFilterLabel(row.renewalPlanKey)}` : 'Renewal';
      break;
    case 'subscription':
      base = 'Subscription';
      break;
  }
  const tier = takeControlTierLabel(row.takeControlTier);
  return tier ? `${base} · ${tier}` : base;
}

export function bucketLabel(bucket: RenewalRetentionBucket): string {
  switch (bucket) {
    case 'healthy':
      return 'Healthy';
    case 'cancelling':
      return 'Cancelling';
    case 'payment_issue':
      return 'Payment Issue';
    case 'churned':
      return 'Churned';
  }
}

export function bucketTone(bucket: RenewalRetentionBucket): 'success' | 'warn' | 'danger' | 'neutral' {
  switch (bucket) {
    case 'healthy':
      return 'success';
    case 'cancelling':
      return 'warn';
    case 'payment_issue':
      return 'danger';
    case 'churned':
      return 'neutral';
  }
}

export function accessStateLabel(state: string): string {
  switch (state) {
    case 'grace':
      return 'Grace';
    case 'expired':
      return 'Expired';
    default:
      return 'Active';
  }
}

export function riskLabel(risk: RenewalRow['risk']): string {
  switch (risk) {
    case 'high':
      return 'High';
    case 'med':
      return 'Medium';
    default:
      return 'Low';
  }
}

export function riskDotClass(risk: RenewalRow['risk']): string {
  switch (risk) {
    case 'high':
      return 'bg-danger';
    case 'med':
      return 'bg-motivation';
    default:
      return 'bg-success';
  }
}

function facetCount(summary: RenewalSummary, facet: keyof RenewalSummary['facets'], value: string): number | undefined {
  return summary.facets[facet].find((option) => option.value === value)?.count;
}

export function filterCount(summary: RenewalSummary, filter: RenewalBucketFilter): number | undefined {
  switch (filter) {
    case 'at_risk':
      return summary.atRiskCount;
    case 'cancelling':
      return summary.cancellingCount;
    case 'payment_issue':
      return summary.paymentIssueCount;
    case 'churned':
      return facetCount(summary, 'buckets', 'churned') ?? summary.churnedThisMonth;
    case 'healthy':
      return facetCount(summary, 'buckets', 'healthy') ?? summary.healthyCount;
    case 'all':
      return summary.activeOrGrace;
    default:
      return undefined;
  }
}

export function formatClv(paise: number): string {
  return formatInrFromPaise(paise);
}
