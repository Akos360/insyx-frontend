// Undefined instead of NaN, so ?yearFrom=abc doesn't send "NaN" to the backend.
export function toFiniteNumber(raw: string): number | undefined {
  const n = Number(raw);
  return raw !== '' && Number.isFinite(n) ? n : undefined;
}

// Omits empty values (undefined, null, "", false) so shared URLs stay minimal.
export function toSearchParams(values: Record<string, string | number | boolean | undefined | null>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === '' || value === false) continue;
    params.set(key, String(value));
  }
  return params;
}
