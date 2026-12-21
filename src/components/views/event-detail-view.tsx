'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  createEventSlotAction,
  openEventTestBookerAction,
  updateEventAction,
  updateEventSlotAction,
} from '@/app/(crm)/events/actions';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from '@/components/crm/data-table';
import { ResponsiveList } from '@/components/crm/responsive-list';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Pill } from '@/components/ui/pill';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { SectionHead } from '@/components/ui/section-head';
import { StagePill } from '@/components/ui/stage-pill';
import { TextInput } from '@/components/ui/text-input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';
import { formatDateTimeIST, istLocalInputToRFC3339 } from '@/lib/ist-datetime';
import { LIFECYCLE_STAGES } from '@/lib/lifecycle-stages';
import type { LifecycleStage } from '@/types/crm';
import {
  EVENT_STATUS_OPTIONS,
  eventPaymentStatusLabel,
  eventStatusLabel,
  eventStatusTone,
  formatEventPrice,
  type CrmEvent,
  type EventRegistration,
  type EventStatus,
} from '@/types/events';

type EventDetailViewProps = {
  event: CrmEvent;
  registrations: EventRegistration[];
};

/** Converts a `datetime-local` value (entered as IST) to RFC3339. */
function slotInputToRFC3339(value: string): string {
  const [date, time] = value.split('T');
  if (!date || !time) return '';
  return istLocalInputToRFC3339(date, time);
}

