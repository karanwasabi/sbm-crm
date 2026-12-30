import Link from 'next/link';
import { commsAutomationHref, commsBulkSendHref } from '@/lib/comms-channel';
import { Card } from '@/components/ui/card';
import { Pill } from '@/components/ui/pill';
import { SectionHead } from '@/components/ui/section-head';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from '@/components/crm/data-table';
import { CommsPerformancePagination } from '@/components/comms/comms-performance-pagination';
import { CommsPerformanceToolbar } from '@/components/comms/comms-performance-toolbar';
import {
  bulkJobStatusLabel,
  bulkJobStatusTone,
  emailSendStatusLabel,
  emailSendStatusTone,
  formatCommsWhen,
} from '@/lib/comms-display';
import { commsPerformanceRangeLabel, type CommsPerformanceFilters } from '@/lib/comms-performance-query';
import {
  TRIGGER_LABELS,
  automationStatusLabel,
  automationStatusPillTone,
  type AutomationStatus,
} from '@/lib/automation-types';
import type {
  CommsAutomationStats,
  CommsCampaignPerformance,
  CommsPerformanceTotals,
  CommsSend,
  CommsTemplatePerformance,
} from '@/utils/api';

export type EmailPerformancePanelData = {
  filters: CommsPerformanceFilters;
  totals: CommsPerformanceTotals | null;
  campaigns: CommsCampaignPerformance[];
  templates: CommsTemplatePerformance[];
  sends: CommsSend[];
  issues: CommsSend[];
  automations: CommsAutomationStats[];
  total: number;
  error: string | null;
};

type CommsPerformancePanelProps = {
  data: EmailPerformancePanelData;
};

function StatCard({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-canvas-cool px-4 py-3">
      <p className="text-[11px] font-bold tracking-[0.12em] text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-slate-800 tabular-nums">{value.toLocaleString('en-IN')}</p>
      {hint ? <p className="mt-0.5 text-[11px] font-medium text-slate-400">{hint}</p> : null}
    </div>
  );
}

function formatRate(value?: number) {
  if (value == null || Number.isNaN(value)) return '—';
  return `${value.toFixed(1)}%`;
}

function sectionCopy(view: CommsPerformanceFilters['view'], rangeLabel: string) {
  switch (view) {
    case 'templates':
      return { title: 'By template', subtitle: `Delivery and engagement · ${rangeLabel}` };
    case 'sends':
      return { title: 'Sends', subtitle: `Every email with its send date · ${rangeLabel}` };
    case 'automations':
      return { title: 'Automations', subtitle: 'Live enrollment counts per workflow' };
    case 'issues':
      return { title: 'Failures and skips', subtitle: `Blocked or failed sends · ${rangeLabel}` };
    default:
      return { title: 'Bulk sends', subtitle: `Campaign date and delivery performance · ${rangeLabel}` };
  }
}

export function CommsPerformancePanel({ data }: CommsPerformancePanelProps) {
  const { filters, totals, campaigns, templates, sends, issues, automations, total, error } = data;
  const rangeLabel = commsPerformanceRangeLabel(filters.range);
  const copy = sectionCopy(filters.view, rangeLabel);

  return (
    <div className="flex flex-col gap-4">
      {totals ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            <StatCard label="Sent" value={totals.totals.sent} hint={rangeLabel} />
            <StatCard label="Delivered" value={totals.totals.delivered} hint="Webhooks + sync" />
            <StatCard label="Opened" value={totals.totals.opened} hint="Marketing only" />
            <StatCard label="Clicked" value={totals.totals.clicked} />
            <StatCard label="Bounced" value={totals.totals.bounced} />
            <StatCard label="Suppressed" value={totals.totals.suppressed} hint="Not a bounce" />
            <StatCard label="Pending" value={totals.totals.pending} hint="Syncing soon" />
            <StatCard label="Failed / skipped" value={totals.totals.failed + totals.totals.skipped} />
          </div>
          <p className="text-xs text-slate-500">
            {totals.webhookEnabled
              ? 'Resend webhooks are configured. Delivery stats sync automatically.'
              : 'Set RESEND_WEBHOOK_SECRET on the backend after creating the webhook in Resend.'}{' '}
            <code className="text-[11px] break-all text-slate-600">{totals.webhookUrl}</code>
          </p>
        </>
      ) : null}

      <CommsPerformanceToolbar filters={filters} total={total} />

      <Card>
        <SectionHead title={copy.title} subtitle={copy.subtitle} />
        {error ? (
          <p className="text-sm font-medium text-danger-press">{error}</p>
        ) : filters.view === 'campaigns' ? (
          <CampaignTable rows={campaigns} />
        ) : filters.view === 'templates' ? (
          <TemplateTable rows={templates} />
        ) : filters.view === 'automations' ? (
          <AutomationTable rows={automations} />
        ) : filters.view === 'issues' ? (
          <SendTable rows={issues} empty="No failed or skipped sends in this range." />
        ) : (
          <SendTable rows={sends} empty="No sends in this range." />
        )}
        <CommsPerformancePagination filters={filters} total={total} />
      </Card>
    </div>
  );
}

