export type WhatsAppHeaderFormat = 'none' | 'text';

export type WhatsAppButtonType = 'url' | 'quick_reply' | 'phone';

export type WhatsAppLeadField =
  | ''
  | 'first_name'
  | 'last_name'
  | 'name'
  | 'email'
  | 'city'
  | 'country'
  | 'program_interest'
  | 'batch'
  | 'program_name'
  | 'take_control_plan'
  | 'cohort_name'
  | 'cohort_starts_on'
  | 'enrollment_status'
  | 'stars_available'
  | 'stars_value'
  | 'portal'
  | 'website'
  | 'coach_first_name'
  | 'coach_last_name'
  | 'coach_full_name'
  | 'coach_email'
  | 'coach_whatsapp'
  | 'booking_date'
  | 'booking_time'
  | 'booking_starts_at'
  | 'booking_ends_at'
  | 'booking_timezone'
  | 'booking_duration_minutes'
  | 'booking_meet_link'
  | 'booking_amount'
  | 'booking_reschedule_deadline'
  | 'booking_reschedule_url'
  | 'booking_resume_url'
  | 'booking_credit_expiry'
  | 'booking_program_url'
  | 'booking_reschedule_path'
  | 'booking_resume_path';

export type WhatsAppTemplateVariable = {
  name: string;
  example: string;
  leadField: WhatsAppLeadField;
};

export type WhatsAppTemplateButton = {
  id: string;
  type: WhatsAppButtonType;
  text: string;
  url?: string;
  phone?: string;
};

export type WhatsAppTemplateFormContent = {
  description: string;
  headerFormat: WhatsAppHeaderFormat;
  headerText: string;
  body: string;
  footer: string;
  variables: WhatsAppTemplateVariable[];
  buttons: WhatsAppTemplateButton[];
};

