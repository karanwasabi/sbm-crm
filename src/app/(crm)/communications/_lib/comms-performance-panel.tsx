import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { CommunicationsView } from '@/components/views/communications-view';
import { CommsHeaderStatsSlot } from '@/components/comms/comms-header-stats-loader';
import { CommsPanelSkeleton } from '@/components/comms/comms-loading-skeletons';
import { loadCommsEmailPerformanceTab } from '@/app/(crm)/communications/_lib/comms-page-data';
import { buildCommsPerformanceHref, clampCommsPerformancePage } from '@/lib/comms-performance-query';
import { CrmPageLayout } from '@/components/layout/crm/crm-page-layout';

type SearchParams = Record<string, string | string[] | undefined>;

async function CommsEmailPerformancePanel({ searchParams }: { searchParams: SearchParams }) {
  const data = await loadCommsEmailPerformanceTab(searchParams);
  const clampedPage = clampCommsPerformancePage(
    data.emailPerformance.filters.page,
    data.emailPerformance.total,
    data.emailPerformance.filters.pageSize
  );
  if (clampedPage !== data.emailPerformance.filters.page) {
    redirect(buildCommsPerformanceHref(data.emailPerformance.filters, { page: clampedPage }));
  }

  return <CommunicationsView {...data} panelOnly />;
}

export function CommsEmailPerformancePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <CrmPageLayout className="gap-4">
      <CommsHeaderStatsSlot />
      <Suspense fallback={<CommsPanelSkeleton rows={8} />}>
        <CommsEmailPerformancePanel searchParams={searchParams} />
      </Suspense>
    </CrmPageLayout>
  );
}
