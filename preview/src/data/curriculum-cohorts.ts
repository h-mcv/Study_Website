/**
 * Official subject directory and NCCA redevelopment schedule, checked 10 Dec 2026.
 * Planned dates are never treated as enacted curricula. An archived PDF's
 * fingerprint is independent of its applicability to a particular cohort.
 */
import {courseSpecs,findCourseSpec} from '../features/classes/course-catalogue.ts';
export type CurriculumCycle='lc'|'jc';
export type CurriculumTransition=Readonly<{
 cycle:'lc'; subjectId:string; introductionYear:number; lastLegacyExamYear:number;
 firstRevisedExamYear:number; sourceUrl:string; verifiedAt:string;
}>;
export const curriculumCheckedAt='2026-12-10';
export const redevelopmentScheduleUrl='https://ncca.ie/en/senior-cycle/senior-cycle-redevelopment/schedule-of-senior-cycle-subjects-for-redevelopment/';
const senior='https://www.curriculumonline.ie/senior-cycle/senior-cycle-subjects/';
const junior='https://www.curriculumonline.ie/junior-cycle/junior-cycle-subjects/';
type Rollout='introduced'|'published-future'|'planned'|'new-pilot'|'retirement-planned';
type Schedule=Readonly<{year:number;status:Rollout}>;
export type CurriculumSubject=Readonly<{cycle:CurriculumCycle;id:string;name:string;officialUrl:string;aliases:readonly string[];schedule:Schedule|null}>;
const lcRows:readonly [string,string,number,Rollout][]=[
 ['lc-accounting','accounting',2027,'planned'],
 ['lc-agricultural-science','agricultural-science',2027,'published-future'],
 ['lc-ancient-greek','ancient-greek',2025,'introduced'],
 ['lc-applied-mathematics','applied-mathematics',2029,'planned'],
 ['lc-arabic','arabic',2025,'introduced'],
 ['lc-art','art',2028,'planned'],
 ['lc-biology','biology',2025,'introduced'],
 ['lc-business','business',2025,'introduced'],
 ['lc-chinese','mandarin-chinese',2029,'planned'],
 ['lc-classical-studies','classical-studies',2029,'planned'],
 ['lc-chemistry','chemistry',2025,'introduced'],
 ['lc-computer-science','computer-science',2027,'published-future'],
 ['lc-construction-technology','construction-studies',2026,'introduced'],
 ['lc-dcg','applied-graphics-and-design',2027,'published-future'],
 ['lc-drama-film-theatre','drama-film-and-theatre-studies',2025,'new-pilot'],
 ['lc-economics','economics',2028,'planned'],
 ['lc-english','english',2028,'planned'],
 ['lc-engineering','engineering',2026,'introduced'],
 ['lc-french','french',2028,'planned'],
 ['lc-german','german',2028,'planned'],
 ['lc-geography','geography',2026,'introduced'],
 ['lc-hebrew','hebrew-studies',2029,'retirement-planned'],
 ['lc-history','history',2027,'published-future'],
 ['lc-home-economics','home-economics',2028,'planned'],
 ['lc-irish','gaeilge',2028,'planned'],
 ['lc-italian','italian',2028,'planned'],
 ['lc-latin','latin',2025,'introduced'],
 ['lc-lithuanian','lithuanian',2029,'planned'],
 ['lc-mathematics','mathematics',2028,'planned'],
 ['lc-music','music',2027,'published-future'],
 ['lc-physics','physics',2025,'introduced'],
 ['lc-physics-chemistry','chemical-and-physical-science',2027,'published-future'],
 ['lc-physical-education','physical-education-specification',2026,'introduced'],
 ['lc-polish','polish',2029,'planned'],
 ['lc-politics-society','politics-and-society',2028,'planned'],
 ['lc-portuguese','portuguese',2029,'planned'],
 ['lc-religious-education','religious-education',2029,'planned'],
 ['lc-russian','russian',2029,'planned'],
 ['lc-spanish','spanish',2028,'planned'],
 ['lc-technology','technology',2028,'planned'],
 ['lc-climate-action','climate-action-and-sustainable-development',2025,'new-pilot'],
 ['lc-japanese','japanese',2029,'planned'],
 ['lc-lcvp','',2026,'introduced']
];
const extraNames:Readonly<Record<string,string>>={'lc-japanese':'Japanese','lc-lcvp':'Life, Community and Work / LCVP'};
const extraAliases:Readonly<Record<string,readonly string[]>>={
 'lc-construction-technology':['construction studies'],'lc-chinese':['mandarin chinese','mandarin'],
 'lc-dcg':['design and communications graphics'],'lc-physics-chemistry':['chemical and physical science','physical science'],
 'lc-hebrew':['hebrew studies'],'lc-japanese':['japanese'],'lc-lcvp':['lcvp','link modules','life community and work']
};
const jcRows:readonly [string,string,string,readonly string[]][]=[
 ['jc-applied-technology','Applied Technology','applied-technology',['technology']],
 ['jc-business','Business Studies','business-studies',['business']],
 ['jc-classics','Classics','classics',['classical studies','latin','ancient greek']],
 ['jc-engineering','Engineering','engineering',[]],
 ['jc-english','English','english',[]],
 ['jc-irish','Irish','gaeilge',['gaeilge','irish t1','irish t2','irish l1','irish l2']],
 ['jc-geography','Geography','geography',['geo']],
 ['jc-graphics','Graphics','graphics',['technical graphics']],
 ['jc-history','History','history',[]],
 ['jc-home-economics','Home Economics','home-economics',['home ec']],
 ['jc-jewish-studies','Jewish Studies','jewish-studies',[]],
 ['jc-mathematics','Mathematics','mathematics',['maths','math']],
 ['jc-modern-foreign-languages','Modern Foreign Languages','modern-foreign-languages',['mfl']],
 ['jc-french','French','modern-foreign-languages',[]],
 ['jc-german','German','modern-foreign-languages',[]],
 ['jc-spanish','Spanish','modern-foreign-languages',[]],
 ['jc-italian','Italian','modern-foreign-languages',[]],
 ['jc-music','Music','music',[]],
 ['jc-religious-education','Religious Education','religious-education',['religion']],
 ['jc-science','Science','science',[]],
 ['jc-art','Visual Art','visual-art',['art','art craft design']],
 ['jc-wood-technology','Wood Technology','wood-technology',['woodwork']]
];
export const curriculumSubjects:readonly CurriculumSubject[]=Object.freeze([
 ...lcRows.map(([id,slug,year,status])=>{
  const archive=courseSpecs.find(s=>s.id===id);
  return Object.freeze({cycle:'lc' as const,id,name:archive?.name??extraNames[id]??id,officialUrl:slug?senior+slug+'/':'https://www.curriculumonline.ie/senior-cycle/leaving-certificate-vocational-programme-%28lcvp%29/',aliases:Object.freeze([...(archive?.aliases??[]),...(extraAliases[id]??[])]),schedule:Object.freeze({year,status})});
 }),
 ...jcRows.map(([id,name,slug,aliases])=>Object.freeze({cycle:'jc' as const,id,name,officialUrl:junior+slug+'/',aliases:Object.freeze([...aliases]),schedule:null}))
]);
const normal=(s:string)=>s.toLowerCase().replace(/&/g,' and ').replace(/\b(leaving certificate|leaving cert|junior cycle|junior cert|higher level|ordinary level|higher|ordinary|hl|ol|lc|jc)\b/g,' ').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
export function findCurriculumSubject(cycle:CurriculumCycle,name:string):CurriculumSubject|null {
 const key=normal(name);
 if(!key)return null;
 const matches=curriculumSubjects.filter(s=>s.cycle===cycle&&[s.id,s.name,...s.aliases].some(alias=>normal(alias)===key));
 if(matches.length===1)return matches[0]!;
 if(cycle==='lc'&&!matches.length){const archive=findCourseSpec(name);if(archive)return curriculumSubjects.find(s=>s.id===archive.id)??null;}
 return null;
}
export const curriculumTransitions:readonly CurriculumTransition[]=Object.freeze(curriculumSubjects.flatMap(s=>{
 if(s.cycle!=='lc'||s.schedule?.status!=='introduced')return [];
 const year=s.schedule.year;
 return [Object.freeze({cycle:'lc' as const,subjectId:s.id,introductionYear:year,lastLegacyExamYear:year+1,firstRevisedExamYear:year+2,sourceUrl:s.officialUrl,verifiedAt:curriculumCheckedAt})];
}));
export type CurriculumResolution=Readonly<{
 status:'last-legacy-cohort'|'first-revised-cohort'|'expected-revised-cohort'|'planned-transition'|'unverified';
 examYear:number|null; transition:CurriculumTransition|null; subject:CurriculumSubject|null; officialUrl:string;
 versionId:string|null;
}>;
export function resolveCurriculum(cycle:CurriculumCycle,subjectId:string,examYear:unknown):CurriculumResolution {
 const year=typeof examYear==='number'&&Number.isInteger(examYear)&&examYear>=1900&&examYear<=2200?examYear:null;
 const subject=curriculumSubjects.find(s=>s.cycle===cycle&&s.id===subjectId)??null;
 const found=curriculumTransitions.find(t=>t.cycle===cycle&&t.subjectId===subjectId)??null;
 const officialUrl=subject?.officialUrl??(cycle==='lc'?'https://www.curriculumonline.ie/senior-cycle/':'https://www.curriculumonline.ie/junior-cycle/');
 const base={examYear:year,transition:found,subject,officialUrl};
 if(found&&year===found.lastLegacyExamYear)return {...base,status:'last-legacy-cohort',versionId:found.subjectId+'-legacy-through-'+year};
 if(found&&year===found.firstRevisedExamYear)return {...base,status:'first-revised-cohort',versionId:found.subjectId+'-introduced-'+found.introductionYear};
 if(found&&year!==null&&year>found.firstRevisedExamYear&&year<=2028)return {...base,status:'expected-revised-cohort',versionId:null};
 if(subject?.schedule&&subject.schedule.status!=='introduced'&&year!==null)return {...base,status:'planned-transition',versionId:null};
 return {...base,status:'unverified',versionId:null};
}
export type AssessmentComponent=Readonly<{id:string;label:string;weightPercent:number;kind:'written'|'additional'}>;
type AssessmentLevel='H'|'O'|'common';
export type CurriculumAssessment=Readonly<{versionId:string;levels:readonly AssessmentLevel[];components:readonly AssessmentComponent[];sourceUrl:string;verifiedAt:string}>;
type ComponentInput=readonly [string,string,number,'written'|'additional'];
function assessment(id:string,year:number,levels:readonly AssessmentLevel[],components:readonly ComponentInput[],sourceUrl:string):CurriculumAssessment {
 return Object.freeze({versionId:id+'-introduced-'+year,levels:Object.freeze([...levels]),components:Object.freeze(components.map(([id,label,weightPercent,kind])=>Object.freeze({id,label,weightPercent,kind}))),sourceUrl,verifiedAt:curriculumCheckedAt});
}
function pair(id:string,year:number,additional:string,weight:number,sourceUrl:string,levels:readonly AssessmentLevel[]=['H','O']){
 return assessment(id,year,levels,[['written','Written examination',100-weight,'written'],['additional',additional,weight,'additional']],sourceUrl);
}
// Only component tables reviewed directly in official specifications or
// assessment guidelines. Arabic distinguishes levels and written subparts.
export const curriculumAssessments:readonly CurriculumAssessment[]=Object.freeze([
 pair('lc-physics',2025,'Physics in Practice Investigation',40,'https://curriculumonline.ie/getmedia/661fe09e-2b93-4f55-b548-ff87d7e38331/AAC_Guidelines_Physics_Final.pdf#page=4'),
 pair('lc-business',2025,'Business Alive Investigative Study',40,'https://www.curriculumonline.ie/getmedia/875b16f7-be29-4fc0-acec-42eefcb88f75/AAC_Guidelines_LCBusiness_November-2024_EN.pdf#page=5'),
 pair('lc-biology',2025,'Biology in Practice Investigation',40,'https://www.curriculumonline.ie/getmedia/fc6493fa-f5d7-4c8e-9c82-3fcd268ce1ba/AAC_Guidelines_Biology_Final.pdf#page=3'),
 pair('lc-chemistry',2025,'Chemistry in Practice Investigation',40,'https://curriculumonline.ie/getmedia/aa7e3dd7-c156-49d2-9b2e-51cbc49c9d7e/SC-Chemistry-Specification-EN.pdf#page=38'),
 pair('lc-ancient-greek',2025,'Research study',40,'https://curriculumonline.ie/getmedia/beade839-3da7-4e3d-8b32-8333a4f80ba0/SC-Ancient-Greek-Spec-ENG.pdf#page=24'),
 pair('lc-latin',2025,'Research study',40,'https://www.curriculumonline.ie/getmedia/79ddb17e-6160-4045-b159-40899260c230/SC-Latin-Spec-EN.pdf#page=24'),
 assessment('lc-arabic',2025,['H'],[['oral','Oral examination',30,'additional'],['aural','Aural examination',25,'additional'],['reading','Written examination – reading',25,'written'],['writing','Written examination – writing',20,'written']],'https://www.curriculumonline.ie/getmedia/ca3539e8-068d-4dda-9734-bccb04eb5144/SC_Arabic_Curriculum_Specification_EN.pdf#page=27'),
 assessment('lc-arabic',2025,['O'],[['oral','Oral examination',25,'additional'],['aural','Aural examination',30,'additional'],['reading','Written examination – reading',30,'written'],['writing','Written examination – writing',15,'written']],'https://www.curriculumonline.ie/getmedia/ca3539e8-068d-4dda-9734-bccb04eb5144/SC_Arabic_Curriculum_Specification_EN.pdf#page=27'),
 pair('lc-geography',2026,'Applied Geography Project',40,'https://www.curriculumonline.ie/getmedia/837bf939-b559-4b45-8c94-5590d8710083/SC-Geography-Spec-ENG-INT.pdf#page=23'),
 pair('lc-engineering',2026,'Design and manufacture project',50,'https://curriculumonline.ie/getmedia/2e897923-e0dc-4f3b-ac42-f8501226c8ab/SC-Engineering-Spec-ENG-INT.pdf#page=25'),
 pair('lc-physical-education',2026,'Physical Education Project',50,'https://www.curriculumonline.ie/getmedia/e3c33f7c-a88b-4050-bed3-c892ec995ba2/SC-PE-Spec-ENG-INT.pdf#page=22'),
 assessment('lc-construction-technology',2026,['H','O'],[['written','Written examination',50,'written'],['environment','Exploring the Constructed Environment',30,'additional'],['craft','Craft Skills Assessment',20,'additional']],'https://curriculumonline.ie/getmedia/8a5f525f-b3d4-4d0d-ae60-11fed5c4076c/SC-Construction-Technology-Spec-ENG.pdf#page=27'),
 pair('lc-lcvp',2026,'Portfolio in Action',60,'https://www.curriculumonline.ie/getmedia/f6802fdb-582a-4380-905f-ee47b4edbaf2/SC-LCW-Spec-ENG-INT.pdf#page=31',['common'])
]);
export function resolveCurriculumAssessment(resolution:CurriculumResolution,level:unknown):CurriculumAssessment|null {
 if(!resolution.versionId||(level!=='H'&&level!=='O'&&level!=='common'))return null;
 return curriculumAssessments.find(a=>a.versionId===resolution.versionId&&a.levels.includes(level))??null;
}
