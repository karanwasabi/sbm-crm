'use client';

import type { LucideIcon } from 'lucide-react';
import { Mail, MessageCircle, Plus, RefreshCw, Send, Workflow } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { openPaidEventTestBookerAction, syncWhatsAppTemplatesAction } from '@/app/(crm)/communications/actions';
import { WhatsAppAccountSelect } from '@/components/comms/whatsapp-account-select';
import { BulkSendListRow } from '@/components/comms/bulk-send-list-row';
import { CommsHeaderStats } from '@/components/comms/comms-header-stats';
import { CommsPerformancePanel, type EmailPerformancePanelData } from '@/components/comms/comms-performance-panel';
import { CommsTemplatesPagination } from '@/components/comms/comms-templates-pagination';
import { CommsTemplatesToolbar } from '@/components/comms/comms-templates-toolbar';
import { EmailTemplatesTable } from '@/components/comms/email-templates-table';
import { WhatsAppTemplatesTable } from '@/components/comms/whatsapp-templates-table';
import { WhatsAppCommsPerformancePanel } from '@/components/comms/whatsapp-comms-performance-panel';
import { WhatsAppSendsPanel } from '@/components/comms/whatsapp-sends-panel';
import { AutomationListRow } from '@/components/comms/automation-list-row';
import { AutomationListToolbar, automationTriggerFilterOptions } from '@/components/comms/automation-list-toolbar';
import { Card } from '@/components/ui/card';
import { SectionHead } from '@/components/ui/section-head';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { CrmPageLayout } from '@/components/layout/crm/crm-page-layout';
import { cn } from '@/lib/cn';
import {
  COMMS_AUTOMATIONS_HREF,
  COMMS_CHANNEL_TABS,
  COMMS_CHANNELS,
  COMMS_WHATSAPP_CHANNEL_TABS,
  commsAutomationHref,
  commsTabHref,
  commsTemplateHref,
  type CommsChannel,
  type CommsChannelTab,
  type CommsSection,
} from '@/lib/comms-channel';
import { DEFAULT_COMMS_TEMPLATE_FILTERS, type CommsTemplateFilters } from '@/lib/comms-templates-query';
import {
  DEFAULT_COMMS_AUTOMATION_FILTERS,
  hasActiveCommsAutomationFilters,
  type CommsAutomationFilters,
} from '@/lib/comms-automations-query';
import type { AutomationTriggerType } from '@/lib/automation-types';
import {
  WHATSAPP_TEMPLATE_CATEGORY_OPTIONS,
  WHATSAPP_TEMPLATE_PURPOSE_OPTIONS,
  WHATSAPP_TEMPLATE_STATUS_FILTER_OPTIONS,
} from '@/lib/whatsapp-template-types';
import { resolveWhatsAppAccountId, WA_ACCOUNT_SEARCH_PARAM } from '@/lib/whatsapp-account';
import type {
  Automation,
  BulkLeadEmailSendJob,
  BulkLeadWhatsAppSendJob,
  CommsAnalyticsSummary,
  EmailTemplate,
  MarketingContactsSummary,
  WhatsAppAccount,
  WhatsAppFlags,
  WhatsAppTemplate,
  WhatsAppCommsAnalytics,
  WhatsAppSend,
} from '@/utils/api';

const EMAIL_TEMPLATE_STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
];

const EMAIL_TEMPLATE_CLASSIFICATION_OPTIONS = [
  { value: 'transactional', label: 'Transactional' },
  { value: 'marketing', label: 'Marketing' },
];

function hasActiveTemplateFilters(filters: CommsTemplateFilters): boolean {
  return Boolean(filters.q || filters.status || filters.classification || filters.category || filters.purpose);
}

type CommunicationsViewProps = {
  section: CommsSection;
  tab?: CommsChannelTab;
  templates?: EmailTemplate[] | WhatsAppTemplate[];
  templatesTotal?: number;
  templateFilters?: CommsTemplateFilters;
  templatesError?: string | null;
  automations?: Automation[];
  automationsTotal?: number;
  automationFilters?: CommsAutomationFilters;
  automationTriggers?: AutomationTriggerType[];
  bulkSendJobs?: BulkLeadEmailSendJob[] | BulkLeadWhatsAppSendJob[];
  bulkSendJobsError?: string | null;
  /**
   * When true, skip CrmPageLayout + KPI strip — parent owns page chrome
   * (used by templates Suspense split so KPIs stream independently).
   */
  panelOnly?: boolean;
  marketingSummary?: MarketingContactsSummary;
  analyticsSummary?: CommsAnalyticsSummary | null;
  emailPerformance?: EmailPerformancePanelData | null;
  whatsAppAnalytics?: WhatsAppCommsAnalytics | null;
  whatsAppSends?: WhatsAppSend[];
  whatsAppSendsError?: string | null;
  whatsappFlags?: WhatsAppFlags;
  whatsAppAccounts?: WhatsAppAccount[];
  whatsAppDefaultAccountId?: string;
  whatsAppAccountLocked?: boolean;
  selectedWhatsAppAccountId?: string;
  showPaidEventTestBooker?: boolean;
};

