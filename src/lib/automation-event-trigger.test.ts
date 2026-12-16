import { describe, expect, it } from 'vitest';
import {
  buildEventSlotBeforeStartTriggerConfig,
  buildEventTriggerConfig,
  isEventTriggerType,
  normalizeEventTriggerConfig,
} from '@/lib/automation-types';

describe('event automation triggers', () => {
  it('recognizes all event trigger types', () => {
    expect(isEventTriggerType('event_signup')).toBe(true);
    expect(isEventTriggerType('event_payment_abandoned')).toBe(true);
    expect(isEventTriggerType('event_payment_received')).toBe(true);
    expect(isEventTriggerType('event_slot_before_start')).toBe(true);
    expect(isEventTriggerType('checkout_started')).toBe(false);
  });

  it('preserves event and slot scoping without sending an orphan slot', () => {
    expect(buildEventTriggerConfig(' event-1 ', ' slot-1 ')).toEqual({
      event_id: 'event-1',
      slot_id: 'slot-1',
    });
    expect(buildEventTriggerConfig('', 'slot-1')).toEqual({});
  });

  it('normalizes saved reminder timing and defaults new reminders to 60 minutes', () => {
    expect(normalizeEventTriggerConfig({ event_id: 'e', minutes_before: 15 }, true)).toEqual({
      event_id: 'e',
      slot_id: '',
      minutes_before: '15',
    });
    expect(normalizeEventTriggerConfig(undefined, true).minutes_before).toBe('60');
  });

  it('sends an integer timing value and rejects invalid input', () => {
    expect(buildEventSlotBeforeStartTriggerConfig('e', 's', ' 30 ')).toEqual({
      event_id: 'e',
      slot_id: 's',
      minutes_before: 30,
    });
    for (const value of ['', '0', '-1', '1.5', '12abc', '9007199254740992']) {
      expect(() => buildEventSlotBeforeStartTriggerConfig('e', 's', value)).toThrow(
        'Minutes before start must be a positive whole number.'
      );
    }
  });
});
