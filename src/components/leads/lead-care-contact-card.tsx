import { Card } from '@/components/ui/card';
import type { LeadCareContact } from '@/types/crm';

type LeadCareContactCardProps = {
  careContacts: LeadCareContact[];
};

function whatsappRecipientLabel(value: LeadCareContact['whatsappRecipient']): string {
  if (value === 'care_contact') return 'Care contact';
  if (value === 'both') return 'Parent and care contact';
  return 'Parent';
}

export function LeadCareContactCard({ careContacts }: LeadCareContactCardProps) {
  if (careContacts.length === 0) {
    return null;
  }

  return (
    <Card className="w-full">
      <p className="mb-3 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Care contact</p>
      <div className="space-y-4">
        {careContacts.map((contact) => (
          <section key={contact.id} className="space-y-1">
            <p className="text-[13px] font-semibold text-slate-800">{contact.name}</p>
            <p className="text-[13px] text-slate-600">{contact.phone}</p>
            <p className="text-[12px] text-slate-500">
              WhatsApp goes to {whatsappRecipientLabel(contact.whatsappRecipient)}
            </p>
          </section>
        ))}
      </div>
    </Card>
  );
}
