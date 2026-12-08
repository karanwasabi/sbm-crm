import { describe, expect, it } from 'vitest';

import {
  buildDynamicCallPathUrl,
  buildWhatsAppTemplateContent,
  emptyWhatsAppTemplateFormContent,
  extractUrlVariable,
  finalizeWhatsAppTemplateName,
  normalizeWhatsAppTemplateName,
  parseWhatsAppTemplateContent,
  stripUrlVariable,
  validateDynamicHttpsUrl,
  validateWhatsAppTemplate,
  validateWhatsAppTemplateForm,
  validateWhatsAppTemplateName,
} from '@/lib/whatsapp-template-content';

describe('normalizeWhatsAppTemplateName', () => {
  it('lowercases and strips invalid characters while typing', () => {
    expect(normalizeWhatsAppTemplateName('RESET_3Days_missed')).toBe('reset_3days_missed');
    expect(normalizeWhatsAppTemplateName('Reset 3 Days!')).toBe('reset_3_days');
    expect(normalizeWhatsAppTemplateName('foo--bar')).toBe('foo_bar');
    expect(normalizeWhatsAppTemplateName('_leading')).toBe('leading');
  });

  it('keeps a trailing underscore while typing', () => {
    expect(normalizeWhatsAppTemplateName('reset_')).toBe('reset_');
    expect(finalizeWhatsAppTemplateName('reset_')).toBe('reset');
  });
});

describe('validateWhatsAppTemplateName', () => {
  it('accepts valid names', () => {
    expect(validateWhatsAppTemplateName('reset_3days_missed')).toBeNull();
  });

  it('rejects empty after normalization', () => {
    expect(validateWhatsAppTemplateName('!!!')).toMatch(/required/i);
  });
});

describe('dynamic URL helpers', () => {
  it('extracts and strips a trailing URL variable', () => {
    expect(extractUrlVariable('https://call.slowburnmethod.in/{{1}}')).toBe('1');
    expect(extractUrlVariable('https://call.slowburnmethod.in/{{booking_resume_path}}')).toBe('booking_resume_path');
    expect(extractUrlVariable('https://call.slowburnmethod.in/{{1}}/extra')).toBeNull();
    expect(stripUrlVariable('https://call.slowburnmethod.in/{{1}}')).toBe('https://call.slowburnmethod.in');
  });

  it('validates Meta dynamic https URLs', () => {
    expect(validateDynamicHttpsUrl('https://call.slowburnmethod.in/{{1}}', 'Button')).toBeNull();
    expect(validateDynamicHttpsUrl('https://call.slowburnmethod.in/{{booking_resume_path}}', 'Button')).toBeNull();
    expect(validateDynamicHttpsUrl('https://call.slowburnmethod.in/{{a}}/x', 'Button')).toMatch(/end of the URL/i);
    expect(validateDynamicHttpsUrl('https://call.slowburnmethod.in/{{1}}{{2}}', 'Button')).toMatch(/at most one/i);
    expect(validateDynamicHttpsUrl('http://slowburnmethod.in', 'Button')).toMatch(/https/i);
    expect(validateDynamicHttpsUrl('https://bit.ly/abc', 'Button')).toMatch(/shortener/i);
  });

  it('builds the canonical call path URL', () => {
    expect(buildDynamicCallPathUrl()).toBe('https://call.slowburnmethod.in/{{1}}');
  });
});

