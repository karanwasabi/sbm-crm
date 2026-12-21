export type EventStatus = 'draft' | 'published' | 'archived';
export type EventPaymentStatus = 'not_required' | 'pending' | 'paid' | 'cancelled';

export function formatEventPrice(paise: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(
    paise / 100
  );
}

export function eventPaymentStatusLabel(status: EventPaymentStatus): string {
  if (status === 'paid') return 'Paid';
  if (status === 'pending') return 'Payment pending';
  if (status === 'cancelled') return 'Cancelled';
  return 'Free registration';
}

export const EVENT_STATUS_OPTIONS: { value: EventStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];

export type EventSlot = {
  id: string;
  eventId: string;
  label: string;
  startsAt: string;
  sortOrder: number;
  isActive: boolean;
  registrationCount: number;
  paidCount?: number;
  pendingCount?: number;
};

export type CrmEvent = {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: EventStatus;
  publicUrl: string;
  pricePaise: number;
  bookingClosesAt: string | null;
  registrationCount: number;
  paidCount?: number;
  pendingCount?: number;
  cancelledCount?: number;
  cancelledRefundPaise?: number;
  slots: EventSlot[];
  createdAt: string;
  updatedAt: string;
};

export type EventRegistration = {
  id: string;
  eventId: string;
  slotId: string;
  slotLabel: string;
  leadId: string;
  leadName: string;
  leadEmail: string;
  lifecycleStage: string;
  paymentStatus: EventPaymentStatus;
  amountPaise: number;
  paidAt: string | null;
  isTest: boolean;
  createdAt: string;
  updatedAt: string;
};

export type LeadEventRegistration = {
  id: string;
  eventId: string;
  eventName: string;
  eventSlug: string;
  eventStatus: EventStatus | string;
  slotId: string;
  slotLabel: string;
  slotStartsAt: string;
  paymentStatus: EventPaymentStatus;
  amountPaise: number;
  paidAt: string | null;
  isTest: boolean;
  createdAt: string;
  updatedAt: string;
};

export type EventOptionSlot = {
  id: string;
  label: string;
  startsAt: string;
  isActive: boolean;
};

export type EventOption = {
  id: string;
  name: string;
  slug: string;
  status: EventStatus;
  slots: EventOptionSlot[];
};

export type CreateEventInput = {
  name: string;
  slug?: string;
  description: string;
  status: EventStatus;
};

export type UpdateEventInput = Partial<CreateEventInput>;

export type CreateEventSlotInput = {
  label: string;
  startsAt: string;
  sortOrder?: number;
  isActive?: boolean;
};

export type UpdateEventSlotInput = Partial<CreateEventSlotInput>;

export function eventStatusLabel(status: string): string {
  return EVENT_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

export function eventStatusTone(status: string): 'success' | 'neutral' | 'brand' {
  if (status === 'published') return 'success';
  if (status === 'archived') return 'neutral';
  return 'brand';
}
