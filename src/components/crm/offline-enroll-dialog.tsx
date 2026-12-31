'use client';

import { GraduationCap, Loader2 } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { offlineEnrollLeadAction, listOfflineEnrollCohortsAction } from '@/app/(crm)/customers/actions';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatActivityTimestamp } from '@/lib/datetime-display';
import { useDisplayTimezone } from '@/hooks/use-display-timezone';
import type { OfflineEnrollCohort } from '@/types/crm';
import type { OfflineEnrollDurationMonths } from '@/utils/api';

type OfflineEnrollDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId: string;
  leadName: string;
  onEnrolled: () => void;
};

export function OfflineEnrollDialog({ open, onOpenChange, leadId, leadName, onEnrolled }: OfflineEnrollDialogProps) {
  const displayTimezone = useDisplayTimezone();
  const [cohorts, setCohorts] = useState<OfflineEnrollCohort[]>([]);
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [durationMonths, setDurationMonths] = useState<OfflineEnrollDurationMonths>(3);
  const [takeControlTier, setTakeControlTier] = useState<1 | 2>(2);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loadingCohorts, startLoadCohorts] = useTransition();
  const [submitting, startSubmit] = useTransition();

  useEffect(() => {
    if (!open) {
      setSelectedCohortId('');
      setDurationMonths(3);
      setTakeControlTier(2);
      setLoadError(null);
      setSubmitError(null);
      return;
    }

    startLoadCohorts(async () => {
      const result = await listOfflineEnrollCohortsAction();
      if (result.error || !result.cohorts) {
        setCohorts([]);
        setLoadError(result.error ?? 'Failed to load upcoming cohorts.');
        return;
      }
      setCohorts(result.cohorts);
      setLoadError(null);
      if (result.cohorts.length === 1) {
        setSelectedCohortId(result.cohorts[0].id);
      }
    });
  }, [open]);

  const handleSubmit = () => {
    if (!selectedCohortId) {
      setSubmitError('Select a cohort to continue.');
      return;
    }

    startSubmit(async () => {
      const result = await offlineEnrollLeadAction(leadId, selectedCohortId, durationMonths, takeControlTier);
      if (result.error) {
        setSubmitError(result.error);
        return;
      }
      onOpenChange(false);
      onEnrolled();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="border-b border-slate-100 px-6 py-5">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <GraduationCap className="h-5 w-5 text-brand" aria-hidden />
            Enroll offline
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-600">
            Enroll <span className="font-semibold text-slate-800">{leadName}</span> into an upcoming Take Control
            cohort. Grants prepaid newbie months at full monthly enroll rates (not member renewal months). No recurring
            billing is created.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          {loadingCohorts ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Loading cohorts…
            </div>
          ) : loadError ? (
            <p className="text-sm text-red-600">{loadError}</p>
          ) : cohorts.length === 0 ? (
            <p className="text-sm text-slate-600">No upcoming Take Control cohorts are open for enrollment.</p>
          ) : (
            <>
              <div className="space-y-2">
                <label
                  htmlFor="offline-enroll-cohort"
                  className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
                >
                  Cohort
                </label>
                <select
                  id="offline-enroll-cohort"
                  value={selectedCohortId}
                  onChange={(event) => {
                    setSelectedCohortId(event.target.value);
                    setSubmitError(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 ring-brand/20 outline-none focus:ring-2"
                >
                  <option value="">Select cohort…</option>
                  {cohorts.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name} · starts{' '}
                      {formatActivityTimestamp(`${cohort.startsOn}T00:00:00Z`, displayTimezone).split(',')[0]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Plan</span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { tier: 1 as const, label: 'Tier 1', hint: '3 months' },
                      { tier: 2 as const, label: 'Tier 2', hint: null },
                    ] as const
                  ).map((option) => {
                    const selected = takeControlTier === option.tier;
                    return (
                      <button
                        key={option.tier}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setTakeControlTier(option.tier);
                          if (option.tier === 1) setDurationMonths(3);
                          setSubmitError(null);
                        }}
                        className={
                          selected
                            ? 'rounded-xl border border-brand bg-brand/5 px-3 py-2.5 text-left ring-2 ring-brand/20'
                            : 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:border-slate-300'
                        }
                      >
                        <span className="block text-sm font-semibold text-slate-800">{option.label}</span>
                        {option.hint ? (
                          <span className="mt-0.5 block text-[11px] text-slate-500">{option.hint}</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Newbie access duration
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { months: 3 as const, label: '3 months', hint: 'Default' },
                      { months: 1 as const, label: '1 month', hint: 'Short grant' },
                    ] as const
                  ).map((option) => {
                    const selected = durationMonths === option.months;
                    return (
                      <button
                        key={option.months}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          if (takeControlTier === 1 && option.months === 1) return;
                          setDurationMonths(option.months);
                          setSubmitError(null);
                        }}
                        disabled={takeControlTier === 1 && option.months === 1}
                        className={
                          selected
                            ? 'rounded-xl border border-brand bg-brand/5 px-3 py-2.5 text-left ring-2 ring-brand/20'
                            : 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:border-slate-300'
                        }
                      >
                        <span className="block text-sm font-semibold text-slate-800">{option.label}</span>
                        <span className="mt-0.5 block text-[11px] text-slate-500">{option.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {submitError ? <p className="text-sm text-red-600">{submitError}</p> : null}
        </div>

        <DialogFooter className="mx-0 mb-0 gap-2 border-t border-slate-100 bg-canvas-cool/60 px-6 py-4 sm:justify-end">
          <Button
            type="button"
            variant="light"
            size="sm"
            className="min-w-[5.5rem]"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="min-w-[8.75rem]"
            loading={submitting}
            loadingLabel="Enrolling…"
            disabled={loadingCohorts || cohorts.length === 0 || submitting}
            onClick={handleSubmit}
          >
            Enroll
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
