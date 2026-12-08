'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  getBulkLeadWhatsAppSendJobAction,
  previewBulkLeadWhatsAppSendAction,
  startBulkLeadWhatsAppSendAction,
} from '@/app/(crm)/database/actions';
import { BulkSendPreviewSkeleton } from '@/components/comms/bulk-send-list-row-skeleton';
import { WhatsAppTemplateSelect } from '@/components/comms/whatsapp-template-select';
import { WhatsAppIcon } from '@/components/icons/whatsapp-icon';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { TextInput } from '@/components/ui/text-input';
import { WhatsAppAccountSelect } from '@/components/comms/whatsapp-account-select';
import { bulkWhatsAppSkipTotal, formatBulkWhatsAppSkipSummary } from '@/lib/bulk-send-display';
import { readBulkWhatsAppJobId } from '@/lib/bulk-whatsapp-job';
import { commsBulkSendHref } from '@/lib/comms-channel';
import { fetchWhatsAppAccountsClient, fetchWhatsAppTemplatesClient } from '@/lib/comms-templates-client';
import { resolveWhatsAppAccountId } from '@/lib/whatsapp-account';
import { guessLeadField, parseWhatsAppTemplateContent } from '@/lib/whatsapp-template-content';
import type { BulkLeadWhatsAppPreview, BulkLeadWhatsAppSendJob, WhatsAppAccount, WhatsAppTemplate } from '@/utils/api';

type BulkSendWhatsAppDialogProps = {
  open: boolean;
  onClose: () => void;
  leadIds: string[];
  templates?: WhatsAppTemplate[];
  defaultAccountId?: string;
};

function formatSkipSummary(preview: BulkLeadWhatsAppPreview): string[] {
  return formatBulkWhatsAppSkipSummary(preview.skipped);
}

function customParamDefaults(template: WhatsAppTemplate | undefined): Record<string, string> {
  if (!template) return {};
  const form = parseWhatsAppTemplateContent(
    template.content ?? template.liveContent,
    template.runtimeParams,
    template.paramMappings
  );
  const out: Record<string, string> = {};
  for (const variable of form.variables) {
    if (variable.leadField) continue;
    // Heuristic lead fields (e.g. {{name}} → first_name) resolve per recipient on the server.
    if (guessLeadField(variable.name)) continue;
    out[variable.name] = variable.example;
  }
  return out;
}

