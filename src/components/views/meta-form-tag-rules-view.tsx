'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  backfillMetaFormTagRuleAction,
  createMetaFormTagRuleAction,
  deleteMetaFormTagRuleAction,
  patchMetaFormTagRuleAction,
} from '@/app/(crm)/meta-form-tags/actions';
import { LeadTagEditor } from '@/components/leads/lead-tag-editor';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { SectionHead } from '@/components/ui/section-head';
import { useToast } from '@/components/ui/toast';
import { tagSlugToLabel } from '@/lib/lead-tags';
import type { TagSuggestion } from '@/types/crm';
import type { CrmEvent } from '@/types/events';
import type { MetaFormTagRule, MetaLeadFormOption } from '@/utils/api';

type MetaFormTagRulesViewProps = {
  rules: MetaFormTagRule[];
  forms: MetaLeadFormOption[];
  tagSuggestions: TagSuggestion[];
  events: CrmEvent[];
};

function formLabel(form: MetaLeadFormOption): string {
  const name = form.name.trim() || 'Unnamed form';
  const status = form.status ? ` · ${form.status}` : '';
  return `${name} (${form.id})${status}`;
}

function slotLabel(event: CrmEvent | undefined, slotId: string | undefined): string {
  if (!event || !slotId) return '';
  const slot = event.slots.find((item) => item.id === slotId);
  return slot?.label || slotId;
}

/** Active slots first; always include the selected slot so edit hydration is not blank. */
function slotsForPicker(event: CrmEvent | undefined, selectedSlotId: string) {
  if (!event) return [];
  const selected = selectedSlotId.trim();
  return [...event.slots]
    .filter((slot) => slot.isActive || slot.id === selected)
    .sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return a.startsAt.localeCompare(b.startsAt) || a.label.localeCompare(b.label);
    });
}

function slotOptionLabel(slot: { label: string; isActive: boolean }): string {
  return slot.isActive ? slot.label : `${slot.label} (inactive)`;
}

