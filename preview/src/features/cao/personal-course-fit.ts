import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {classifySubject,readSubjectProfile,subjectTaxonomy} from '../../data/subject-profile.ts';
import {bestSix,caoPoints,lcvpPoints} from './points.ts';
import {subjectOptions,assessMissingSubjects} from './subject-requirements.ts';
import type {UniversityCourse} from './university-model.ts';

const rows=(value:unknown):unknown[]=>Array.isArray(value)?value:[];
const languageIds=new Set(subjectTaxonomy.filter(t=>t.category==='language'&&!['english','irish'].includes(t.id)).map(t=>t.id));
const namedLanguages=new Set(['french','german','spanish','italian']);
const scienceIds=new Set(['biology','chemistry','physics','joint-science','agricultural-science']);
const aliases:Record<string,string>={'physics-chemistry':'joint-science','construction-studies':'construction'};
function activeSubjects(snapshot:LegacyStudySnapshot){
 const all=rows(snapshot.subjects);
 return all.flatMap(row=>{
  if(!isRecord(row)||typeof row.id!=='string'||!row.id||all.filter(s=>isRecord(s)&&s.id===row.id).length!==1)return [];
  const profile=readSubjectProfile({...row,id:row.id});
  if(!profile.active||!profile.examSubject||!profile.name.trim())return [];
  const taxonomy=subjectTaxonomy.find(t=>t.id===profile.taxonomyId)??classifySubject(profile.name);
  return [{id:profile.id,name:profile.name,taxonomy:taxonomy?.id??'',subjectId:taxonomy?aliases[taxonomy.id]??taxonomy.id:''}];
 });
}
export function savedSubjectSelection(snapshot:LegacyStudySnapshot){
 const subjects=activeSubjects(snapshot),ids=new Set(subjects.map(s=>s.subjectId).filter(Boolean));
 // Require a plausible, recognisable LC subject list before inferring absence.
 // A partially configured account or custom subject is not proof of absence.
 const usable=subjects.length>=5&&ids.size===subjects.length&&subjects.every(s=>!!s.taxonomy)&&ids.has('english');
 const hasLanguage=subjects.some(s=>languageIds.has(s.taxonomy));
 const missing=subjectOptions.filter(s=>s.id!=='third-language'&&s.id!=='lab-science'&&!ids.has(s.id)).map(s=>String(s.id));
 if(!hasLanguage)missing.push('third-language');
 else if(!subjects.some(s=>languageIds.has(s.taxonomy)&&!namedLanguages.has(s.taxonomy)))missing.push('other-language');
 if(![...scienceIds].some(s=>ids.has(s)))missing.push('lab-science');
 return {usable,subjects:subjects.map(s=>s.name),missing:usable?missing:[]};
}
export function shouldHideCourse(course:UniversityCourse,missing:readonly string[],hide:boolean){
 return hide&&missing.length>0&&assessMissingSubjects(course,missing).status==='required';
}
export type PointsEstimate={total:number;label:string;date:string;count:number};
export function latestCoursePoints(snapshot:LegacyStudySnapshot):PointsEstimate|null{
 const subjects=activeSubjects(snapshot),byId=new Map(subjects.map(s=>[s.id,s]));
 const all=rows(snapshot.exams),estimates:PointsEstimate[]=[];
 for(const raw of all){
  if(!isRecord(raw)||typeof raw.id!=='string'||!raw.id||all.filter(e=>isRecord(e)&&e.id===raw.id).length!==1||raw.assessmentType==='test'||!['christmas','summer','mock','lc','other'].includes(String(raw.kind))||!Array.isArray(raw.sittings))continue;
  const date=typeof raw.end==='string'?raw.end:typeof raw.start==='string'?raw.start:'';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||raw.sittings.length<6||raw.sittings.length>10)continue;
  const grades:{id:string;grade:string;maths:boolean}[]=[];const seenTaxonomy=new Set<string>();let valid=true;
  for(const s of raw.sittings){
   if(!isRecord(s)||typeof s.subjectId!=='string'||!isRecord(s.result)){valid=false;break;}
   const subject=byId.get(s.subjectId),r=s.result;
   if(!subject||!subject.taxonomy||seenTaxonomy.has(subject.taxonomy)){valid=false;break;}
   const grade=r.markingType==='lc'&&typeof r.level==='string'&&typeof r.band==='number'&&Number.isInteger(r.band)?r.level+r.band:'';
   // Only the existing LC grade table is used; don't extrapolate tests or percentages.
   if(!Object.hasOwn(caoPoints,grade)&&!(subject.taxonomy==='lcvp'&&Object.hasOwn(lcvpPoints,grade))){valid=false;break;}
   grades.push({id:subject.id,grade,maths:subject.taxonomy==='maths'});seenTaxonomy.add(subject.taxonomy);
  }
  if(!valid||grades.length<6)continue;
  try{const total=bestSix(grades).total;const label=typeof raw.name==='string'&&raw.name.trim()?raw.name:({christmas:'Christmas exams',summer:'Summer exams',mock:'Mock exams',lc:'Leaving Certificate',other:'School exams'} as Record<string,string>)[String(raw.kind)]??'School exams';estimates.push({total,label,date,count:grades.length});}catch{/* ambiguous results cannot supply an estimate */}
 }
 return estimates.sort((a,b)=>b.date.localeCompare(a.date)||b.count-a.count)[0]??null;
}
export function pointsGap(course:UniversityCourse,total:number|null,threshold:number){
 if(total===null||!Number.isInteger(total)||total<0||total>625||course.scoreType!=='cao_points'||course.points===null)return null;
 const gap=course.points-total;return gap>=threshold?gap:null;
}
