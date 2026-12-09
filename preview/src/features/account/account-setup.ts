import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { applyPlannerCommand } from '../planner/planner-commands.ts';
import { applyAccountProfile, graduationYear } from './account-profile.ts';

export function setupSubjects(snapshot:LegacyStudySnapshot,names:string[]){
 if(snapshot.settings.onboarded===true)return {error:'This workspace is already set up.'} as const;
 if(!Array.isArray(names)||!names.length||names.length>30||names.some(name=>typeof name!=='string'||!name.trim()||name.trim().length>160))
  return {error:'Enter between one and thirty subject names.'} as const;
 if(snapshot.subjects!==undefined&&!Array.isArray(snapshot.subjects))return {error:'Existing subjects require recovery.'} as const;
 if(Array.isArray(snapshot.subjects)&&snapshot.subjects.length)return {error:'Existing subjects are retained. Manage them in the planner instead.'} as const;
 let current=snapshot;
 for(const name of names){
   const result=applyPlannerCommand(current,{kind:'save-subject',title:name});
   if('error' in result)return result;
   current=result.snapshot;
 }
 return {snapshot:{...current,settings:{...current.settings,onboarded:true}}};
}

export function parseSetupSubjects(text:string){return text.split(/\r?\n/).map(name=>name.trim()).filter(Boolean);}

export const onboardingSchools = [
  { id: 'st-andrews-college', name: "St Andrew's College" },
  { id: 'other', name: 'Other / not listed' }
] as const;

export type OnboardingDraft = {
  firstName: string; lastName: string; dob: string; yearGroup: string;
  schoolId: string; termStart: string; termEnd: string; subjects: string[];
};

/** Complete the legacy onboarding fields and optionally add subjects in one
 * revision-checked mutation. Existing school/timetable data is never rewritten.
 * Period mapping and school preset events belong to the planner workflow.
 */
export function finishAccountOnboarding(snapshot: LegacyStudySnapshot, draft: OnboardingDraft, now = new Date()) {
  if (snapshot.settings.onboarded === true) return { error: 'This workspace is already set up.' } as const;
  if (!draft.termStart || !draft.termEnd) return { error: 'Enter both school term dates.' } as const;
  const school = onboardingSchools.find(value => value.id === draft.schoolId);
  if (!school) return { error: 'Choose your school.' } as const;
  const existingSchool = snapshot.settings.schoolId;
  if (existingSchool !== undefined && existingSchool !== '' && existingSchool !== school.id)
    return { error: 'Existing school information must be reviewed before changing schools.' } as const;
  const assignments = snapshot.settings.periodAssignments;
  if (assignments !== undefined && !isRecord(assignments))
    return { error: 'Existing period assignments need recovery.' } as const;
  if ((!existingSchool || school.id === 'other') && assignments && Object.keys(assignments).length)
    return { error: 'Existing period assignments need review before choosing a school.' } as const;
  if (!Array.isArray(draft.subjects)) return { error: 'Invalid subject list.' } as const;
  if (snapshot.subjects !== undefined && !Array.isArray(snapshot.subjects))
    return { error: 'Existing subjects need recovery.' } as const;
  if (Array.isArray(snapshot.subjects) && snapshot.subjects.length && draft.subjects.length)
    return { error: 'Existing subjects are retained. Add further subjects in the planner.' } as const;
  const profile = applyAccountProfile(snapshot, {
    firstName: draft.firstName, lastName: draft.lastName, dob: draft.dob,
    yearGroup: draft.yearGroup, termStart: draft.termStart, termEnd: draft.termEnd
  }, now);
  if ('error' in profile) return profile;
  const year = graduationYear(draft.yearGroup, now);
  if (year === null) return { error: 'Choose a valid school year.' } as const;
  let current = profile.snapshot;
  if (draft.subjects.length) {
    const subjects = setupSubjects(current, draft.subjects);
    if ('error' in subjects) return subjects;
    current = subjects.snapshot;
  }
  return { snapshot: { ...current, settings: {
    ...current.settings, schoolId: school.id, schoolName: school.id === 'other' ? '' : school.name,
    graduationYear: current.settings.graduationYear ?? year,
    periodAssignments: assignments ?? {}, onboarded: true
  } } };
}
