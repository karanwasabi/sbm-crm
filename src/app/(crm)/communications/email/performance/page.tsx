import { CommsEmailPerformancePage } from '@/app/(crm)/communications/_lib/comms-performance-panel';

type EmailPerformancePageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function EmailPerformancePage({ searchParams }: EmailPerformancePageProps) {
  const params = await searchParams;
  return <CommsEmailPerformancePage searchParams={params} />;
}