type CommsNavTone = 'violet' | 'indigo' | 'green';

const COMMS_NAV_ACTIVE_TAB: Record<CommsNavTone, string> = {
  violet: 'bg-violet-600 text-white shadow-sm',
  indigo: 'bg-indigo-600 text-white shadow-sm',
  green: 'bg-emerald-600 text-white shadow-sm',
};

function commsNavTabClass(active: boolean, tone: CommsNavTone): string {
  return cn(
    'cursor-pointer rounded-[14px] px-3 py-1.5 text-[12px] font-semibold transition-colors',
    active ? COMMS_NAV_ACTIVE_TAB[tone] : 'text-slate-600 hover:bg-slate-100'
  );
}

function CommsNavLabelRail({
  label,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  icon: LucideIcon;
  tone: CommsNavTone;
  href: string;
}) {
  const toneClass: Record<CommsNavTone, string> = {
    violet: 'text-violet-600',
    indigo: 'text-indigo-600',
    green: 'text-emerald-600',
  };

  const hoverClass: Record<CommsNavTone, string> = {
    violet: 'hover:bg-violet-50',
    indigo: 'hover:bg-indigo-50',
    green: 'hover:bg-emerald-50',
  };

  return (
    <Link
      href={href}
      className={cn(
        'flex shrink-0 cursor-pointer items-center gap-1.5 self-stretch rounded-l-lg border-r border-slate-200 py-1 pr-3 pl-3 transition-colors',
        hoverClass[tone]
      )}
    >
      <Icon className={cn('h-3.5 w-3.5 shrink-0', toneClass[tone])} />
      <span
        className={cn(
          'text-[10px] leading-none font-bold tracking-[0.12em] whitespace-nowrap uppercase',
          toneClass[tone]
        )}
      >
        {label}
      </span>
    </Link>
  );
}

function CommsNavSectionPanel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex min-h-10 items-center rounded-xl border border-slate-100 bg-white p-1.5 shadow-sm',
        className
      )}
    >
      {children}
    </div>
  );
}

const EMPTY_MARKETING_SUMMARY: MarketingContactsSummary = {
  used: 0,
  activeSubscribers: 0,
  limit: 1000,
  percentUsed: 0,
  source: 'local',
};