/** Shared catalog aligned with backend whatsAppLeadField catalog. */
export const WHATSAPP_VARIABLE_CATALOG: {
  field: Exclude<WhatsAppLeadField, ''>;
  token: string;
  label: string;
  insertLabel: string;
}[] = [
  { field: 'first_name', token: '{{first_name}}', label: 'Lead — first name', insertLabel: 'First name' },
  { field: 'last_name', token: '{{last_name}}', label: 'Lead — last name', insertLabel: 'Last name' },
  { field: 'name', token: '{{name}}', label: 'Lead — full name', insertLabel: 'Full name' },
  { field: 'email', token: '{{email}}', label: 'Lead — email', insertLabel: 'Email' },
  { field: 'city', token: '{{city}}', label: 'Lead — city', insertLabel: 'City' },
  { field: 'country', token: '{{country}}', label: 'Lead — country', insertLabel: 'Country' },
  {
    field: 'program_interest',
    token: '{{program_interest}}',
    label: 'Lead — program interest',
    insertLabel: 'Program interest',
  },
  { field: 'batch', token: '{{batch}}', label: 'Lead — batch', insertLabel: 'Batch' },
  { field: 'program_name', token: '{{program_name}}', label: 'Member — program name', insertLabel: 'Program name' },
  {
    field: 'take_control_plan',
    token: '{{take_control_plan}}',
    label: 'Member — Take Control plan (Coach Guided or Coach Led)',
    insertLabel: 'Take Control plan',
  },
  { field: 'cohort_name', token: '{{cohort_name}}', label: 'Member — cohort name', insertLabel: 'Cohort name' },
  {
    field: 'cohort_starts_on',
    token: '{{cohort_starts_on}}',
    label: 'Member — cohort start',
    insertLabel: 'Cohort start',
  },
  {
    field: 'enrollment_status',
    token: '{{enrollment_status}}',
    label: 'Member — enrollment status',
    insertLabel: 'Enrollment status',
  },
  {
    field: 'stars_available',
    token: '{{stars_available}}',
    label: 'Member — stars available to redeem',
    insertLabel: 'Stars available',
  },
  {
    field: 'stars_value',
    token: '{{stars_value}}',
    label: 'Member — star value (₹2 each)',
    insertLabel: 'Star value',
  },
  { field: 'portal', token: '{{portal}}', label: 'Link — portal', insertLabel: 'Portal link' },
  { field: 'website', token: '{{website}}', label: 'Link — website', insertLabel: 'Website link' },
  {
    field: 'coach_first_name',
    token: '{{coach_first_name}}',
    label: 'Coach — first name',
    insertLabel: 'Coach first name',
  },
  {
    field: 'coach_last_name',
    token: '{{coach_last_name}}',
    label: 'Coach — last name',
    insertLabel: 'Coach last name',
  },
  {
    field: 'coach_full_name',
    token: '{{coach_full_name}}',
    label: 'Coach — full name',
    insertLabel: 'Coach full name',
  },
  { field: 'coach_email', token: '{{coach_email}}', label: 'Coach — email', insertLabel: 'Coach email' },
  {
    field: 'coach_whatsapp',
    token: '{{coach_whatsapp}}',
    label: 'Coach — WhatsApp',
    insertLabel: 'Coach WhatsApp',
  },
  { field: 'booking_date', token: '{{booking_date}}', label: 'LA — booking date', insertLabel: 'Booking date' },
  { field: 'booking_time', token: '{{booking_time}}', label: 'LA — booking time', insertLabel: 'Booking time' },
  {
    field: 'booking_starts_at',
    token: '{{booking_starts_at}}',
    label: 'LA — starts at',
    insertLabel: 'Booking starts at',
  },
  {
    field: 'booking_ends_at',
    token: '{{booking_ends_at}}',
    label: 'LA — ends at',
    insertLabel: 'Booking ends at',
  },
  {
    field: 'booking_timezone',
    token: '{{booking_timezone}}',
    label: 'LA — timezone',
    insertLabel: 'Booking timezone',
  },
  {
    field: 'booking_duration_minutes',
    token: '{{booking_duration_minutes}}',
    label: 'LA — duration minutes',
    insertLabel: 'Booking duration',
  },
  {
    field: 'booking_meet_link',
    token: '{{booking_meet_link}}',
    label: 'LA — Meet link',
    insertLabel: 'Meet link',
  },
  { field: 'booking_amount', token: '{{booking_amount}}', label: 'LA — amount', insertLabel: 'Booking amount' },
  {
    field: 'booking_reschedule_deadline',
    token: '{{booking_reschedule_deadline}}',
    label: 'LA — reschedule deadline',
    insertLabel: 'Reschedule deadline',
  },
  {
    field: 'booking_reschedule_url',
    token: '{{booking_reschedule_url}}',
    label: 'LA — reschedule URL (full)',
    insertLabel: 'Reschedule URL',
  },
  {
    field: 'booking_resume_url',
    token: '{{booking_resume_url}}',
    label: 'LA — resume URL (full)',
    insertLabel: 'Resume URL',
  },
  {
    field: 'booking_credit_expiry',
    token: '{{booking_credit_expiry}}',
    label: 'LA — ₹750 credit expiry date',
    insertLabel: 'Credit expiry',
  },
  {
    field: 'booking_program_url',
    token: '{{booking_program_url}}',
    label: 'LA — Take Control programme URL',
    insertLabel: 'Programme URL',
  },
  {
    field: 'booking_reschedule_path',
    token: '{{booking_reschedule_path}}',
    label: 'LA — reschedule path for Meta URL button (host fixed)',
    insertLabel: 'Reschedule path',
  },
  {
    field: 'booking_resume_path',
    token: '{{booking_resume_path}}',
    label: 'LA — resume path for Meta URL button (host fixed)',
    insertLabel: 'Resume path',
  },
];

export const WHATSAPP_LEAD_FIELD_OPTIONS: { value: WhatsAppLeadField; label: string }[] = [
  { value: '', label: 'Custom (sample = default send value)' },
  ...WHATSAPP_VARIABLE_CATALOG.map((item) => ({ value: item.field as WhatsAppLeadField, label: item.label })),
];

export const WHATSAPP_INSERT_VARIABLE_OPTIONS = WHATSAPP_VARIABLE_CATALOG.map((item) => ({
  token: item.token,
  label: item.insertLabel,
  field: item.field,
}));

/** Path fields that belong on Meta dynamic URL buttons (host fixed, trailing {{1}}). */
export const WHATSAPP_URL_PATH_LEAD_FIELDS = new Set<WhatsAppLeadField>([
  'booking_resume_path',
  'booking_reschedule_path',
]);

