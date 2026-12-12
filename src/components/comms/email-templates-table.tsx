'use client';

import { Copy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { duplicateEmailTemplateAction } from '@/app/(crm)/communications/actions';
import { Card } from '@/components/ui/card';
import { Pill } from '@/components/ui/pill';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from '@/components/crm/data-table';
import { ResponsiveList } from '@/components/crm/responsive-list';
import {
  CommsTemplatesSortableHeader,
  formatCommsTemplateDate,
} from '@/components/comms/comms-templates-sortable-header';
import { useToast } from '@/components/ui/toast';
import type { CommsTemplateFilters } from '@/lib/comms-templates-query';
import type { EmailTemplate } from '@/utils/api';

type EmailTemplatesTableProps = {
  templates: EmailTemplate[];
  filters: CommsTemplateFilters;
  templateHref: (templateId: string) => string;
};

export function EmailTemplatesTable({ templates, filters, templateHref }: EmailTemplatesTableProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  const duplicate = (templateId: string) => {
    startTransition(async () => {
      const result = await duplicateEmailTemplateAction(templateId);
      if (result.error || !result.template) {
        toast({ message: result.error ?? 'Failed to duplicate template.', variant: 'error' });
        return;
      }
      toast({ message: `Draft created: ${result.template.name}`, variant: 'success' });
      router.push(templateHref(result.template.id));
    });
  };

  return (
    <Card padding="none" className="overflow-hidden">
      <ResponsiveList
        mobile={
          <div className="flex flex-col gap-2 p-3">
            {templates.map((template) => {
              const href = templateHref(template.id);
              return (
                <div key={template.id} className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                  <button type="button" onClick={() => router.push(href)} className="w-full text-left">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-800">{template.name}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{template.subject || 'No subject yet'}</p>
                      </div>
                      <Pill
                        tone={
                          template.status === 'active' ? 'success' : template.status === 'archived' ? 'neutral' : 'warn'
                        }
                      >
                        {template.status === 'active'
                          ? 'Active'
                          : template.status === 'archived'
                            ? 'Archived'
                            : 'Unpublished'}
                      </Pill>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Pill tone={template.classification === 'marketing' ? 'brand' : 'neutral'}>
                        {template.classification === 'marketing' ? 'Marketing' : 'Transactional'}
                      </Pill>
                      <span className="text-[11px] text-slate-400">
                        Edited {formatCommsTemplateDate(template.updatedAt)}
                      </span>
                    </div>
                  </button>
                  <div className="mt-2">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => duplicate(template.id)}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Duplicate
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        }
        desktop={
          <DataTable tableClassName="table-fixed min-w-[780px]">
            <colgroup>
              <col className="w-[42%]" />
              <col className="w-[12%]" />
              <col className="w-[12%]" />
              <col className="w-[12%]" />
              <col className="w-[12%]" />
              <col className="w-[10%]" />
            </colgroup>
            <DataTableHead>
              <DataTableHeaderCell>
                <CommsTemplatesSortableHeader label="Template" column="name" filters={filters} />
              </DataTableHeaderCell>
              <DataTableHeaderCell>Type</DataTableHeaderCell>
              <DataTableHeaderCell>Status</DataTableHeaderCell>
              <DataTableHeaderCell>
                <CommsTemplatesSortableHeader label="Created" column="created_at" filters={filters} />
              </DataTableHeaderCell>
              <DataTableHeaderCell>
                <CommsTemplatesSortableHeader label="Edited" column="updated_at" filters={filters} />
              </DataTableHeaderCell>
              <DataTableHeaderCell>Actions</DataTableHeaderCell>
            </DataTableHead>
            <DataTableBody>
              {templates.map((template) => {
                const href = templateHref(template.id);
                return (
                  <DataTableRow key={template.id} className="hover:bg-canvas-cool/60" onClick={() => router.push(href)}>
                    <DataTableCell className="align-top">
                      <Link
                        href={href}
                        className="block min-w-0 no-underline"
                        onClick={(event) => event.stopPropagation()}
                        title={[template.name, template.subject].filter(Boolean).join(' — ')}
                      >
                        <p className="truncate text-[13px] font-semibold text-slate-800 hover:text-brand">
                          {template.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                          {template.subject || 'No subject yet'}
                        </p>
                      </Link>
                    </DataTableCell>
                    <DataTableCell className="align-middle whitespace-nowrap">
                      <Pill tone={template.classification === 'marketing' ? 'brand' : 'neutral'}>
                        {template.classification === 'marketing' ? 'Marketing' : 'Transactional'}
                      </Pill>
                    </DataTableCell>
                    <DataTableCell className="align-middle whitespace-nowrap">
                      <Pill
                        tone={
                          template.status === 'active' ? 'success' : template.status === 'archived' ? 'neutral' : 'warn'
                        }
                      >
                        {template.status === 'active'
                          ? 'Active'
                          : template.status === 'archived'
                            ? 'Archived'
                            : 'Unpublished'}
                      </Pill>
                    </DataTableCell>
                    <DataTableCell className="align-middle whitespace-nowrap text-slate-500">
                      {formatCommsTemplateDate(template.createdAt)}
                    </DataTableCell>
                    <DataTableCell className="align-middle whitespace-nowrap text-slate-500">
                      {formatCommsTemplateDate(template.updatedAt)}
                    </DataTableCell>
                    <DataTableCell className="align-middle whitespace-nowrap">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={(event) => {
                          event.stopPropagation();
                          duplicate(template.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                        aria-label={`Duplicate ${template.name}`}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Duplicate
                      </button>
                    </DataTableCell>
                  </DataTableRow>
                );
              })}
            </DataTableBody>
          </DataTable>
        }
      />
    </Card>
  );
}
