/** Human-readable copy suffix: "Foo" → "Foo (copy)", "Foo (copy)" → "Foo (copy 2)". */
export function nextCopyName(name: string): string {
  const trimmed = name.trim() || 'Untitled';
  const match = /^(.*)\s+\(copy(?:\s+(\d+))?\)$/i.exec(trimmed);
  if (!match) {
    return `${trimmed} (copy)`;
  }
  const base = match[1].trim() || 'Untitled';
  const n = match[2] ? Number.parseInt(match[2], 10) + 1 : 2;
  return `${base} (copy ${n})`;
}

/**
 * Snake_case copy suffix for WhatsApp template names:
 * "foo" → "foo_copy", "foo_copy" → "foo_copy_2".
 */
export function nextWhatsAppCopyName(name: string): string {
  const trimmed = name.trim().replace(/_+$/g, '') || 'untitled';
  const match = /^(.*)_copy(?:_(\d+))?$/i.exec(trimmed);
  if (!match) {
    return `${trimmed}_copy`;
  }
  const base = match[1].replace(/_+$/g, '') || 'untitled';
  const n = match[2] ? Number.parseInt(match[2], 10) + 1 : 2;
  return `${base}_copy_${n}`;
}