export const CALL_PUBLIC_URL_HOST = 'https://call.slowburnmethod.in';

const VARIABLE_PATTERN = /\{\{([^}]+)\}\}/g;
const TRAILING_URL_VARIABLE_PATTERN = /\{\{\s*([^}]+?)\s*\}\}$/;

export function extractVariableNames(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(VARIABLE_PATTERN)) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    names.add(raw);
  }
  return [...names];
}

export function guessLeadField(variableName: string): WhatsAppLeadField {
  const normalized = variableName.toLowerCase().replace(/[\s-]/g, '_');
  // Bare {{name}} in greetings is almost always first name; full name uses {{full_name}}.
  // Check before the catalog — catalog maps the `name` field token to full name.
  if (normalized === 'name' || normalized === 'fullname') return 'first_name';
  if (normalized === 'full_name') return 'name';
  const catalogMatch = WHATSAPP_VARIABLE_CATALOG.find(
    (item) => item.field === normalized || item.token === `{{${normalized}}}`
  );
  if (catalogMatch) return catalogMatch.field;
  if (normalized === 'firstname' || normalized === 'fname') return 'first_name';
  if (normalized === 'lastname' || normalized === 'lname') return 'last_name';
  if (normalized === 'program') return 'program_interest';
  if (normalized === 'cohort') return 'cohort_name';
  if (normalized === 'starts_on' || normalized === 'start_date') return 'cohort_starts_on';
  if (normalized === 'status') return 'enrollment_status';
  if (normalized === 'stars' || normalized === 'available_stars') return 'stars_available';
  if (normalized === 'stars_amount' || normalized === 'star_value') return 'stars_value';
  if (normalized === 'take_control_tier' || normalized === 'coach_plan' || normalized === 'take_control_plan') {
    return 'take_control_plan';
  }
  if (normalized === 'portal_url') return 'portal';
  if (normalized === 'website_url') return 'website';
  return '';
}

export function defaultVariableExample(variableName: string, leadField: WhatsAppLeadField): string {
  if (leadField === 'first_name') return 'Alex';
  if (leadField === 'last_name') return 'Sharma';
  if (leadField === 'name') return 'Alex Sharma';
  if (leadField === 'email') return 'alex@example.com';
  if (leadField === 'city') return 'Mumbai';
  if (leadField === 'country') return 'India';
  if (leadField === 'program_interest' || leadField === 'program_name') return 'Take Control';
  if (leadField === 'take_control_plan') return 'Coach Led';
  if (leadField === 'batch' || leadField === 'cohort_name') return 'Cohort 12';
  if (leadField === 'cohort_starts_on') return '3 July 2026';
  if (leadField === 'enrollment_status') return 'Currently enrolled';
  if (leadField === 'stars_available') return '120';
  if (leadField === 'stars_value') return '₹240';
  if (leadField === 'portal') return 'https://portal.slowburnmethod.in';
  if (leadField === 'website') return 'https://slowburnmethod.in';
  if (leadField === 'booking_date') return '2026-12-05';
  if (leadField === 'booking_time') return '10:30';
  if (leadField === 'booking_starts_at') return '2026-12-05T10:30:00+05:30';
  if (leadField === 'booking_ends_at') return '2026-12-05T11:10:00+05:30';
  if (leadField === 'booking_timezone') return 'Asia/Kolkata';
  if (leadField === 'booking_duration_minutes') return '40';
  if (leadField === 'booking_meet_link') return 'https://meet.google.com/abc-defg-hij';
  if (leadField === 'booking_amount') return '₹750';
  if (leadField === 'booking_reschedule_deadline') return '4 Dec 2026, 10:30 AM IST';
  if (leadField === 'booking_reschedule_url') return 'https://call.slowburnmethod.in/reschedule?token=preview';
  if (leadField === 'booking_resume_url') return 'https://call.slowburnmethod.in/resume?token=preview';
  if (leadField === 'booking_credit_expiry') return '15th of December, 2026';
  if (leadField === 'booking_program_url') return 'https://slowburnmethod.in/take-control';
  if (leadField === 'booking_reschedule_path') return 'reschedule?token=preview';
  if (leadField === 'booking_resume_path') return 'resume?token=preview';
  if (leadField === 'coach_first_name') return 'Arul';
  if (leadField === 'coach_last_name') return 'Coach';
  if (leadField === 'coach_full_name') return 'Arul Coach';
  if (leadField === 'coach_email') return 'arul@slowburnmethod.in';
  if (leadField === 'coach_whatsapp') return '+919999999999';
  if (variableName.toLowerCase().includes('link') || variableName.toLowerCase().includes('url')) {
    return 'https://call.slowburnmethod.in';
  }
  return variableName.charAt(0).toUpperCase() + variableName.slice(1);
}

