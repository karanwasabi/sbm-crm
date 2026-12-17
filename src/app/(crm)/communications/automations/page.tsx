import { CommunicationsView } from '@/components/views/communications-view';
import { loadCommsAutomationsTab } from '@/app/(crm)/communications/_lib/comms-page-data';
import { isCRMAdmin } from '@/lib/access';
import { getMyAccess } from '@/utils/api';

export default async function AutomationsPage() {
  const [data, access] = await Promise.all([loadCommsAutomationsTab(), getMyAccess()]);
  return <CommunicationsView {...data} showPaidEventTestBooker={isCRMAdmin(access.roles)} />;
}
