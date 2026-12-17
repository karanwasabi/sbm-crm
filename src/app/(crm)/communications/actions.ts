'use server';

import { isCRMAdmin } from '@/lib/access';
import {
  createEmailTemplate,
  updateEmailTemplate,
  getEmailTemplate,
  createWhatsAppTemplate,
  updateWhatsAppTemplate,
  getWhatsAppTemplate,
  updateWhatsAppTemplateParamMappings,
  submitWhatsAppTemplate,
  activateWhatsAppTemplate,
  deactivateWhatsAppTemplate,
  sendWhatsAppTemplateTest,
  syncWhatsAppTemplates,
  createPaidEventTestBookerLink,
  createAutomation,
  updateAutomation,
  getAutomation,
  activateAutomation,
  deactivateAutomation,
  archiveAutomation,
  deleteAutomation,
  validateAutomation,
  listAutomationEnrollments,
  getAutomationEnrollmentLog,
  getBulkLeadEmailSendJob,
  listBulkLeadEmailSendJobs,
  listBulkLeadEmailSendJobSends,
  retryBulkLeadEmailSendFailures,
  getBulkLeadWhatsAppSendJob,
  listBulkLeadWhatsAppSendJobs,
  listBulkLeadWhatsAppSendJobSends,
  listWhatsAppSends,
  listWhatsAppAccounts,
  listWhatsAppTemplates,
  getMyAccess,
  ApiError,
  type EmailTemplate,
  type WhatsAppTemplate,
  type Automation,
  type BulkLeadEmailSendJob,
  type BulkLeadEmailSendList,
  type BulkLeadWhatsAppSendJob,
  type BulkLeadWhatsAppSendList,
  type WhatsAppSend,
  type WhatsAppAccountsPayload,
} from '@/utils/api';
import type {
  AutomationGraph,
  AutomationTriggerType,
  AutomationStatus,
  AutomationChannel,
  AutomationEnrollment,
  AutomationRunLogEntry,
} from '@/lib/automation-types';
import { nextCopyName, nextWhatsAppCopyName } from '@/lib/duplicate-name';
import type { EmailTemplateClassification, GrapesProjectData } from '@/lib/email-template-types';
import { finalizeWhatsAppTemplateName } from '@/lib/whatsapp-template-content';
import type { WhatsAppTemplateCategory, WhatsAppTemplatePurpose } from '@/lib/whatsapp-template-types';
import { revalidatePath } from 'next/cache';

export type SaveEmailTemplateInput = {
  name: string;
  classification: EmailTemplateClassification;
  subject: string;
  fromName?: string | null;
  fromLocalPart?: string | null;
  contentJson: GrapesProjectData;
  htmlCompiled: string;
  textCompiled: string;
  status: 'draft' | 'active' | 'archived';
};

export async function saveEmailTemplateAction(
  templateId: string | null,
  input: SaveEmailTemplateInput
): Promise<EmailTemplate> {
  const payload = {
    ...input,
    layout: 'simple' as const,
  };

  if (templateId) {
    return updateEmailTemplate(templateId, payload);
  }
  return createEmailTemplate(payload);
}