export function mergeVariablesFromText(text: string, existing: WhatsAppTemplateVariable[]): WhatsAppTemplateVariable[] {
  const names = extractVariableNames(text);
  const byName = new Map(existing.map((variable) => [variable.name, variable]));

  return names.map((name) => {
    const prior = byName.get(name);
    if (prior) return prior;
    const leadField = guessLeadField(name);
    return {
      name,
      leadField,
      example: defaultVariableExample(name, leadField),
    };
  });
}

/** Extract the single trailing URL variable name, or null. */
export function extractUrlVariable(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const all = extractVariableNames(trimmed);
  if (all.length === 0) return null;
  const trailing = trimmed.match(TRAILING_URL_VARIABLE_PATTERN);
  if (!trailing) return null;
  return trailing[1]?.trim() || null;
}

/** Remove a trailing {{var}} from a URL (leaves base host/path). */
export function stripUrlVariable(url: string): string {
  return url.trim().replace(TRAILING_URL_VARIABLE_PATTERN, '').replace(/\/+$/, '') || url.trim();
}

export function collectFormVariableSources(form: WhatsAppTemplateFormContent): string {
  const parts = [form.headerText, form.body, form.footer];
  for (const button of form.buttons) {
    if (button.type === 'url' && button.url) parts.push(button.url);
  }
  return parts.join('\n');
}

export function mergeVariablesFromForm(
  form: WhatsAppTemplateFormContent,
  existing: WhatsAppTemplateVariable[] = form.variables
): WhatsAppTemplateVariable[] {
  return mergeVariablesFromText(collectFormVariableSources(form), existing);
}

/** Build Meta-canonical dynamic URL for a path lead field. */
export function buildDynamicCallPathUrl(): string {
  return `${CALL_PUBLIC_URL_HOST}/{{1}}`;
}

