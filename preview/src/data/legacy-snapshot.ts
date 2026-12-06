type JsonRecord = Readonly<Record<string, unknown>>;

export type LegacyStudySnapshot = JsonRecord & { readonly settings: JsonRecord };

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asLegacyStudySnapshot(value: unknown): LegacyStudySnapshot | null {
  return isRecord(value) && isRecord(value.settings)
    ? { ...value, settings: value.settings }
    : null;
}

export function parseLegacyStudySnapshot(raw: string): LegacyStudySnapshot | null {
  try {
    return asLegacyStudySnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}
