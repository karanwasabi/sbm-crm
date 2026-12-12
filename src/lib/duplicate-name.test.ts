import { describe, expect, it } from 'vitest';
import { nextCopyName, nextWhatsAppCopyName } from './duplicate-name';

describe('nextCopyName', () => {
  it('adds (copy) to a plain name', () => {
    expect(nextCopyName('Welcome drip')).toBe('Welcome drip (copy)');
  });

  it('increments existing copy suffix', () => {
    expect(nextCopyName('Welcome drip (copy)')).toBe('Welcome drip (copy 2)');
    expect(nextCopyName('Welcome drip (copy 2)')).toBe('Welcome drip (copy 3)');
  });
});

describe('nextWhatsAppCopyName', () => {
  it('adds _copy to a plain name', () => {
    expect(nextWhatsAppCopyName('webinar_plateau')).toBe('webinar_plateau_copy');
  });

  it('increments existing copy suffix', () => {
    expect(nextWhatsAppCopyName('webinar_plateau_copy')).toBe('webinar_plateau_copy_2');
    expect(nextWhatsAppCopyName('webinar_plateau_copy_2')).toBe('webinar_plateau_copy_3');
  });
});
