'use client';

import { ChevronDown, ChevronUp, Copy, FileText, Pencil, Plus, Star, Trash2, Video } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import {
  assignAdminResourceCohortsAction,
  createAdminResourceAction,
  createResourceUploadUrlAction,
  deleteAdminResourceAction,
  getCohortResourceCategoriesAction,
  getCohortResourcesAction,
  patchAdminResourceAction,
  putCohortResourceCategoriesAction,
  putCohortResourcesAction,
} from '@/app/(crm)/resources/actions';
import { CohortSelectOptGroups, defaultCohortSelectValue } from '@/components/crm/cohort-select-opt-groups';
import { TabBar } from '@/components/crm/tab-bar';
import { PerformanceSortableHeader } from '@/components/crm/performance-sortable-header';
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
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { FilterChip } from '@/components/ui/filter-chip';
import { Pill } from '@/components/ui/pill';
import { SectionHead } from '@/components/ui/section-head';
import { TextInput } from '@/components/ui/text-input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { formatRelativeTime } from '@/lib/datetime-display';
import { formatDateTimeIST } from '@/lib/ist-datetime';
import type { PerformanceSortDirection } from '@/hooks/use-performance-table-state';
import { cn } from '@/lib/cn';
import type {
  AdminResource,
  CohortResourceCategory,
  CohortResourceCategoryInput,
  CreateAdminResourceInput,
  ResourceCategory,
  ResourceCitation,
  ResourceKind,
} from '@/utils/api';

const TABS = ['Library', 'Cohort assignments'] as const;
type TabId = (typeof TABS)[number];

const RESOURCE_CATEGORIES: { id: ResourceCategory; label: string }[] = [
  { id: 'plans', label: 'Plans' },
  { id: 'webinars', label: 'Webinars' },
  { id: 'worksheets', label: 'Worksheets' },
  { id: 'exercise', label: 'Exercise Videos' },
  { id: 'guides', label: 'Guides' },
  { id: 'recipes', label: 'Recipes' },
  { id: 'faqs', label: 'FAQs' },
];

const CATEGORY_LABELS = Object.fromEntries(RESOURCE_CATEGORIES.map((c) => [c.id, c.label])) as Record<
  ResourceCategory,
  string
>;

export type ProgramCohortOption = {
  id: string;
  name: string;
  cohorts: { id: string; name: string; startsOn: string; status: string; isLive: boolean }[];
};

type ResourceManagerViewProps = {
  resources: AdminResource[];
  programCohorts: ProgramCohortOption[];
};

type CohortAssignment = {
  resourceId: string;
  isFeatured: boolean;
};

type ResourceFormState = {
  category: ResourceCategory;
  kind: ResourceKind;
  title: string;
  tag: string;
  slug: string;
  summary: string;
  thumbnailUrl: string;
  thumbnailCustom: boolean;
  thumbnailFile: File | null;
  speaker: string;
  duration: string;
  youtubeUrl: string;
  published: boolean;
  pdfFile: File | null;
  citations: ResourceCitation[];
  relatedResourceIds: string[];
};

function suggestSlugFromTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}

// Keep a trailing hyphen while typing. Stripping it on each keystroke makes "-" vanish
// before the next character, so "hello-world" can never be entered.
function sanitizeSlugInput(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+/, '')
    .slice(0, 70);
}

function emptyCitation(): ResourceCitation {
  return { text: '', url: '' };
}

function normalizeCitationRows(citations: ResourceCitation[]): ResourceCitation[] {
  return citations
    .map((c) => ({
      text: c.text.trim(),
      url: c.url?.trim() || null,
    }))
    .filter((c) => c.text.length > 0);
}

function youtubeThumbnailFromInput(raw: string): string {
  const id = extractYouTubeVideoId(raw);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '';
}

function extractYouTubeVideoId(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (/^[A-Za-z0-9_-]{6,32}$/.test(s) && !s.includes('/') && !s.includes('.')) {
    return s;
  }
  const markers = ['v=', 'youtu.be/', '/embed/', '/shorts/'];
  for (const marker of markers) {
    const i = s.indexOf(marker);
    if (i < 0) continue;
    let rest = s.slice(i + marker.length);
    rest = rest.split('&')[0]?.split('?')[0]?.split('#')[0]?.split('/')[0] ?? '';
    if (/^[A-Za-z0-9_-]{6,32}$/.test(rest)) return rest;
  }
  return '';
}

function defaultFormState(category: ResourceCategory = 'plans'): ResourceFormState {
  return {
    category,
    kind: 'pdf',
    title: '',
    tag: '',
    slug: '',
    summary: '',
    thumbnailUrl: '',
    thumbnailCustom: false,
    thumbnailFile: null,
    speaker: '',
    duration: '',
    youtubeUrl: '',
    published: true,
    pdfFile: null,
    citations: [],
    relatedResourceIds: [],
  };
}

function formStateFromResource(resource: AdminResource): ResourceFormState {
  const youtubeUrl = resource.youtubeVideoId ?? '';
  const autoThumb = resource.kind === 'youtube' ? youtubeThumbnailFromInput(youtubeUrl) : '';
  const existingThumb = resource.thumbnailUrl ?? '';
  const isYoutubeAuto = Boolean(autoThumb) && (existingThumb === autoThumb || existingThumb.includes('ytimg.com/vi/'));
  return {
    category: resource.category,
    kind: resource.kind === 'youtube' ? 'youtube' : 'pdf',
    title: resource.title,
    tag: resource.tag,
    slug: resource.slug,
    summary: resource.summary,
    thumbnailUrl: existingThumb,
    thumbnailCustom: Boolean(existingThumb) && !isYoutubeAuto,
    thumbnailFile: null,
    speaker: resource.speaker ?? '',
    duration: resource.duration ?? '',
    youtubeUrl,
    published: resource.published,
    pdfFile: null,
    citations: resource.citations.length > 0 ? resource.citations.map((c) => ({ text: c.text, url: c.url ?? '' })) : [],
    relatedResourceIds: resource.relatedResources.map((r) => r.id),
  };
}

async function putSignedUpload(file: File, uploadUrl: string, token: string, contentType: string) {
  // Supabase signed uploads authenticate via ?token= on the URL (not Bearer).
  let target = uploadUrl;
  if (token && !target.includes('token=')) {
    const sep = target.includes('?') ? '&' : '?';
    target = `${target}${sep}token=${encodeURIComponent(token)}`;
  }
  const response = await fetch(target, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: file,
  });
  if (!response.ok) {
    throw new Error('Upload failed.');
  }
}

