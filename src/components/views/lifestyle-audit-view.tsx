'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, useTransition } from 'react';
import {
  cancelLifestyleAuditBookingAction,
  loadLifestyleAuditBookingsAction,
  loadLifestyleAuditCalendarConflictsAction,
  loadLifestyleAuditReassignOptionsAction,
  openLifestyleAuditTestBookerAction,
  reassignLifestyleAuditBookingAction,
  saveLifestyleAuditScheduleAction,
  saveLifestyleAuditSettingsAction,
  setLifestyleAuditBookingOutcomeAction,
  syncLifestyleAuditBookingCalendarAction,
} from '@/app/(crm)/lifestyle-audit/actions';
import { FilterChip } from '@/components/ui/filter-chip';
import { TabBar } from '@/components/crm/tab-bar';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from '@/components/crm/data-table';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Pill } from '@/components/ui/pill';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { SectionHead } from '@/components/ui/section-head';
import { TextInput } from '@/components/ui/text-input';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';
import type {
  LifestyleAuditBookedConflict,
  LifestyleAuditBooking,
  LifestyleAuditBookingsPage,
  LifestyleAuditCalendarConflicts,
  LifestyleAuditCoachOption,
  LifestyleAuditReassignOption,
  LifestyleAuditSchedule,
  LifestyleAuditScheduleSlot,
  LifestyleAuditSettings,
  LifestyleAuditSlotCapacityCoach,
  LifestyleAuditTemplateField,
} from '@/types/lifestyle-audit';

const TABS = ['Bookings', 'Schedule', 'Settings'] as const;
type Tab = (typeof TABS)[number];

function toggleChipClass(on: boolean): string {
  return cn(
    'rounded-full border px-3 py-1 text-sm font-semibold transition-colors',
    on
      ? 'border-brand bg-brand text-white'
      : 'border-slate-200 bg-white text-slate-600 hover:border-brand/30 hover:bg-brand/5'
  );
}

const WEEKDAYS: { value: number; label: string }[] = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'hold', label: 'Hold' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'expired', label: 'Expired' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'payment_failed', label: 'Payment failed' },
];

function coachLabel(c: LifestyleAuditCoachOption): string {
  const name = [c.firstName, c.lastName].filter(Boolean).join(' ').trim();
  return name ? `${name} (${c.email})` : c.email || c.userId;
}

function bookingCoachName(b: LifestyleAuditBooking): string {
  const name = [b.coachFirstName, b.coachLastName].filter(Boolean).join(' ').trim();
  return name || b.coachEmail || b.coachUserId;
}

function statusTone(status: string): 'success' | 'warn' | 'danger' | 'neutral' {
  switch (status) {
    case 'confirmed':
      return 'success';
    case 'hold':
      return 'warn';
    case 'cancelled':
    case 'payment_failed':
    case 'expired':
      return 'danger';
    default:
      return 'neutral';
  }
}

function calendarSyncTone(status: string | null): 'success' | 'warn' | 'danger' | 'neutral' {
  switch (status) {
    case 'synced':
      return 'success';
    case 'pending':
    case 'skipped':
      return 'warn';
    case 'failed':
      return 'danger';
    default:
      return 'neutral';
  }
}

function canRetryCalendarSync(b: LifestyleAuditBooking): boolean {
  if (b.status !== 'confirmed') return false;
  if (b.googleMeetLink && b.calendarSyncStatus === 'synced') return false;
  const sync = b.calendarSyncStatus;
  return !sync || sync === 'failed' || sync === 'skipped' || sync === 'pending';
}

function reassignOptionLabel(c: LifestyleAuditReassignOption): string {
  const name = [c.firstName, c.lastName].filter(Boolean).join(' ').trim();
  const base = name || c.email || c.userId;
  return c.available ? base : `${base} (busy)`;
}

type JourneyRow = {
  key: string;
  label: string;
  description: string;
  emailField?: LifestyleAuditTemplateField;
  whatsappField?: LifestyleAuditTemplateField;
};

