import { describe, expect, it } from 'vitest';
import {
  automationSendStepLabel,
  isCoachTriggerType,
  normalizeAutomationSendData,
  normalizeAutomationSendRecipient,
} from '@/lib/automation-types';

describe('automation send recipient', () => {
  it('defaults a missing recipient to the lead', () => {
    expect(normalizeAutomationSendRecipient(undefined)).toBe('lead');
    expect(normalizeAutomationSendData({ template_id: 'tmpl-1' })).toEqual({
      template_id: 'tmpl-1',
      recipient: 'lead',
      staff_user_id: '',
    });
  });

  it('keeps assigned coach and staff recipients', () => {
    expect(normalizeAutomationSendRecipient('assigned_coach')).toBe('assigned_coach');
    expect(
      normalizeAutomationSendData({ template_id: 'tmpl-1', recipient: 'staff', staff_user_id: ' staff-1 ' })
    ).toEqual({
      template_id: 'tmpl-1',
      recipient: 'staff',
      staff_user_id: 'staff-1',
    });
  });

  it('shows the recipient on the send step label', () => {
    expect(automationSendStepLabel('Welcome', { recipient: 'lead' })).toBe('Welcome');
    expect(automationSendStepLabel('Welcome', { recipient: 'assigned_coach' })).toBe('Welcome · Assigned coach');
    expect(automationSendStepLabel('Welcome', { recipient: 'staff' }, 'Neha Iyer')).toBe('Welcome · Neha Iyer');
  });
});

describe('coach trigger types', () => {
  it('treats first assignment, change, and the legacy trigger as coach triggers', () => {
    expect(isCoachTriggerType('coach_first_assigned')).toBe(true);
    expect(isCoachTriggerType('coach_changed')).toBe(true);
    expect(isCoachTriggerType('coach_assigned')).toBe(true);
    expect(isCoachTriggerType('lead_created')).toBe(false);
  });
});