export function EventDetailView({ event, registrations }: EventDetailViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  const [name, setName] = useState(event.name);
  const [slug, setSlug] = useState(event.slug);
  const [description, setDescription] = useState(event.description);
  const [status, setStatus] = useState<EventStatus>(event.status);

  const [slotLabel, setSlotLabel] = useState('');
  const [slotStartsAt, setSlotStartsAt] = useState('');

  const dirty =
    name.trim() !== event.name ||
    slug.trim() !== event.slug ||
    description.trim() !== event.description ||
    status !== event.status;

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast({ message: 'Name is required.', variant: 'error' });
      return;
    }
    startTransition(async () => {
      try {
        const updated = await updateEventAction(event.id, {
          name: trimmedName,
          slug: slug.trim(),
          description: description.trim(),
          status,
        });
        setName(updated.name);
        setSlug(updated.slug);
        setDescription(updated.description);
        setStatus(updated.status);
        toast({ message: 'Event updated', variant: 'success' });
        router.refresh();
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to update event.',
          variant: 'error',
        });
      }
    });
  };

  const handleAddSlot = () => {
    const label = slotLabel.trim();
    if (!label) {
      toast({ message: 'Slot label is required.', variant: 'error' });
      return;
    }
    const startsAt = slotInputToRFC3339(slotStartsAt);
    if (!startsAt) {
      toast({ message: 'Slot start date and time are required.', variant: 'error' });
      return;
    }
    startTransition(async () => {
      try {
        await createEventSlotAction(event.id, {
          label,
          startsAt,
          sortOrder: event.slots.length,
        });
        setSlotLabel('');
        setSlotStartsAt('');
        toast({ message: 'Slot added', variant: 'success' });
        router.refresh();
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to add slot.',
          variant: 'error',
        });
      }
    });
  };

  const handleToggleSlot = (slotId: string, isActive: boolean) => {
    startTransition(async () => {
      try {
        await updateEventSlotAction(event.id, slotId, { isActive });
        toast({ message: isActive ? 'Slot activated' : 'Slot deactivated', variant: 'success' });
        router.refresh();
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to update slot.',
          variant: 'error',
        });
      }
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(event.publicUrl);
      toast({ message: 'Public URL copied', variant: 'success' });
    } catch {
      toast({ message: 'Could not copy URL.', variant: 'error' });
    }
  };

  const handleTestBooker = () => {
    startTransition(async () => {
      try {
        const { url } = await openEventTestBookerAction(event.id);
        window.open(url, '_blank', 'noopener,noreferrer');
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Could not open the test booker.',
          variant: 'error',
        });
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href="/events" className="text-xs font-semibold text-brand no-underline">
          ← All events
        </Link>
      </div>

      <Card>
        <SectionHead
          title={event.name}
          subtitle={`${event.registrationCount.toLocaleString('en-IN')} registrations`}
          right={<Pill tone={eventStatusTone(event.status)}>{eventStatusLabel(event.status)}</Pill>}
        />
        {event.pricePaise > 0 ? (
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className="font-semibold text-slate-800">{formatEventPrice(event.pricePaise)}</span>
            {event.paidCount != null ? <span>· {event.paidCount.toLocaleString('en-IN')} paid</span> : null}
            {event.pendingCount != null ? <span>· {event.pendingCount.toLocaleString('en-IN')} pending</span> : null}
            {event.cancelledCount ? (
              <span>
                · {event.cancelledCount.toLocaleString('en-IN')} cancelled
                {event.cancelledRefundPaise ? ` · ${formatEventPrice(event.cancelledRefundPaise)} refunded` : ''}
              </span>
            ) : null}
            {event.bookingClosesAt ? <span>· Booking closes {formatDateTimeIST(event.bookingClosesAt)}</span> : null}
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field label="Name">
            <TextInput value={name} onChange={setName} disabled={pending} />
          </Field>
          <Field label="Slug">
            <TextInput value={slug} onChange={setSlug} disabled={pending} />
          </Field>
          <Field label="Status">
            <SearchableSelect
              value={status}
              onChange={(value) => setStatus(value as EventStatus)}
              options={EVENT_STATUS_OPTIONS}
              searchable={false}
              disabled={pending}
              className="w-full text-sm"
            />
          </Field>
          <Field label="Public URL">
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12px] text-slate-700">
                {event.publicUrl || '—'}
              </code>
              <Button size="sm" variant="light" onClick={() => void handleCopy()} disabled={!event.publicUrl}>
                Copy
              </Button>
              {event.pricePaise > 0 ? (
                <Button size="sm" variant="light" onClick={handleTestBooker} disabled={pending}>
                  Test booker
                </Button>
              ) : null}
            </div>
          </Field>
          <Field label="Description" className="md:col-span-2">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              disabled={pending}
            />
          </Field>
        </div>
        <div className="mt-3 flex justify-end">
          <Button onClick={handleSave} disabled={!dirty} loading={pending} loadingLabel="Saving…">
            Save changes
          </Button>
        </div>
      </Card>

      <Card>
        <SectionHead title="Slots" subtitle="Times are entered and shown in IST." />
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[1fr_240px_auto]">
          <Field label="Label">
            <TextInput value={slotLabel} onChange={setSlotLabel} placeholder="Saturday morning" disabled={pending} />
          </Field>
          <Field label="Starts at (IST)">
            <TextInput type="datetime-local" value={slotStartsAt} onChange={setSlotStartsAt} disabled={pending} />
          </Field>
          <Button
            className="min-h-11 w-full md:w-auto"
            onClick={handleAddSlot}
            loading={pending}
            loadingLabel="Adding…"
          >
            Add slot
          </Button>
        </div>

        {event.slots.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No slots yet.</p>
        ) : (
          <ResponsiveList
            className="mt-4"
            mobile={
              <div className="flex flex-col gap-2">
                {event.slots.map((slot) => (
                  <div
                    key={slot.id}
                    className={cn(
                      'rounded-2xl border border-slate-100 bg-white p-3 shadow-sm',
                      !slot.isActive && 'bg-slate-50/80'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800">{slot.label}</p>
                        <p className="mt-1 text-[12px] text-slate-600">{formatDateTimeIST(slot.startsAt)}</p>
                      </div>
                      <Pill tone={slot.isActive ? 'success' : 'neutral'}>{slot.isActive ? 'Active' : 'Inactive'}</Pill>
                    </div>
                    <p className="mt-2 text-[12px] text-slate-600">
                      {slot.registrationCount.toLocaleString('en-IN')} registrations
                      {event.pricePaise > 0 && slot.paidCount != null
                        ? ` · ${slot.paidCount.toLocaleString('en-IN')} paid`
                        : ''}
                      {event.pricePaise > 0 && slot.pendingCount != null
                        ? ` · ${slot.pendingCount.toLocaleString('en-IN')} pending`
                        : ''}
                    </p>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="mt-2 min-h-11"
                      disabled={pending}
                      onClick={() => handleToggleSlot(slot.id, !slot.isActive)}
                    >
                      {slot.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                ))}
              </div>
            }
            desktop={
              <DataTable className="-mx-1">
                <DataTableHead>
                  <DataTableHeaderCell className="min-w-[160px]">Label</DataTableHeaderCell>
                  <DataTableHeaderCell className="min-w-[180px]">Starts</DataTableHeaderCell>
                  <DataTableHeaderCell className="w-[110px]">Registrations</DataTableHeaderCell>
                  <DataTableHeaderCell className="w-[100px]">Status</DataTableHeaderCell>
                  <DataTableHeaderCell className="w-[120px] text-right"> </DataTableHeaderCell>
                </DataTableHead>
                <DataTableBody>
                  {event.slots.map((slot) => (
                    <DataTableRow key={slot.id} className={cn(!slot.isActive && 'bg-slate-50/60')}>
                      <DataTableCell>
                        <span className="text-[13px] font-semibold text-slate-800">{slot.label}</span>
                      </DataTableCell>
                      <DataTableCell>
                        <span className="text-[12px] text-slate-600">{formatDateTimeIST(slot.startsAt)}</span>
                      </DataTableCell>
                      <DataTableCell>
                        <span className="text-[12px] text-slate-600">
                          {slot.registrationCount.toLocaleString('en-IN')}
                          {event.pricePaise > 0 && slot.paidCount != null
                            ? ` · ${slot.paidCount.toLocaleString('en-IN')} paid`
                            : ''}
                          {event.pricePaise > 0 && slot.pendingCount != null
                            ? ` · ${slot.pendingCount.toLocaleString('en-IN')} pending`
                            : ''}
                        </span>
                      </DataTableCell>
                      <DataTableCell>
                        <Pill tone={slot.isActive ? 'success' : 'neutral'}>
                          {slot.isActive ? 'Active' : 'Inactive'}
                        </Pill>
                      </DataTableCell>
                      <DataTableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={pending}
                          onClick={() => handleToggleSlot(slot.id, !slot.isActive)}
                        >
                          {slot.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </DataTableCell>
                    </DataTableRow>
                  ))}
                </DataTableBody>
              </DataTable>
            }
          />
        )}
      </Card>

      <Card>
        <SectionHead
          title="Registrations"
          subtitle={
            registrations.length >= 500
              ? `Showing the latest 500 of ${event.registrationCount.toLocaleString('en-IN')} registrations`
              : `${event.registrationCount.toLocaleString('en-IN')} registered`
          }
        />
        {registrations.length === 0 ? (
          <p className="text-sm text-slate-500">No registrations yet.</p>
        ) : (
          <ResponsiveList
            mobile={
              <div className="flex flex-col gap-2">
                {registrations.map((registration) => (
                  <div key={registration.id} className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                    <Link
                      href={`/customers/${registration.leadId}`}
                      className="text-[14px] font-semibold text-slate-800 no-underline hover:text-brand"
                    >
                      {registration.leadName || registration.leadEmail}
                    </Link>
                    <p className="mt-1 truncate text-[12px] text-slate-600">{registration.leadEmail}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-[12px] text-slate-600">{registration.slotLabel}</span>
                      {registration.isTest ? (
                        <Pill tone="neutral">Test · ₹0</Pill>
                      ) : event.pricePaise > 0 || registration.paymentStatus !== 'not_required' ? (
                        <Pill
                          tone={
                            registration.paymentStatus === 'paid'
                              ? 'success'
                              : registration.paymentStatus === 'cancelled'
                                ? 'danger'
                                : 'warn'
                          }
                        >
                          {eventPaymentStatusLabel(registration.paymentStatus)}
                        </Pill>
                      ) : null}
                      {registration.lifecycleStage in LIFECYCLE_STAGES ? (
                        <StagePill stage={registration.lifecycleStage as LifecycleStage} />
                      ) : (
                        <span className="text-[12px] text-slate-500">{registration.lifecycleStage}</span>
                      )}
                    </div>
                    {registration.amountPaise > 0 ? (
                      <p className="mt-1 text-[12px] text-slate-600">
                        {formatEventPrice(registration.amountPaise)}
                        {registration.paidAt ? ` · Paid ${formatDateTimeIST(registration.paidAt)}` : ''}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[11px] text-slate-400">{formatDateTimeIST(registration.createdAt)}</p>
                  </div>
                ))}
              </div>
            }
            desktop={
              <DataTable className="-mx-1">
                <DataTableHead>
                  <DataTableHeaderCell className="min-w-[160px]">Lead</DataTableHeaderCell>
                  <DataTableHeaderCell className="min-w-[200px]">Email</DataTableHeaderCell>
                  <DataTableHeaderCell className="min-w-[140px]">Slot</DataTableHeaderCell>
                  <DataTableHeaderCell className="w-[120px]">Stage</DataTableHeaderCell>
                  {event.pricePaise > 0 ? (
                    <DataTableHeaderCell className="min-w-[160px]">Payment</DataTableHeaderCell>
                  ) : null}
                  <DataTableHeaderCell className="min-w-[160px]">Registered</DataTableHeaderCell>
                </DataTableHead>
                <DataTableBody>
                  {registrations.map((registration) => (
                    <DataTableRow key={registration.id}>
                      <DataTableCell>
                        <Link
                          href={`/customers/${registration.leadId}`}
                          className="text-[13px] font-semibold text-slate-800 no-underline hover:text-brand"
                        >
                          {registration.leadName || registration.leadEmail}
                        </Link>
                      </DataTableCell>
                      <DataTableCell>
                        <span className="text-[12px] text-slate-600">{registration.leadEmail}</span>
                      </DataTableCell>
                      <DataTableCell>
                        <span className="text-[12px] text-slate-600">{registration.slotLabel}</span>
                      </DataTableCell>
                      <DataTableCell>
                        {registration.lifecycleStage in LIFECYCLE_STAGES ? (
                          <StagePill stage={registration.lifecycleStage as LifecycleStage} />
                        ) : (
                          <span className="text-[12px] text-slate-500">{registration.lifecycleStage}</span>
                        )}
                      </DataTableCell>
                      {event.pricePaise > 0 ? (
                        <DataTableCell>
                          {registration.isTest ? (
                            <Pill tone="neutral">Test · ₹0</Pill>
                          ) : (
                            <Pill
                              tone={
                                registration.paymentStatus === 'paid'
                                  ? 'success'
                                  : registration.paymentStatus === 'cancelled'
                                    ? 'danger'
                                    : 'warn'
                              }
                            >
                              {eventPaymentStatusLabel(registration.paymentStatus)}
                            </Pill>
                          )}
                          {!registration.isTest && registration.amountPaise > 0 ? (
                            <p className="mt-1 text-[11px] text-slate-600">
                              {formatEventPrice(registration.amountPaise)}
                              {registration.paidAt ? ` · Paid ${formatDateTimeIST(registration.paidAt)}` : ''}
                            </p>
                          ) : null}
                        </DataTableCell>
                      ) : null}
                      <DataTableCell>
                        <span className="text-[12px] text-slate-500">{formatDateTimeIST(registration.createdAt)}</span>
                      </DataTableCell>
                    </DataTableRow>
                  ))}
                </DataTableBody>
              </DataTable>
            }
          />
        )}
      </Card>
    </div>
  );
}