export async function duplicateEmailTemplateAction(
  templateId: string
): Promise<{ template: EmailTemplate | null; error: string | null }> {
  try {
    const source = await getEmailTemplate(templateId);
    const template = await createEmailTemplate({
      name: nextCopyName(source.name),
      classification: source.classification,
      layout: source.layout || 'simple',
      subject: source.subject,
      fromName: source.fromName,
      fromLocalPart: source.fromLocalPart,
      contentJson: source.contentJson,
      htmlCompiled: source.htmlCompiled,
      textCompiled: source.textCompiled,
      status: 'draft',
    });
    revalidatePath('/communications');
    return { template, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to duplicate email template.';
    return { template: null, error: message };
  }
}

export type SaveWhatsAppTemplateInput = {
  name: string;
  category: WhatsAppTemplateCategory;
  language: string;
  purpose: WhatsAppTemplatePurpose;
  runtimeParams: unknown;
  content: unknown;
  accountId?: string;
};

export async function saveWhatsAppTemplateAction(
  templateId: string | null,
  input: SaveWhatsAppTemplateInput
): Promise<WhatsAppTemplate> {
  if (templateId) {
    return updateWhatsAppTemplate(templateId, input);
  }
  return createWhatsAppTemplate({
    name: input.name,
    category: input.category,
    language: input.language,
    purpose: input.purpose,
    runtimeParams: input.runtimeParams,
    content: input.content,
    accountId: input.accountId,
  });
}

export async function saveWhatsAppTemplateParamMappingsAction(
  templateId: string,
  mappings: { paramName: string; leadField: string; defaultValue?: string }[]
): Promise<void> {
  await updateWhatsAppTemplateParamMappings(templateId, mappings);
}

export async function duplicateWhatsAppTemplateAction(
  templateId: string
): Promise<{ template: WhatsAppTemplate | null; error: string | null }> {
  try {
    const source = await getWhatsAppTemplate(templateId);
    const content =
      source.content && typeof source.content === 'object' && Object.keys(source.content as object).length > 0
        ? source.content
        : (source.liveContent ?? source.content ?? {});
    const template = await createWhatsAppTemplate({
      name: finalizeWhatsAppTemplateName(nextWhatsAppCopyName(source.name)),
      category: source.category,
      language: source.language,
      purpose: source.purpose,
      runtimeParams: source.runtimeParams,
      content,
      accountId: source.accountId,
    });
    const mappings = (source.paramMappings ?? []).filter((mapping) => mapping.paramName.trim());
    if (mappings.length > 0) {
      await updateWhatsAppTemplateParamMappings(template.id, mappings);
    }
    revalidatePath('/communications');
    return { template, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to duplicate WhatsApp template.';
    return { template: null, error: message };
  }
}

export async function submitWhatsAppTemplateAction(
  templateId: string
): Promise<{ template: WhatsAppTemplate | null; error: string | null }> {
  try {
    const template = await submitWhatsAppTemplate(templateId);
    return { template, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to submit template.';
    return { template: null, error: message };
  }
}

export async function activateWhatsAppTemplateAction(templateId: string): Promise<WhatsAppTemplate> {
  return activateWhatsAppTemplate(templateId);
}

export async function deactivateWhatsAppTemplateAction(templateId: string): Promise<WhatsAppTemplate> {
  return deactivateWhatsAppTemplate(templateId);
}

export async function sendWhatsAppTemplateTestAction(
  templateId: string,
  toPhone: string
): Promise<{ error: string | null }> {
  try {
    await sendWhatsAppTemplateTest(templateId, toPhone);
    return { error: null };
  } catch (error) {
    const { formatWhatsAppSendError } = await import('@/lib/whatsapp-send-errors');
    const message = error instanceof ApiError ? error.message : 'Failed to send test WhatsApp.';
    return { error: formatWhatsAppSendError(message) };
  }
}

export async function syncWhatsAppTemplatesAction(): Promise<Awaited<ReturnType<typeof syncWhatsAppTemplates>>> {
  return syncWhatsAppTemplates();
}

export async function listWhatsAppAccountsAction(): Promise<{
  payload: WhatsAppAccountsPayload | null;
  error: string | null;
}> {
  try {
    const payload = await listWhatsAppAccounts();
    return { payload, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load WhatsApp accounts.';
    return { payload: null, error: message };
  }
}

export async function listWhatsAppTemplatesAction(options?: {
  accountId?: string;
}): Promise<{ templates: WhatsAppTemplate[]; error: string | null }> {
  try {
    const templates = await listWhatsAppTemplates(options);
    return { templates, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load WhatsApp templates.';
    return { templates: [], error: message };
  }
}

export type SaveAutomationInput = {
  name: string;
  description: string;
  channel?: AutomationChannel;
  triggerType: AutomationTriggerType;
  triggerConfig: Record<string, unknown>;
  graphJson: AutomationGraph;
  status: AutomationStatus;
};

export async function saveAutomationAction(
  automationId: string | null,
  input: SaveAutomationInput
): Promise<Automation> {
  const payload = {
    name: input.name,
    description: input.description,
    channel: input.channel ?? 'email',
    triggerType: input.triggerType,
    triggerConfig: input.triggerConfig,
    graphJson: input.graphJson,
    status: input.status,
  };

  if (automationId) {
    return updateAutomation(automationId, payload);
  }
  return createAutomation(payload);
}

export async function activateAutomationAction(automationId: string): Promise<Automation> {
  return activateAutomation(automationId);
}

export async function validateAutomationAction(automationId: string) {
  return validateAutomation(automationId);
}

export async function deactivateAutomationAction(automationId: string): Promise<Automation> {
  return deactivateAutomation(automationId);
}

export async function archiveAutomationAction(automationId: string): Promise<Automation> {
  return archiveAutomation(automationId);
}

export async function listAutomationEnrollmentsAction(automationId: string): Promise<AutomationEnrollment[]> {
  return listAutomationEnrollments(automationId);
}

export async function getAutomationEnrollmentLogAction(enrollmentId: string): Promise<AutomationRunLogEntry[]> {
  return getAutomationEnrollmentLog(enrollmentId);
}

export async function deleteAutomationAction(automationId: string): Promise<void> {
  await deleteAutomation(automationId);
}

export async function duplicateAutomationAction(
  automationId: string
): Promise<{ automation: Automation | null; error: string | null }> {
  try {
    const source = await getAutomation(automationId);
    const automation = await createAutomation({
      name: nextCopyName(source.name),
      description: source.description,
      channel: source.channel,
      triggerType: source.triggerType,
      triggerConfig: source.triggerConfig,
      graphJson: source.graphJson,
      status: 'draft',
    });
    revalidatePath('/communications');
    return { automation, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to duplicate automation.';
    return { automation: null, error: message };
  }
}

export async function listBulkLeadEmailSendJobsAction(): Promise<BulkLeadEmailSendJob[]> {
  return listBulkLeadEmailSendJobs();
}

export async function getBulkLeadEmailSendJobAction(
  jobId: string
): Promise<{ job: BulkLeadEmailSendJob | null; error: string | null }> {
  try {
    const job = await getBulkLeadEmailSendJob(jobId);
    return { job, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load bulk send job.';
    return { job: null, error: message };
  }
}

export async function listBulkLeadEmailSendJobSendsAction(
  jobId: string,
  options?: { limit?: number; offset?: number }
): Promise<{ data: BulkLeadEmailSendList | null; error: string | null }> {
  try {
    const data = await listBulkLeadEmailSendJobSends(jobId, options);
    return { data, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load bulk send recipients.';
    return { data: null, error: message };
  }
}

export async function retryBulkLeadEmailSendFailuresAction(
  jobId: string
): Promise<{ requeued: number; error: string | null }> {
  try {
    const result = await retryBulkLeadEmailSendFailures(jobId);
    return { requeued: result.requeued_failures, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to retry bulk send failures.';
    return { requeued: 0, error: message };
  }
}

export async function getBulkLeadWhatsAppSendJobAction(
  jobId: string
): Promise<{ job: BulkLeadWhatsAppSendJob | null; error: string | null }> {
  try {
    const job = await getBulkLeadWhatsAppSendJob(jobId);
    return { job, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load bulk WhatsApp send job.';
    return { job: null, error: message };
  }
}

export async function listBulkLeadWhatsAppSendJobSendsAction(
  jobId: string,
  options?: { limit?: number; offset?: number }
): Promise<{ data: BulkLeadWhatsAppSendList | null; error: string | null }> {
  try {
    const data = await listBulkLeadWhatsAppSendJobSends(jobId, options);
    return { data, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load bulk WhatsApp send recipients.';
    return { data: null, error: message };
  }
}

export async function openPaidEventTestBookerAction() {
  const access = await getMyAccess();
  if (!isCRMAdmin(access.roles)) {
    throw new Error('Admin access required.');
  }
  return createPaidEventTestBookerLink();
}

export async function listWhatsAppSendsAction(options?: {
  limit?: number;
  offset?: number;
}): Promise<{ sends: WhatsAppSend[]; error: string | null }> {
  try {
    const sends = await listWhatsAppSends(options);
    return { sends, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load WhatsApp sends.';
    return { sends: [], error: message };
  }
}
