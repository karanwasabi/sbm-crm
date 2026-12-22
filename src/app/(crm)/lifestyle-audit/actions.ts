'use server';

import { revalidatePath } from 'next/cache';
import type { LifestyleAuditBookingOutcome, LifestyleAuditSettingsPatch } from '@/types/lifestyle-audit';
import {
  cancelLifestyleAuditBooking,
  createLifestyleAuditTestBookerLink,
  getLifestyleAuditCalendarConflicts,
  getLifestyleAuditReassignOptions,
  listLifestyleAuditBookings,
  patchLifestyleAuditSettings,
  putLifestyleAuditSchedule,
  reassignLifestyleAuditBooking,
  setLifestyleAuditBookingOutcome,
  syncLifestyleAuditBookingCalendar,
} from '@/utils/api';

export async function saveLifestyleAuditScheduleAction(input: {
  operatingWeekdays: number[];
  slots: Array<{
    localTime: string;
    sortOrder?: number;
    isActive?: boolean;
    coachUserIds: string[];
  }>;
}) {
  const result = await putLifestyleAuditSchedule(input);
  revalidatePath('/lifestyle-audit');
  return result;
}

export async function saveLifestyleAuditSettingsAction(input: LifestyleAuditSettingsPatch) {
  const result = await patchLifestyleAuditSettings(input);
  revalidatePath('/lifestyle-audit');
  return result;
}

export async function loadLifestyleAuditCalendarConflictsAction(params?: { from?: string; to?: string }) {
  return getLifestyleAuditCalendarConflicts(params);
}

export async function loadLifestyleAuditBookingsAction(params?: {
  from?: string;
  to?: string;
  status?: string;
  coachUserId?: string;
  limit?: number;
  offset?: number;
}) {
  return listLifestyleAuditBookings(params);
}

export async function cancelLifestyleAuditBookingAction(id: string) {
  const result = await cancelLifestyleAuditBooking(id);
  revalidatePath('/lifestyle-audit');
  return result;
}

export async function syncLifestyleAuditBookingCalendarAction(id: string) {
  const result = await syncLifestyleAuditBookingCalendar(id);
  revalidatePath('/lifestyle-audit');
  return result;
}

export async function loadLifestyleAuditReassignOptionsAction(id: string) {
  return getLifestyleAuditReassignOptions(id);
}

export async function reassignLifestyleAuditBookingAction(id: string, coachUserId: string) {
  const result = await reassignLifestyleAuditBooking(id, coachUserId);
  revalidatePath('/lifestyle-audit');
  return result;
}

export async function setLifestyleAuditBookingOutcomeAction(id: string, outcome: LifestyleAuditBookingOutcome) {
  const result = await setLifestyleAuditBookingOutcome(id, outcome);
  revalidatePath('/lifestyle-audit');
  return result;
}

export async function openLifestyleAuditTestBookerAction() {
  return createLifestyleAuditTestBookerLink();
}
