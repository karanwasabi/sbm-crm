export type EmailTemplateClassification = 'transactional' | 'marketing';

export type EmailTemplateStatus = 'draft' | 'active' | 'archived';

export type GrapesProjectData = Record<string, unknown>;

export type EmailVariable = {
  token: string;
  label: string;
  /** When set, the chip is only shown for these template classifications. */
  classifications?: EmailTemplateClassification[];
};

export const EMAIL_VARIABLES: EmailVariable[] = [
  { token: '{{lead.first_name}}', label: 'First name' },
  { token: '{{lead.last_name}}', label: 'Last name' },
  { token: '{{lead.full_name}}', label: 'Full name' },
  { token: '{{lead.email}}', label: 'Email' },
  { token: '{{lead.city}}', label: 'City' },
  { token: '{{lead.country}}', label: 'Country' },
  { token: '{{lead.program_interest}}', label: 'Program interest' },
  { token: '{{lead.batch}}', label: 'Batch (e.g. Aug 2026)' },
  {
    token: '{{lead.custom.field_id}}',
    label: 'Custom field (replace field_id with the intake field id)',
  },
  { token: '{{referrer.first_name}}', label: 'Referrer first name' },
  { token: '{{referrer.last_name}}', label: 'Referrer last name' },
  { token: '{{referrer.full_name}}', label: 'Referrer full name' },
  { token: '{{referrer.email}}', label: 'Referrer email' },
  { token: '{{referred.first_name}}', label: 'Referred first name' },
  { token: '{{referred.last_name}}', label: 'Referred last name' },
  { token: '{{referred.full_name}}', label: 'Referred full name' },
  { token: '{{referred.email}}', label: 'Referred email' },
  { token: '{{referral.reward_count}}', label: 'Referral reward count (usually 1)' },
  { token: '{{referral.person_noun}}', label: 'person / people' },
  { token: '{{referral.person_verb}}', label: 'person is / people are' },
  { token: '{{referral.month_noun}}', label: 'month / months' },
  {
    token: '{{referral.reward_access_until}}',
    label: 'New membership end date after referral reward',
  },
  { token: '{{member.program_name}}', label: 'Program name', classifications: ['transactional'] },
  {
    token: '{{member.take_control_plan}}',
    label: 'Take Control plan (Coach Guided or Coach Led)',
  },
  { token: '{{member.cohort_name}}', label: 'Cohort name (e.g. Aug 2026)', classifications: ['transactional'] },
  {
    token: '{{member.cohort_month}}',
    label: 'Cohort month (e.g. August)',
    classifications: ['transactional'],
  },
  {
    token: '{{member.cohort_starts_on}}',
    label: 'Cohort start date (e.g. 17th of August, 2026)',
    classifications: ['transactional'],
  },
  { token: '{{member.enrollment_status}}', label: 'Enrollment status', classifications: ['transactional'] },
  { token: '{{member.stars_available}}', label: 'Stars available to redeem' },
  { token: '{{member.stars_value}}', label: 'Star value (₹2 per star, e.g. ₹240)' },
  {
    token: '{{member.access_until}}',
    label: 'Access until (e.g. 19th of February, 2027)',
    classifications: ['transactional'],
  },
  { token: '{{renewal.category}}', label: 'Renewal category', classifications: ['transactional'] },
  { token: '{{renewal.category_label}}', label: 'Renewal category label', classifications: ['transactional'] },
  { token: '{{renewal.plan_key}}', label: 'Renewal plan key', classifications: ['transactional'] },
  {
    token: '{{renewal.plan_label}}',
    label: 'Renewal plan label (e.g. 6 month renewal)',
    classifications: ['transactional'],
  },
  {
    token: '{{renewal.months_label}}',
    label: 'Membership length (e.g. 6 months)',
    classifications: ['transactional'],
  },
  { token: '{{renewal.months}}', label: 'Membership months (number)', classifications: ['transactional'] },
  {
    token: '{{renewal.access_until_label}}',
    label: 'Membership ends (e.g. 19th of February, 2027)',
    classifications: ['transactional'],
  },
  {
    token: '{{renewal.access_until}}',
    label: 'Membership ends (raw ISO — prefer formatted)',
    classifications: ['transactional'],
  },
  { token: '{{renewal.cohort_name}}', label: 'Renewal cohort', classifications: ['transactional'] },
  { token: '{{renewal.program_name}}', label: 'Renewal program', classifications: ['transactional'] },
  { token: '{{renewal.amount}}', label: 'Renewal amount', classifications: ['transactional'] },
  { token: '{{renewal.discount_label}}', label: 'Renewal discount', classifications: ['transactional'] },
  { token: '{{renewal.promo_code}}', label: 'Renewal promo code', classifications: ['transactional'] },
  { token: '{{coach.first_name}}', label: 'Coach first name' },
  { token: '{{coach.last_name}}', label: 'Coach last name' },
  { token: '{{coach.full_name}}', label: 'Coach full name' },
  { token: '{{coach.email}}', label: 'Coach email' },
  { token: '{{coach.whatsapp}}', label: 'Coach WhatsApp' },
  { token: '{{booking.date}}', label: 'LA booking date (e.g. 5 Dec 2026)' },
  { token: '{{booking.time}}', label: 'LA booking time (e.g. 10:30 AM)' },
  { token: '{{booking.starts_at}}', label: 'LA booking starts at (RFC3339)' },
  { token: '{{booking.ends_at}}', label: 'LA booking ends at (RFC3339)' },
  { token: '{{booking.timezone}}', label: 'LA booking timezone' },
  { token: '{{booking.duration_minutes}}', label: 'LA booking duration (minutes)' },
  { token: '{{booking.meet_link}}', label: 'LA Google Meet link' },
  { token: '{{booking.amount}}', label: 'LA booking amount' },
  { token: '{{booking.reschedule_deadline}}', label: 'LA reschedule deadline label' },
  { token: '{{booking.reschedule_url}}', label: 'LA reschedule URL (full)' },
  { token: '{{booking.resume_url}}', label: 'LA resume unpaid booking URL (full)' },
  { token: '{{booking.credit_expiry}}', label: 'LA ₹750 credit expiry date' },
  { token: '{{booking.program_url}}', label: 'LA Take Control programme URL' },
  {
    token: '{{booking.reschedule_path}}',
    label: 'LA reschedule path suffix for WhatsApp URL buttons (reschedule?token=…)',
  },
  {
    token: '{{booking.resume_path}}',
    label: 'LA resume path suffix for WhatsApp URL buttons (resume?token=…)',
  },
  { token: '{{links.portal}}', label: 'Portal link' },
  { token: '{{links.website}}', label: 'Website link' },
  { token: '{{links.unsubscribe}}', label: 'Unsubscribe link', classifications: ['marketing'] },
];

export function emailVariablesForClassification(classification: EmailTemplateClassification): EmailVariable[] {
  return EMAIL_VARIABLES.filter((variable) => {
    if (!variable.classifications || variable.classifications.length === 0) {
      return true;
    }
    return variable.classifications.includes(classification);
  });
}

export const MARKETING_CONTACT_STATUS_LABELS: Record<string, string> = {
  not_applicable: 'N/A',
  eligible: 'Eligible',
  active: 'Subscribed',
  no_consent: 'No consent',
  unsubscribed: 'Unsubscribed',
};
