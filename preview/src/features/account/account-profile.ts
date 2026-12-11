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

/** Mirror the legacy term/exam-tail trigger, but refuse uncertain date data
 * rather than advancing an account whose academic year is not established. */
export function reviewSchoolYear(snapshot:LegacyStudySnapshot,today:string){
 const {termStart,termEnd,yearGroup}=snapshot.settings;
 if(snapshot.settings.onboarded!==true||typeof termStart!=='string'||typeof termEnd!=='string'||
  !validDate(today)||!validDate(termStart)||!validDate(termEnd)||termEnd<=termStart||
  typeof yearGroup!=='string'||!(yearGroups as readonly string[]).includes(yearGroup))return null;
 let effectiveEnd=termEnd;
 if(snapshot.exams!==undefined&&!Array.isArray(snapshot.exams))return null;
 for(const exam of (Array.isArray(snapshot.exams)?snapshot.exams:[])){
  if(!isRecord(exam)||exam.sittings!=null&&!Array.isArray(exam.sittings))return null;
  const dates=[exam.end];
  for(const sitting of (Array.isArray(exam.sittings)?exam.sittings:[])){
   if(!isRecord(sitting))return null;
   dates.push(sitting.date);
  }
  for(const date of dates){
   if(date==null||date==='')continue;
   if(typeof date!=='string'||!validDate(date))return null;
   if(date>effectiveEnd)effectiveEnd=date;
  }
 }
 if(today<=effectiveEnd)return null;
 const choices:readonly string[]=yearGroup==='3rd'?['4th','5th']:
  yearGroup==='6th'?['6th']: [yearGroups[yearGroups.findIndex(y=>y===yearGroup)+1]!];
 return {yearGroup,termStart,termEnd,effectiveEnd,choices};
}

/** Explicit carry-forward rollover. No events, exams, topic history, plans,
 * assignments or unknown data are removed. A new term may reactivate weekly
 * events; the user must review this before committing and edit the planner. */
export function advanceSchoolYear(snapshot:LegacyStudySnapshot,draft:{yearGroup:string;termStart:string;termEnd:string},today:string){
 const review=reviewSchoolYear(snapshot,today);
 if(!review)return {error:'The previous school year has not ended or its dates need review.'} as const;
 if(!review.choices.includes(draft.yearGroup))return {error:'Choose an eligible next school year.'} as const;
 if(!validDate(draft.termStart)||!validDate(draft.termEnd)||draft.termStart<=review.effectiveEnd||draft.termEnd<=draft.termStart||draft.termEnd<today)
  return {error:'Choose a new term after the previous term and exams, ending today or later.'} as const;
 const start=new Date(draft.termStart+'T12:00:00');
 const year=graduationYear(draft.yearGroup,start);
 if(year===null)return {error:'Choose valid new term dates.'} as const;
 const profile=applyAccountProfile(snapshot,draft,start);
 if('error' in profile)return profile;
 return {snapshot:{...profile.snapshot,settings:{...profile.snapshot.settings,graduationYear:year}}};
}
