'use server';

import type { ContactOutcome } from '@/types/crm';
import { contactOutcomeMarksLost } from '@/types/crm';
import {
  ApiError,
  applyLeadFieldSuggestion as applyLeadFieldSuggestionApi,
  applyManualIntakeSnapshot as applyManualIntakeSnapshotApi,
  applyManualIntakeSubmitted as applyManualIntakeSubmittedApi,
  createLeadContactEvent,
  dismissLeadContactDuplicate,
  dismissLeadFieldSuggestion as dismissLeadFieldSuggestionApi,
  getLeadPurgePreview,
  markLeadFieldSuggestionsSeen as markLeadFieldSuggestionsSeenApi,
  markLeadLost,
  purgeLead,
  sendLeadEmail,
  previewEmailTemplate,
  sendLeadWhatsApp,
  updateLeadTags,
  offlineEnrollLead,
  listOfflineEnrollCohorts,
  enrollLeadInAppTrial,
  getLeadAppTrialGoals,
  previewMembershipTransfer,
  applyMembershipTransfer,
  syncLeadCheckout,
  markLeadCheckoutPaidOffline,
  attachLeadZohoPayment,
  previewLeadZohoPayment,
  setLeadPassword,
  verifyLeadEmail,
  correctLeadEmail,
  correctLeadName,
  correctLeadPhone,
  getLeadMemberProfile,
  forceLeadNutritionRecalc,
  putLeadServingAddons,
  putLeadMealPlanBracketOverride,
  clearLeadMealPlanBracketOverride,
  putLeadHabitGoalAddons,
  putLeadHabitGoalCaps,
  correctLeadWeights,
  correctLeadHeight,
  correctLeadTimezone,
  getLeadPointA,
  putLeadPointA,
  resetLeadOnboardingPointA,
  setLeadMembershipAccessUntil,
  cancelLeadMembershipAutopay,
  cancelLeadMembershipOfflineRefund,
  recordLeadMembershipOfflineRefund,
  scheduleMembershipPause,
  cancelMembershipPause,
  endMembershipPauseEarly,
  setLeadMemberKind,
  promoteLeadToMember,
  demoteLeadToNewbie,
  getLeadCheckInSchedule,
  getLeadCheckIn,
  putLeadCheckIn,
  getLeadCheckInTelemetry,
  getLeadSprint,
  getLeadSprintDay,
  putLeadSprintDay,
  deleteLeadSprintDay,
} from '@/utils/api';
import type {
  LeadPurgeInput,
  LeadPurgePreview,
  LeadCheckoutSyncResult,
  MarkCheckoutPaidOfflineResult,
  AttachZohoPaymentResult,
  PreviewZohoPaymentResult,
  SetLeadPasswordResult,
  VerifyLeadEmailResult,
  CorrectLeadEmailResult,
  CorrectLeadNameResult,
  CorrectLeadPhoneResult,
  MemberProfile,
  NutritionRecalcResult,
  CorrectHeightResult,
  CorrectTimezoneResult,
  ServingAddons,
  ServingAddonsResult,
  MealPlanBracketOverrideResult,
  HabitGoalAddons,
  HabitGoalAddonsResult,
  HabitGoalCaps,
  HabitGoalCapsResult,
  PointAAssessment,
  PutPointAAssessmentInput,
  ResetOnboardingPointAResult,
  SetMembershipAccessResult,
  CancelMembershipAutopayResult,
  CancelMembershipOfflineRefundResult,
  RecordMembershipOfflineRefundResult,
  MembershipPauseResult,
  SetMemberKindResult,
  PromoteToMemberResult,
  DemoteToNewbieResult,
  CheckInSchedule,
  CheckInDay,
  PutCheckInInput,
  PutCheckInResult,
  CheckInTelemetry,
  SprintOverview,
  SprintDayDetail,
  PutSprintDayInput,
  SprintDayLog,
  SprintDaySpec,
  AppTrialGoals,
  AppTrialEnrollInput,
} from '@/utils/api';
import type {
  OfflineEnrollCohort,
  MembershipTransferPreviewRequest,
  MembershipTransferApplyRequest,
  MembershipTransferPreviewResponse,
  MembershipTransferApplyResult,
} from '@/types/crm';