export function CommunicationsView({
  section,
  tab = 'templates',
  templates = [],
  templatesTotal = 0,
  templateFilters,
  templatesError = null,
  automations = [],
  automationsTotal = 0,
  automationFilters,
  automationTriggers = [],
  bulkSendJobs = [],
  bulkSendJobsError,
  panelOnly = false,
  marketingSummary = EMPTY_MARKETING_SUMMARY,
  analyticsSummary = null,
  emailPerformance = null,
  whatsAppAnalytics = null,
  whatsAppSends = [],
  whatsAppSendsError,
  whatsappFlags,
  whatsAppAccounts = [],
  whatsAppDefaultAccountId = '',
  whatsAppAccountLocked = false,
  selectedWhatsAppAccountId: initialWhatsAppAccountId = '',
  showPaidEventTestBooker = false,
}: CommunicationsViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [isSyncing, startSync] = useTransition();
  const [isOpeningTestBooker, startTestBooker] = useTransition();
  const [selectedWhatsAppAccountId, setSelectedWhatsAppAccountId] = useState(() =>
    resolveWhatsAppAccountId(
      searchParams.get(WA_ACCOUNT_SEARCH_PARAM) ?? initialWhatsAppAccountId,
      whatsAppAccounts,
      whatsAppDefaultAccountId
    )
  );
  const activeAutomationCount = analyticsSummary?.activeAutomations ?? 0;
  const isAutomations = section === 'automations';
  const channel = isAutomations ? 'email' : section;
  const isWhatsApp = channel === 'whatsapp';
  const canSyncWhatsAppTemplates = whatsappFlags?.sendsEnabled ?? false;
  const canManageWhatsAppTemplates = whatsappFlags?.templatesEnabled ?? false;
  const filters: CommsTemplateFilters = templateFilters ?? {
    ...DEFAULT_COMMS_TEMPLATE_FILTERS,
    channel,
    accountId: selectedWhatsAppAccountId,
  };
  const emailTemplates = templates as EmailTemplate[];
  const whatsappTemplates = templates as WhatsAppTemplate[];
  const filtersActive = hasActiveTemplateFilters(filters);

  useEffect(() => {
    if (!isWhatsApp) {
      return;
    }
    const fromUrl = searchParams.get(WA_ACCOUNT_SEARCH_PARAM);
    setSelectedWhatsAppAccountId(
      resolveWhatsAppAccountId(fromUrl ?? initialWhatsAppAccountId, whatsAppAccounts, whatsAppDefaultAccountId)
    );
  }, [searchParams, isWhatsApp, whatsAppAccounts, whatsAppDefaultAccountId, initialWhatsAppAccountId]);

  const withWhatsAppAccountQuery = (href: string, forWhatsApp = isWhatsApp): string => {
    if (!forWhatsApp || !selectedWhatsAppAccountId) {
      return href;
    }
    const separator = href.includes('?') ? '&' : '?';
    return `${href}${separator}${WA_ACCOUNT_SEARCH_PARAM}=${encodeURIComponent(selectedWhatsAppAccountId)}`;
  };

  const selectChannelTab = (nextChannel: CommsChannel, nextTab: CommsChannelTab) => {
    router.push(withWhatsAppAccountQuery(commsTabHref(nextChannel, nextTab), nextChannel === 'whatsapp'));
  };

  const handleWhatsAppAccountChange = (accountId: string) => {
    setSelectedWhatsAppAccountId(accountId);
    const params = new URLSearchParams(searchParams.toString());
    params.set(WA_ACCOUNT_SEARCH_PARAM, accountId);
    params.delete('page');
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const handleSyncTemplates = () => {
    setSyncMessage(null);
    startSync(async () => {
      try {
        const result = await syncWhatsAppTemplatesAction();
        const accountRows = result.accounts ?? [];
        const failed = accountRows.filter((row) => row.error);
        const zeroSync = accountRows.filter((row) => !row.error && row.synced === 0);
        let message = `Synced ${result.synced} template${result.synced === 1 ? '' : 's'} from Convonite.`;
        if (failed.length > 0) {
          message += ` Failed: ${failed.map((row) => `${row.slug} (${row.error})`).join('; ')}.`;
        } else if (zeroSync.length > 0) {
          message += ` No templates returned for: ${zeroSync.map((row) => row.slug).join(', ')} (check Convonite channel/group IDs).`;
        }
        setSyncMessage(message);
        router.refresh();
      } catch (error) {
        setSyncMessage(error instanceof Error ? error.message : 'Failed to sync templates.');
      }
    });
  };

  const performanceHref = commsTabHref(isWhatsApp ? 'whatsapp' : 'email', 'performance');

  const contentTitle = isAutomations
    ? 'Automations'
    : tab === 'templates'
      ? 'Templates'
      : tab === 'bulk-sends'
        ? 'Bulk sends'
        : tab === 'sends'
          ? 'Sends'
          : 'Performance';

  const contentSubtitle = isAutomations
    ? 'Delay-based nurture workflows with email and WhatsApp sends'
    : isWhatsApp
      ? tab === 'templates'
        ? 'WhatsApp message templates'
        : tab === 'bulk-sends'
          ? 'Campaign sends from Lead Database'
          : tab === 'sends'
            ? 'Global send log for all WhatsApp messages'
            : 'WhatsApp delivery and engagement'
      : tab === 'templates'
        ? 'Email layouts and subjects'
        : tab === 'bulk-sends'
          ? 'Campaign sends from Lead Database'
          : 'Delivery and engagement tracking';

  const panel = (
    <Card padding="none" className="overflow-hidden">
      <div className="border-b border-slate-200/90 bg-linear-to-r from-violet-100 via-indigo-100/80 to-emerald-100 px-4 py-3.5">
        <div className="relative flex flex-col gap-3 xl:flex-row xl:flex-wrap xl:items-stretch">
          <div className="w-full xl:w-auto">
            <CommsNavSectionPanel className="w-full xl:w-auto">
              <div className="flex w-full items-center gap-3 xl:w-auto">
                <CommsNavLabelRail label="Automations" icon={Workflow} tone="violet" href={COMMS_AUTOMATIONS_HREF} />
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-50 p-0.5">
                  <Link href={COMMS_AUTOMATIONS_HREF} className={commsNavTabClass(isAutomations, 'violet')}>
                    Workflows
                  </Link>
                </div>
              </div>
            </CommsNavSectionPanel>
          </div>

          {COMMS_CHANNELS.map(({ id: channelId, label }) => {
            const ChannelIcon = channelId === 'whatsapp' ? MessageCircle : Mail;
            const tone: CommsNavTone = channelId === 'whatsapp' ? 'green' : 'indigo';

            return (
              <div key={channelId} className="w-full xl:w-auto">
                <CommsNavSectionPanel className="w-full xl:w-auto">
                  <div className="flex w-full items-center gap-3 xl:w-auto">
                    <CommsNavLabelRail
                      label={label}
                      icon={ChannelIcon}
                      tone={tone}
                      href={commsTabHref(channelId, COMMS_CHANNEL_TABS[0].id)}
                    />
                    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-50 p-0.5">
                      {(channelId === 'whatsapp' ? COMMS_WHATSAPP_CHANNEL_TABS : COMMS_CHANNEL_TABS).map(
                        ({ id: tabId, label: tabLabel }) => (
                          <button
                            key={tabId}
                            type="button"
                            onClick={() => selectChannelTab(channelId, tabId)}
                            className={commsNavTabClass(section === channelId && tab === tabId, tone)}
                          >
                            {tabLabel}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </CommsNavSectionPanel>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-5 md:p-7">
        <SectionHead
          className="mb-5"
          title={contentTitle}
          subtitle={contentSubtitle}
          right={
            isAutomations ? (
              <div className="flex flex-wrap items-center gap-2">
                {showPaidEventTestBooker ? (
                  <Button
                    variant="light"
                    size="sm"
                    loading={isOpeningTestBooker}
                    loadingLabel="Opening…"
                    onClick={() => {
                      startTestBooker(async () => {
                        try {
                          const { url } = await openPaidEventTestBookerAction();
                          window.open(url, '_blank', 'noopener,noreferrer');
                        } catch (error) {
                          toast({
                            message: error instanceof Error ? error.message : 'Could not open the test booker.',
                            variant: 'error',
                          });
                        }
                      });
                    }}
                  >
                    Test 3 Jan booking
                  </Button>
                ) : null}
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => router.push(commsAutomationHref('new'))}
                >
                  New automation
                </Button>
              </div>
            ) : tab === 'templates' ? (
              <div className="flex flex-wrap items-center gap-2">
                {isWhatsApp && canSyncWhatsAppTemplates ? (
                  <Button
                    variant="light"
                    size="sm"
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                    loading={isSyncing}
                    loadingLabel="Syncing…"
                    onClick={handleSyncTemplates}
                  >
                    Sync from Convonite
                  </Button>
                ) : null}
                {isWhatsApp && !canManageWhatsAppTemplates ? null : (
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => router.push(withWhatsAppAccountQuery(commsTemplateHref(channel, 'new')))}
                  >
                    New template
                  </Button>
                )}
              </div>
            ) : tab === 'bulk-sends' ? (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Send className="h-3.5 w-3.5" />}
                onClick={() => router.push('/database')}
              >
                Send from Lead Database
              </Button>
            ) : null
          }
        />

        {isAutomations ? (
          <div className="flex flex-col gap-2">
            <AutomationListToolbar
              filters={automationFilters ?? DEFAULT_COMMS_AUTOMATION_FILTERS}
              triggerOptions={automationTriggerFilterOptions(automationTriggers)}
              total={automations.length}
            />
            {automations.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                  <Workflow className="h-5 w-5" />
                </div>
                <p className="max-w-md text-sm font-medium text-slate-600">
                  {automationsTotal === 0 && !(automationFilters && hasActiveCommsAutomationFilters(automationFilters))
                    ? 'Build visual nurture flows — wait, check conditions, send email or WhatsApp — triggered when leads are created or start checkout.'
                    : automationFilters?.status === 'archived' && automationsTotal === 0
                      ? 'No archived workflows.'
                      : 'No workflows match these filters.'}
                </p>
              </div>
            ) : (
              automations.map((automation) => <AutomationListRow key={automation.id} automation={automation} />)
            )}
          </div>
        ) : null}

        {!isAutomations && tab === 'templates' ? (
          <>
            {syncMessage ? <p className="mb-3 text-sm font-medium text-slate-600">{syncMessage}</p> : null}
            <CommsTemplatesToolbar
              filters={filters}
              statusOptions={isWhatsApp ? WHATSAPP_TEMPLATE_STATUS_FILTER_OPTIONS : EMAIL_TEMPLATE_STATUS_OPTIONS}
              classificationOptions={isWhatsApp ? undefined : EMAIL_TEMPLATE_CLASSIFICATION_OPTIONS}
              categoryOptions={isWhatsApp ? WHATSAPP_TEMPLATE_CATEGORY_OPTIONS : undefined}
              purposeOptions={isWhatsApp ? WHATSAPP_TEMPLATE_PURPOSE_OPTIONS : undefined}
              total={templatesTotal}
              accountSelect={
                isWhatsApp && whatsAppAccounts.length > 0 ? (
                  <WhatsAppAccountSelect
                    accounts={whatsAppAccounts}
                    value={selectedWhatsAppAccountId}
                    onChange={handleWhatsAppAccountChange}
                    accountLocked={whatsAppAccountLocked}
                    disabled={isSyncing}
                    className="h-9 rounded-2xl border-slate-200/90 text-xs shadow-sm"
                  />
                ) : undefined
              }
            />
            <div className="flex flex-col gap-2">
              {templatesError ? (
                <p className="text-sm font-medium text-danger-press">{templatesError}</p>
              ) : templates.length === 0 ? (
                <p className="text-sm text-slate-500">
                  {filtersActive ? (
                    'No templates match these filters.'
                  ) : isWhatsApp && !filters.status ? (
                    <>
                      No templates to show (inactive are hidden by default). Try the Inactive status filter
                      {canSyncWhatsAppTemplates
                        ? ', or sync from Convonite.'
                        : '. Enable WHATSAPP_SENDS_ENABLED on the backend to load and sync templates.'}
                    </>
                  ) : (
                    <>
                      No templates yet.
                      {isWhatsApp && !canSyncWhatsAppTemplates
                        ? ' Enable WHATSAPP_SENDS_ENABLED on the backend to load and sync templates.'
                        : isWhatsApp
                          ? ' Use Sync from Convonite to import templates.'
                          : ' Create your first email template.'}
                    </>
                  )}
                </p>
              ) : isWhatsApp ? (
                <WhatsAppTemplatesTable
                  templates={whatsappTemplates}
                  filters={filters}
                  templateHref={(templateId) => withWhatsAppAccountQuery(commsTemplateHref(channel, templateId))}
                />
              ) : (
                <EmailTemplatesTable
                  templates={emailTemplates}
                  filters={filters}
                  templateHref={(templateId) => commsTemplateHref(channel, templateId)}
                />
              )}
            </div>
            <CommsTemplatesPagination filters={filters} total={templatesTotal} />
          </>
        ) : null}

        {!isAutomations && tab === 'bulk-sends' ? (
          <div className="flex flex-col gap-2">
            {bulkSendJobsError ? (
              <p className="text-sm font-medium text-danger-press">{bulkSendJobsError}</p>
            ) : bulkSendJobs.length === 0 ? (
              <p className="text-sm text-slate-500">
                No bulk sends yet. Select leads in Lead Database and use Send {isWhatsApp ? 'WhatsApp' : 'email'} to
                start a campaign.
              </p>
            ) : (
              bulkSendJobs.map((job) => <BulkSendListRow key={job.id} job={job} channel={channel} />)
            )}
          </div>
        ) : null}

        {!isAutomations && tab === 'performance' ? (
          isWhatsApp ? (
            whatsAppAnalytics ? (
              <WhatsAppCommsPerformancePanel analytics={whatsAppAnalytics} />
            ) : (
              <p className="text-sm text-slate-500">
                Analytics could not be loaded. Ensure WhatsApp sends are enabled and the API is running.
              </p>
            )
          ) : emailPerformance ? (
            <CommsPerformancePanel data={emailPerformance} />
          ) : (
            <p className="text-sm text-slate-500">
              Analytics could not be loaded. Apply the latest backend migration and ensure the API is running.
            </p>
          )
        ) : null}

        {!isAutomations && isWhatsApp && tab === 'sends' ? (
          whatsAppSendsError ? (
            <p className="text-sm font-medium text-danger-press">{whatsAppSendsError}</p>
          ) : (
            <WhatsAppSendsPanel initialSends={whatsAppSends} />
          )
        ) : null}
      </div>
    </Card>
  );

  if (panelOnly) {
    return panel;
  }

  return (
    <CrmPageLayout className="gap-4">
      <CommsHeaderStats
        marketingSummary={marketingSummary}
        analytics={analyticsSummary}
        activeAutomationCount={activeAutomationCount}
        onOpenPerformance={() => router.push(performanceHref)}
      />
      {panel}
    </CrmPageLayout>
  );
}
