'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { recordLeadMembershipOfflineRefundAction } from '@/app/(crm)/customers/actions';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import type { ProgramHistoryItem } from '@/types/crm';

type RecordOfflineRefundDialogProps = {
  leadId: string;
  item: ProgramHistoryItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function RecordOfflineRefundDialog({ leadId, item, open, onOpenChange }: RecordOfflineRefundDialogProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const lastPayment = item?.lastPaymentAmount || item?.amount;

  const submit = () => {
    if (!item) return;
    startTransition(async () => {
      const { result, error } = await recordLeadMembershipOfflineRefundAction(leadId, item.id);
      if (error || !result) {
        toast({ message: error ?? 'Failed to record offline refund.', variant: 'error' });
        return;
      }
      const amount =
        result.refundAmountPaise > 0 ? `₹${(result.refundAmountPaise / 100).toLocaleString('en-IN')}` : lastPayment;
      toast({
        message: result.alreadyRecorded
          ? `Offline refund already recorded${amount ? ` for ${amount}` : ''}.`
          : `Offline refund recorded${amount ? ` for ${amount}` : ''}. Membership is unchanged.`,
        variant: 'success',
      });
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden sm:max-w-md">
        <DialogHeader className="pr-8">
          <DialogTitle>Record offline refund</DialogTitle>
          <DialogDescription>
            {item
              ? `Logs a refund for the last payment on ${item.program} · ${item.batch}. Use when the money was already returned outside Razorpay.`
              : 'Log a refund for the last payment without changing membership.'}
          </DialogDescription>
        </DialogHeader>

        <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          <li>
            Records the last payment
            {lastPayment && lastPayment !== '—' ? ` (${lastPayment})` : ''} on the activity timeline.
          </li>
          <li>Revenue dashboard counts it under Offline refunds.</li>
          <li>Access, autopay, and lead stage stay as they are.</li>
        </ul>

        <DialogFooter>
          <Button type="button" variant="light" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" loading={pending} disabled={!item || pending} onClick={submit}>
            Record refund
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
