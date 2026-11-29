export function formatNumber(value: unknown, fractionDigits?: number) {
  const numberValue = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numberValue)) return String(value ?? '');
  const fixed =
    fractionDigits === undefined ? numberValue : Number(numberValue.toFixed(fractionDigits));
  return fixed.toLocaleString('en-US', {
    maximumFractionDigits: fractionDigits ?? 3,
  });
}

export function percent(value: unknown, digits = 2) {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return 'N/A';
  return `${(numberValue * 100).toFixed(digits).replace(/\.?0+$/, '')}%`;
}

export function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

