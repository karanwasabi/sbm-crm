'use server';

import { revalidatePath } from 'next/cache';
import type {
  CohortResourceAssignmentInput,
  CohortResourceCategoryInput,
  CreateAdminResourceInput,
  PatchAdminResourceInput,
  ResourceCategory,
} from '@/utils/api';
import {
  assignAdminResourceCohorts,
  createAdminResource,
  createResourceUploadUrl,
  deleteAdminResource,
  getCohortResourceCategories,
  getCohortResources,
  listAdminResources,
  patchAdminResource,
  putCohortResourceCategories,
  putCohortResources,
} from '@/utils/api';

export async function listAdminResourcesAction(category?: ResourceCategory) {
  return listAdminResources(category);
}

function actionErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

export async function createAdminResourceAction(input: CreateAdminResourceInput) {
  try {
    const resource = await createAdminResource(input);
    revalidatePath('/resources');
    return { resource };
  } catch (error) {
    // Return the message as data. A thrown server-action error is redacted in production.
    return { error: actionErrorMessage(error, 'Failed to create resource.') };
  }
}

export async function patchAdminResourceAction(id: string, input: PatchAdminResourceInput) {
  try {
    const resource = await patchAdminResource(id, input);
    revalidatePath('/resources');
    return { resource };
  } catch (error) {
    return { error: actionErrorMessage(error, 'Failed to update resource.') };
  }
}

export async function deleteAdminResourceAction(id: string) {
  await deleteAdminResource(id);
  revalidatePath('/resources');
}

export async function createResourceUploadUrlAction(filename: string, purpose: 'pdf' | 'thumbnail' = 'pdf') {
  return createResourceUploadUrl(filename, purpose);
}

export async function getCohortResourcesAction(cohortId: string) {
  return getCohortResources(cohortId);
}

export async function putCohortResourcesAction(cohortId: string, assignments: CohortResourceAssignmentInput[]) {
  try {
    const result = await putCohortResources(cohortId, assignments);
    return { result };
  } catch (error) {
    // Return the message as data. A thrown server-action error is redacted in production.
    return { error: actionErrorMessage(error, 'Failed to save cohort resources.') };
  }
}

export async function getCohortResourceCategoriesAction(cohortId: string) {
  return getCohortResourceCategories(cohortId);
}

export async function putCohortResourceCategoriesAction(cohortId: string, categories: CohortResourceCategoryInput[]) {
  try {
    const result = await putCohortResourceCategories(cohortId, categories);
    return { result };
  } catch (error) {
    return { error: actionErrorMessage(error, 'Failed to save cohort resource categories.') };
  }
}

export async function assignAdminResourceCohortsAction(resourceId: string, cohortIds: string[]) {
  try {
    const result = await assignAdminResourceCohorts(resourceId, cohortIds);
    revalidatePath('/resources');
    return { result };
  } catch (error) {
    return { error: actionErrorMessage(error, 'Failed to assign resource to cohorts.') };
  }
}