async function uploadResourcePdf(file: File): Promise<string> {
  const { path, uploadUrl, token } = await createResourceUploadUrlAction(file.name, 'pdf');
  await putSignedUpload(file, uploadUrl, token, 'application/pdf');
  return path;
}

async function uploadResourceThumbnail(file: File): Promise<string> {
  const { uploadUrl, token, publicUrl } = await createResourceUploadUrlAction(file.name, 'thumbnail');
  await putSignedUpload(file, uploadUrl, token, file.type || 'image/jpeg');
  if (!publicUrl) {
    throw new Error('Thumbnail upload did not return a public URL.');
  }
  return publicUrl;
}

function groupAssignmentsByCategory(resources: AdminResource[]): Record<ResourceCategory, CohortAssignment[]> {
  const grouped = Object.fromEntries(RESOURCE_CATEGORIES.map((c) => [c.id, [] as CohortAssignment[]])) as Record<
    ResourceCategory,
    CohortAssignment[]
  >;

  const sorted = [...resources].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  for (const resource of sorted) {
    if (!grouped[resource.category]) continue;
    grouped[resource.category].push({
      resourceId: resource.id,
      isFeatured: resource.isFeatured ?? false,
    });
  }
  return grouped;
}

function flattenAssignments(
  byCategory: Record<ResourceCategory, CohortAssignment[]>
): { resource_id: string; sort_order: number; is_featured: boolean }[] {
  const result: { resource_id: string; sort_order: number; is_featured: boolean }[] = [];
  let order = 0;
  for (const { id } of RESOURCE_CATEGORIES) {
    for (const item of byCategory[id] ?? []) {
      result.push({
        resource_id: item.resourceId,
        sort_order: order++,
        is_featured: item.isFeatured,
      });
    }
  }
  return result;
}

function kindLabel(kind: string) {
  return kind === 'youtube' ? 'YouTube' : 'PDF';
}

type ResourceLibrarySortKey = 'title' | 'category' | 'kind' | 'tag' | 'status' | 'createdAt' | 'updatedAt';

const RESOURCE_LIBRARY_DEFAULT_DIRECTION: Record<ResourceLibrarySortKey, PerformanceSortDirection> = {
  title: 'asc',
  category: 'asc',
  kind: 'asc',
  tag: 'asc',
  status: 'asc',
  createdAt: 'desc',
  updatedAt: 'desc',
};

function statusSortLabel(published: boolean) {
  return published ? 'Published' : 'Draft';
}

function getResourceSortValue(resource: AdminResource, key: ResourceLibrarySortKey): string | number {
  switch (key) {
    case 'title':
      return resource.title;
    case 'category':
      return CATEGORY_LABELS[resource.category] ?? resource.category;
    case 'kind':
      return kindLabel(resource.kind);
    case 'tag':
      return resource.tag;
    case 'status':
      return statusSortLabel(resource.published);
    case 'createdAt': {
      const ms = Date.parse(resource.createdAt);
      return Number.isNaN(ms) ? -1 : ms;
    }
    case 'updatedAt': {
      const ms = Date.parse(resource.updatedAt);
      return Number.isNaN(ms) ? -1 : ms;
    }
  }
}

function compareResourceSortValues(
  left: string | number,
  right: string | number,
  direction: PerformanceSortDirection
): number {
  const leftMissing = left === -1;
  const rightMissing = right === -1;
  if (leftMissing && rightMissing) return 0;
  if (leftMissing) return 1;
  if (rightMissing) return -1;
  if (typeof left === 'number' && typeof right === 'number') {
    return direction === 'asc' ? left - right : right - left;
  }
  const comparison = String(left).localeCompare(String(right), undefined, { sensitivity: 'base' });
  return direction === 'asc' ? comparison : -comparison;
}

function ResourceTableTimestamp({ iso }: { iso: string }) {
  if (!iso) return <>—</>;
  return (
    <span className="text-slate-600 tabular-nums" title={formatDateTimeIST(iso)}>
      {formatRelativeTime(iso)}
    </span>
  );
}

function liveCohortLabel(resource: AdminResource) {
  const names = resource.liveCohorts.map((cohort) => cohort.name.trim()).filter(Boolean);
  return names.length > 0 ? names.join(', ') : 'No live cohorts';
}

type PickerSortKey = 'updatedAt' | 'title' | 'createdAt';

const PICKER_SORT_OPTIONS: { id: PickerSortKey; label: string }[] = [
  { id: 'updatedAt', label: 'Last updated' },
  { id: 'title', label: 'Title' },
  { id: 'createdAt', label: 'Added' },
];

