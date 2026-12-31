/** Sample values for in-app preview only — real sends substitute on the backend. */
export const EMAIL_PREVIEW_SAMPLE_VARS: Record<string, string> = {
  '{{lead.first_name}}': 'Priya',
  '{{lead.last_name}}': 'Sharma',
  '{{lead.full_name}}': 'Priya Sharma',
  '{{lead.email}}': 'priya.sharma@example.com',
  '{{lead.city}}': 'Mumbai',
  '{{lead.country}}': 'India',
  '{{lead.program_interest}}': 'Take Control',
  '{{lead.batch}}': 'Aug 2026',
  '{{referrer.first_name}}': 'Ananya',
  '{{referrer.last_name}}': 'Kapoor',
  '{{referrer.full_name}}': 'Ananya Kapoor',
  '{{referrer.email}}': 'ananya.kapoor@example.com',
  '{{referred.first_name}}': 'Priya',
  '{{referred.last_name}}': 'Sharma',
  '{{referred.full_name}}': 'Priya Sharma',
  '{{referred.email}}': 'priya.sharma@example.com',
  '{{member.program_name}}': 'Take Control',
  '{{member.take_control_plan}}': 'Coach Led',
  '{{member.cohort_name}}': 'Aug 2026',
  '{{member.cohort_month}}': 'August',
  '{{member.cohort_starts_on}}': '17th of August, 2026',
  '{{member.enrollment_status}}': 'Currently enrolled',
  '{{member.access_until}}': '19th of February, 2027',
  '{{member.stars_available}}': '120',
  '{{member.stars_value}}': '₹240',
  '{{renewal.category}}': 'returnee_no_sub',
  '{{renewal.category_label}}': 'Returnee',
  '{{renewal.plan_key}}': 'renewal_6m',
  '{{renewal.plan_label}}': '6 month renewal',
  '{{renewal.access_until}}': '2027-02-20T00:00:00Z',
  '{{renewal.access_until_label}}': '19th of February, 2027',
  '{{renewal.cohort_name}}': 'Aug 2026',
  '{{renewal.program_name}}': 'Take Control',
  '{{renewal.amount}}': '₹7,499',
  '{{renewal.months}}': '6',
  '{{renewal.months_label}}': '6 months',
  '{{renewal.discount_label}}': '17% off',
  '{{renewal.promo_code}}': 'WELCOME15',
  '{{coach.first_name}}': 'Arul',
  '{{coach.last_name}}': 'Coach',
  '{{coach.full_name}}': 'Arul Coach',
  '{{coach.email}}': 'arul@slowburnmethod.in',
  '{{coach.whatsapp}}': '+919999999999',
  '{{booking.date}}': '5 Dec 2026',
  '{{booking.time}}': '10:30 AM',
  '{{booking.starts_at}}': '2026-12-05T10:30:00+05:30',
  '{{booking.ends_at}}': '2026-12-05T11:10:00+05:30',
  '{{booking.timezone}}': 'Asia/Kolkata',
  '{{booking.duration_minutes}}': '40',
  '{{booking.meet_link}}': 'https://meet.google.com/abc-defg-hij',
  '{{booking.amount}}': '₹750',
  '{{booking.reschedule_deadline}}': '4 Dec 2026, 10:30 AM IST',
  '{{booking.reschedule_url}}': 'https://call.slowburnmethod.in/reschedule?token=preview',
  '{{booking.resume_url}}': 'https://call.slowburnmethod.in/resume?token=preview',
  '{{booking.credit_expiry}}': '15th of December, 2026',
  '{{booking.program_url}}': 'https://slowburnmethod.in/take-control',
  '{{booking.reschedule_path}}': 'reschedule?token=preview',
  '{{booking.resume_path}}': 'resume?token=preview',
  '{{links.portal}}': 'https://portal.slowburnmethod.in',
  '{{links.website}}': 'https://slowburnmethod.in',
  '{{links.unsubscribe}}': 'https://portal.slowburnmethod.in/unsubscribe?token=preview',
};

const LEAD_CUSTOM_PREVIEW_PATTERN = /\{\{lead\.custom\.([a-z][a-z0-9_]{0,63})\}\}/g;

export function substitutePreviewVariables(
  input: string,
  vars: Record<string, string> = EMAIL_PREVIEW_SAMPLE_VARS
): string {
  let out = input;
  for (const [token, value] of Object.entries(vars)) {
    out = out.split(token).join(value);
  }
  // Unknown custom fields preview as empty (matches backend render).
  out = out.replace(LEAD_CUSTOM_PREVIEW_PATTERN, (_, fieldId: string) => {
    const key = `{{lead.custom.${fieldId}}}`;
    return vars[key] ?? '';
  });
  return out;
}