export function isWhatsAppUrlPathLeadField(field: WhatsAppLeadField): boolean {
  return WHATSAPP_URL_PATH_LEAD_FIELDS.has(field);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readText(value: unknown): string {
  if (typeof value === 'string') return value;
  const record = asRecord(value);
  if (record && typeof record.text === 'string') return record.text;
  return '';
}

function leadFieldFromParam(param: Record<string, unknown>): WhatsAppLeadField {
  const field = asRecord(param.field);
  if (!field || typeof field.name !== 'string') return '';
  const name = field.name as WhatsAppLeadField;
  return WHATSAPP_LEAD_FIELD_OPTIONS.some((option) => option.value === name) ? name : '';
}

function parseVariablesFromParams(params: unknown): WhatsAppTemplateVariable[] {
  if (!Array.isArray(params)) return [];
  return params
    .map((item) => {
      const param = asRecord(item);
      if (!param || typeof param.name !== 'string') return null;
      return {
        name: param.name,
        example: typeof param.example === 'string' ? param.example : '',
        leadField: leadFieldFromParam(param),
      } satisfies WhatsAppTemplateVariable;
    })
    .filter((item): item is WhatsAppTemplateVariable => item != null);
}

function parseButtonsFromUnknown(buttons: unknown): {
  buttons: WhatsAppTemplateButton[];
  variables: WhatsAppTemplateVariable[];
} {
  if (!Array.isArray(buttons)) return { buttons: [], variables: [] };

  const parsed: WhatsAppTemplateButton[] = [];
  const variables: WhatsAppTemplateVariable[] = [];

  buttons.forEach((item, index) => {
    const button = asRecord(item);
    if (!button || typeof button.text !== 'string') return;

    const rawType = String(button.type ?? '').toUpperCase();
    let type: WhatsAppButtonType = 'quick_reply';
    if (rawType === 'URL' || rawType === 'url') type = 'url';
    if (rawType === 'PHONE_NUMBER' || rawType === 'phone' || rawType === 'PHONE') type = 'phone';

    const entry: WhatsAppTemplateButton = {
      id: `btn-${index}`,
      type,
      text: button.text,
    };
    if (typeof button.url === 'string') entry.url = button.url;
    if (typeof button.phone === 'string') entry.phone = button.phone;
    else if (typeof button.phone_number === 'string') entry.phone = button.phone_number;

    parsed.push(entry);
    variables.push(...parseVariablesFromParams(button.params));
  });

  return { buttons: parsed, variables };
}

function parseFromComponents(components: unknown[]): Partial<WhatsAppTemplateFormContent> {
  const partial: Partial<WhatsAppTemplateFormContent> = {
    headerFormat: 'none',
    headerText: '',
    body: '',
    footer: '',
    buttons: [],
  };

  for (const item of components) {
    const component = asRecord(item);
    if (!component) continue;
    const type = String(component.type ?? '').toUpperCase();

    if (type === 'BODY' && typeof component.text === 'string') {
      partial.body = component.text;
    }
    if (type === 'HEADER') {
      const format = String(component.format ?? 'TEXT').toUpperCase();
      if (format === 'TEXT' && typeof component.text === 'string') {
        partial.headerFormat = 'text';
        partial.headerText = component.text;
      }
    }
    if (type === 'FOOTER' && typeof component.text === 'string') {
      partial.footer = component.text;
    }
    if (type === 'BUTTONS') {
      const parsedButtons = parseButtonsFromUnknown(component.buttons);
      partial.buttons = parsedButtons.buttons;
      if (!partial.variables) partial.variables = [];
      partial.variables.push(...parsedButtons.variables);
    }
  }

  return partial;
}

export function emptyWhatsAppTemplateFormContent(): WhatsAppTemplateFormContent {
  return {
    description: '',
    headerFormat: 'none',
    headerText: '',
    body: '',
    footer: '',
    variables: [],
    buttons: [],
  };
}

export type WhatsAppParamMappingInput = {
  paramName: string;
  leadField?: string;
  defaultValue?: string;
};

/** Overlay saved param mappings onto parsed variables (source of truth for active templates). */
export function applyWhatsAppParamMappings(
  form: WhatsAppTemplateFormContent,
  mappings?: WhatsAppParamMappingInput[] | null
): WhatsAppTemplateFormContent {
  if (!mappings?.length) return form;

  const byName = new Map(
    mappings
      .filter((mapping) => mapping.paramName.trim())
      .map((mapping) => [mapping.paramName.trim(), mapping] as const)
  );
  if (byName.size === 0) return form;

  return {
    ...form,
    variables: form.variables.map((variable) => {
      const mapping = byName.get(variable.name);
      if (!mapping) return variable;

      const rawField = typeof mapping.leadField === 'string' ? mapping.leadField.trim() : '';
      const leadField = (
        WHATSAPP_LEAD_FIELD_OPTIONS.some((option) => option.value === rawField) ? rawField : ''
      ) as WhatsAppLeadField;
      const defaultValue = typeof mapping.defaultValue === 'string' ? mapping.defaultValue : '';

      return {
        ...variable,
        leadField,
        example: defaultValue || variable.example,
      };
    }),
  };
}

export function parseWhatsAppTemplateContent(
  content: unknown,
  runtimeParams?: unknown,
  paramMappings?: WhatsAppParamMappingInput[] | null
): WhatsAppTemplateFormContent {
  const form = emptyWhatsAppTemplateFormContent();
  const record = asRecord(content);
  if (!record) return applyWhatsAppParamMappings(form, paramMappings);

  if (typeof record.description === 'string') {
    form.description = record.description;
  }

  const bodyText = readText(record.body);
  if (bodyText) {
    form.body = bodyText;
  }

  const header = asRecord(record.header);
  if (header) {
    const format = String(header.format ?? 'TEXT').toUpperCase();
    if (format === 'TEXT') {
      form.headerFormat = 'text';
      form.headerText = readText(header);
    }
  }

  const footerText = readText(record.footer);
  if (footerText) {
    form.footer = footerText;
  }

  let buttonVariables: WhatsAppTemplateVariable[] = [];

  if (Array.isArray(record.components)) {
    const fromComponents = parseFromComponents(record.components);
    if (!form.body && fromComponents.body) form.body = fromComponents.body;
    if (fromComponents.headerFormat === 'text') {
      form.headerFormat = 'text';
      form.headerText = fromComponents.headerText ?? '';
    }
    if (!form.footer && fromComponents.footer) form.footer = fromComponents.footer;
    if (fromComponents.buttons?.length) form.buttons = fromComponents.buttons;
    if (fromComponents.variables?.length) buttonVariables = fromComponents.variables;
  }

  if (Array.isArray(record.buttons) && record.buttons.length > 0) {
    const parsedButtons = parseButtonsFromUnknown(record.buttons);
    form.buttons = parsedButtons.buttons;
    buttonVariables = [...buttonVariables, ...parsedButtons.variables];
  }

  const bodyRecord = asRecord(record.body);
  let variables = parseVariablesFromParams(record.params);
  if (variables.length === 0 && bodyRecord) {
    variables = parseVariablesFromParams(bodyRecord.params);
  }
  if (buttonVariables.length > 0) {
    const byName = new Map(variables.map((variable) => [variable.name, variable]));
    for (const variable of buttonVariables) {
      const prior = byName.get(variable.name);
      if (!prior) {
        byName.set(variable.name, variable);
        continue;
      }
      byName.set(variable.name, {
        name: variable.name,
        example: prior.example || variable.example,
        leadField: prior.leadField || variable.leadField,
      });
    }
    variables = [...byName.values()];
  }
  if (variables.length === 0 && Array.isArray(runtimeParams)) {
    variables = parseVariablesFromParams(runtimeParams);
  }
  form.variables = mergeVariablesFromForm({ ...form, variables }, variables);

  return applyWhatsAppParamMappings(form, paramMappings);
}

function buildParamField(leadField: WhatsAppLeadField): Record<string, string> | undefined {
  if (!leadField) return undefined;
  return { name: leadField, module: 'contacts' };
}

function variableByName(form: WhatsAppTemplateFormContent, name: string): WhatsAppTemplateVariable | undefined {
  return form.variables.find((variable) => variable.name === name);
}

function buildContentButtons(form: WhatsAppTemplateFormContent): Record<string, unknown>[] {
  return form.buttons
    .filter((button) => button.text.trim())
    .map((button) => {
      if (button.type === 'url') {
        const url = button.url?.trim() || 'https://slowburnmethod.in';
        const entry: Record<string, unknown> = {
          type: 'url',
          text: button.text.trim(),
          url,
        };
        const urlVar = extractUrlVariable(url);
        if (urlVar) {
          const variable = variableByName(form, urlVar);
          const leadField = variable?.leadField || guessLeadField(urlVar);
          const param: Record<string, unknown> = {
            name: urlVar,
            example: variable?.example.trim() || defaultVariableExample(urlVar, leadField),
          };
          const field = buildParamField(leadField);
          if (field) param.field = field;
          entry.params = [param];
        }
        return entry;
      }
      if (button.type === 'phone') {
        return {
          type: 'phone_number',
          text: button.text.trim(),
          phone_number: button.phone?.trim() || '',
        };
      }
      return {
        type: 'quick_reply',
        text: button.text.trim(),
      };
    });
}

function bodyVariableNames(form: WhatsAppTemplateFormContent): Set<string> {
  const names = new Set<string>();
  for (const name of extractVariableNames(form.body)) names.add(name);
  if (form.headerFormat === 'text') {
    for (const name of extractVariableNames(form.headerText)) names.add(name);
  }
  return names;
}

export function buildWhatsAppTemplateContent(form: WhatsAppTemplateFormContent): Record<string, unknown> {
  const content: Record<string, unknown> = {};

  if (form.description.trim()) {
    content.description = form.description.trim();
  }

  if (form.headerFormat === 'text' && form.headerText.trim()) {
    content.header = {
      format: 'text',
      text: form.headerText.trim(),
    };
  }

  const body: Record<string, unknown> = {
    text: form.body,
  };

  const bodyNames = bodyVariableNames(form);
  const params = form.variables
    .filter((variable) => variable.name.trim() && bodyNames.has(variable.name.trim()))
    .map((variable) => {
      const param: Record<string, unknown> = {
        name: variable.name.trim(),
        example: variable.example.trim() || defaultVariableExample(variable.name, variable.leadField),
      };
      const field = buildParamField(variable.leadField);
      if (field) param.field = field;
      return param;
    });

  if (params.length > 0) {
    body.params = params;
  }

  content.body = body;

  if (form.footer.trim()) {
    content.footer = {
      text: form.footer.trim(),
    };
  }

  const buttons = buildContentButtons(form);
  if (buttons.length > 0) {
    content.buttons = buttons;
  }

  return content;
}

export function buildWhatsAppRuntimeParams(_form: WhatsAppTemplateFormContent): unknown[] {
  return [];
}

export function renderWhatsAppPreviewText(
  form: WhatsAppTemplateFormContent,
  samples?: Record<string, string>
): {
  header?: string;
  body: string;
  footer?: string;
  buttons: { label: string; url?: string }[];
} {
  const sampleMap = new Map<string, string>();
  for (const variable of form.variables) {
    sampleMap.set(variable.name, variable.example.trim() || defaultVariableExample(variable.name, variable.leadField));
  }
  if (samples) {
    for (const [key, value] of Object.entries(samples)) {
      sampleMap.set(key, value);
    }
  }

  const substitute = (text: string) =>
    text.replace(VARIABLE_PATTERN, (_match, rawName: string) => {
      const name = rawName.trim();
      return sampleMap.get(name) ?? name;
    });

  return {
    header: form.headerFormat === 'text' && form.headerText.trim() ? substitute(form.headerText) : undefined,
    body: substitute(form.body),
    footer: form.footer.trim() ? substitute(form.footer) : undefined,
    buttons: form.buttons
      .filter((button) => button.text.trim())
      .map((button) => ({
        label: button.text.trim(),
        url: button.type === 'url' && button.url ? substitute(button.url) : undefined,
      })),
  };
}

/** Meta/Convonite template names: lowercase letters, digits, underscores only. */
const WHATSAPP_TEMPLATE_NAME_PATTERN = /^[a-z0-9_]+$/;
/** Named params (first_name) or Meta positional indexes (1, 2, …). */
const WHATSAPP_VARIABLE_NAME_PATTERN = /^([a-z][a-z0-9_]*|[1-9]\d*)$/;
const URL_SHORTENER_HOSTS = new Set([
  'bit.ly',
  'bitly.com',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'cutt.ly',
  'rebrand.ly',
  'rb.gy',
  'shorturl.at',
]);

/**
 * Normalize a template name as the user types: lowercase, spaces/hyphens → `_`,
 * strip anything that is not a-z / 0-9 / `_`, collapse repeated underscores.
 * Trailing underscore is kept while typing so `foo_` can become `foo_bar`.
 */
export function normalizeWhatsAppTemplateName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+/, '');
}

