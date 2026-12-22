export type LifestyleAuditSettings = {
  pricePaise: number;
  durationMinutes: number;
  timezone: string;
  operatingWeekdays: number[];
  bookingHorizonDays: number;
  holdTtlMinutes: number;
  minLeadHours: number;
  confirmationEmailTemplateId: string | null;
  confirmationWhatsappTemplateId: string | null;
  abandonEmailTemplateId: string | null;
  abandonWhatsappTemplateId: string | null;
  rescheduleConfirmationEmailTemplateId: string | null;
  rescheduleConfirmationWhatsappTemplateId: string | null;
  advanceReminderEmailTemplateId: string | null;
  advanceReminderWhatsappTemplateId: string | null;
  missedCallEmailTemplateId: string | null;
  missedCallWhatsappTemplateId: string | null;
  day3WhatsappTemplateId: string | null;
  day7EmailTemplateId: string | null;
  day7WhatsappTemplateId: string | null;
  day8EmailTemplateId: string | null;
  day8WhatsappTemplateId: string | null;
  updatedAt?: string;
};

export type LifestyleAuditTemplateField =
  | 'confirmationEmailTemplateId'
  | 'confirmationWhatsappTemplateId'
  | 'abandonEmailTemplateId'
  | 'abandonWhatsappTemplateId'
  | 'rescheduleConfirmationEmailTemplateId'
  | 'rescheduleConfirmationWhatsappTemplateId'
  | 'advanceReminderEmailTemplateId'
  | 'advanceReminderWhatsappTemplateId'
  | 'missedCallEmailTemplateId'
  | 'missedCallWhatsappTemplateId'
  | 'day3WhatsappTemplateId'
  | 'day7EmailTemplateId'
  | 'day7WhatsappTemplateId'
  | 'day8EmailTemplateId'
  | 'day8WhatsappTemplateId';

export type LifestyleAuditSettingsPatch = Partial<Record<LifestyleAuditTemplateField, string | null>> & {
  minLeadHours?: number;
  holdTtlMinutes?: number;
};

export type LifestyleAuditBookingOutcome = 'attended' | 'no_show';

export type LifestyleAuditScheduleSlot = {
  localTime: string;
  sortOrder: number;
  isActive: boolean;
  coachUserIds: string[];
};

export type LifestyleAuditSchedule = {
  settings: LifestyleAuditSettings;
  slots: LifestyleAuditScheduleSlot[];
};

export type LifestyleAuditCoachOption = {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
};

export type LifestyleAuditBooking = {
  id: string;
  leadId: string | null;
  fullName: string;
  email: string;
  whatsapp: string;
  slotDate: string;
  localTime: string;
  startsAt: string;
  endsAt: string;
  coachUserId: string;
  coachEmail: string;
  coachFirstName: string | null;
  coachLastName: string | null;
  status: string;
  amountPaise: number;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  holdExpiresAt: string | null;
  googleCalendarEventId: string | null;
  googleMeetLink: string | null;
  calendarSyncStatus: string | null;
  calendarConflict: boolean;
  createdAt: string;
  confirmedAt: string | null;
  cancelledAt: string | null;
  outcome: LifestyleAuditBookingOutcome | null;
  outcomeMarkedAt: string | null;
  rescheduleUsedAt: string | null;
  isTest: boolean;
};

export type LifestyleAuditReassignOption = {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  available: boolean;
};

export type LifestyleAuditBookingsPage = {
  bookings: LifestyleAuditBooking[];
  total: number;
  limit: number;
  offset: number;
};

export type LifestyleAuditBookedConflict = {
  bookingId: string;
  fullName: string;
  email: string;
  slotDate: string;
  localTime: string;
  startsAt: string;
  endsAt: string;
  status: string;
  isTest: boolean;
  coachUserId: string;
  coachEmail: string;
  coachFirstName: string | null;
  coachLastName: string | null;
};

export type LifestyleAuditSlotCapacityCoach = {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
};

export type LifestyleAuditSlotCapacityRisk = {
  slotDate: string;
  localTime: string;
  startsAt: string;
  endsAt: string;
  assignedCount: number;
  busyCount: number;
  allCoachesBusy: boolean;
  busyCoaches: LifestyleAuditSlotCapacityCoach[];
};

export type LifestyleAuditCalendarConflicts = {
  from: string;
  to: string;
  timezone: string;
  calendarSync: boolean;
  booked: LifestyleAuditBookedConflict[];
  slotCapacity: LifestyleAuditSlotCapacityRisk[];
  conflictCount: number;
};
