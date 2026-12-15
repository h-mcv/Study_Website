import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readPlannerData} from '../planner/backup-planner.ts';
import {calendarSegments} from '../planner/planner-calendar.ts';
import {addDays,readDate} from '../planner/planner-model.ts';

export type ExportKind='study'|'class'|'activity'|'task'|'exam';
export type GoogleExportEvent={key:string;kind:ExportKind;summary:string;start:{date:string}|{dateTime:string;timeZone:string};end:{date:string}|{dateTime:string;timeZone:string}};
const zone='Europe/Dublin';
const clock=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')+':00';
function timestamp(date:string,minute:number){return {dateTime:(minute===1440?addDays(date,1):date)+'T'+clock(minute===1440?0:minute),timeZone:zone};}
export function buildGoogleExport(snapshot:LegacyStudySnapshot,from:string,days:number,kinds:readonly ExportKind[]):GoogleExportEvent[]{
 if(!readDate(from)||!Number.isInteger(days)||days<1||days>31)return [];
 const data=readPlannerData(snapshot),until=addDays(from,days),result:GoogleExportEvent[]=[];
 for(let offset=0;offset<days;offset++){
  const date=addDays(from,offset);
  for(const segment of calendarSegments(data,date)){
   const kind=segment.event.type;
   if((kind!=='study'&&kind!=='class'&&kind!=='activity')||!kinds.includes(kind))continue;
   result.push({key:segment.eventId+':'+segment.slotIndex+':'+date+':'+segment.start,kind,summary:segment.title.slice(0,160),start:timestamp(date,segment.start),end:timestamp(date,segment.end)});
  }
 }
 if(kinds.includes('task'))for(const task of data.tasks){
  if(task.done||!task.due||task.due<from||task.due>=until)continue;
  result.push({key:'task:'+task.id,kind:'task',summary:'Due: '+task.title.slice(0,150),start:{date:task.due},end:{date:addDays(task.due,1)}});
 }
 if(kinds.includes('exam'))for(const exam of data.exams)for(const sitting of exam.sittings){
  if(sitting.date<from||sitting.date>=until)continue;
  const timed=sitting.start!==null&&sitting.end!==null&&sitting.end>sitting.start;
  result.push({key:'exam:'+exam.id+':'+sitting.id,kind:'exam',summary:'Exam: '+sitting.subject.slice(0,150),start:timed?timestamp(sitting.date,sitting.start!):{date:sitting.date},end:timed?timestamp(sitting.date,sitting.end!):{date:addDays(sitting.date,1)}});
 }
 return result.sort((a,b)=>('date' in a.start?a.start.date:a.start.dateTime).localeCompare('date' in b.start?b.start.date:b.start.dateTime));
}
async function request<T>(token:string,path:string,body:unknown):Promise<T>{
 const response=await fetch('https://www.googleapis.com/calendar/v3/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('Google Calendar rejected the request ('+response.status+').');
 return response.json() as Promise<T>;
}
export async function exportGoogleCalendar(token:string,events:readonly GoogleExportEvent[],isCurrent:()=>boolean){
 if(!events.length||events.length>300||!isCurrent())throw Error('Choose a valid calendar export of up to 300 events.');
 const calendar=await request<{id?:string}>(token,'calendars',{summary:'StudyLC study schedule — '+new Date().toLocaleDateString('en-IE'),timeZone:zone,description:'A one-time StudyLC schedule export.'});
 if(!calendar.id)throw Error('Google did not confirm the new calendar.');
 let saved=0;
 for(const {summary,start,end} of events){
  if(!isCurrent())break;
  try{await request(token,'calendars/'+encodeURIComponent(calendar.id)+'/events?sendUpdates=none',{summary,start,end});saved++;}
  catch{return {saved,total:events.length};}
 }
 return {saved,total:events.length};
}