/** Final name written to the API (no leading/trailing underscores). */
export function finalizeWhatsAppTemplateName(raw: string): string {
  return normalizeWhatsAppTemplateName(raw).replace(/_+$/g, '');
}

export function validateWhatsAppTemplateName(name: string): string | null {
  const normalized = finalizeWhatsAppTemplateName(name);
  if (!normalized) {
    return 'Template name is required (lowercase letters, numbers, and underscores only).';
  }
  if (!WHATSAPP_TEMPLATE_NAME_PATTERN.test(normalized)) {
    return 'Template name must use only lowercase letters, numbers, and underscores (e.g. reset_3days_missed).';
  }
  if (normalized.length > 512) {
    return 'Template name must be 512 characters or fewer.';
  }
  return null;
}

function isBlockedUrlShortener(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    return URL_SHORTENER_HOSTS.has(host);
  } catch {
    return false;
  }
}

/** Validate static or Meta dynamic https URL (optional single trailing {{var}}). */
export function validateDynamicHttpsUrl(url: string, label: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return `${label} needs a URL.`;

  const vars = extractVariableNames(trimmed);
  if (vars.length > 1) {
    return `${label} can include at most one variable, appended at the end.`;
  }
  if (vars.length === 1) {
    const trailing = extractUrlVariable(trimmed);
    if (!trailing) {
      return `${label} variable must be at the end of the URL (e.g. https://host/{{1}}).`;
    }
    if (!WHATSAPP_VARIABLE_NAME_PATTERN.test(trailing)) {
      return `${label} variable {{${trailing}}} must be a lowercase name or positional index (e.g. 1).`;
    }
  }

  const base = vars.length === 1 ? stripUrlVariable(trimmed) : trimmed;
  // Meta requires the URL to be valid even without the variable — allow trailing slash.
  const baseForParse = base.endsWith('/') ? base : `${base}/`;
  let parsed: URL;
  try {
    parsed = new URL(baseForParse);
  } catch {
    return `${label} needs a valid https:// URL (with optional trailing {{1}}).`;
  }
  if (parsed.protocol !== 'https:') {
    return `${label} must use https:// (not ${parsed.protocol}//).`;
  }
  if (isBlockedUrlShortener(base)) {
    return `${label} cannot use a URL shortener. Use a full branded https link.`;
  }
  return null;
}