export function MetaFormTagRulesView({ rules, forms, tagSuggestions, events }: MetaFormTagRulesViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  const [formId, setFormId] = useState('');
  const [extraTags, setExtraTags] = useState<string[]>(['webinar-plateau']);
  const [eventId, setEventId] = useState('');
  const [slotId, setSlotId] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTags, setEditTags] = useState<string[]>([]);
  const [editActive, setEditActive] = useState(true);
  const [editEventId, setEditEventId] = useState('');
  const [editSlotId, setEditSlotId] = useState('');

  const formById = useMemo(() => {
    const map = new Map<string, MetaLeadFormOption>();
    for (const form of forms) map.set(form.id, form);
    return map;
  }, [forms]);

  const eventById = useMemo(() => {
    const map = new Map<string, CrmEvent>();
    for (const event of events) map.set(event.id, event);
    return map;
  }, [events]);

  const selectedForm = formById.get(formId);
  const createSlots = slotsForPicker(eventById.get(eventId), slotId);
  const editSlots = slotsForPicker(eventById.get(editEventId), editSlotId);

  const refresh = () => router.refresh();

  const createRule = () => {
    if (!formId.trim()) {
      toast({ message: 'Choose a Meta form', variant: 'error' });
      return;
    }
    if (extraTags.length === 0) {
      toast({ message: 'Add at least one tag', variant: 'error' });
      return;
    }
    if ((eventId && !slotId) || (!eventId && slotId)) {
      toast({ message: 'Choose both an event and a slot, or neither', variant: 'error' });
      return;
    }
    startTransition(async () => {
      const result = await createMetaFormTagRuleAction({
        metaFormId: formId,
        metaFormName: selectedForm?.name || undefined,
        extraTags,
        active: true,
        eventId: eventId || null,
        slotId: slotId || null,
      });
      if (result.error) {
        toast({ message: result.error, variant: 'error' });
        return;
      }
      toast({ message: 'Rule created', variant: 'success' });
      setFormId('');
      setExtraTags(['webinar-plateau']);
      setEventId('');
      setSlotId('');
      refresh();
    });
  };

  const startEdit = (rule: MetaFormTagRule) => {
    setEditingId(rule.id);
    setEditTags(rule.extraTags);
    setEditActive(rule.active);
    setEditEventId(rule.eventId ?? '');
    setEditSlotId(rule.slotId ?? '');
  };

  const saveEdit = (rule: MetaFormTagRule) => {
    if (editTags.length === 0) {
      toast({ message: 'Add at least one tag', variant: 'error' });
      return;
    }
    if ((editEventId && !editSlotId) || (!editEventId && editSlotId)) {
      toast({ message: 'Choose both an event and a slot, or neither', variant: 'error' });
      return;
    }
    startTransition(async () => {
      const result = await patchMetaFormTagRuleAction(rule.id, {
        extraTags: editTags,
        active: editActive,
        metaFormName: rule.metaFormName || formById.get(rule.metaFormId)?.name,
        eventId: editEventId || null,
        slotId: editSlotId || null,
      });
      if (result.error) {
        toast({ message: result.error, variant: 'error' });
        return;
      }
      toast({ message: 'Rule updated', variant: 'success' });
      setEditingId(null);
      refresh();
    });
  };

  const removeRule = (rule: MetaFormTagRule) => {
    if (!window.confirm(`Delete rule for ${rule.metaFormName || rule.metaFormId}?`)) return;
    startTransition(async () => {
      const result = await deleteMetaFormTagRuleAction(rule.id);
      if (result.error) {
        toast({ message: result.error, variant: 'error' });
        return;
      }
      toast({ message: 'Rule deleted', variant: 'success' });
      refresh();
    });
  };

  const backfillRule = (rule: MetaFormTagRule) => {
    startTransition(async () => {
      const result = await backfillMetaFormTagRuleAction(rule.id);
      if (result.error || !result.result) {
        toast({ message: result.error ?? 'Backfill failed', variant: 'error' });
        return;
      }
      toast({
        message: `Backfill done: ${result.result.updated} tags updated, ${result.result.registered} registered, ${result.result.skipped} tag-skipped, ${result.result.registrationSkipped} enroll-skipped (${result.result.scanned} scanned)`,
        variant: 'success',
      });
      refresh();
    });
  };

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <Card>
        <SectionHead
          title="Add Instant Form tag rule"
          subtitle="Matching Instant Form leads get these extra system tags on ingest (and via backfill). Optionally enroll them into an event slot."
        />
        <div className="flex flex-col gap-4">
          <Field label="Meta Instant Form">
            <select
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
              value={formId}
              onChange={(event) => setFormId(event.target.value)}
              disabled={pending}
            >
              <option value="">Select a form…</option>
              {forms.map((form) => (
                <option key={form.id} value={form.id}>
                  {formLabel(form)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Extra system tags">
            <LeadTagEditor
              manualTags={extraTags}
              suggestions={tagSuggestions}
              onManualTagsChange={setExtraTags}
              disabled={pending}
              bordered
            />
          </Field>
          <Field label="Event enrollment (optional)">
            <select
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
              value={eventId}
              onChange={(event) => {
                setEventId(event.target.value);
                setSlotId('');
              }}
              disabled={pending}
            >
              <option value="">No event enrollment</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name} ({event.slug})
                </option>
              ))}
            </select>
          </Field>
          {eventId ? (
            <Field label="Event slot">
              <select
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
                value={slotId}
                onChange={(event) => setSlotId(event.target.value)}
                disabled={pending}
              >
                <option value="">Select a slot…</option>
                {createSlots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slotOptionLabel(slot)}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <div>
            <Button variant="primary" size="sm" disabled={pending} onClick={createRule}>
              {pending ? 'Saving…' : 'Create rule'}
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <SectionHead title="Active rules" subtitle={`${rules.length} configured`} />
        {rules.length === 0 ? (
          <p className="text-sm text-slate-600">No rules yet. Create one above for a Meta Instant Form.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {rules.map((rule) => {
              const editing = editingId === rule.id;
              const formName = rule.metaFormName || formById.get(rule.metaFormId)?.name || 'Unnamed form';
              const enrollEvent = rule.eventId ? eventById.get(rule.eventId) : undefined;
              const enrollLabel =
                rule.eventId && rule.slotId
                  ? `${enrollEvent?.name || 'Event'} · ${slotLabel(enrollEvent, rule.slotId)}`
                  : 'No event enrollment';
              return (
                <div key={rule.id} className="rounded-lg border border-slate-200/80 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{formName}</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">{rule.metaFormId}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {rule.active ? 'Active' : 'Inactive'} · tags:{' '}
                        {rule.extraTags.map((tag) => tagSlugToLabel(tag)).join(', ') || '—'}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">Enroll: {enrollLabel}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => (editing ? setEditingId(null) : startEdit(rule))}
                      >
                        {editing ? 'Cancel' : 'Edit'}
                      </Button>
                      <Button variant="ghost" size="sm" disabled={pending} onClick={() => backfillRule(rule)}>
                        Backfill
                      </Button>
                      <Button variant="ghost" size="sm" disabled={pending} onClick={() => removeRule(rule)}>
                        Delete
                      </Button>
                    </div>
                  </div>
                  {editing ? (
                    <div className="mt-3 flex flex-col gap-3 border-t border-slate-100 pt-3">
                      <Field label="Extra system tags">
                        <LeadTagEditor
                          manualTags={editTags}
                          suggestions={tagSuggestions}
                          onManualTagsChange={setEditTags}
                          disabled={pending}
                          bordered
                        />
                      </Field>
                      <Field label="Event enrollment (optional)">
                        <select
                          className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
                          value={editEventId}
                          onChange={(event) => {
                            setEditEventId(event.target.value);
                            setEditSlotId('');
                          }}
                          disabled={pending}
                        >
                          <option value="">No event enrollment</option>
                          {events.map((event) => (
                            <option key={event.id} value={event.id}>
                              {event.name} ({event.slug})
                            </option>
                          ))}
                        </select>
                      </Field>
                      {editEventId ? (
                        <Field label="Event slot">
                          <select
                            className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
                            value={editSlotId}
                            onChange={(event) => setEditSlotId(event.target.value)}
                            disabled={pending}
                          >
                            <option value="">Select a slot…</option>
                            {editSlots.map((slot) => (
                              <option key={slot.id} value={slot.id}>
                                {slotOptionLabel(slot)}
                              </option>
                            ))}
                          </select>
                        </Field>
                      ) : null}
                      <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={editActive}
                          onChange={(event) => setEditActive(event.target.checked)}
                          disabled={pending}
                        />
                        Active
                      </label>
                      <div>
                        <Button variant="primary" size="sm" disabled={pending} onClick={() => saveEdit(rule)}>
                          Save changes
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
