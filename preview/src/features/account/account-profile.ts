import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';

export const yearGroups = ['1st','2nd','3rd','4th','5th','6th'] as const;
export const preferenceOptions = {
  intensity: ['light','moderate','intense'],
  timeOfDay: ['morning','afternoon','evening','flexible'],
  weekendBalance: ['weekday','weekend','even'],
  sessionLength: ['short','long','flexible'],
  pointsTarget: ['Under 300','300–399','400–499','500–599','600+']
} as const;

export type ProfilePatch = {
  firstName?: string; lastName?: string; dob?: string; yearGroup?: string;
  termStart?: string; termEnd?: string;
  studyPreferences?: Partial<Record<keyof typeof preferenceOptions | 'notes', string>>;
};

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}

export function graduationYear(year: string, now: Date) {
  const index = yearGroups.findIndex(value => value === year);
  if (index < 0 || !Number.isFinite(now.getTime())) return null;
  const start = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return start + 6 - index;
}

/** Update only explicitly reviewed fields. Preserve every unrelated setting and
 * historical graduation year unless the student explicitly corrects their year.
 */
export function applyAccountProfile(snapshot: LegacyStudySnapshot, patch: ProfilePatch, now = new Date()) {
  const settings = { ...snapshot.settings };
  for (const key of ['firstName','lastName'] as const) {
    if (patch[key] === undefined) continue;
    const value = patch[key];
    if (typeof value !== 'string' || value.trim().length > 160 || (key === 'firstName' && !value.trim()))
      return { error: 'Enter a first name and keep names under 161 characters.' } as const;
    settings[key] = value.trim();
  }
  if (patch.dob !== undefined) {
    const value = patch.dob;
    const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
    if (typeof value !== 'string' || (value && (!validDate(value) || value > today)))
      return { error: 'Enter a valid date of birth or leave it blank.' } as const;
    settings.dob = value;
  }
  if (patch.yearGroup !== undefined) {
    const year = graduationYear(patch.yearGroup, now);
    if (year === null) return { error: 'Choose a valid school year.' } as const;
    if (settings.yearGroup !== patch.yearGroup) {
      settings.yearGroup = patch.yearGroup;
      settings.graduationYear = year;
    }
  }
  if (patch.termStart !== undefined || patch.termEnd !== undefined) {
    const start = patch.termStart ?? settings.termStart ?? '';
    const end = patch.termEnd ?? settings.termEnd ?? '';
    if (typeof start !== 'string' || typeof end !== 'string' ||
      (start && !validDate(start)) || (end && !validDate(end)) ||
      (start && end && end <= start))
      return { error: 'Enter valid term dates with the end after the start.' } as const;
    if (patch.termStart !== undefined) settings.termStart = start;
    if (patch.termEnd !== undefined) settings.termEnd = end;
  }
  if (patch.studyPreferences !== undefined) {
    if (!isRecord(patch.studyPreferences) || (settings.studyPreferences !== undefined && !isRecord(settings.studyPreferences)))
      return { error: 'Existing study preferences need review.' } as const;
    const next = { ...settings.studyPreferences as Record<string, unknown> | undefined };
    for (const key of Object.keys(preferenceOptions) as (keyof typeof preferenceOptions)[]) {
      const value = patch.studyPreferences[key];
      if (value === undefined) continue;
      if (value !== '' && !(preferenceOptions[key] as readonly string[]).includes(value))
        return { error: 'Choose a supported study preference.' } as const;
      next[key] = value;
    }
    const notes = patch.studyPreferences.notes;
    if (notes !== undefined) {
      if (typeof notes !== 'string' || notes.length > 4000) return { error: 'Keep study preference notes under 4001 characters.' } as const;
      next.notes = notes;
    }
    settings.studyPreferences = next;
  }
  return { snapshot: { ...snapshot, settings } };
}