function PickerResourceList({
  resources,
  category,
  assignmentsByCategory,
  query,
  sortKey,
  onPick,
}: {
  resources: AdminResource[];
  category: ResourceCategory;
  assignmentsByCategory: Record<ResourceCategory, CohortAssignment[]>;
  query: string;
  sortKey: PickerSortKey;
  onPick: (resourceId: string) => void;
}) {
  const assignedIds = new Set(
    RESOURCE_CATEGORIES.flatMap((item) =>
      (assignmentsByCategory[item.id] ?? []).map((assignment) => assignment.resourceId)
    )
  );
  const needle = query.trim().toLowerCase();
  const visible = resources
    .filter((resource) => resource.category === category && resource.published && !assignedIds.has(resource.id))
    .filter((resource) => {
      if (!needle) return true;
      return resource.title.toLowerCase().includes(needle) || resource.tag.toLowerCase().includes(needle);
    })
    .slice()
    .sort((left, right) => {
      if (sortKey === 'title') {
        return left.title.localeCompare(right.title, undefined, { sensitivity: 'base' });
      }
      const leftValue = sortKey === 'createdAt' ? left.createdAt : left.updatedAt;
      const rightValue = sortKey === 'createdAt' ? right.createdAt : right.updatedAt;
      return compareResourceSortValues(
        Number.isNaN(Date.parse(leftValue)) ? -1 : Date.parse(leftValue),
        Number.isNaN(Date.parse(rightValue)) ? -1 : Date.parse(rightValue),
        'desc'
      );
    });

  if (visible.length === 0) {
    return (
      <p className="px-2 py-6 text-center text-sm text-slate-500">
        {needle ? 'No published resources match that search.' : 'No published resources left to add in this category.'}
      </p>
    );
  }

  return (
    <>
      {visible.map((resource) => (
        <button
          key={resource.id}
          type="button"
          onClick={() => onPick(resource.id)}
          className="flex w-full items-start gap-2 rounded-lg px-2 py-2.5 text-left text-sm hover:bg-slate-50"
        >
          {resource.kind === 'youtube' ? (
            <Video className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          ) : (
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-slate-800">{resource.title}</span>
            <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-slate-500">
              {resource.tag ? <span>{resource.tag}</span> : null}
              <span>{kindLabel(resource.kind)}</span>
              <span>
                Updated <ResourceTableTimestamp iso={resource.updatedAt} />
              </span>
            </span>
          </span>
        </button>
      ))}
    </>
  );
}

type ResourceFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  resource: AdminResource | null;
  allResources: AdminResource[];
  defaultCategory?: ResourceCategory;
  onSaved: () => void;
};

function ResourceFormDialog({
  open,
  onOpenChange,
  mode,
  resource,
  allResources,
  defaultCategory,
  onSaved,
}: ResourceFormDialogProps) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<ResourceFormState>(() => defaultFormState(defaultCategory));
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && resource) {
      setForm(formStateFromResource(resource));
      setSlugTouched(true);
    } else {
      setForm(defaultFormState(defaultCategory));
      setSlugTouched(false);
    }
  }, [open, mode, resource, defaultCategory]);

  const linkableResources = useMemo(
    () =>
      allResources
        .filter((item) => item.id !== resource?.id)
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })),
    [allResources, resource?.id]
  );

  const thumbnailPreview = useMemo(() => {
    if (form.thumbnailFile) {
      return URL.createObjectURL(form.thumbnailFile);
    }
    if (form.thumbnailUrl.trim()) {
      return form.thumbnailUrl.trim();
    }
    if (form.kind === 'youtube') {
      return youtubeThumbnailFromInput(form.youtubeUrl);
    }
    return '';
  }, [form.thumbnailFile, form.thumbnailUrl, form.kind, form.youtubeUrl]);

  useEffect(() => {
    if (!form.thumbnailFile || !thumbnailPreview.startsWith('blob:')) return;
    return () => {
      URL.revokeObjectURL(thumbnailPreview);
    };
  }, [form.thumbnailFile, thumbnailPreview]);

  const applyYouTubeUrl = (value: string) => {
    setForm((prev) => {
      const next = { ...prev, youtubeUrl: value };
      if (!prev.thumbnailCustom && !prev.thumbnailFile) {
        next.thumbnailUrl = youtubeThumbnailFromInput(value);
      }
      return next;
    });
  };

  const handleSubmit = () => {
    const title = form.title.trim();
    const tag = form.tag.trim();
    if (!title || !tag) {
      toast({ message: 'Title and tag are required.', variant: 'error' });
      return;
    }
    if (form.kind === 'youtube' && !extractYouTubeVideoId(form.youtubeUrl)) {
      toast({
        message: 'Paste a YouTube watch, youtu.be, shorts, or embed link.',
        variant: 'error',
      });
      return;
    }
    if (mode === 'create' && form.kind === 'pdf' && !form.pdfFile) {
      toast({ message: 'PDF file is required.', variant: 'error' });
      return;
    }

    startTransition(async () => {
      try {
        let pdfStoragePath: string | undefined;
        if (form.kind === 'pdf' && form.pdfFile) {
          pdfStoragePath = await uploadResourcePdf(form.pdfFile);
        }

        let thumbnailUrl = form.thumbnailUrl.trim();
        if (form.thumbnailFile) {
          thumbnailUrl = await uploadResourceThumbnail(form.thumbnailFile);
        } else if (form.kind === 'youtube' && !form.thumbnailCustom) {
          thumbnailUrl = youtubeThumbnailFromInput(form.youtubeUrl) || thumbnailUrl;
        }

        const slug = suggestSlugFromTitle(form.slug) || suggestSlugFromTitle(title);
        const payload: CreateAdminResourceInput = {
          category: form.category,
          kind: form.kind,
          title,
          tag,
          // An untouched slug is a suggestion. Leave it unset so a taken name gets a suffix
          // instead of a hard "slug already in use" rejection.
          slug: mode === 'create' && !slugTouched ? null : slug || null,
          summary: form.summary.trim() || null,
          // Empty string clears an existing thumbnail on update; null/omit leaves it alone on backend create.
          thumbnail_url: thumbnailUrl || (mode === 'edit' ? '' : null),
          speaker: form.speaker.trim() || null,
          duration: form.duration.trim() || null,
          citations: normalizeCitationRows(form.citations),
          related_resource_ids: form.relatedResourceIds,
          published: form.published,
        };

        if (form.kind === 'youtube') {
          payload.youtube_url = form.youtubeUrl.trim();
        } else if (pdfStoragePath) {
          payload.pdf_storage_path = pdfStoragePath;
        }

        if (mode === 'create') {
          const saved = await createAdminResourceAction(payload);
          if (saved.error) {
            toast({ message: saved.error, variant: 'error' });
            return;
          }
          toast({ message: 'Resource created.', variant: 'success' });
        } else if (resource) {
          const saved = await patchAdminResourceAction(resource.id, payload);
          if (saved.error) {
            toast({ message: saved.error, variant: 'error' });
            return;
          }
          toast({ message: 'Resource updated.', variant: 'success' });
        }

        onOpenChange(false);
        onSaved();
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to save resource.',
          variant: 'error',
        });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? 'Create resource' : 'Edit resource'}</DialogTitle>
          <DialogDescription>
            {mode === 'create'
              ? 'Add a PDF or YouTube item to the global library.'
              : 'Update library metadata. Upload a new PDF below to replace the file.'}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Kind">
              <select
                value={form.kind}
                disabled={mode === 'edit'}
                onChange={(e) => {
                  const kind = e.target.value as ResourceKind;
                  setForm((prev) => {
                    const next = { ...prev, kind };
                    if (kind === 'youtube' && !prev.thumbnailCustom && !prev.thumbnailFile) {
                      next.thumbnailUrl = youtubeThumbnailFromInput(prev.youtubeUrl);
                    }
                    return next;
                  });
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand/20"
              >
                <option value="pdf">PDF</option>
                <option value="youtube">YouTube</option>
              </select>
            </Field>
            <Field label="Category">
              <select
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value as ResourceCategory }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand/20"
              >
                {RESOURCE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Title">
            <TextInput
              value={form.title}
              onChange={(value) =>
                setForm((prev) => ({
                  ...prev,
                  title: value,
                  slug: slugTouched ? prev.slug : suggestSlugFromTitle(value),
                }))
              }
            />
          </Field>
          <Field label="Tag">
            <TextInput value={form.tag} onChange={(value) => setForm((prev) => ({ ...prev, tag: value }))} />
          </Field>
          <Field label="Slug (share URL)">
            <TextInput
              value={form.slug}
              onChange={(value) => {
                setSlugTouched(true);
                setForm((prev) => ({ ...prev, slug: sanitizeSlugInput(value) }));
              }}
              placeholder="aug-protein-worksheet"
            />
            <p className="mt-1 text-xs text-slate-500">
              WhatsApp link: https://resources.slowburnmethod.in/{form.slug.trim() || '…'}
            </p>
          </Field>
          <Field label="Summary">
            <Textarea
              value={form.summary}
              onChange={(e) => setForm((prev) => ({ ...prev, summary: e.target.value }))}
              rows={3}
            />
          </Field>
          <Field label="Linked resources (optional)">
            <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              {linkableResources.length === 0 ? (
                <p className="text-xs text-slate-500">No other resources to link yet.</p>
              ) : (
                linkableResources.map((item) => {
                  const checked = form.relatedResourceIds.includes(item.id);
                  return (
                    <Checkbox
                      key={item.id}
                      checked={checked}
                      onChange={(nextChecked) =>
                        setForm((prev) => ({
                          ...prev,
                          relatedResourceIds: nextChecked
                            ? [...prev.relatedResourceIds, item.id]
                            : prev.relatedResourceIds.filter((id) => id !== item.id),
                        }))
                      }
                      label={`${item.title} (${CATEGORY_LABELS[item.category] ?? item.category})`}
                    />
                  );
                })
              )}
            </div>
          </Field>

          <Field label="Citations / sources (optional)">
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Shown in the member app under Sources. Add a link when available (DOI, PubMed, official page).
              </p>
              {form.citations.map((citation, index) => (
                <div key={index} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                  <Textarea
                    value={citation.text}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        citations: prev.citations.map((row, i) =>
                          i === index ? { ...row, text: e.target.value } : row
                        ),
                      }))
                    }
                    rows={3}
                    placeholder="Full bibliographic citation"
                  />
                  <TextInput
                    value={citation.url ?? ''}
                    onChange={(value) =>
                      setForm((prev) => ({
                        ...prev,
                        citations: prev.citations.map((row, i) => (i === index ? { ...row, url: value } : row)),
                      }))
                    }
                    placeholder="https://doi.org/… (optional)"
                  />
                  <button
                    type="button"
                    className="text-xs font-medium text-rose-600 underline-offset-2 hover:underline"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        citations: prev.citations.filter((_, i) => i !== index),
                      }))
                    }
                  >
                    Remove citation
                  </button>
                </div>
              ))}
              <Button
                type="button"
                variant="light"
                size="sm"
                onClick={() => setForm((prev) => ({ ...prev, citations: [...prev.citations, emptyCitation()] }))}
              >
                <Plus size={14} />
                Add citation
              </Button>
            </div>
          </Field>

          {form.kind === 'youtube' ? (
            <Field label="YouTube URL or video ID">
              <TextInput
                value={form.youtubeUrl}
                onChange={applyYouTubeUrl}
                placeholder="https://youtube.com/watch?v=…"
              />
            </Field>
          ) : (
            <Field label={mode === 'edit' ? 'Replace PDF (optional)' : 'PDF file'}>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setForm((prev) => ({ ...prev, pdfFile: e.target.files?.[0] ?? null }))}
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand"
              />
            </Field>
          )}

          <Field
            label={
              form.kind === 'youtube' ? 'Thumbnail (auto from YouTube; upload to override)' : 'Thumbnail (optional)'
            }
          >
            <div className="space-y-3">
              {thumbnailPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumbnailPreview}
                  alt="Resource thumbnail preview"
                  className="aspect-square w-28 rounded-xl border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex aspect-square w-28 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-400">
                  No thumbnail yet
                </div>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp,.jpg,.jpeg,.png,.gif,.webp"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setForm((prev) => ({
                    ...prev,
                    thumbnailFile: file,
                    thumbnailCustom: Boolean(file) || prev.thumbnailCustom,
                  }));
                }}
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand"
              />
              {(form.thumbnailFile || form.thumbnailCustom || form.thumbnailUrl) && (
                <button
                  type="button"
                  className="text-xs font-medium text-slate-500 underline-offset-2 hover:underline"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      thumbnailFile: null,
                      thumbnailCustom: false,
                      thumbnailUrl: prev.kind === 'youtube' ? youtubeThumbnailFromInput(prev.youtubeUrl) : '',
                    }))
                  }
                >
                  {form.kind === 'youtube' ? 'Reset to YouTube thumbnail' : 'Remove thumbnail'}
                </button>
              )}
            </div>
          </Field>

          <Checkbox
            checked={form.published}
            onChange={(checked) => setForm((prev) => ({ ...prev, published: checked }))}
            label="Published"
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="light" size="sm" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="button" variant="primary" size="sm" loading={pending} onClick={handleSubmit}>
            {mode === 'create' ? 'Create' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AssignToCohortsDialog({
  resource,
  programCohorts,
  onOpenChange,
  onAssigned,
}: {
  resource: AdminResource | null;
  programCohorts: ProgramCohortOption[];
  onOpenChange: (open: boolean) => void;
  onAssigned: () => void;
}) {
  const { toast } = useToast();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  const cohortChoices = useMemo(
    () =>
      programCohorts.flatMap((program) =>
        program.cohorts.map((cohort) => ({
          ...cohort,
          programName: program.name,
        }))
      ),
    [programCohorts]
  );
  const liveIds = useMemo(
    () => cohortChoices.filter((cohort) => cohort.isLive).map((cohort) => cohort.id),
    [cohortChoices]
  );

  const toggleCohort = (cohortId: string, checked: boolean) => {
    setSelectedIds((current) => {
      if (checked) return current.includes(cohortId) ? current : [...current, cohortId];
      return current.filter((id) => id !== cohortId);
    });
  };

  const handleAssign = () => {
    if (!resource) return;
    if (selectedIds.length === 0) {
      toast({ message: 'Choose at least one cohort.', variant: 'error' });
      return;
    }
    startTransition(async () => {
      const saved = await assignAdminResourceCohortsAction(resource.id, selectedIds);
      if (saved.error) {
        toast({ message: saved.error, variant: 'error' });
        return;
      }
      const cohortCount = saved.result?.cohortCount ?? selectedIds.length;
      toast({
        message: cohortCount === 1 ? 'Resource added to 1 cohort.' : `Resource added to ${cohortCount} cohorts.`,
        variant: 'success',
      });
      onOpenChange(false);
      onAssigned();
    });
  };

  return (
    <Dialog open={Boolean(resource)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add to cohorts</DialogTitle>
          <DialogDescription>
            Place &ldquo;{resource?.title}&rdquo; at the top of its category on the selected cohorts. Resources already
            there stay assigned and move down.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-500">
            {selectedIds.length} cohort{selectedIds.length === 1 ? '' : 's'} selected
          </p>
          <Button
            type="button"
            variant="light"
            size="sm"
            disabled={liveIds.length === 0 || pending}
            onClick={() => setSelectedIds(liveIds)}
          >
            Select all live
          </Button>
        </div>
        <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-100">
          {cohortChoices.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">No cohorts available.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {cohortChoices.map((cohort) => (
                <li key={cohort.id} className="px-3 py-2.5">
                  <Checkbox
                    checked={selectedIds.includes(cohort.id)}
                    onChange={(checked) => toggleCohort(cohort.id, checked)}
                    disabled={pending}
                    label={
                      <span className="flex flex-wrap items-center gap-2">
                        <span>
                          {cohort.programName} · {cohort.name}
                        </span>
                        {cohort.isLive ? <Pill tone="success">Live</Pill> : null}
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="light" size="sm" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={pending}
            disabled={selectedIds.length === 0}
            onClick={handleAssign}
          >
            Add to selected cohorts
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ResourceManagerView({ resources, programCohorts }: ResourceManagerViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabId>('Library');
  const [categoryFilter, setCategoryFilter] = useState<ResourceCategory | 'all'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editResource, setEditResource] = useState<AdminResource | null>(null);
  const [deleteResource, setDeleteResource] = useState<AdminResource | null>(null);
  const [assignResource, setAssignResource] = useState<AdminResource | null>(null);
  const [deletePending, startDeleteTransition] = useTransition();
  const [sortKey, setSortKey] = useState<ResourceLibrarySortKey>('updatedAt');
  const [sortDirection, setSortDirection] = useState<PerformanceSortDirection>('desc');

  const filteredResources = useMemo(() => {
    if (categoryFilter === 'all') return resources;
    return resources.filter((r) => r.category === categoryFilter);
  }, [resources, categoryFilter]);

  const toggleSort = useCallback(
    (key: ResourceLibrarySortKey) => {
      if (sortKey === key) {
        setSortDirection((direction) => (direction === 'asc' ? 'desc' : 'asc'));
        return;
      }
      setSortKey(key);
      setSortDirection(RESOURCE_LIBRARY_DEFAULT_DIRECTION[key]);
    },
    [sortKey]
  );

  const sortedResources = useMemo(() => {
    const sorted = [...filteredResources];
    sorted.sort((a, b) =>
      compareResourceSortValues(getResourceSortValue(a, sortKey), getResourceSortValue(b, sortKey), sortDirection)
    );
    return sorted;
  }, [filteredResources, sortKey, sortDirection]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: resources.length };
    for (const { id } of RESOURCE_CATEGORIES) {
      counts[id] = resources.filter((r) => r.category === id).length;
    }
    return counts;
  }, [resources]);

  const refresh = useCallback(() => router.refresh(), [router]);

  const copyDeepLink = useCallback(
    async (resource: AdminResource) => {
      const link = resource.deepLink || (resource.slug ? `https://resources.slowburnmethod.in/${resource.slug}` : '');
      if (!link) {
        toast({ message: 'No share link available for this resource.', variant: 'error' });
        return;
      }
      try {
        await navigator.clipboard.writeText(link);
        toast({ message: 'Share link copied.', variant: 'success' });
      } catch {
        toast({ message: 'Could not copy link.', variant: 'error' });
      }
    },
    [toast]
  );

  const handleDelete = () => {
    if (!deleteResource) return;
    startDeleteTransition(async () => {
      try {
        await deleteAdminResourceAction(deleteResource.id);
        toast({ message: 'Resource deleted.', variant: 'success' });
        setDeleteResource(null);
        refresh();
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to delete resource.',
          variant: 'error',
        });
      }
    });
  };

  return (
    <>
      <TabBar tabs={[...TABS]} active={activeTab} onChange={(tab) => setActiveTab(tab as TabId)} />

      {activeTab === 'Library' ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <FilterChip
                active={categoryFilter === 'all'}
                count={categoryCounts.all}
                onClick={() => setCategoryFilter('all')}
              >
                All
              </FilterChip>
              {RESOURCE_CATEGORIES.map((cat) => (
                <FilterChip
                  key={cat.id}
                  active={categoryFilter === cat.id}
                  count={categoryCounts[cat.id]}
                  onClick={() => setCategoryFilter(cat.id)}
                >
                  {cat.label}
                </FilterChip>
              ))}
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              New resource
            </Button>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <SectionHead
                title="Library"
                subtitle={`${filteredResources.length} resource${filteredResources.length === 1 ? '' : 's'}`}
                className="mb-0"
              />
            </div>
            <ResponsiveList
              mobile={
                sortedResources.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-slate-500">No resources in this category yet.</p>
                ) : (
                  <div className="flex flex-col gap-2 px-3 pb-3">
                    {sortedResources.map((resource) => (
                      <div key={resource.id} className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                        <div className="flex items-start gap-2">
                          {resource.kind === 'youtube' ? (
                            <Video className="mt-0.5 h-4 w-4 shrink-0 text-red-500" aria-hidden />
                          ) : (
                            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-semibold text-slate-800">{resource.title}</p>
                              <Pill tone={resource.published ? 'success' : 'neutral'}>
                                {resource.published ? 'Published' : 'Draft'}
                              </Pill>
                            </div>
                            <p className="mt-1 text-[12px] text-slate-500">
                              {CATEGORY_LABELS[resource.category] ?? resource.category} · {kindLabel(resource.kind)}
                              {resource.tag ? ` · ${resource.tag}` : ''}
                            </p>
                            <p className="mt-1 text-[12px] text-slate-600">{liveCohortLabel(resource)}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="min-h-11"
                            aria-label="Copy share link"
                            onClick={() => void copyDeepLink(resource)}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          {resource.published ? (
                            <Button
                              type="button"
                              variant="light"
                              size="sm"
                              className="min-h-11"
                              onClick={() => setAssignResource(resource)}
                            >
                              Add to cohorts
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="min-h-11"
                            aria-label="Edit resource"
                            onClick={() => setEditResource(resource)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="min-h-11"
                            aria-label="Delete resource"
                            onClick={() => setDeleteResource(resource)}
                          >
                            <Trash2 className="h-4 w-4 text-danger" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              }
              desktop={
                <DataTable>
                  <DataTableHead>
                    <DataTableHeaderCell>
                      <PerformanceSortableHeader
                        label="Title"
                        sortKey="title"
                        activeSortKey={sortKey}
                        sortDirection={sortDirection}
                        onSort={toggleSort}
                      />
                    </DataTableHeaderCell>
                    <DataTableHeaderCell>
                      <PerformanceSortableHeader
                        label="Category"
                        sortKey="category"
                        activeSortKey={sortKey}
                        sortDirection={sortDirection}
                        onSort={toggleSort}
                      />
                    </DataTableHeaderCell>
                    <DataTableHeaderCell>
                      <PerformanceSortableHeader
                        label="Kind"
                        sortKey="kind"
                        activeSortKey={sortKey}
                        sortDirection={sortDirection}
                        onSort={toggleSort}
                      />
                    </DataTableHeaderCell>
                    <DataTableHeaderCell>
                      <PerformanceSortableHeader
                        label="Tag"
                        sortKey="tag"
                        activeSortKey={sortKey}
                        sortDirection={sortDirection}
                        onSort={toggleSort}
                      />
                    </DataTableHeaderCell>
                    <DataTableHeaderCell>
                      <PerformanceSortableHeader
                        label="Status"
                        sortKey="status"
                        activeSortKey={sortKey}
                        sortDirection={sortDirection}
                        onSort={toggleSort}
                      />
                    </DataTableHeaderCell>
                    <DataTableHeaderCell>Live cohorts</DataTableHeaderCell>
                    <DataTableHeaderCell>
                      <PerformanceSortableHeader
                        label="Added"
                        sortKey="createdAt"
                        activeSortKey={sortKey}
                        sortDirection={sortDirection}
                        onSort={toggleSort}
                      />
                    </DataTableHeaderCell>
                    <DataTableHeaderCell>
                      <PerformanceSortableHeader
                        label="Updated"
                        sortKey="updatedAt"
                        activeSortKey={sortKey}
                        sortDirection={sortDirection}
                        onSort={toggleSort}
                      />
                    </DataTableHeaderCell>
                    <DataTableHeaderCell className="text-right"> </DataTableHeaderCell>
                  </DataTableHead>
                  <DataTableBody>
                    {sortedResources.length === 0 ? (
                      <DataTableRow>
                        <DataTableCell colSpan={9} className="py-8 text-center text-sm text-slate-500">
                          No resources in this category yet.
                        </DataTableCell>
                      </DataTableRow>
                    ) : (
                      sortedResources.map((resource) => (
                        <DataTableRow key={resource.id}>
                          <DataTableCell>
                            <div className="flex items-center gap-2">
                              {resource.kind === 'youtube' ? (
                                <Video className="h-4 w-4 shrink-0 text-red-500" aria-hidden />
                              ) : (
                                <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden />
                              )}
                              <span className="font-semibold text-slate-800">{resource.title}</span>
                            </div>
                          </DataTableCell>
                          <DataTableCell>{CATEGORY_LABELS[resource.category] ?? resource.category}</DataTableCell>
                          <DataTableCell>{kindLabel(resource.kind)}</DataTableCell>
                          <DataTableCell>{resource.tag}</DataTableCell>
                          <DataTableCell>
                            <Pill tone={resource.published ? 'success' : 'neutral'}>
                              {resource.published ? 'Published' : 'Draft'}
                            </Pill>
                          </DataTableCell>
                          <DataTableCell>
                            <span className={resource.liveCohorts.length === 0 ? 'text-slate-400' : 'text-slate-700'}>
                              {liveCohortLabel(resource)}
                            </span>
                          </DataTableCell>
                          <DataTableCell>
                            <ResourceTableTimestamp iso={resource.createdAt} />
                          </DataTableCell>
                          <DataTableCell>
                            <ResourceTableTimestamp iso={resource.updatedAt} />
                          </DataTableCell>
                          <DataTableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              {resource.published ? (
                                <Button
                                  type="button"
                                  variant="light"
                                  size="sm"
                                  onClick={() => setAssignResource(resource)}
                                >
                                  Add to cohorts
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label="Copy share link"
                                onClick={() => void copyDeepLink(resource)}
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label="Edit resource"
                                onClick={() => setEditResource(resource)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label="Delete resource"
                                onClick={() => setDeleteResource(resource)}
                              >
                                <Trash2 className="h-4 w-4 text-danger" />
                              </Button>
                            </div>
                          </DataTableCell>
                        </DataTableRow>
                      ))
                    )}
                  </DataTableBody>
                </DataTable>
              }
            />
          </Card>
        </div>
      ) : (
        <CohortAssignmentsPanel resources={resources} programCohorts={programCohorts} />
      )}

      <AssignToCohortsDialog
        key={assignResource?.id ?? 'closed'}
        resource={assignResource}
        programCohorts={programCohorts}
        onOpenChange={(open) => {
          if (!open) setAssignResource(null);
        }}
        onAssigned={refresh}
      />

      {createOpen ? (
        <ResourceFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          mode="create"
          resource={null}
          allResources={resources}
          defaultCategory={categoryFilter === 'all' ? 'plans' : categoryFilter}
          onSaved={refresh}
        />
      ) : null}

      {editResource ? (
        <ResourceFormDialog
          open={Boolean(editResource)}
          onOpenChange={(open) => {
            if (!open) setEditResource(null);
          }}
          mode="edit"
          resource={editResource}
          allResources={resources}
          onSaved={refresh}
        />
      ) : null}

      <Dialog open={Boolean(deleteResource)} onOpenChange={(open) => !open && setDeleteResource(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete resource</DialogTitle>
            <DialogDescription>
              Remove &ldquo;{deleteResource?.title}&rdquo; from the library? Cohort assignments referencing it will also
              be removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="light"
              size="sm"
              onClick={() => setDeleteResource(null)}
              disabled={deletePending}
            >
              Cancel
            </Button>
            <Button type="button" variant="danger" size="sm" loading={deletePending} onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

type CohortAssignmentsPanelProps = {
  resources: AdminResource[];
  programCohorts: ProgramCohortOption[];
};

function CohortAssignmentsPanel({ resources, programCohorts }: CohortAssignmentsPanelProps) {
  const { toast } = useToast();
  const [selectedProgramId, setSelectedProgramId] = useState(programCohorts[0]?.id ?? '');
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [categories, setCategories] = useState<CohortResourceCategory[]>([]);
  const [assignmentsByCategory, setAssignmentsByCategory] = useState<Record<ResourceCategory, CohortAssignment[]>>(() =>
    groupAssignmentsByCategory([])
  );
  const [loading, setLoading] = useState(false);
  const [savePending, startSaveTransition] = useTransition();
  const [copyPending, startCopyTransition] = useTransition();
  const [addCategory, setAddCategory] = useState<ResourceCategory | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerSort, setPickerSort] = useState<PickerSortKey>('updatedAt');
  const [copyOpen, setCopyOpen] = useState(false);
  const [copySourceProgramId, setCopySourceProgramId] = useState('');
  const [copySourceCohortId, setCopySourceCohortId] = useState('');

  const activeProgramId = programCohorts.some((program) => program.id === selectedProgramId)
    ? selectedProgramId
    : (programCohorts[0]?.id ?? '');
  const selectedProgram = programCohorts.find((p) => p.id === activeProgramId);
  const cohortOptions = useMemo(() => selectedProgram?.cohorts ?? [], [selectedProgram]);
  const activeCohortId =
    selectedCohortId && cohortOptions.some((cohort) => cohort.id === selectedCohortId)
      ? selectedCohortId
      : defaultCohortSelectValue(cohortOptions);
  const allCohortChoices = useMemo(
    () =>
      programCohorts.flatMap((program) =>
        program.cohorts.map((cohort) => ({
          programId: program.id,
          programName: program.name,
          cohortId: cohort.id,
          cohortName: cohort.name,
          startsOn: cohort.startsOn,
          status: cohort.status,
          isLive: cohort.isLive,
        }))
      ),
    [programCohorts]
  );
  const copySourceProgram = programCohorts.find((p) => p.id === copySourceProgramId);
  const copySourceCohortOptions = (copySourceProgram?.cohorts ?? []).filter((cohort) => cohort.id !== activeCohortId);

  const loadCohortData = useCallback(
    async (cohortId: string) => {
      if (!cohortId) {
        setCategories([]);
        setAssignmentsByCategory(groupAssignmentsByCategory([]));
        return;
      }
      setLoading(true);
      try {
        const [categoryData, resourceData] = await Promise.all([
          getCohortResourceCategoriesAction(cohortId),
          getCohortResourcesAction(cohortId),
        ]);
        setCategories(categoryData.categories);
        setAssignmentsByCategory(groupAssignmentsByCategory(resourceData.resources));
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to load cohort data.',
          variant: 'error',
        });
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    void loadCohortData(activeCohortId);
  }, [activeCohortId, loadCohortData]);

  const resourceById = useMemo(() => Object.fromEntries(resources.map((r) => [r.id, r])), [resources]);

  const setFeatured = (resourceId: string) => {
    setAssignmentsByCategory((prev) => {
      const next = { ...prev };
      for (const { id } of RESOURCE_CATEGORIES) {
        next[id] = (next[id] ?? []).map((item) => ({
          ...item,
          isFeatured: item.resourceId === resourceId,
        }));
      }
      return next;
    });
  };

  const moveAssignment = (category: ResourceCategory, index: number, direction: -1 | 1) => {
    setAssignmentsByCategory((prev) => {
      const list = [...(prev[category] ?? [])];
      const target = index + direction;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, [category]: list };
    });
  };

  const removeAssignment = (category: ResourceCategory, resourceId: string) => {
    setAssignmentsByCategory((prev) => ({
      ...prev,
      [category]: (prev[category] ?? []).filter((item) => item.resourceId !== resourceId),
    }));
  };

  const addAssignment = (category: ResourceCategory, resourceId: string) => {
    setAssignmentsByCategory((prev) => {
      const existing = new Set(RESOURCE_CATEGORIES.flatMap((c) => (prev[c.id] ?? []).map((item) => item.resourceId)));
      if (existing.has(resourceId)) return prev;
      return {
        ...prev,
        [category]: [{ resourceId, isFeatured: false }, ...(prev[category] ?? [])],
      };
    });
    setAddCategory(null);
  };

  const toggleCategoryVisible = (categoryId: ResourceCategory, visible: boolean) => {
    setCategories((prev) => prev.map((cat) => (cat.id === categoryId ? { ...cat, visible } : cat)));
  };

  const handleSave = () => {
    if (!activeCohortId) return;
    startSaveTransition(async () => {
      try {
        const categoryPayload: CohortResourceCategoryInput[] = categories.map((cat) => ({
          category: cat.id,
          visible: cat.visible,
        }));
        const categoryResult = await putCohortResourceCategoriesAction(activeCohortId, categoryPayload);
        if (categoryResult.error) {
          toast({ message: categoryResult.error, variant: 'error' });
          return;
        }
        const resourceResult = await putCohortResourcesAction(
          activeCohortId,
          flattenAssignments(assignmentsByCategory)
        );
        if (resourceResult.error) {
          toast({ message: resourceResult.error, variant: 'error' });
          return;
        }
        toast({ message: 'Cohort assignments saved.', variant: 'success' });
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to save cohort assignments.',
          variant: 'error',
        });
      }
    });
  };

  const openCopyDialog = () => {
    const others = allCohortChoices
      .filter((choice) => choice.cohortId !== activeCohortId)
      .map((choice) => ({
        id: choice.cohortId,
        startsOn: choice.startsOn,
        status: choice.status,
        isLive: choice.isLive,
        programId: choice.programId,
      }));
    const nextId = defaultCohortSelectValue(others);
    const fallback = others.find((choice) => choice.id === nextId) ?? others[0] ?? null;
    setCopySourceProgramId(fallback?.programId ?? activeProgramId);
    setCopySourceCohortId(fallback?.id ?? '');
    setCopyOpen(true);
  };

  const handleCopyFromCohort = () => {
    if (!activeCohortId || !copySourceCohortId || copySourceCohortId === activeCohortId) {
      toast({ message: 'Pick a different source cohort.', variant: 'error' });
      return;
    }
    startCopyTransition(async () => {
      try {
        const [categoryData, resourceData] = await Promise.all([
          getCohortResourceCategoriesAction(copySourceCohortId),
          getCohortResourcesAction(copySourceCohortId),
        ]);
        setCategories(categoryData.categories);
        setAssignmentsByCategory(groupAssignmentsByCategory(resourceData.resources));
        setCopyOpen(false);
        toast({
          message: 'Copied assignments into this cohort. Review, then save to apply.',
          variant: 'success',
        });
      } catch (error) {
        toast({
          message: error instanceof Error ? error.message : 'Failed to copy cohort assignments.',
          variant: 'error',
        });
      }
    });
  };

  const featuredResourceId = useMemo(() => {
    for (const { id } of RESOURCE_CATEGORIES) {
      const featured = (assignmentsByCategory[id] ?? []).find((item) => item.isFeatured);
      if (featured) return featured.resourceId;
    }
    return '';
  }, [assignmentsByCategory]);

  if (programCohorts.length === 0) {
    return (
      <Card>
        <p className="text-sm text-slate-500">No programs or cohorts available yet.</p>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Program">
            <select
              value={activeProgramId}
              onChange={(e) => {
                setSelectedProgramId(e.target.value);
                setSelectedCohortId('');
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand/20"
            >
              {programCohorts.map((program) => (
                <option key={program.id} value={program.id}>
                  {program.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Cohort">
            <select
              value={activeCohortId}
              onChange={(e) => setSelectedCohortId(e.target.value)}
              disabled={cohortOptions.length === 0}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand/20 disabled:opacity-60"
            >
              {cohortOptions.length === 0 ? (
                <option value="">No cohorts</option>
              ) : (
                <CohortSelectOptGroups
                  cohorts={cohortOptions}
                  labelFor={(cohort) => `${cohort.name} · starts ${cohort.startsOn}`}
                />
              )}
            </select>
          </Field>
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            variant="light"
            size="sm"
            leftIcon={<Copy className="h-4 w-4" />}
            disabled={!activeCohortId || loading || allCohortChoices.length < 2}
            onClick={openCopyDialog}
          >
            Copy from another cohort
          </Button>
        </div>
      </Card>

      {loading ? (
        <Card>
          <p className="text-sm text-slate-500">Loading cohort assignments…</p>
        </Card>
      ) : (
        RESOURCE_CATEGORIES.map((catDef) => {
          const categoryMeta = categories.find((c) => c.id === catDef.id);
          const visible = categoryMeta?.visible ?? true;
          const assignments = assignmentsByCategory[catDef.id] ?? [];
          const assignedIds = new Set(
            RESOURCE_CATEGORIES.flatMap((c) => (assignmentsByCategory[c.id] ?? []).map((a) => a.resourceId))
          );
          const availableToAdd = resources.filter(
            (r) => r.category === catDef.id && r.published && !assignedIds.has(r.id)
          );

          return (
            <Card key={catDef.id}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <SectionHead title={catDef.label} subtitle={`${assignments.length} assigned`} />
                <Checkbox
                  checked={visible}
                  onChange={(checked) => toggleCategoryVisible(catDef.id, checked)}
                  label="Visible to members"
                />
              </div>

              {assignments.length === 0 ? (
                <p className="mb-3 text-sm text-slate-500">No resources assigned in this category.</p>
              ) : (
                <ul className="mb-3 flex flex-col gap-2">
                  {assignments.map((assignment, index) => {
                    const resource = resourceById[assignment.resourceId];
                    if (!resource) return null;
                    const isFeatured = featuredResourceId === assignment.resourceId;
                    return (
                      <li
                        key={assignment.resourceId}
                        className={cn(
                          'flex flex-col gap-2 rounded-xl border border-slate-100 bg-canvas px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3',
                          isFeatured && 'border-brand/30 bg-brand/5'
                        )}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <button
                            type="button"
                            aria-label={isFeatured ? 'Featured resource' : 'Set as featured'}
                            onClick={() => setFeatured(assignment.resourceId)}
                            className={cn(
                              'shrink-0 rounded-full p-1 transition-colors',
                              isFeatured ? 'text-brand' : 'text-slate-300 hover:text-brand'
                            )}
                          >
                            <Star className={cn('h-4 w-4', isFeatured && 'fill-current')} />
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">{resource.title}</p>
                            <p className="text-xs text-slate-500">
                              {kindLabel(resource.kind)} · {resource.tag}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 pl-8 sm:pl-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="min-h-11"
                            aria-label="Move up"
                            disabled={index === 0}
                            onClick={() => moveAssignment(catDef.id, index, -1)}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="min-h-11"
                            aria-label="Move down"
                            disabled={index === assignments.length - 1}
                            onClick={() => moveAssignment(catDef.id, index, 1)}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="min-h-11"
                            aria-label="Remove"
                            onClick={() => removeAssignment(catDef.id, assignment.resourceId)}
                          >
                            <Trash2 className="h-4 w-4 text-danger" />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <Button
                type="button"
                variant="light"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                disabled={availableToAdd.length === 0}
                onClick={() => {
                  setPickerQuery('');
                  setPickerSort('updatedAt');
                  setAddCategory(catDef.id);
                }}
              >
                Add from library
              </Button>
            </Card>
          );
        })
      )}

      <div className="flex justify-end">
        <Button
          type="button"
          variant="primary"
          size="sm"
          loading={savePending}
          disabled={!activeCohortId || loading}
          onClick={handleSave}
        >
          Save cohort assignments
        </Button>
      </div>

      <Dialog open={copyOpen} onOpenChange={setCopyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Copy from another cohort</DialogTitle>
            <DialogDescription>
              Replace this cohort&apos;s draft assignments and category visibility with another cohort&apos;s. You still
              need to save to apply.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-1">
            <Field label="Source program">
              <select
                value={copySourceProgramId}
                onChange={(e) => {
                  const programId = e.target.value;
                  setCopySourceProgramId(programId);
                  const nextCohorts =
                    programCohorts.find((p) => p.id === programId)?.cohorts.filter((c) => c.id !== activeCohortId) ??
                    [];
                  setCopySourceCohortId(defaultCohortSelectValue(nextCohorts));
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand/20"
              >
                {programCohorts.map((program) => (
                  <option key={program.id} value={program.id}>
                    {program.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Source cohort">
              <select
                value={copySourceCohortId}
                onChange={(e) => setCopySourceCohortId(e.target.value)}
                disabled={copySourceCohortOptions.length === 0}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand/20 disabled:opacity-60"
              >
                {copySourceCohortOptions.length === 0 ? (
                  <option value="">No other cohorts in this program</option>
                ) : (
                  <CohortSelectOptGroups
                    cohorts={copySourceCohortOptions}
                    emptyLabel="No other cohorts in this program"
                    labelFor={(cohort) => `${cohort.name} · starts ${cohort.startsOn}`}
                  />
                )}
              </select>
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="light" size="sm" onClick={() => setCopyOpen(false)} disabled={copyPending}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={copyPending}
              disabled={!copySourceCohortId || copySourceCohortId === activeCohortId}
              onClick={handleCopyFromCohort}
            >
              Copy into draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addCategory != null} onOpenChange={(open) => !open && setAddCategory(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add from library</DialogTitle>
            <DialogDescription>
              Choose a published resource in {addCategory ? CATEGORY_LABELS[addCategory] : 'this category'}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <TextInput
              value={pickerQuery}
              onChange={setPickerQuery}
              placeholder="Search title or tag"
              aria-label="Search title or tag"
            />
            <select
              value={pickerSort}
              onChange={(event) => setPickerSort(event.target.value as PickerSortKey)}
              aria-label="Sort resources"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand/20 sm:w-44"
            >
              {PICKER_SORT_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {addCategory ? (
              <PickerResourceList
                resources={resources}
                category={addCategory}
                assignmentsByCategory={assignmentsByCategory}
                query={pickerQuery}
                sortKey={pickerSort}
                onPick={(resourceId) => addAssignment(addCategory, resourceId)}
              />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