export async function updateLeadTagsAction(leadId: string, manualTags: string[]): Promise<{ error: string | null }> {
  try {
    await updateLeadTags(leadId, manualTags);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to update tags.';
    return { error: message };
  }
}

export async function dismissLeadContactDuplicateAction(
  leadId: string,
  linkId: number
): Promise<{ error: string | null }> {
  try {
    await dismissLeadContactDuplicate(leadId, linkId);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to dismiss duplicate.';
    return { error: message };
  }
}

export async function applyLeadFieldSuggestion(
  leadId: string,
  suggestionId: number
): Promise<{ error: string | null }> {
  try {
    await applyLeadFieldSuggestionApi(leadId, suggestionId);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to apply suggestion.';
    return { error: message };
  }
}

export async function applyManualIntakeSnapshot(
  leadId: string,
  eventId: number,
  field: 'name' | 'phone' | 'city' | 'country'
): Promise<{ error: string | null }> {
  try {
    await applyManualIntakeSnapshotApi(leadId, eventId, field);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to apply profile value.';
    return { error: message };
  }
}

export async function applyManualIntakeSubmitted(
  leadId: string,
  eventId: number,
  field: 'name' | 'phone' | 'city' | 'country'
): Promise<{ error: string | null }> {
  try {
    await applyManualIntakeSubmittedApi(leadId, eventId, field);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to apply inquiry value.';
    return { error: message };
  }
}

export async function dismissLeadFieldSuggestion(
  leadId: string,
  suggestionId: number
): Promise<{ error: string | null }> {
  try {
    await dismissLeadFieldSuggestionApi(leadId, suggestionId);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to dismiss suggestion.';
    return { error: message };
  }
}

export async function markLeadFieldSuggestionsSeen(leadId: string): Promise<{ error: string | null }> {
  try {
    await markLeadFieldSuggestionsSeenApi(leadId);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to mark suggestions seen.';
    return { error: message };
  }
}

export async function logLeadCall(
  leadId: string,
  input: { outcome: ContactOutcome; notes?: string }
): Promise<{ error: string | null }> {
  try {
    await createLeadContactEvent(leadId, input);
    if (contactOutcomeMarksLost(input.outcome)) {
      await markLeadLost(leadId, input.outcome);
    }
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to log call.';
    return { error: message };
  }
}

export async function sendLeadEmailAction(leadId: string, templateId: string): Promise<void> {
  await sendLeadEmail(leadId, templateId);
}