function CampaignTable({ rows }: { rows: CommsCampaignPerformance[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-slate-500">No bulk sends in this range.</p>;
  }

  return (
    <DataTable>
      <DataTableHead>
        <DataTableHeaderCell>Sent on</DataTableHeaderCell>
        <DataTableHeaderCell>Template</DataTableHeaderCell>
        <DataTableHeaderCell>Status</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Sent</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Delivered</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Opened</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Clicked</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Bounced</DataTableHeaderCell>
      </DataTableHead>
      <DataTableBody>
        {rows.map((row) => (
          <DataTableRow key={row.id}>
            <DataTableCell>
              <Link
                href={commsBulkSendHref('email', row.id)}
                className="text-sm font-semibold text-slate-800 hover:text-brand"
              >
                {formatCommsWhen(row.createdAt)}
              </Link>
              {row.sentByName ? <p className="mt-0.5 text-[11px] text-slate-500">{row.sentByName}</p> : null}
            </DataTableCell>
            <DataTableCell>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-medium text-slate-800">{row.templateName}</span>
                <Pill tone={row.templateClassification === 'marketing' ? 'brand' : 'neutral'}>
                  {row.templateClassification === 'marketing' ? 'Marketing' : 'Transactional'}
                </Pill>
              </div>
            </DataTableCell>
            <DataTableCell>
              <Pill tone={bulkJobStatusTone(row.status)}>{bulkJobStatusLabel(row.status)}</Pill>
            </DataTableCell>
            <DataTableCell className="text-right tabular-nums">{row.sent.toLocaleString('en-IN')}</DataTableCell>
            <DataTableCell className="text-right tabular-nums">{row.delivered.toLocaleString('en-IN')}</DataTableCell>
            <DataTableCell className="text-right tabular-nums">
              {row.templateClassification === 'marketing' ? (
                <>
                  {row.opened.toLocaleString('en-IN')}
                  <span className="ml-1 text-xs text-slate-400">({formatRate(row.openRate)})</span>
                </>
              ) : (
                '—'
              )}
            </DataTableCell>
            <DataTableCell className="text-right tabular-nums">
              {row.clicked.toLocaleString('en-IN')}
              <span className="ml-1 text-xs text-slate-400">({formatRate(row.clickRate)})</span>
            </DataTableCell>
            <DataTableCell className="text-right tabular-nums">{row.bounced.toLocaleString('en-IN')}</DataTableCell>
          </DataTableRow>
        ))}
      </DataTableBody>
    </DataTable>
  );
}

function TemplateTable({ rows }: { rows: CommsTemplatePerformance[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-slate-500">No template sends in this range.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
            <th className="px-2 py-2">Template</th>
            <th className="px-2 py-2">Type</th>
            <th className="px-2 py-2 text-right">Sent</th>
            <th className="px-2 py-2 text-right">Delivered</th>
            <th className="px-2 py-2 text-right">Pending</th>
            <th className="px-2 py-2 text-right">Opened</th>
            <th className="px-2 py-2 text-right">Clicked</th>
            <th className="px-2 py-2 text-right">Bounced</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={`${row.templateId ?? 'none'}-${row.templateName}-${row.classification}`}
              className="border-b border-slate-50"
            >
              <td className="px-2 py-2.5 font-semibold text-slate-800">{row.templateName}</td>
              <td className="px-2 py-2.5">
                <Pill tone={row.classification === 'marketing' ? 'brand' : 'neutral'}>
                  {row.classification === 'marketing' ? 'Marketing' : 'Transactional'}
                </Pill>
              </td>
              <td className="px-2 py-2.5 text-right tabular-nums">{row.sentCount}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">{row.deliveredCount}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">{row.pendingCount}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">
                {row.classification === 'marketing' ? (
                  <>
                    {row.openedCount}
                    <span className="ml-1 text-xs text-slate-400">({formatRate(row.openRate)})</span>
                  </>
                ) : (
                  '—'
                )}
              </td>
              <td className="px-2 py-2.5 text-right tabular-nums">
                {row.clickedCount}
                <span className="ml-1 text-xs text-slate-400">({formatRate(row.clickRate)})</span>
              </td>
              <td className="px-2 py-2.5 text-right tabular-nums">{row.bouncedCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SendTable({ rows, empty }: { rows: CommsSend[]; empty: string }) {
  if (rows.length === 0) {
    return <p className="text-sm text-slate-500">{empty}</p>;
  }

  return (
    <DataTable>
      <DataTableHead>
        <DataTableHeaderCell>When</DataTableHeaderCell>
        <DataTableHeaderCell>Recipient</DataTableHeaderCell>
        <DataTableHeaderCell>Subject</DataTableHeaderCell>
        <DataTableHeaderCell>Template</DataTableHeaderCell>
        <DataTableHeaderCell>Status</DataTableHeaderCell>
      </DataTableHead>
      <DataTableBody>
        {rows.map((send) => (
          <DataTableRow key={send.id}>
            <DataTableCell>
              <span className="text-xs text-slate-600">{formatCommsWhen(send.sentAt ?? send.createdAt)}</span>
            </DataTableCell>
            <DataTableCell>
              <span className="text-sm font-medium text-slate-800">{send.recipientEmail}</span>
            </DataTableCell>
            <DataTableCell>
              <span className="line-clamp-1 text-sm text-slate-700">{send.subjectRendered || '—'}</span>
            </DataTableCell>
            <DataTableCell>
              <span className="text-xs font-medium text-slate-600">{send.templateName || '—'}</span>
            </DataTableCell>
            <DataTableCell>
              <Pill tone={emailSendStatusTone(send.status)}>{emailSendStatusLabel(send.status)}</Pill>
              {send.skipReason ? <p className="mt-1 text-[11px] text-slate-500">{send.skipReason}</p> : null}
            </DataTableCell>
          </DataTableRow>
        ))}
      </DataTableBody>
    </DataTable>
  );
}

function AutomationTable({ rows }: { rows: CommsAutomationStats[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-slate-500">No automations match these filters.</p>;
  }

  return (
    <DataTable>
      <DataTableHead>
        <DataTableHeaderCell>Workflow</DataTableHeaderCell>
        <DataTableHeaderCell>Trigger</DataTableHeaderCell>
        <DataTableHeaderCell>Status</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Active</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Waiting</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Completed</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Failed</DataTableHeaderCell>
        <DataTableHeaderCell className="text-right">Total</DataTableHeaderCell>
      </DataTableHead>
      <DataTableBody>
        {rows.map((row) => (
          <DataTableRow key={row.automationId}>
            <DataTableCell>
              <Link
                href={commsAutomationHref(row.automationId)}
                className="text-sm font-semibold text-slate-800 hover:text-brand"
              >
                {row.name}
              </Link>
            </DataTableCell>
            <DataTableCell>
              <span className="text-xs text-slate-600">
                {TRIGGER_LABELS[row.triggerType as keyof typeof TRIGGER_LABELS] ?? row.triggerType}
              </span>
            </DataTableCell>
            <DataTableCell>
              <Pill tone={automationStatusPillTone(row.status as AutomationStatus)}>
                {automationStatusLabel(row.status as AutomationStatus)}
              </Pill>
            </DataTableCell>
            <DataTableCell className="text-right tabular-nums">{row.activeCount}</DataTableCell>
            <DataTableCell className="text-right tabular-nums">{row.waitingCount}</DataTableCell>
            <DataTableCell className="text-right tabular-nums">{row.completedCount}</DataTableCell>
            <DataTableCell className="text-right tabular-nums">{row.failedCount}</DataTableCell>
            <DataTableCell className="text-right tabular-nums">{row.totalEnrollments}</DataTableCell>
          </DataTableRow>
        ))}
      </DataTableBody>
    </DataTable>
  );
}