function validatePhoneNumber(phone: string, label: string): string | null {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!/^\+?\d{7,15}$/.test(digits)) {
    return `${label} needs a phone number with country code (7–15 digits, e.g. +919876543210).`;
  }
  return null;
}

export function validateWhatsAppTemplateForm(form: WhatsAppTemplateFormContent): string | null {
  const body = form.body;
  if (!body.trim()) {
    return 'Message body is required.';
  }
  if (body.length > 1024) {
    return 'Message body must be 1024 characters or fewer.';
  }
  if (/ {4,}/.test(body)) {
    return 'Message body cannot contain 4 or more consecutive spaces (Meta rejects this).';
  }
  if (/\n{3,}/.test(body)) {
    return 'Message body cannot contain more than two consecutive line breaks.';
  }

  const trimmedBody = body.trim();
  if (/^\{\{/.test(trimmedBody)) {
    return 'Message body cannot start with a variable. Add text before {{…}}.';
  }
  if (/\}\}$/.test(trimmedBody)) {
    return 'Message body cannot end with a variable. Add text after {{…}}.';
  }
  if (/\{\{[^}]+\}\}\s*\{\{/.test(body)) {
    return 'Variables cannot be adjacent. Add text between {{…}} placeholders.';
  }

  if (form.headerFormat === 'text') {
    const header = form.headerText.trim();
    if (!header) {
      return 'Header text is required when a text header is enabled.';
    }
    if (header.length > 60) {
      return 'Header text must be 60 characters or fewer.';
    }
    const headerVars = extractVariableNames(header);
    if (headerVars.length > 1) {
      return 'Header text can include at most one variable.';
    }
  }

  if (form.footer.trim().length > 60) {
    return 'Footer must be 60 characters or fewer.';
  }
  if (extractVariableNames(form.footer).length > 0) {
    return 'Footer cannot include variables.';
  }

  for (const variable of form.variables) {
    const varName = variable.name.trim();
    if (!WHATSAPP_VARIABLE_NAME_PATTERN.test(varName)) {
      return `Variable {{${varName}}} must be a lowercase name (e.g. first_name) or a positional index (e.g. 1).`;
    }
    if (!variable.example.trim()) {
      return `Add a sample value for {{${varName}}}. Meta requires examples for approval.`;
    }
  }

  const activeButtons = form.buttons.filter((button) => button.text.trim());
  if (activeButtons.length > 3) {
    return 'WhatsApp allows up to 3 buttons per template.';
  }

  for (const button of activeButtons) {
    const label = `Button "${button.text.trim()}"`;
    if (button.text.trim().length > 25) {
      return `${label} text must be 25 characters or fewer.`;
    }
    if (button.type === 'url') {
      const urlError = validateDynamicHttpsUrl(button.url ?? '', label);
      if (urlError) return urlError;
    }
    if (button.type === 'phone') {
      const phoneError = validatePhoneNumber(button.phone ?? '', label);
      if (phoneError) return phoneError;
    }
  }

  return null;
}

/** Validates name + content before save/submit to Convonite. */
export function validateWhatsAppTemplate(name: string, form: WhatsAppTemplateFormContent): string | null {
  return validateWhatsAppTemplateName(name) ?? validateWhatsAppTemplateForm(form);
}

export function newWhatsAppButtonId(): string {
  return `btn-${Math.random().toString(36).slice(2, 9)}`;
}