export async function previewEmailTemplateAction(
  templateId: string,
  leadId: string
): Promise<{ preview: import('@/utils/api').EmailTemplatePreview | null; error: string | null }> {
  try {
    const preview = await previewEmailTemplate(templateId, leadId);
    return { preview, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to preview email.';
    return { preview: null, error: message };
  }
}

export async function sendLeadWhatsAppAction(
  leadId: string,
  templateId: string,
  params?: Record<string, string>,
  accountId?: string
): Promise<{ error: string | null }> {
  try {
    await sendLeadWhatsApp(leadId, templateId, params, accountId);
    return { error: null };
  } catch (error) {
    const { formatWhatsAppSendError } = await import('@/lib/whatsapp-send-errors');
    const message = error instanceof ApiError ? error.message : 'Failed to send WhatsApp.';
    return { error: formatWhatsAppSendError(message) };
  }
}

export async function previewWhatsAppTemplateParamsAction(
  templateId: string,
  options?: { leadId?: string; params?: Record<string, string> }
): Promise<{
  preview: import('@/utils/api').WhatsAppTemplateParamsPreview | null;
  error: string | null;
}> {
  try {
    const { previewWhatsAppTemplateParams } = await import('@/utils/api');
    const preview = await previewWhatsAppTemplateParams(templateId, options);
    return { preview, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to preview WhatsApp params.';
    return { preview: null, error: message };
  }
}

export async function getLeadWhatsAppChatAction(
  leadId: string,
  options?: { clearUnread?: boolean }
): Promise<{ chat: import('@/utils/api').LeadWhatsAppChat | null; error: string | null }> {
  try {
    const { getLeadWhatsAppChat } = await import('@/utils/api');
    const chat = await getLeadWhatsAppChat(leadId, options);
    return { chat, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to open WhatsApp chat.';
    return { chat: null, error: message };
  }
}

export async function getLeadPurgePreviewAction(
  leadId: string
): Promise<{ preview: LeadPurgePreview | null; error: string | null }> {
  try {
    const preview = await getLeadPurgePreview(leadId);
    return { preview, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load purge preview.';
    return { preview: null, error: message };
  }
}

export async function purgeLeadAction(leadId: string, input: LeadPurgeInput): Promise<{ error: string | null }> {
  try {
    await purgeLead(leadId, input);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to purge account.';
    return { error: message };
  }
}

export async function offlineEnrollLeadAction(
  leadId: string,
  cohortId: string,
  durationMonths: 1 | 3 = 3,
  takeControlTier: 1 | 2 = 2
): Promise<{ error: string | null }> {
  try {
    await offlineEnrollLead(leadId, cohortId, durationMonths, takeControlTier);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to enroll lead.';
    return { error: message };
  }
}

export async function getLeadAppTrialGoalsAction(
  leadId: string
): Promise<{ goals: AppTrialGoals | null; error: string | null }> {
  try {
    const goals = await getLeadAppTrialGoals(leadId);
    return { goals, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load trial goals.';
    return { goals: null, error: message };
  }
}

export async function enrollLeadInAppTrialAction(
  leadId: string,
  input: AppTrialEnrollInput
): Promise<{ error: string | null }> {
  try {
    await enrollLeadInAppTrial(leadId, input);
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to add this member to the trial.';
    return { error: message };
  }
}

export async function listOfflineEnrollCohortsAction(): Promise<{
  cohorts: OfflineEnrollCohort[] | null;
  error: string | null;
}> {
  try {
    const cohorts = await listOfflineEnrollCohorts();
    return { cohorts, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load cohorts.';
    return { cohorts: null, error: message };
  }
}

export async function previewMembershipTransferAction(
  leadId: string,
  body: MembershipTransferPreviewRequest
): Promise<{ preview: MembershipTransferPreviewResponse | null; error: string | null }> {
  try {
    const preview = await previewMembershipTransfer(leadId, body);
    return { preview, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to preview membership transfer.';
    return { preview: null, error: message };
  }
}

export async function applyMembershipTransferAction(
  leadId: string,
  body: MembershipTransferApplyRequest
): Promise<{ result: MembershipTransferApplyResult | null; error: string | null }> {
  try {
    const result = await applyMembershipTransfer(leadId, body);
    if (result.status === 'failed') {
      return {
        result,
        error: result.error ?? 'Membership transfer failed.',
      };
    }
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to transfer membership.';
    return { result: null, error: message };
  }
}

export async function syncLeadCheckoutAction(
  leadId: string
): Promise<{ result: LeadCheckoutSyncResult | null; error: string | null }> {
  try {
    const result = await syncLeadCheckout(leadId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to sync checkout payment.';
    return { result: null, error: message };
  }
}

export async function markLeadCheckoutPaidOfflineAction(
  leadId: string
): Promise<{ result: MarkCheckoutPaidOfflineResult | null; error: string | null }> {
  try {
    const result = await markLeadCheckoutPaidOffline(leadId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to mark checkout paid offline.';
    return { result: null, error: message };
  }
}

export async function previewLeadZohoPaymentAction(
  leadId: string,
  razorpayPaymentId: string
): Promise<{ result: PreviewZohoPaymentResult | null; error: string | null }> {
  try {
    const result = await previewLeadZohoPayment(leadId, razorpayPaymentId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load Razorpay payment.';
    return { result: null, error: message };
  }
}

export async function attachLeadZohoPaymentAction(
  leadId: string,
  razorpayPaymentId: string,
  months: number
): Promise<{ result: AttachZohoPaymentResult | null; error: string | null }> {
  try {
    const result = await attachLeadZohoPayment(leadId, razorpayPaymentId, months);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to attach Zoho payment.';
    return { result: null, error: message };
  }
}

export async function setLeadPasswordAction(
  leadId: string,
  password: string
): Promise<{ result: SetLeadPasswordResult | null; error: string | null }> {
  try {
    const result = await setLeadPassword(leadId, password);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to set password.';
    return { result: null, error: message };
  }
}

export async function verifyLeadEmailAction(
  leadId: string
): Promise<{ result: VerifyLeadEmailResult | null; error: string | null }> {
  try {
    const result = await verifyLeadEmail(leadId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to verify email.';
    return { result: null, error: message };
  }
}

export async function correctLeadEmailAction(
  leadId: string,
  email: string
): Promise<{ result: CorrectLeadEmailResult | null; error: string | null }> {
  try {
    const result = await correctLeadEmail(leadId, email);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to correct email.';
    return { result: null, error: message };
  }
}

export async function correctLeadNameAction(
  leadId: string,
  firstName: string,
  lastName: string
): Promise<{ result: CorrectLeadNameResult | null; error: string | null }> {
  try {
    const result = await correctLeadName(leadId, firstName, lastName);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to correct name.';
    return { result: null, error: message };
  }
}

export async function correctLeadPhoneAction(
  leadId: string,
  phone: string
): Promise<{ result: CorrectLeadPhoneResult | null; error: string | null }> {
  try {
    const result = await correctLeadPhone(leadId, phone);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to correct phone.';
    return { result: null, error: message };
  }
}

export async function getLeadMemberProfileAction(
  leadId: string
): Promise<{ result: MemberProfile | null; error: string | null }> {
  try {
    const result = await getLeadMemberProfile(leadId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load member profile.';
    return { result: null, error: message };
  }
}

export async function forceLeadNutritionRecalcAction(
  leadId: string
): Promise<{ result: NutritionRecalcResult | null; error: string | null }> {
  try {
    const result = await forceLeadNutritionRecalc(leadId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to recalculate nutrition.';
    return { result: null, error: message };
  }
}

export async function putLeadServingAddonsAction(
  leadId: string,
  addons: ServingAddons
): Promise<{ result: ServingAddonsResult | null; error: string | null }> {
  try {
    const result = await putLeadServingAddons(leadId, addons);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to save serving addons.';
    return { result: null, error: message };
  }
}

export async function putLeadMealPlanBracketOverrideAction(
  leadId: string,
  weightBracket: string
): Promise<{ result: MealPlanBracketOverrideResult | null; error: string | null }> {
  try {
    const result = await putLeadMealPlanBracketOverride(leadId, weightBracket);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to save meal-plan bracket override.';
    return { result: null, error: message };
  }
}

export async function clearLeadMealPlanBracketOverrideAction(
  leadId: string
): Promise<{ result: MealPlanBracketOverrideResult | null; error: string | null }> {
  try {
    const result = await clearLeadMealPlanBracketOverride(leadId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to clear meal-plan bracket override.';
    return { result: null, error: message };
  }
}

export async function putLeadHabitGoalAddonsAction(
  leadId: string,
  addons: HabitGoalAddons
): Promise<{ result: HabitGoalAddonsResult | null; error: string | null }> {
  try {
    const result = await putLeadHabitGoalAddons(leadId, addons);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to save habit goal addons.';
    return { result: null, error: message };
  }
}

export async function putLeadHabitGoalCapsAction(
  leadId: string,
  caps: HabitGoalCaps
): Promise<{ result: HabitGoalCapsResult | null; error: string | null }> {
  try {
    const result = await putLeadHabitGoalCaps(leadId, caps);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to save habit goal caps.';
    return { result: null, error: message };
  }
}

export async function correctLeadWeightsAction(
  leadId: string,
  initialWeightKg: number,
  currentWeightKg: number
): Promise<{ result: NutritionRecalcResult | null; error: string | null }> {
  try {
    const result = await correctLeadWeights(leadId, initialWeightKg, currentWeightKg);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to correct weights.';
    return { result: null, error: message };
  }
}

export async function correctLeadHeightAction(
  leadId: string,
  heightCm: number
): Promise<{ result: CorrectHeightResult | null; error: string | null }> {
  try {
    const result = await correctLeadHeight(leadId, heightCm);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to correct height.';
    return { result: null, error: message };
  }
}

export async function correctLeadTimezoneAction(
  leadId: string,
  timezoneId: string
): Promise<{ result: CorrectTimezoneResult | null; error: string | null }> {
  try {
    const result = await correctLeadTimezone(leadId, timezoneId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to update timezone.';
    return { result: null, error: message };
  }
}

export async function resetLeadOnboardingPointAAction(
  leadId: string
): Promise<{ result: ResetOnboardingPointAResult | null; error: string | null }> {
  try {
    const result = await resetLeadOnboardingPointA(leadId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to reset onboarding and Point A.';
    return { result: null, error: message };
  }
}

export async function getLeadPointAAction(
  leadId: string
): Promise<{ result: PointAAssessment | null; error: string | null }> {
  try {
    const result = await getLeadPointA(leadId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load Point A assessment.';
    return { result: null, error: message };
  }
}

export async function putLeadPointAAction(
  leadId: string,
  input: PutPointAAssessmentInput
): Promise<{ result: PointAAssessment | null; error: string | null }> {
  try {
    const result = await putLeadPointA(leadId, input);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to save Point A assessment.';
    return { result: null, error: message };
  }
}

export async function setLeadMembershipAccessUntilAction(
  leadId: string,
  enrollmentId: string,
  accessUntil: string
): Promise<{ result: SetMembershipAccessResult | null; error: string | null }> {
  try {
    const result = await setLeadMembershipAccessUntil(leadId, enrollmentId, accessUntil);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to update membership access.';
    return { result: null, error: message };
  }
}

export async function cancelLeadMembershipAutopayAction(
  leadId: string,
  enrollmentId: string
): Promise<{ result: CancelMembershipAutopayResult | null; error: string | null }> {
  try {
    const result = await cancelLeadMembershipAutopay(leadId, enrollmentId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to cancel autopay.';
    return { result: null, error: message };
  }
}

export async function cancelLeadMembershipOfflineRefundAction(
  leadId: string,
  enrollmentId: string
): Promise<{ result: CancelMembershipOfflineRefundResult | null; error: string | null }> {
  try {
    const result = await cancelLeadMembershipOfflineRefund(leadId, enrollmentId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to mark lost with offline refund.';
    return { result: null, error: message };
  }
}

export async function recordLeadMembershipOfflineRefundAction(
  leadId: string,
  enrollmentId: string
): Promise<{ result: RecordMembershipOfflineRefundResult | null; error: string | null }> {
  try {
    const result = await recordLeadMembershipOfflineRefund(leadId, enrollmentId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to record offline refund.';
    return { result: null, error: message };
  }
}

export async function scheduleMembershipPauseAction(
  leadId: string,
  input: {
    enrollmentId: string;
    pauseStartsOn: string;
    pauseEndsOn: string;
    reason: string;
  }
): Promise<{ result: MembershipPauseResult | null; error: string | null }> {
  try {
    const result = await scheduleMembershipPause(leadId, input);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to schedule membership pause.';
    return { result: null, error: message };
  }
}

export async function cancelMembershipPauseAction(
  leadId: string,
  pauseId: string
): Promise<{ result: MembershipPauseResult | null; error: string | null }> {
  try {
    const result = await cancelMembershipPause(leadId, pauseId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to cancel scheduled pause.';
    return { result: null, error: message };
  }
}

export async function endMembershipPauseEarlyAction(
  leadId: string,
  pauseId: string
): Promise<{ result: MembershipPauseResult | null; error: string | null }> {
  try {
    const result = await endMembershipPauseEarly(leadId, pauseId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to end pause early.';
    return { result: null, error: message };
  }
}

export async function setLeadMemberKindAction(
  leadId: string,
  memberKind: 'renewal' | 'returnee' | null
): Promise<{ result: SetMemberKindResult | null; error: string | null }> {
  try {
    const result = await setLeadMemberKind(leadId, memberKind);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to update member kind.';
    return { result: null, error: message };
  }
}

export async function promoteLeadToMemberAction(
  leadId: string,
  enrollmentId: string
): Promise<{ result: PromoteToMemberResult | null; error: string | null }> {
  try {
    const result = await promoteLeadToMember(leadId, enrollmentId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to promote to member.';
    return { result: null, error: message };
  }
}

export async function demoteLeadToNewbieAction(
  leadId: string,
  enrollmentId: string
): Promise<{ result: DemoteToNewbieResult | null; error: string | null }> {
  try {
    const result = await demoteLeadToNewbie(leadId, enrollmentId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to demote to newbie.';
    return { result: null, error: message };
  }
}

export async function getLeadCheckInScheduleAction(
  leadId: string,
  weekOffset = 0
): Promise<{ result: CheckInSchedule | null; error: string | null }> {
  try {
    const result = await getLeadCheckInSchedule(leadId, weekOffset);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load check-in schedule.';
    return { result: null, error: message };
  }
}

export async function getLeadCheckInAction(
  leadId: string,
  localDate: string
): Promise<{ result: CheckInDay | null; error: string | null }> {
  try {
    const result = await getLeadCheckIn(leadId, localDate);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load check-in.';
    return { result: null, error: message };
  }
}

export async function putLeadCheckInAction(
  leadId: string,
  input: PutCheckInInput
): Promise<{ result: PutCheckInResult | null; error: string | null }> {
  try {
    const result = await putLeadCheckIn(leadId, input);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to save check-in.';
    return { result: null, error: message };
  }
}

export async function getLeadCheckInTelemetryAction(
  leadId: string,
  localDate: string
): Promise<{ result: CheckInTelemetry | null; error: string | null }> {
  try {
    const result = await getLeadCheckInTelemetry(leadId, localDate);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load check-in activity.';
    return { result: null, error: message };
  }
}

export async function getLeadSprintAction(
  leadId: string
): Promise<{ result: SprintOverview | null; error: string | null }> {
  try {
    const result = await getLeadSprint(leadId);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load sprint overview.';
    return { result: null, error: message };
  }
}

export async function getLeadSprintDayAction(
  leadId: string,
  localDate: string
): Promise<{ result: SprintDayDetail | null; error: string | null }> {
  try {
    const result = await getLeadSprintDay(leadId, localDate);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to load sprint day.';
    return { result: null, error: message };
  }
}

export async function putLeadSprintDayAction(
  leadId: string,
  input: PutSprintDayInput
): Promise<{ result: { log: SprintDayLog; spec: SprintDaySpec } | null; error: string | null }> {
  try {
    const result = await putLeadSprintDay(leadId, input);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to save sprint day.';
    return { result: null, error: message };
  }
}

export async function deleteLeadSprintDayAction(
  leadId: string,
  localDate: string
): Promise<{ result: { deleted: boolean; localDate: string } | null; error: string | null }> {
  try {
    const result = await deleteLeadSprintDay(leadId, localDate);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to reset sprint day.';
    return { result: null, error: message };
  }
}