const JOURNEY_ROWS: JourneyRow[] = [
  {
    key: 'confirmation',
    label: 'Booking confirmation',
    description: 'Sent once after payment confirms (after calendar sync when enabled).',
    emailField: 'confirmationEmailTemplateId',
    whatsappField: 'confirmationWhatsappTemplateId',
  },
  {
    key: 'abandon',
    label: 'Abandoned checkout',
    description: 'Sent when a hold expires without payment, with a link to resume booking.',
    emailField: 'abandonEmailTemplateId',
    whatsappField: 'abandonWhatsappTemplateId',
  },
  {
    key: 'reschedule_confirmation',
    label: 'Reschedule confirmation',
    description: 'Sent after the lead moves their audit to a new slot.',
    emailField: 'rescheduleConfirmationEmailTemplateId',
    whatsappField: 'rescheduleConfirmationWhatsappTemplateId',
  },
  {
    key: 'advance_reminder',
    label: 'Advance reminder',
    description: 'Sent ahead of the scheduled audit.',
    emailField: 'advanceReminderEmailTemplateId',
    whatsappField: 'advanceReminderWhatsappTemplateId',
  },
  {
    key: 'missed_call',
    label: 'Missed call',
    description: 'Sent after a no-show, with a link to reschedule.',
    emailField: 'missedCallEmailTemplateId',
    whatsappField: 'missedCallWhatsappTemplateId',
  },
  {
    key: 'day3',
    label: 'Day 3 check-in',
    description: 'WhatsApp only, three days after the call is marked attended (auto or coach).',
    whatsappField: 'day3WhatsappTemplateId',
  },
  {
    key: 'day7',
    label: 'Day 7 progress',
    description: 'Marketing follow-up seven days after attended, skipped if they already joined.',
    emailField: 'day7EmailTemplateId',
    whatsappField: 'day7WhatsappTemplateId',
  },
  {
    key: 'day8',
    label: 'Day 8 credit expiry',
    description: 'Credit reminder eight days after attended (₹750 valid 10 days). Skipped if joined.',
    emailField: 'day8EmailTemplateId',
    whatsappField: 'day8WhatsappTemplateId',
  },
];

function templateSelections(settings: LifestyleAuditSettings): Record<LifestyleAuditTemplateField, string> {
  const out = {} as Record<LifestyleAuditTemplateField, string>;
  for (const row of JOURNEY_ROWS) {
    if (row.emailField) out[row.emailField] = settings[row.emailField] ?? '';
    if (row.whatsappField) out[row.whatsappField] = settings[row.whatsappField] ?? '';
  }
  return out;
}

function isPastStart(b: LifestyleAuditBooking): boolean {
  const t = Date.parse(b.startsAt);
  return Number.isFinite(t) && t <= Date.now();
}

function ymdInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDaysYmd(ymd: string, days: number): string {
  const [year, month, day] = ymd.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function mondayOnOrBefore(ymd: string): string {
  const [year, month, day] = ymd.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return addDaysYmd(ymd, -((weekday + 6) % 7));
}

function minYmd(a: string, b: string): string {
  return a < b ? a : b;
}

type ConflictWeekOption = {
  id: string;
  label: string;
  from: string;
  to: string;
};

function conflictWeekOptions(timeZone: string, horizonDays: number): ConflictWeekOption[] {
  const today = ymdInTimeZone(new Date(), timeZone);
  const thisMonday = mondayOnOrBefore(today);
  const horizon = horizonDays > 0 ? horizonDays : 21;
  const maxTo = addDaysYmd(today, horizon);
  const options: ConflictWeekOption[] = [
    {
      id: 'default',
      label: 'This & next week',
      from: thisMonday,
      to: minYmd(addDaysYmd(thisMonday, 13), maxTo),
    },
    {
      id: 'this',
      label: 'This week',
      from: thisMonday,
      to: minYmd(addDaysYmd(thisMonday, 6), maxTo),
    },
    {
      id: 'next',
      label: 'Next week',
      from: addDaysYmd(thisMonday, 7),
      to: minYmd(addDaysYmd(thisMonday, 13), maxTo),
    },
  ];
  for (let start = addDaysYmd(thisMonday, 14); start <= maxTo; start = addDaysYmd(start, 7)) {
    options.push({
      id: start,
      label: `Week of ${start}`,
      from: start,
      to: minYmd(addDaysYmd(start, 6), maxTo),
    });
  }
  return options.filter((option) => option.from <= option.to && option.from <= maxTo);
}

function conflictCoachName(
  coach: Pick<LifestyleAuditSlotCapacityCoach, 'firstName' | 'lastName' | 'email' | 'userId'>
): string {
  const name = [coach.firstName, coach.lastName].filter(Boolean).join(' ').trim();
  return name || coach.email || coach.userId;
}

function bookedConflictCoachName(row: LifestyleAuditBookedConflict): string {
  return conflictCoachName({
    firstName: row.coachFirstName,
    lastName: row.coachLastName,
    email: row.coachEmail,
    userId: row.coachUserId,
  });
}

function applyCalendarConflictFlags(
  page: LifestyleAuditBookingsPage,
  conflictIds: Set<string>
): LifestyleAuditBookingsPage {
  return {
    ...page,
    bookings: page.bookings.map((booking) => ({
      ...booking,
      calendarConflict: conflictIds.has(booking.id),
    })),
  };
}

function conflictWindowLabel(option: ConflictWeekOption | undefined): string {
  if (!option || option.id === 'default') return 'this week and next';
  if (option.id === 'this') return 'this week';
  if (option.id === 'next') return 'next week';
  return `the week of ${option.from}`;
}

type TemplateOption = { id: string; name: string; status: string };

type Props = {
  initialSchedule: LifestyleAuditSchedule;
  coaches: LifestyleAuditCoachOption[];
  initialBookings: LifestyleAuditBookingsPage;
  emailTemplates: TemplateOption[];
  whatsappTemplates: TemplateOption[];
  /** Min lead / hold TTL — superadmin only. Communications stay available to admins. */
  canEditBookingRules?: boolean;
};

export function LifestyleAuditView({
  initialSchedule,
  coaches,
  initialBookings,
  emailTemplates,
  whatsappTemplates,
  canEditBookingRules = false,
}: Props) {
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>('Bookings');
  const [pending, startTransition] = useTransition();

  const [weekdays, setWeekdays] = useState<number[]>(initialSchedule.settings.operatingWeekdays);
  const [slots, setSlots] = useState<LifestyleAuditScheduleSlot[]>(initialSchedule.slots);
  const [templateIds, setTemplateIds] = useState(() => templateSelections(initialSchedule.settings));
  const [minLeadHours, setMinLeadHours] = useState(String(initialSchedule.settings.minLeadHours));
  const [holdTtlMinutes, setHoldTtlMinutes] = useState(String(initialSchedule.settings.holdTtlMinutes));

  const [bookingsPage, setBookingsPage] = useState(initialBookings);
  const [statusFilter, setStatusFilter] = useState('');
  const [coachFilter, setCoachFilter] = useState('');
  const [reassignBooking, setReassignBooking] = useState<LifestyleAuditBooking | null>(null);
  const [reassignOptions, setReassignOptions] = useState<LifestyleAuditReassignOption[]>([]);
  const [reassignCoachId, setReassignCoachId] = useState('');
  const [reassignLoading, setReassignLoading] = useState(false);
  const conflictWeeks = useMemo(
    () =>
      conflictWeekOptions(
        initialSchedule.settings.timezone || 'Asia/Kolkata',
        initialSchedule.settings.bookingHorizonDays
      ),
    [initialSchedule.settings.bookingHorizonDays, initialSchedule.settings.timezone]
  );
  const [conflictWeekId, setConflictWeekId] = useState(conflictWeeks[0]?.id ?? 'default');
  const [conflicts, setConflicts] = useState<LifestyleAuditCalendarConflicts | null>(null);
  const [conflictsLoading, setConflictsLoading] = useState(true);
  const [conflictIdsByWeek, setConflictIdsByWeek] = useState<Record<string, string[]>>({});
  const selectedConflictWeek = conflictWeeks.find((week) => week.id === conflictWeekId) ?? conflictWeeks[0];
  const conflictBookingIds = useMemo(() => {
    const ids = new Set<string>();
    for (const weekIds of Object.values(conflictIdsByWeek)) {
      for (const id of weekIds) ids.add(id);
    }
    return ids;
  }, [conflictIdsByWeek]);
  const flaggedBookingsPage = useMemo(
    () => applyCalendarConflictFlags(bookingsPage, conflictBookingIds),
    [bookingsPage, conflictBookingIds]
  );

  const coachOptions = useMemo(() => coaches.map((c) => ({ value: c.userId, label: coachLabel(c) })), [coaches]);
  const reassignSelectOptions = useMemo(() => {
    const available = reassignOptions.filter((c) => c.available);
    const busy = reassignOptions.filter((c) => !c.available);
    return [...available, ...busy].map((c) => ({
      value: c.userId,
      label: reassignOptionLabel(c),
      subtitle: c.available ? 'Available' : 'Busy at this time',
    }));
  }, [reassignOptions]);

  const toggleWeekday = (day: number) => {
    setWeekdays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return [...prev, day].sort((a, b) => {
        const order = (n: number) => (n === 0 ? 7 : n);
        return order(a) - order(b);
      });
    });
  };

  const updateSlot = (index: number, patch: Partial<LifestyleAuditScheduleSlot>) => {
    setSlots((prev) => prev.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)));
  };

  const addSlot = () => {
    setSlots((prev) => [
      ...prev,
      { localTime: '09:00', sortOrder: (prev.length + 1) * 10, isActive: true, coachUserIds: [] },
    ]);
  };

  const removeSlot = (index: number) => {
    setSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleCoachOnSlot = (slotIndex: number, coachId: string) => {
    setSlots((prev) =>
      prev.map((slot, i) => {
        if (i !== slotIndex) return slot;
        const has = slot.coachUserIds.includes(coachId);
        return {
          ...slot,
          coachUserIds: has ? slot.coachUserIds.filter((id) => id !== coachId) : [...slot.coachUserIds, coachId],
        };
      })
    );
  };

  const emailTemplateOptions = useMemo(
    () => [
      { value: '', label: 'None — don’t send email' },
      ...emailTemplates.map((t) => ({
        value: t.id,
        label: t.status === 'active' ? t.name : `${t.name} (${t.status})`,
      })),
    ],
    [emailTemplates]
  );
  const whatsappTemplateOptions = useMemo(
    () => [
      { value: '', label: 'None — don’t send WhatsApp' },
      ...whatsappTemplates.map((t) => ({
        value: t.id,
        label: t.status === 'active' || t.status === 'approved' ? t.name : `${t.name} (${t.status})`,
      })),
    ],
    [whatsappTemplates]
  );

  const saveCommunications = () => {
    const patch: Record<string, string | number | null> = {};
    if (canEditBookingRules) {
      const lead = Number(minLeadHours);
      const hold = Number(holdTtlMinutes);
      if (!Number.isFinite(lead) || lead < 0) {
        toast({ message: 'Minimum lead hours must be 0 or more.', variant: 'error' });
        return;
      }
      if (!Number.isFinite(hold) || hold <= 0) {
        toast({ message: 'Hold time must be greater than 0 minutes.', variant: 'error' });
        return;
      }
      patch.minLeadHours = lead;
      patch.holdTtlMinutes = Math.round(hold);
    }
    for (const [field, value] of Object.entries(templateIds)) patch[field] = value || null;
    startTransition(async () => {
      try {
        const saved = await saveLifestyleAuditSettingsAction(patch);
        setTemplateIds(templateSelections(saved));
        setMinLeadHours(String(saved.minLeadHours));
        setHoldTtlMinutes(String(saved.holdTtlMinutes));
        toast({ message: 'Settings saved.', variant: 'success' });
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to save settings.',
          variant: 'error',
        });
      }
    });
  };

  const markNoShow = (id: string) => {
    startTransition(async () => {
      try {
        await setLifestyleAuditBookingOutcomeAction(id, 'no_show');
        toast({ message: 'Marked no-show.', variant: 'success' });
        refreshBookings();
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to update outcome.',
          variant: 'error',
        });
      }
    });
  };

  const saveSchedule = () => {
    if (slots.length === 0) {
      toast({ message: 'Add at least one time slot.', variant: 'error' });
      return;
    }
    for (const slot of slots) {
      if (!slot.localTime.trim()) {
        toast({ message: 'Every slot needs a time.', variant: 'error' });
        return;
      }
      if (slot.coachUserIds.length === 0) {
        toast({ message: `Slot ${slot.localTime} needs at least one coach.`, variant: 'error' });
        return;
      }
    }
    startTransition(async () => {
      try {
        const saved = await saveLifestyleAuditScheduleAction({
          operatingWeekdays: weekdays,
          slots: slots.map((slot, index) => ({
            localTime: slot.localTime.trim(),
            sortOrder: slot.sortOrder || (index + 1) * 10,
            isActive: slot.isActive,
            coachUserIds: slot.coachUserIds,
          })),
        });
        setWeekdays(saved.settings.operatingWeekdays);
        setSlots(saved.slots);
        toast({ message: 'Schedule saved.', variant: 'success' });
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to save schedule.',
          variant: 'error',
        });
      }
    });
  };

  const refreshBookings = (next?: { status?: string; coachUserId?: string; from?: string; to?: string }) => {
    const status = next?.status ?? statusFilter;
    const coachUserId = next?.coachUserId ?? coachFilter;
    startTransition(async () => {
      try {
        const page = await loadLifestyleAuditBookingsAction({
          from: next?.from,
          to: next?.to,
          status: status || undefined,
          coachUserId: coachUserId || undefined,
          limit: 50,
          offset: 0,
        });
        setBookingsPage(page);
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to load bookings.',
          variant: 'error',
        });
      }
    });
  };

  const loadConflicts = (week: ConflictWeekOption | undefined) => {
    if (!week) return;
    setConflictsLoading(true);
    void loadLifestyleAuditCalendarConflictsAction({ from: week.from, to: week.to })
      .then((result) => {
        setConflicts(result);
        setConflictIdsByWeek((prev) => ({
          ...prev,
          [week.id]: result.booked.map((row) => row.bookingId),
        }));
      })
      .catch((error) => {
        toast({
          message: error instanceof Error ? error.message : 'Failed to load calendar conflicts.',
          variant: 'error',
        });
      })
      .finally(() => setConflictsLoading(false));
  };

  useEffect(() => {
    const week = conflictWeeks.find((item) => item.id === 'default') ?? conflictWeeks[0];
    if (!week) return;
    let cancelled = false;
    void loadLifestyleAuditCalendarConflictsAction({ from: week.from, to: week.to })
      .then((result) => {
        if (cancelled) return;
        setConflicts(result);
        setConflictIdsByWeek((prev) => ({
          ...prev,
          [week.id]: result.booked.map((row) => row.bookingId),
        }));
      })
      .catch((error) => {
        if (cancelled) return;
        toast({
          message: error instanceof Error ? error.message : 'Failed to load calendar conflicts.',
          variant: 'error',
        });
      })
      .finally(() => {
        if (!cancelled) setConflictsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [conflictWeeks, toast]);

  const cancelBooking = (id: string) => {
    startTransition(async () => {
      try {
        await cancelLifestyleAuditBookingAction(id);
        toast({ message: 'Booking cancelled.', variant: 'success' });
        refreshBookings();
        loadConflicts(selectedConflictWeek);
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to cancel booking.',
          variant: 'error',
        });
      }
    });
  };

  const retryCalendarSync = (id: string) => {
    startTransition(async () => {
      try {
        await syncLifestyleAuditBookingCalendarAction(id);
        toast({ message: 'Calendar sync completed.', variant: 'success' });
        refreshBookings();
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to sync calendar.',
          variant: 'error',
        });
      }
    });
  };

  const openReassign = (booking: LifestyleAuditBooking) => {
    setReassignBooking(booking);
    setReassignCoachId('');
    setReassignOptions([]);
    setReassignLoading(true);
    void loadLifestyleAuditReassignOptionsAction(booking.id)
      .then((options) => {
        setReassignOptions(options);
        const firstAvailable = options.find((c) => c.available);
        setReassignCoachId(firstAvailable?.userId ?? '');
      })
      .catch((error) => {
        toast({
          message: error instanceof Error ? error.message : 'Failed to load coaches.',
          variant: 'error',
        });
        setReassignBooking(null);
      })
      .finally(() => setReassignLoading(false));
  };

  const showConflictBooking = (bookingId: string, slotDate: string) => {
    const existing = bookingsPage.bookings.find((booking) => booking.id === bookingId);
    if (existing) {
      openReassign(existing);
      return;
    }
    startTransition(async () => {
      try {
        const page = await loadLifestyleAuditBookingsAction({
          from: slotDate,
          to: slotDate,
          limit: 50,
          offset: 0,
        });
        setBookingsPage(page);
        const booking = page.bookings.find((row) => row.id === bookingId);
        if (booking && (booking.status === 'hold' || booking.status === 'confirmed')) {
          openReassign(booking);
        }
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to load booking.',
          variant: 'error',
        });
      }
    });
  };

  const submitReassign = () => {
    if (!reassignBooking || !reassignCoachId) return;
    startTransition(async () => {
      try {
        await reassignLifestyleAuditBookingAction(reassignBooking.id, reassignCoachId);
        toast({ message: 'Coach reassigned.', variant: 'success' });
        setReassignBooking(null);
        refreshBookings();
        loadConflicts(selectedConflictWeek);
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to reassign coach.',
          variant: 'error',
        });
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <TabBar tabs={[...TABS]} active={tab} onChange={(t) => setTab(t as Tab)} />

      {tab === 'Bookings' ? (
        <div className="flex flex-col gap-4">
          <Card className={conflicts && conflicts.conflictCount > 0 ? 'border-amber-200 bg-amber-50/60' : undefined}>
            <SectionHead
              title="Calendar conflicts"
              subtitle={
                conflictsLoading
                  ? `Checking coach calendars for ${conflictWindowLabel(selectedConflictWeek)}…`
                  : conflicts && !conflicts.calendarSync
                    ? 'Google Calendar sync is off, so coach conflicts cannot be checked.'
                    : `Booked calls and unused slots where a coach’s Google Calendar overlaps. Later weeks load only when selected.`
              }
              right={
                <Button
                  type="button"
                  variant="light"
                  disabled={conflictsLoading}
                  onClick={() => loadConflicts(selectedConflictWeek)}
                >
                  Recheck
                </Button>
              }
            />
            <div className="mb-4 flex flex-wrap gap-2">
              {conflictWeeks.map((week) => (
                <FilterChip
                  key={week.id}
                  active={week.id === conflictWeekId}
                  pending={conflictsLoading && week.id === conflictWeekId}
                  onClick={() => {
                    if (week.id === conflictWeekId) return;
                    setConflictWeekId(week.id);
                    setConflicts(null);
                    loadConflicts(week);
                  }}
                >
                  {week.label}
                </FilterChip>
              ))}
            </div>
            {conflictsLoading && !conflicts ? (
              <p className="text-sm text-slate-500">Loading calendar conflicts…</p>
            ) : conflicts && conflicts.conflictCount === 0 ? (
              <p className="text-sm text-slate-600">
                No calendar conflicts {conflictWindowLabel(selectedConflictWeek)}.
              </p>
            ) : conflicts ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm font-semibold text-amber-950">
                  {conflicts.conflictCount} calendar conflict{conflicts.conflictCount === 1 ? '' : 's'}{' '}
                  {conflictWindowLabel(selectedConflictWeek)}
                </p>
                {[
                  ...new Set([
                    ...conflicts.booked.map((row) => row.slotDate),
                    ...conflicts.slotCapacity.map((row) => row.slotDate),
                  ]),
                ]
                  .sort()
                  .map((date) => (
                    <div key={date} className="rounded-2xl border border-amber-100 bg-white/80 p-3">
                      <div className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{date}</div>
                      <div className="flex flex-col gap-2">
                        {conflicts.booked
                          .filter((row) => row.slotDate === date)
                          .map((row) => (
                            <div
                              key={row.bookingId}
                              className="flex flex-wrap items-start justify-between gap-2 text-sm"
                            >
                              <div>
                                <div className="font-medium text-slate-800">
                                  {row.localTime} IST · {row.fullName}
                                  {row.isTest ? ' (test)' : ''}
                                </div>
                                <div className="text-xs text-slate-500">
                                  Booked call · {bookedConflictCoachName(row)} has another calendar event
                                </div>
                              </div>
                              {row.status === 'hold' || row.status === 'confirmed' ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  disabled={pending}
                                  onClick={() => showConflictBooking(row.bookingId, row.slotDate)}
                                >
                                  Change coach
                                </Button>
                              ) : null}
                            </div>
                          ))}
                        {conflicts.slotCapacity
                          .filter((row) => row.slotDate === date)
                          .map((row) => (
                            <div key={`${row.slotDate}-${row.localTime}`} className="text-sm">
                              <div className="font-medium text-slate-800">{row.localTime} IST · unused slot</div>
                              <div className="text-xs text-slate-500">
                                {row.allCoachesBusy
                                  ? `All assigned coaches busy — this slot will not be bookable`
                                  : `${row.busyCount} of ${row.assignedCount} coaches busy`}
                                {': '}
                                {row.busyCoaches.map((coach) => conflictCoachName(coach)).join(', ')}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Calendar conflicts could not be loaded.</p>
            )}
          </Card>

          <Card>
            <SectionHead
              title="Bookings"
              subtitle="Filter confirmed, holds, and outcomes. Calls auto-mark attended after the slot; mark no-shows here when needed."
              right={
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="light"
                    disabled={pending}
                    onClick={() => {
                      startTransition(async () => {
                        try {
                          const { url } = await openLifestyleAuditTestBookerAction();
                          window.open(url, '_blank', 'noopener,noreferrer');
                        } catch (error) {
                          toast({
                            message: error instanceof Error ? error.message : 'Could not open test booker.',
                            variant: 'error',
                          });
                        }
                      });
                    }}
                  >
                    Open test booker
                  </Button>
                  <Button
                    type="button"
                    variant="light"
                    onClick={() => {
                      refreshBookings();
                      loadConflicts(selectedConflictWeek);
                    }}
                    disabled={pending}
                  >
                    Refresh
                  </Button>
                </div>
              }
            />
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Status">
                <SearchableSelect
                  value={statusFilter}
                  onChange={(value) => {
                    setStatusFilter(value);
                    refreshBookings({ status: value });
                  }}
                  options={STATUS_OPTIONS}
                  searchable={false}
                />
              </Field>
              <Field label="Coach">
                <SearchableSelect
                  value={coachFilter}
                  onChange={(value) => {
                    setCoachFilter(value);
                    refreshBookings({ coachUserId: value });
                  }}
                  options={[{ value: '', label: 'All coaches' }, ...coachOptions]}
                />
              </Field>
            </div>
          </Card>

          <Card className="overflow-hidden p-0">
            <DataTable>
              <DataTableHead>
                <DataTableHeaderCell>When</DataTableHeaderCell>
                <DataTableHeaderCell>Lead</DataTableHeaderCell>
                <DataTableHeaderCell>Status</DataTableHeaderCell>
                <DataTableHeaderCell>Coach</DataTableHeaderCell>
                <DataTableHeaderCell>Meet</DataTableHeaderCell>
                <DataTableHeaderCell>Calendar</DataTableHeaderCell>
                <DataTableHeaderCell>Payment</DataTableHeaderCell>
                <DataTableHeaderCell>Actions</DataTableHeaderCell>
              </DataTableHead>
              <DataTableBody>
                {flaggedBookingsPage.bookings.length === 0 ? (
                  <DataTableRow>
                    <DataTableCell colSpan={8}>No bookings yet.</DataTableCell>
                  </DataTableRow>
                ) : (
                  flaggedBookingsPage.bookings.map((b) => (
                    <DataTableRow key={b.id}>
                      <DataTableCell>
                        <div className="font-medium text-slate-800">{b.slotDate}</div>
                        <div className="text-xs text-slate-500">{b.localTime} IST</div>
                      </DataTableCell>
                      <DataTableCell>
                        {b.leadId ? (
                          <Link
                            href={`/customers/${b.leadId}`}
                            className="font-medium text-slate-800 no-underline hover:text-brand"
                          >
                            {b.fullName}
                          </Link>
                        ) : (
                          <span className="font-medium text-slate-800">{b.fullName}</span>
                        )}
                        <div className="text-xs text-slate-500">{b.email}</div>
                        <div className="text-xs text-slate-500">{b.whatsapp}</div>
                      </DataTableCell>
                      <DataTableCell>
                        <div className="flex flex-col items-start gap-1">
                          <Pill tone={statusTone(b.status)}>{b.status}</Pill>
                          {b.isTest ? <Pill tone="warn">Test</Pill> : null}
                          {b.outcome ? (
                            <Pill tone={b.outcome === 'attended' ? 'success' : 'danger'}>
                              {b.outcome === 'attended' ? 'Attended' : 'No-show'}
                            </Pill>
                          ) : null}
                          {b.rescheduleUsedAt ? <Pill tone="neutral">Rescheduled</Pill> : null}
                        </div>
                      </DataTableCell>
                      <DataTableCell>
                        <div className="text-sm text-slate-700">{bookingCoachName(b)}</div>
                        {b.calendarConflict ? (
                          <div className="mt-1">
                            <Pill tone="warn">Calendar conflict</Pill>
                          </div>
                        ) : null}
                      </DataTableCell>
                      <DataTableCell>
                        {b.googleMeetLink ? (
                          <a
                            href={b.googleMeetLink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm font-semibold text-brand no-underline hover:underline"
                          >
                            Join
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </DataTableCell>
                      <DataTableCell>
                        {b.calendarSyncStatus ? (
                          <Pill tone={calendarSyncTone(b.calendarSyncStatus)}>{b.calendarSyncStatus}</Pill>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </DataTableCell>
                      <DataTableCell>
                        <div className="text-xs font-medium text-slate-700">₹{(b.amountPaise / 100).toFixed(0)}</div>
                        <div className="text-xs break-all text-slate-500">
                          {b.razorpayPaymentId || b.razorpayOrderId || '—'}
                        </div>
                      </DataTableCell>
                      <DataTableCell>
                        <div className="flex flex-col items-start gap-0.5">
                          {(b.status === 'hold' || b.status === 'confirmed') && (
                            <Button type="button" variant="ghost" disabled={pending} onClick={() => openReassign(b)}>
                              Change coach
                            </Button>
                          )}
                          {b.status === 'confirmed' &&
                          isPastStart(b) &&
                          (b.outcome == null || b.outcome === 'attended') ? (
                            <Button type="button" variant="ghost" disabled={pending} onClick={() => markNoShow(b.id)}>
                              {b.outcome === 'attended' ? 'Override as no-show' : 'Mark no-show'}
                            </Button>
                          ) : null}
                          {canRetryCalendarSync(b) ? (
                            <Button
                              type="button"
                              variant="ghost"
                              disabled={pending}
                              onClick={() => retryCalendarSync(b.id)}
                            >
                              Retry sync
                            </Button>
                          ) : null}
                          {(b.status === 'hold' || b.status === 'confirmed') && (
                            <Button
                              type="button"
                              variant="ghost"
                              disabled={pending}
                              onClick={() => cancelBooking(b.id)}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </DataTableCell>
                    </DataTableRow>
                  ))
                )}
              </DataTableBody>
            </DataTable>
            <div className="border-t border-slate-100 px-4 py-2.5 text-xs font-medium text-slate-500">
              Showing {flaggedBookingsPage.bookings.length} of {flaggedBookingsPage.total}
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'Schedule' ? (
        <div className="flex flex-col gap-4">
          <Card>
            <SectionHead
              title="Operating weekdays"
              subtitle={`₹${(initialSchedule.settings.pricePaise / 100).toFixed(0)} · ${initialSchedule.settings.durationMinutes} min · ${initialSchedule.settings.timezone}`}
            />
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => toggleWeekday(day.value)}
                  className={toggleChipClass(weekdays.includes(day.value))}
                >
                  {day.label}
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <SectionHead
              title="Weekly times"
              subtitle="Each slot needs at least one coach. Times are in the schedule timezone."
              right={
                <Button type="button" variant="light" onClick={addSlot}>
                  Add time
                </Button>
              }
            />

            <div className="flex flex-col gap-3">
              {slots.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-4 py-6 text-center text-sm text-slate-500">
                  No times yet. Add the first weekly slot.
                </p>
              ) : (
                slots.map((slot, index) => (
                  <div
                    key={`${slot.localTime}-${index}`}
                    className="rounded-2xl border border-slate-100 bg-slate-50/40 p-4"
                  >
                    <div className="mb-3 flex flex-wrap items-end gap-3">
                      <Field label="Time">
                        <TextInput
                          value={slot.localTime}
                          onChange={(value) => updateSlot(index, { localTime: value })}
                          placeholder="09:30"
                        />
                      </Field>
                      <Button type="button" variant="ghost" onClick={() => removeSlot(index)}>
                        Remove
                      </Button>
                    </div>
                    <div className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Coaches</div>
                    <div className="flex flex-wrap gap-2">
                      {coaches.map((coach) => {
                        const selected = slot.coachUserIds.includes(coach.userId);
                        return (
                          <button
                            key={coach.userId}
                            type="button"
                            onClick={() => toggleCoachOnSlot(index, coach.userId)}
                            className={cn(toggleChipClass(selected), 'px-2.5 py-1 text-xs')}
                          >
                            {coach.firstName || coach.email.split('@')[0]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
              <Button type="button" onClick={saveSchedule} loading={pending} loadingLabel="Saving…">
                Save schedule
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'Settings' ? (
        <div className="flex flex-col gap-4">
          {canEditBookingRules ? (
            <Card>
              <SectionHead
                title="Booking rules"
                subtitle="Controls how far ahead guests must book and how long unpaid holds last."
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Minimum lead time (hours)">
                  <TextInput value={minLeadHours} onChange={setMinLeadHours} placeholder="16" />
                </Field>
                <Field label="Payment hold (minutes)">
                  <TextInput value={holdTtlMinutes} onChange={setHoldTtlMinutes} placeholder="120" />
                </Field>
              </div>
              <p className="mt-3 text-xs text-slate-500">
                Slots starting sooner than the minimum lead can&apos;t be booked or rescheduled into. Hold time should
                stay ahead of the abandon email (~1 hour) so guests still have time to pay.
              </p>
            </Card>
          ) : null}

          <Card>
            <SectionHead
              title="Communications"
              subtitle="Email and WhatsApp templates for each journey step. Leave a channel blank to skip it."
            />
            <p className="mb-4 text-xs text-slate-500">
              Useful tokens: {'{{booking.date}}'}, {'{{booking.time}}'}, {'{{booking.meet_link}}'},{' '}
              {'{{booking.reschedule_url}}'}, {'{{booking.credit_expiry}}'}, {'{{booking.program_url}}'},{' '}
              {'{{coach.first_name}}'}. Calls auto-mark attended after the slot ends; only mark no-shows here.
            </p>
            <div className="flex flex-col gap-3">
              {JOURNEY_ROWS.map((row) => (
                <div key={row.key} className="rounded-2xl border border-slate-100 bg-slate-50/40 p-4">
                  <div className="text-sm font-semibold text-slate-800">{row.label}</div>
                  <p className="mt-0.5 mb-3 text-xs text-slate-500">{row.description}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {row.emailField ? (
                      <Field label="Email template">
                        <SearchableSelect
                          value={templateIds[row.emailField]}
                          onChange={(value) => setTemplateIds((prev) => ({ ...prev, [row.emailField!]: value }))}
                          options={emailTemplateOptions}
                        />
                      </Field>
                    ) : (
                      <p className="text-xs text-slate-400 sm:col-span-1">No email for this step.</p>
                    )}
                    {row.whatsappField ? (
                      <Field label="WhatsApp template">
                        <SearchableSelect
                          value={templateIds[row.whatsappField]}
                          onChange={(value) => setTemplateIds((prev) => ({ ...prev, [row.whatsappField!]: value }))}
                          options={whatsappTemplateOptions}
                        />
                      </Field>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
              <Button type="button" onClick={saveCommunications} loading={pending} loadingLabel="Saving…">
                Save settings
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      <Dialog
        open={Boolean(reassignBooking)}
        onOpenChange={(open) => {
          if (!open) setReassignBooking(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change coach</DialogTitle>
            <DialogDescription>
              {reassignBooking
                ? `${reassignBooking.fullName} · ${reassignBooking.slotDate} ${reassignBooking.localTime} IST`
                : 'Pick another coach for this Lifestyle Audit.'}
            </DialogDescription>
          </DialogHeader>
          {reassignLoading ? (
            <p className="text-sm text-slate-500">Loading availability…</p>
          ) : reassignSelectOptions.length === 0 ? (
            <p className="text-sm text-slate-500">No other coaches available to assign.</p>
          ) : (
            <Field label="Coach">
              <SearchableSelect value={reassignCoachId} onChange={setReassignCoachId} options={reassignSelectOptions} />
            </Field>
          )}
          <DialogFooter>
            <Button type="button" variant="light" onClick={() => setReassignBooking(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={submitReassign}
              disabled={pending || reassignLoading || !reassignCoachId}
              loading={pending}
              loadingLabel="Saving…"
            >
              Reassign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
