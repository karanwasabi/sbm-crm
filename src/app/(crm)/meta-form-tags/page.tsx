import { redirect } from 'next/navigation';
import { CrmPageLayout } from '@/components/layout/crm/crm-page-layout';
import { MetaFormTagRulesView } from '@/components/views/meta-form-tag-rules-view';
import { isSuperadmin } from '@/lib/access';
import { getMyAccess, listMetaFormTagRules, listMetaLeadForms, listTagSuggestions } from '@/utils/api';

export default async function MetaFormTagsPage() {
  const access = await getMyAccess();
  if (!isSuperadmin(access.roles)) {
    redirect('/unauthorized');
  }

  const [rules, forms, tagSuggestions] = await Promise.all([
    listMetaFormTagRules().catch(() => []),
    listMetaLeadForms().catch(() => []),
    listTagSuggestions().catch(() => []),
  ]);

  return (
    <CrmPageLayout>
      <MetaFormTagRulesView rules={rules} forms={forms} tagSuggestions={tagSuggestions} />
    </CrmPageLayout>
  );
}