export function BulkSendWhatsAppDialog({
  open,
  onClose,
  leadIds,
  templates: initialTemplates = [],
  defaultAccountId,
}: BulkSendWhatsAppDialogProps) {
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [accountLocked, setAccountLocked] = useState(false);
  const [resolvedDefaultAccountId, setResolvedDefaultAccountId] = useState(defaultAccountId ?? '');
  const [accountId, setAccountId] = useState('');
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>(initialTemplates);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templateId, setTemplateId] = useState('');
  const [preview, setPreview] = useState<BulkLeadWhatsAppPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmDuplicates, setConfirmDuplicates] = useState(false);
  const [paramOverrides, setParamOverrides] = useState<Record<string, string>>({});
  const [job, setJob] = useState<BulkLeadWhatsAppSendJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSending, startSendTransition] = useTransition();

  const selectedTemplate = templates.find((template) => template.id === templateId);
  const customDefaults = useMemo(() => customParamDefaults(selectedTemplate), [selectedTemplate]);
  const customNames = Object.keys(customDefaults);

  useEffect(() => {
    if (!open) {
      return;
    }

    let cancelled = false;
    void fetchWhatsAppAccountsClient()
      .then((payload) => {
        if (cancelled) return;
        setAccounts(payload.accounts);
        setAccountLocked(payload.accountLocked);
        const defaultId = resolveWhatsAppAccountId(defaultAccountId, payload.accounts, payload.defaultAccountId);
        setResolvedDefaultAccountId(defaultId);
        setAccountId(defaultId);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load WhatsApp accounts.');
      });

    return () => {
      cancelled = true;
    };
  }, [open, defaultAccountId]);

  useEffect(() => {
    if (!open || !accountId) {
      return;
    }

    let cancelled = false;
    setTemplatesLoading(true);
    void fetchWhatsAppTemplatesClient(accountId)
      .then((rows) => {
        if (cancelled) return;
        setTemplates(rows);
        setTemplateId(rows[0]?.id ?? '');
        setTemplatesLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setTemplates([]);
        setTemplateId('');
        setTemplatesLoading(false);
        setError(err instanceof Error ? err.message : 'Failed to load templates.');
      });

    return () => {
      cancelled = true;
    };
  }, [open, accountId]);

  useEffect(() => {
    if (!open) {
      setPreview(null);
      setPreviewLoading(false);
      setConfirmDuplicates(false);
      setJob(null);
      setError(null);
      setParamOverrides({});
      return;
    }
    if (!templateId) {
      setPreview(null);
      setPreviewLoading(false);
      return;
    }

    setParamOverrides(customDefaults);

    let cancelled = false;
    setPreview(null);
    setPreviewLoading(true);
    setConfirmDuplicates(false);

    void (async () => {
      const result = await previewBulkLeadWhatsAppSendAction(templateId, leadIds);
      if (!cancelled) {
        setPreviewLoading(false);
        if (result.error) {
          setPreview(null);
          setError(result.error);
        } else {
          setPreview(result.preview);
          setError(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, templateId, leadIds, customDefaults]);

  useEffect(() => {
    if (!job || !readBulkWhatsAppJobId(job) || job.status === 'completed' || job.status === 'failed') {
      return;
    }

    const timer = window.setInterval(() => {
      void getBulkLeadWhatsAppSendJobAction(job.id).then((result) => {
        if (result.job) {
          setJob(result.job);
        } else if (result.error) {
          setError(result.error);
        }
      });
    }, 2500);

    return () => window.clearInterval(timer);
  }, [job]);

  const startSend = (skipAlreadySent: boolean) => {
    setError(null);
    startSendTransition(async () => {
      const result = await startBulkLeadWhatsAppSendAction(templateId, leadIds, {
        skipAlreadySent,
        paramOverrides,
      });
      if (result.error || !result.job) {
        setError(result.error ?? 'Failed to start bulk send.');
        return;
      }
      setConfirmDuplicates(false);
      setJob(result.job);
    });
  };

  if (!open) {
    return null;
  }

  const skippedTotal = preview ? bulkWhatsAppSkipTotal(preview.skipped) : 0;
  const skipLines = preview ? formatSkipSummary(preview) : [];
  const sending = Boolean(job && job.status !== 'completed' && job.status !== 'failed');
  const finished = job?.status === 'completed' || job?.status === 'failed';
  const customMissing = customNames.some((name) => !(paramOverrides[name] ?? '').trim());

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-900/40 p-0 lg:items-center lg:p-4">
      <div className="flex h-[100dvh] max-h-[100dvh] w-full max-w-lg flex-col overflow-y-auto rounded-none border border-slate-100 bg-white p-5 shadow-xl lg:h-auto lg:max-h-[90vh] lg:rounded-3xl">
        <h2 className="text-lg font-extrabold text-slate-800">Send WhatsApp to selected leads</h2>
        <p className="mt-1 text-sm font-medium text-slate-500">
          {leadIds.length.toLocaleString('en-IN')} lead{leadIds.length === 1 ? '' : 's'} selected.
        </p>

        {!job ? (
          <>
            {!confirmDuplicates ? (
              <>
                {accounts.length > 0 ? (
                  <label className="mt-4 flex flex-col gap-1.5 text-sm font-semibold text-slate-700">
                    WhatsApp account
                    <WhatsAppAccountSelect
                      accounts={accounts}
                      value={accountId || resolvedDefaultAccountId}
                      onChange={setAccountId}
                      accountLocked={accountLocked}
                      disabled={previewLoading || isSending || sending || templatesLoading}
                    />
                  </label>
                ) : null}
                <label className="mt-4 flex flex-col gap-1.5 text-sm font-semibold text-slate-700">
                  Template
                  <WhatsAppTemplateSelect
                    templates={templates}
                    value={templateId}
                    onChange={setTemplateId}
                    disabled={previewLoading || isSending || sending || templatesLoading}
                    emptyMessage={templatesLoading ? 'Loading templates…' : 'No active templates'}
                  />
                </label>

                {customNames.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    <p className="text-xs font-bold tracking-[0.12em] text-slate-500 uppercase">
                      Custom variables (same for all recipients)
                    </p>
                    {customNames.map((name) => (
                      <Field key={name} label={`{{${name}}}`}>
                        <TextInput
                          value={paramOverrides[name] ?? ''}
                          onChange={(value) => setParamOverrides((current) => ({ ...current, [name]: value }))}
                          placeholder="Required for this send"
                          disabled={previewLoading || isSending}
                        />
                      </Field>
                    ))}
                  </div>
                ) : null}

                {previewLoading ? <BulkSendPreviewSkeleton /> : null}

                {preview && !previewLoading ? (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-canvas-cool px-4 py-3 text-sm text-slate-700">
                    <p>
                      <span className="font-extrabold text-slate-900">{preview.will_send.toLocaleString('en-IN')}</span>{' '}
                      will be sent.
                    </p>
                    {preview.already_sent > 0 ? (
                      <p className="mt-1">
                        <span className="font-extrabold text-amber-700">
                          {preview.already_sent.toLocaleString('en-IN')}
                        </span>{' '}
                        have already received this template.
                      </p>
                    ) : null}
                    {skippedTotal > 0 ? (
                      <p className="mt-1">
                        <span className="font-extrabold text-slate-900">{skippedTotal.toLocaleString('en-IN')}</span>{' '}
                        will be skipped
                        {skipLines.length > 0 ? ` (${skipLines.join(', ')})` : ''}.
                      </p>
                    ) : (
                      <p className="mt-1 text-slate-500">No leads will be skipped for consent or eligibility.</p>
                    )}
                    {preview.star_balance_warning ? (
                      <p className="mt-2 font-medium text-amber-700">{preview.star_balance_warning}</p>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-slate-700">
                <p className="font-extrabold text-slate-900">Some leads already received this template</p>
                <p className="mt-2">
                  <span className="font-extrabold text-slate-900">{preview?.already_sent.toLocaleString('en-IN')}</span>{' '}
                  selected lead{(preview?.already_sent ?? 0) === 1 ? '' : 's'} already got this message (sent or
                  in-flight).
                </p>
                <p className="mt-2 text-slate-600">
                  Skip them and send only to{' '}
                  <span className="font-bold text-slate-900">
                    {preview?.will_send_if_skip_duplicates.toLocaleString('en-IN')}
                  </span>{' '}
                  others, or send to all{' '}
                  <span className="font-bold text-slate-900">{preview?.will_send.toLocaleString('en-IN')}</span>{' '}
                  eligible leads again.
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-canvas-cool px-4 py-3 text-sm text-slate-700">
            {finished ? (
              <>
                <p className="font-extrabold text-slate-900">
                  {job.status === 'completed' ? 'Bulk send finished' : 'Bulk send failed'}
                </p>
                <p className="mt-1">
                  Sent {job.sent.toLocaleString('en-IN')} · Skipped {job.skipped.toLocaleString('en-IN')} · Failed{' '}
                  {job.failed.toLocaleString('en-IN')}
                </p>
                {job.error_message ? <p className="mt-2 font-medium text-danger-press">{job.error_message}</p> : null}
              </>
            ) : (
              <>
                <p className="font-extrabold text-slate-900">Sending WhatsApp messages…</p>
                <p className="mt-1">
                  Sent {job.sent.toLocaleString('en-IN')} · Skipped {job.skipped.toLocaleString('en-IN')} · Failed{' '}
                  {job.failed.toLocaleString('en-IN')}
                </p>
              </>
            )}
            <p className="mt-3 text-xs font-medium text-slate-500">
              {sending ? 'Sending continues if you close this dialog. ' : null}
              <Link href={commsBulkSendHref('whatsapp', job.id)} className="font-bold text-brand hover:underline">
                View job details
              </Link>
            </p>
          </div>
        )}

        {error ? <p className="mt-3 text-sm font-medium text-danger-press">{error}</p> : null}

        <div
          className={!job && confirmDuplicates ? 'mt-5 flex flex-col gap-2' : 'mt-5 flex flex-wrap justify-end gap-2'}
        >
          {!job && confirmDuplicates ? (
            <>
              <Button
                variant="light"
                fullWidth
                className="[&>span]:text-center [&>span]:whitespace-normal"
                leftIcon={<WhatsAppIcon />}
                loading={isSending}
                loadingLabel="Starting…"
                disabled={isSending || !preview || preview.will_send_if_skip_duplicates === 0 || customMissing}
                onClick={() => startSend(true)}
              >
                Skip & send to {preview?.will_send_if_skip_duplicates.toLocaleString('en-IN')}
              </Button>
              <Button
                variant="primary"
                fullWidth
                className="[&>span]:text-center [&>span]:whitespace-normal"
                leftIcon={<WhatsAppIcon />}
                loading={isSending}
                loadingLabel="Starting…"
                disabled={isSending || !preview || preview.will_send === 0 || customMissing}
                onClick={() => startSend(false)}
              >
                Send to all {preview?.will_send.toLocaleString('en-IN')}
              </Button>
            </>
          ) : null}
          <Button
            variant="light"
            fullWidth={!job && confirmDuplicates}
            className={!job && confirmDuplicates ? '[&>span]:text-center' : undefined}
            onClick={onClose}
          >
            {job ? 'Close' : 'Cancel'}
          </Button>
          {!job && !confirmDuplicates ? (
            <Button
              variant="primary"
              leftIcon={<WhatsAppIcon />}
              loading={isSending}
              loadingLabel="Starting…"
              disabled={
                previewLoading ||
                isSending ||
                templatesLoading ||
                !templateId ||
                !preview ||
                preview.will_send === 0 ||
                customMissing
              }
              onClick={() => {
                if (preview && preview.already_sent > 0) {
                  setConfirmDuplicates(true);
                  return;
                }
                startSend(false);
              }}
            >
              Send now
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
