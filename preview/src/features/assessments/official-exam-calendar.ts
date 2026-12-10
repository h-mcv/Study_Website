import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate,readTime} from '../planner/planner-model.ts';
import {officialExams,courseworkSource,examSources} from '../../../../study-prep/content.js';
import {examCalendar} from '../../../../study-prep/model.js';
export type Cycle='lc'|'jc';
export type CalendarExam={id:string;subject:string;title:string;date:string;start:string;end:string;level?:string;custom?:boolean;cycle?:Cycle};
export type ExamFilter={subjects:string[];level:string};
export type CalendarCommand={kind:'filter';cycle:Cycle;year:number;filter:ExamFilter}|{kind:'add';cycle:Cycle;year:number;subject:string;title:string;date:string;start:string;end:string}|{kind:'remove';cycle:Cycle;year:number;id:string};
const text=(v:unknown)=>typeof v==='string'?v:'';
const validYear=(v:number)=>Number.isInteger(v)&&v>=2026&&v<=2035;
const validCycle=(v:unknown):v is Cycle=>v==='lc'||v==='jc';
const validLevel=(v:string)=>['','higher','ordinary','foundation'].includes(v);
const validSubject=(v:string)=>typeof v==='string'&&v.length>0&&v.length<=160;
function timeValid(start:string,end:string){return (!start||readTime(start)!==null&&readTime(start)!<1440)&&(!end||!!start&&readTime(end)!==null&&readTime(end)!<1440&&readTime(end)!>readTime(start)!);}
function customRow(v:unknown):CalendarExam|null{
 if(!isRecord(v)||!text(v.id)||!validCycle(v.cycle)||v.custom!==true||!validSubject(text(v.subject))||!text(v.title).trim()||text(v.title).length>100||!readDate(v.date)||typeof v.start!=='string'||typeof v.end!=='string'||!timeValid(v.start,v.end))return null;
 return {id:text(v.id),subject:text(v.subject),title:text(v.title),date:text(v.date),start:v.start,end:v.end,custom:true,cycle:v.cycle};
}
function officialRows(cycle:Cycle,year:number):CalendarExam[]{
 return officialExams(cycle,year).flatMap(row=>{const subject=text(row.subject),title=text(row.title),date=text(row.date),start=text(row.start),end=text(row.end),level=text(row.level);return subject&&title&&readDate(date)&&timeValid(start,end)?[{id:row.id,subject,title,date,start,end,...(level?{level}:{})}]:[];});
}
export function calendarSubjects(snapshot:LegacyStudySnapshot,rows:readonly CalendarExam[],cycle:Cycle='lc'){
 const labels=new Map<string,string>([...officialRows(cycle,2026),...rows].map(row=>[row.subject,row.subject==='maths'?'Mathematics':row.subject.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase())]));
 const active=new Set<string>();
 if(Array.isArray(snapshot.subjects))for(const s of snapshot.subjects){
  if(!isRecord(s)||!validSubject(text(s.taxonomyId||s.id))||!text(s.name))continue;
  const id=text(s.taxonomyId||s.id);
  labels.set(id,text(s.name));if(s.active!==false&&s.examSubject!==false)active.add(id);
 }
 return {options:[...labels].map(([id,label])=>({id,label})).sort((a,b)=>a.label.localeCompare(b.label)),active:[...active]};
}
export function readExamCalendar(snapshot:LegacyStudySnapshot,cycle:Cycle,year:number){
 if(!validCycle(cycle)||!validYear(year))throw Error('Invalid examination year or cycle.');
 const prep=isRecord(snapshot.examPrep)?snapshot.examPrep:{};
 const raw=Array.isArray(prep.exams)?prep.exams:[];
 const custom=raw.map(customRow).filter((row):row is CalendarExam=>!!row);
 const ids=new Map<string,number>();
 for(const row of raw)if(isRecord(row)&&typeof row.id==='string')ids.set(row.id,(ids.get(row.id)??0)+1);
 const valid=custom.filter(row=>ids.get(row.id)===1);
 const rows:CalendarExam[]=[...officialRows(cycle,year),...valid.filter(row=>row.cycle===cycle&&row.date.startsWith(String(year)))].sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
 const filters=isRecord(prep.examFilters)?prep.examFilters:{},value=filters[cycle+year];
 const filter:ExamFilter=isRecord(value)&&Array.isArray(value.subjects)&&value.subjects.every(v=>typeof v==='string')&&typeof value.level==='string'&&validLevel(value.level)?{subjects:[...new Set(value.subjects)],level:value.level}:{subjects:[],level:''};
 const detail=year===2026?'Historical timetable. Check the SEC publication for the full list.':year===2027&&cycle==='lc'?'Only selected provisional exams are included. Check the SEC for the final written timetable.':'No verified dates are included for this year and cycle. Add dates from the SEC timetable.';
 const source=year===2026?examSources[cycle]:year===2027&&cycle==='lc'?courseworkSource:'https://www.examinations.ie/';
 return {rows,filter,source,detail,skipped:raw.length-valid.length};
}
export function filterExamCalendar(rows:readonly CalendarExam[],filter:ExamFilter){return rows.filter(row=>(!filter.subjects.length||filter.subjects.includes(row.subject))&&(!filter.level||!row.level||row.level===filter.level));}
export function calendarFile(rows:CalendarExam[]){return examCalendar(rows);}
export function applyCalendarCommand(snapshot:LegacyStudySnapshot,command:CalendarCommand):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!validCycle(command.cycle)||!validYear(command.year)||snapshot.examPrep!==undefined&&!isRecord(snapshot.examPrep))return {error:'Saved exam preparation data needs review.'};
 const prep=isRecord(snapshot.examPrep)?snapshot.examPrep:{};
 if(prep.exams!==undefined&&!Array.isArray(prep.exams)||prep.examFilters!==undefined&&!isRecord(prep.examFilters))return {error:'Saved exam calendar needs review.'};
 const exams=Array.isArray(prep.exams)?prep.exams:[];
 let next:Record<string,unknown>={...prep};
 if(command.kind==='filter'){
  const filter=command.filter;
  if(!filter||!Array.isArray(filter.subjects)||filter.subjects.length>200||filter.subjects.some(s=>!validSubject(s))||!validLevel(filter.level))return {error:'Choose a valid subject filter.'};
  next={...next,examFilters:{...(isRecord(prep.examFilters)?prep.examFilters:{}),[command.cycle+command.year]:{subjects:[...new Set(filter.subjects)],level:filter.level}}};
 }else if(command.kind==='add'){
  if(!calendarSubjects(snapshot,[],command.cycle).options.some(row=>row.id===command.subject)||typeof command.title!=='string'||!command.title.trim()||command.title.length>100||!readDate(command.date)||!command.date.startsWith(String(command.year))||typeof command.start!=='string'||typeof command.end!=='string'||!timeValid(command.start,command.end))return {error:'Enter a valid exam date, title and times.'};
  next={...next,exams:[...exams,{id:crypto.randomUUID(),cycle:command.cycle,subject:command.subject,title:command.title.trim(),date:command.date,start:command.start,end:command.end,custom:true}]};
 }else if(command.kind==='remove'){
  const found=exams.filter(row=>isRecord(row)&&row.id===command.id);
  const row=found.length===1?customRow(found[0]):null;
  if(!row||row.cycle!==command.cycle||!row.date.startsWith(String(command.year)))return {error:'Choose one existing personal exam.'};
  next={...next,exams:exams.filter(row=>row!==found[0])};
 }else return {error:'Unknown calendar command.'};
 return {snapshot:{...snapshot,examPrep:next}};
}
