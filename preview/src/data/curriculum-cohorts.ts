/**
 * Published cohort transitions, not an inference from an archive filename.
 * Keep the archive fingerprint and the official curriculum version separate.
 * Assessment components/weights and question-level mappings require their own
 * verified evidence; no percentages or syllabus coverage are inferred here.
 */
export type CurriculumCycle='lc'|'jc';
export type CurriculumTransition=Readonly<{
 cycle:'lc'; subjectId:string; introductionYear:number; lastLegacyExamYear:number;
 firstRevisedExamYear:number; sourceUrl:string; verifiedAt:string;
}>;
const verifiedAt='2026-12-10';
const official='https://www.curriculumonline.ie/senior-cycle/senior-cycle-subjects/';
function transition(subjectId:string,slug:string,introductionYear:number,lastLegacyExamYear:number):CurriculumTransition {
 return Object.freeze({cycle:'lc',subjectId,introductionYear,lastLegacyExamYear,firstRevisedExamYear:introductionYear+2,sourceUrl:official+slug+'/',verifiedAt});
}
export const curriculumTransitions:readonly CurriculumTransition[]=Object.freeze([
 transition('lc-physics','physics',2025,2026),
 transition('lc-chemistry','chemistry',2025,2026),
 transition('lc-biology','biology',2025,2026),
 transition('lc-business','business',2025,2026),
 transition('lc-geography','geography',2026,2027),
 transition('lc-physical-education','physical-education-specification',2026,2027),
 transition('lc-engineering','engineering',2026,2027),
 transition('lc-construction-technology','construction-studies',2026,2027),
 transition('lc-arabic','arabic',2025,2026)
]);
export type CurriculumResolution=Readonly<{
 status:'last-legacy-cohort'|'first-revised-cohort'|'expected-revised-cohort'|'unverified';
 examYear:number|null; transition:CurriculumTransition|null; officialUrl:string;
 versionId:string|null;
}>;
export function resolveCurriculum(cycle:CurriculumCycle,subjectId:string,examYear:unknown):CurriculumResolution {
 const year=typeof examYear==='number'&&Number.isInteger(examYear)&&examYear>=1900&&examYear<=2200?examYear:null;
 const found=curriculumTransitions.find(t=>t.cycle===cycle&&t.subjectId===subjectId)??null;
 const officialUrl=found?.sourceUrl??(cycle==='lc'?'https://www.curriculumonline.ie/senior-cycle/':'https://www.curriculumonline.ie/junior-cycle/');
 const base={examYear:year,transition:found,officialUrl};
 if(found&&year===found.lastLegacyExamYear)return {...base,status:'last-legacy-cohort',versionId:found.subjectId+'-legacy-through-'+year};
 if(found&&year===found.firstRevisedExamYear)return {...base,status:'first-revised-cohort',versionId:found.subjectId+'-introduced-'+found.introductionYear};
 // Only the school cohorts already in the two-year course at the source check
 // are projected. Do not silently classify later years or older exam papers.
 if(found&&year!==null&&year>found.firstRevisedExamYear&&year<=2028)return {...base,status:'expected-revised-cohort',versionId:null};
 return {...base,status:'unverified',versionId:null};
}
