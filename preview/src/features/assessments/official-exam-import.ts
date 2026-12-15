import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readSubjectProfile} from '../../data/subject-profile.ts';
import {readDate} from '../planner/planner-model.ts';
import {invalidatePlans} from '../classes/class-topic-commands.ts';
import published from './official-exam-timetables.json' with {type:'json'};

export type OfficialCycle='lc'|'jc';
export type OfficialSession={id:string;subject:string;title:string;date:string;start:string;end:string;levels:string[];optional?:boolean};
const rows=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const str=(v:unknown)=>typeof v==='string'?v:'';
const validTime=(v:unknown)=>typeof v==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
export function officialSessions(value:unknown,year:number):OfficialSession[]|null{
 if(!Array.isArray(value)||!value.length)return null;
 const ids=new Set<string>(),out:OfficialSession[]=[];
 for(const r of value){
  if(!isRecord(r)||typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.subject!=='string'||!r.subject||typeof r.title!=='string'||!r.title||typeof r.date!=='string'||!readDate(r.date)||!r.date.startsWith(String(year)+'-')||typeof r.start!=='string'||typeof r.end!=='string'||!validTime(r.start)||!validTime(r.end)||r.start>=r.end||!Array.isArray(r.levels)||!r.levels.length||r.levels.some(x=>!['H','O','F','common'].includes(x))||new Set(r.levels).size!==r.levels.length||r.levels.includes('common')&&r.levels.length!==1||r.optional!==undefined&&typeof r.optional!=='boolean')return null;
  ids.add(r.id);out.push({id:r.id,subject:r.subject,title:r.title,date:r.date,start:r.start,end:r.end,levels:r.levels as string[],...(r.optional===true?{optional:true}:{})});
 }
 return out.sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
}
export function officialExamYear(snapshot:LegacyStudySnapshot,cycle:OfficialCycle){
 const value=snapshot.settings.graduationYear;
 const year=typeof value==='number'||typeof value==='string'&&/^\d{4}$/.test(value)?Number(value):NaN;
 if(!Number.isInteger(year)||year<2026||year>2100)return null;
 // The account's graduation year is the sixth-year year, including on StudyJC.
 return cycle==='jc'?year-3:year;
}
export function officialExamCandidate(snapshot:LegacyStudySnapshot,cycle:OfficialCycle,today:string,catalog:unknown=published){
 const year=officialExamYear(snapshot,cycle);
 if(!year||!readDate(today)||!isRecord(catalog)||catalog.schemaVersion!==1||!Array.isArray(catalog.timetables)||snapshot.exams!==undefined&&!Array.isArray(snapshot.exams))return null;
 const matches=catalog.timetables.filter(t=>isRecord(t)&&t.cycle===cycle&&t.year===year);
 const timetable=matches.length===1&&isRecord(matches[0])?matches[0]:null;
 if(!timetable||timetable.status!=='published'||typeof timetable.source!=='string'||!timetable.source.startsWith('https://www.examinations.ie/')||typeof timetable.publishedDate!=='string'||!readDate(timetable.publishedDate)||timetable.publishedDate>today)return null;
 const sessions=officialSessions(timetable.sessions,year);
 if(!sessions||!sessions.some(s=>s.date>=today))return null;
 const id='sec-'+cycle+'-'+year,exams=rows(snapshot.exams);
 if(exams.some(e=>isRecord(e)&&(e.id===id||e.kind===cycle&&str(e.start).startsWith(String(year)+'-'))))return null;
 const subjects=rows(snapshot.subjects),sittings=subjects.flatMap(s=>{
  if(!isRecord(s)||typeof s.id!=='string'||!s.id||subjects.filter(x=>isRecord(x)&&x.id===s.id).length!==1)return [];
  const profile=readSubjectProfile({...s,id:s.id});
  if(!profile.active||!profile.examSubject||!profile.taxonomyId)return [];
  const papers=sessions.filter(p=>p.subject===profile.taxonomyId&&!p.optional&&(p.levels.includes('common')||p.levels.includes(profile.level)));
  const first=papers[0];
  if(!first)return [];
  return [{id:id+'-'+profile.id,subjectId:profile.id,date:first.date,time:first.start,end:first.end,notes:papers.map(p=>p.title+' · '+p.date+' · '+p.start+'–'+p.end).join('\n'),topics:[],topicsUnknown:true,officialSessions:papers}];
 });
 if(!sittings.length)return null;
 const dates=sittings.flatMap(s=>s.officialSessions.map(p=>p.date)).sort();
 const start=dates[0],end=dates.at(-1);
 if(!start||!end||end<today)return null;
 return {id,assessmentType:'exam',kind:cycle,name:(cycle==='lc'?'Leaving Certificate ':'Junior Cycle ')+year,start,end,sittings,officialSource:timetable.source,officialYear:year};
}
export function applyOfficialExamImport(snapshot:LegacyStudySnapshot,cycle:OfficialCycle,year:number,today:string,catalog:unknown=published):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(officialExamYear(snapshot,cycle)!==year)return {error:'The official exam does not match your examination year.'};
 const exam=officialExamCandidate(snapshot,cycle,today,catalog);
 if(!exam)return {error:'No new published timetable matches your subjects.'};
 const plans=invalidatePlans(snapshot.studyPlans,today);
 if('error' in plans)return {error:plans.error??'Study plans need review.'};
 return {snapshot:{...snapshot,exams:[...rows(snapshot.exams),exam],...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
}
