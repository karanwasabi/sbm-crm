export const TAKE_CONTROL_TIER_FILTER_OPTIONS = [
  { value: '1', label: 'Tier 1' },
  { value: '2', label: 'Tier 2' },
] as const;

export function takeControlTierLabel(tier?: number | null): string | null {
  if (tier === 1) return 'Tier 1';
  if (tier === 2) return 'Tier 2';
  return null;
}

export function parseTakeControlTierFilters(raw?: string): string[] {
  if (!raw?.trim()) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const value = part.trim();
    if (value !== '1' && value !== '2') continue;
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}
