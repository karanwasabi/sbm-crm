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
import type { MetaFormTagRule, MetaLeadFormOption } from '@/utils/api';

type MetaFormTagRulesViewProps = {
  rules: MetaFormTagRule[];
  forms: MetaLeadFormOption[];
  tagSuggestions: TagSuggestion[];
};

function formLabel(form: MetaLeadFormOption): string {
  const name = form.name.trim() || 'Unnamed form';
  const status = form.status ? ` · ${form.status}` : '';
  return `${name} (${form.id})${status}`;
}

export function MetaFormTagRulesView({ rules, forms, tagSuggestions }: MetaFormTagRulesViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  const [formId, setFormId] = useState('');
  const [extraTags, setExtraTags] = useState<string[]>(['webinar-plateau']);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTags, setEditTags] = useState<string[]>([]);
  const [editActive, setEditActive] = useState(true);

  const formById = useMemo(() => {
    const map = new Map<string, MetaLeadFormOption>();
    for (const form of forms) map.set(form.id, form);
    return map;
  }, [forms]);

  const selectedForm = formById.get(formId);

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
    startTransition(async () => {
      const result = await createMetaFormTagRuleAction({
        metaFormId: formId,
        metaFormName: selectedForm?.name || undefined,
        extraTags,
        active: true,
      });
      if (result.error) {
        toast({ message: result.error, variant: 'error' });
        return;
      }
      toast({ message: 'Rule created', variant: 'success' });
      setFormId('');
      setExtraTags(['webinar-plateau']);
      refresh();
    });
  };

  const startEdit = (rule: MetaFormTagRule) => {
    setEditingId(rule.id);
    setEditTags(rule.extraTags);
    setEditActive(rule.active);
  };

  const saveEdit = (rule: MetaFormTagRule) => {
    if (editTags.length === 0) {
      toast({ message: 'Add at least one tag', variant: 'error' });
      return;
    }
    startTransition(async () => {
      const result = await patchMetaFormTagRuleAction(rule.id, {
        extraTags: editTags,
        active: editActive,
        metaFormName: rule.metaFormName || formById.get(rule.metaFormId)?.name,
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
        message: `Backfill done: ${result.result.updated} updated, ${result.result.skipped} skipped (${result.result.scanned} scanned)`,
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
          subtitle="Matching Instant Form leads get these extra system tags on ingest (and via backfill)."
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
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={pending}
                        onClick={() => (editing ? setEditingId(null) : startEdit(rule))}
                      >
                        {editing ? 'Cancel' : 'Edit'}
                      </Button>
                      <Button variant="secondary" size="sm" disabled={pending} onClick={() => backfillRule(rule)}>
                        Backfill
                      </Button>
                      <Button variant="secondary" size="sm" disabled={pending} onClick={() => removeRule(rule)}>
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