describe('validateWhatsAppTemplateForm', () => {
  function formWithBody(body: string) {
    const form = emptyWhatsAppTemplateFormContent();
    form.body = body;
    form.variables = body.includes('{{name}}') ? [{ name: 'name', example: 'Alex', leadField: 'name' }] : [];
    return form;
  }

  it('rejects body starting or ending with a variable', () => {
    expect(validateWhatsAppTemplateForm(formWithBody('{{name}} hello there'))).toMatch(/start/i);
    expect(validateWhatsAppTemplateForm(formWithBody('Hello {{name}}'))).toMatch(/end/i);
  });

  it('rejects adjacent variables and excess whitespace', () => {
    expect(validateWhatsAppTemplateForm(formWithBody('Hi {{name}}{{city}} today'))).toMatch(/adjacent/i);
    expect(validateWhatsAppTemplateForm(formWithBody('Hi    there friends'))).toMatch(/spaces/i);
    expect(validateWhatsAppTemplateForm(formWithBody('Hi\n\n\nthere'))).toMatch(/line breaks/i);
  });

  it('rejects http and shortened button URLs', () => {
    const form = formWithBody('Hello friend, please check in today.');
    form.buttons = [{ id: 'b1', type: 'url', text: 'Open', url: 'http://slowburnmethod.in' }];
    expect(validateWhatsAppTemplateForm(form)).toMatch(/https/i);

    form.buttons = [{ id: 'b1', type: 'url', text: 'Open', url: 'https://bit.ly/abc' }];
    expect(validateWhatsAppTemplateForm(form)).toMatch(/shortener/i);
  });

  it('accepts a dynamic URL button with {{1}} mapped to resume path', () => {
    const form = formWithBody('Hi {{name}}, finish booking your Lifestyle Audit Call today.');
    form.variables = [
      { name: 'name', example: 'Alex', leadField: 'first_name' },
      { name: '1', example: 'resume?token=preview', leadField: 'booking_resume_path' },
    ];
    form.buttons = [
      {
        id: 'b1',
        type: 'url',
        text: 'Complete payment',
        url: 'https://call.slowburnmethod.in/{{1}}',
      },
    ];
    expect(validateWhatsAppTemplateForm(form)).toBeNull();
  });

  it('accepts a valid nudge template', () => {
    const form = formWithBody(
      "Hey {{name}}! Haven't seen your logs for the last couple of days. Just a little nudge to do your check-in today."
    );
    expect(validateWhatsAppTemplate('RESET_3Days_missed', form)).toBeNull();
    expect(validateWhatsAppTemplate('reset_3days_missed', form)).toBeNull();
  });
});

describe('buildWhatsAppTemplateContent dynamic buttons', () => {
  it('emits button params with field for trailing {{1}}', () => {
    const form = emptyWhatsAppTemplateFormContent();
    form.body = 'Hi {{name}}, finish your booking now.';
    form.variables = [
      { name: 'name', example: 'Alex', leadField: 'first_name' },
      { name: '1', example: 'resume?token=preview', leadField: 'booking_resume_path' },
    ];
    form.buttons = [
      {
        id: 'b1',
        type: 'url',
        text: 'Complete payment',
        url: 'https://call.slowburnmethod.in/{{1}}',
      },
    ];

    const content = buildWhatsAppTemplateContent(form) as {
      body: { params: { name: string }[] };
      buttons: { params?: { name: string; example: string; field?: { name: string } }[] }[];
    };

    expect(content.body.params.map((p) => p.name)).toEqual(['name']);
    expect(content.buttons[0]?.params).toEqual([
      {
        name: '1',
        example: 'resume?token=preview',
        field: { name: 'booking_resume_path', module: 'contacts' },
      },
    ]);
  });

  it('round-trips URL var + lead field through parse', () => {
    const form = emptyWhatsAppTemplateFormContent();
    form.body = 'Hi there, finish your booking now.';
    form.variables = [{ name: '1', example: 'resume?token=preview', leadField: 'booking_resume_path' }];
    form.buttons = [
      {
        id: 'b1',
        type: 'url',
        text: 'Complete payment',
        url: 'https://call.slowburnmethod.in/{{1}}',
      },
    ];
    const content = buildWhatsAppTemplateContent(form);
    const parsed = parseWhatsAppTemplateContent(content);
    expect(parsed.buttons[0]?.url).toBe('https://call.slowburnmethod.in/{{1}}');
    const variable = parsed.variables.find((item) => item.name === '1');
    expect(variable?.leadField).toBe('booking_resume_path');
    expect(variable?.example).toBe('resume?token=preview');
  });

  it('hydrates lead field from param mappings over content examples', () => {
    const content = {
      body: {
        text: 'Hi {{1}}, welcome back.',
        params: [{ name: '1', example: 'Ravi' }],
      },
    };
    const parsed = parseWhatsAppTemplateContent(content, undefined, [
      { paramName: '1', leadField: 'first_name', defaultValue: 'Ravi' },
    ]);
    const variable = parsed.variables.find((item) => item.name === '1');
    expect(variable?.leadField).toBe('first_name');
    expect(variable?.example).toBe('Ravi');
  });
});
