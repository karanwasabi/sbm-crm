'use client';

import { Copy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { duplicateWhatsAppTemplateAction } from '@/app/(crm)/communications/actions';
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
import {
  whatsAppTemplateCategoryLabel,
  whatsAppTemplateStatusLabel,
  whatsAppTemplateStatusTone,
} from '@/lib/whatsapp-template-types';
import type { WhatsAppTemplate } from '@/utils/api';

type WhatsAppTemplatesTableProps = {
  templates: WhatsAppTemplate[];
  filters: CommsTemplateFilters;
  templateHref: (templateId: string) => string;
};

export function WhatsAppTemplatesTable({ templates, filters, templateHref }: WhatsAppTemplatesTableProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  const duplicate = (templateId: string) => {
    startTransition(async () => {
      const result = await duplicateWhatsAppTemplateAction(templateId);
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
                      <p className="min-w-0 truncate font-semibold text-slate-800">{template.name}</p>
                      <Pill tone={whatsAppTemplateStatusTone(template.status)}>
                        {whatsAppTemplateStatusLabel(template.status)}
                      </Pill>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Pill tone="neutral">{template.purpose === 'broadcast' ? 'Broadcast' : 'Individual'}</Pill>
                      <span className="text-[12px] text-slate-500">
                        {whatsAppTemplateCategoryLabel(template.category)} · {template.language}
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-400">
                      Edited {formatCommsTemplateDate(template.updatedAt)}
                    </p>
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
          <DataTable tableClassName="min-w-[900px]">
            <DataTableHead>
              <DataTableHeaderCell>
                <CommsTemplatesSortableHeader label="Name" column="name" filters={filters} />
              </DataTableHeaderCell>
              <DataTableHeaderCell>Category</DataTableHeaderCell>
              <DataTableHeaderCell>Language</DataTableHeaderCell>
              <DataTableHeaderCell>Purpose</DataTableHeaderCell>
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
                    <DataTableCell className="max-w-[18rem]">
                      <Link
                        href={href}
                        className="block truncate font-semibold text-slate-800 no-underline hover:text-brand"
                        title={template.name}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {template.name}
                      </Link>
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap text-slate-600">
                      {whatsAppTemplateCategoryLabel(template.category)}
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap text-slate-600">{template.language}</DataTableCell>
                    <DataTableCell>
                      <Pill tone="neutral">{template.purpose === 'broadcast' ? 'Broadcast' : 'Individual'}</Pill>
                    </DataTableCell>
                    <DataTableCell>
                      <Pill tone={whatsAppTemplateStatusTone(template.status)}>
                        {whatsAppTemplateStatusLabel(template.status)}
                      </Pill>
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap text-slate-500">
                      {formatCommsTemplateDate(template.createdAt)}
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap text-slate-500">
                      {formatCommsTemplateDate(template.updatedAt)}
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap">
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
