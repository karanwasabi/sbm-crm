'use server';

import {
  ApiError,
  backfillMetaFormTagRule,
  createMetaFormTagRule,
  deleteMetaFormTagRule,
  patchMetaFormTagRule,
  type MetaFormTagRule,
  type MetaFormTagRuleBackfillResult,
} from '@/utils/api';
import { revalidatePath } from 'next/cache';

export async function createMetaFormTagRuleAction(input: {
  metaFormId: string;
  metaFormName?: string;
  extraTags: string[];
  active?: boolean;
  eventId?: string | null;
  slotId?: string | null;
}): Promise<{ rule: MetaFormTagRule | null; error: string | null }> {
  try {
    const rule = await createMetaFormTagRule(input);
    revalidatePath('/meta-form-tags');
    return { rule, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to create rule.';
    return { rule: null, error: message };
  }
}

export async function patchMetaFormTagRuleAction(
  id: string,
  input: {
    metaFormId?: string;
    metaFormName?: string;
    extraTags?: string[];
    active?: boolean;
    eventId?: string | null;
    slotId?: string | null;
  }
): Promise<{ rule: MetaFormTagRule | null; error: string | null }> {
  try {
    const rule = await patchMetaFormTagRule(id, input);
    revalidatePath('/meta-form-tags');
    return { rule, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to update rule.';
    return { rule: null, error: message };
  }
}

export async function deleteMetaFormTagRuleAction(id: string): Promise<{ error: string | null }> {
  try {
    await deleteMetaFormTagRule(id);
    revalidatePath('/meta-form-tags');
    return { error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to delete rule.';
    return { error: message };
  }
}

export async function backfillMetaFormTagRuleAction(
  id: string
): Promise<{ result: MetaFormTagRuleBackfillResult | null; error: string | null }> {
  try {
    const result = await backfillMetaFormTagRule(id);
    return { result, error: null };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Failed to backfill rule.';
    return { result: null, error: message };
  }
}
