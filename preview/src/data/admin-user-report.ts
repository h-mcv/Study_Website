import {isRecord,asLegacyStudySnapshot} from './legacy-snapshot.ts';
import {addDays,readDate} from '../features/planner/planner-model.ts';
type Row=Readonly<Record<string,unknown>>;
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(isRecord):[];
const text=(v:unknown)=>typeof v==='string'?v:'';
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const minutes=(v:unknown)=>finite(v)&&v>=0&&v<=1440?v:0;
const timestamp=(v:unknown)=>typeof v==='string'?Date.parse(v):NaN;
const day=(ms:number)=>{const d=new Date(ms);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const week=(ms:number)=>{const d=new Date(ms);d.setDate(d.getDate()-((d.getDay()+6)%7));return day(d.getTime());};
const increment=(map:Map<string,number>,key:string)=>map.set(key,(map.get(key)??0)+1);
const series=(map:Map<string,number>)=>[...map].map(([label,count])=>({label,count}));
export function filterAdminUsers(value:unknown,query:string){
 const users=rows(value).filter(row=>!!text(row.id));
 const search=query.trim().toLowerCase();
 return {total:users.length,users:users.filter(row=>!search||text(row.email).toLowerCase().includes(search)).sort((a,b)=>(timestamp(b.createdAt)||0)-(timestamp(a.createdAt)||0)||text(a.email).localeCompare(text(b.email)))};
}
/** Read-only projection. Invalid records are excluded, never repaired or saved.
 * No names, marks, account state or event metadata are sent to any provider. */
export function buildAdminUserReport(value:unknown,eventValue:unknown,now=Date.now()){
 const state=asLegacyStudySnapshot(value);
 if(!state||!Number.isFinite(now))return null;
 const today=day(now);
 if(!readDate(today))return null;
 let excluded=0;
 function list(value:unknown){if(value===undefined)return [];if(!Array.isArray(value)){excluded++;return [];}const decoded=rows(value);excluded+=value.length-decoded.length;return decoded;}
 const subjects=list(state.subjects),tasks=list(state.tasks),topics=list(state.topics),classTopics=list(state.classTopics),decks=list(state.flashcardDecks),sessions=list(state.studySessionLog);
 const events=list(eventValue).flatMap(row=>{const at=timestamp(row.created_at);if(!Number.isFinite(at)||at>now){excluded++;return [];}return [{at,event:text(row.event)}];}).sort((a,b)=>a.at-b.at);
 const byType=new Map<string,number>(),savesPerWeek=new Map<string,number>(),byDay=new Map<string,{n:number;m:number}>();
 let totalMinutes=0,done=0,overdue=0,cardCount=0,typedCount=0,sectionCount=0,loggedMinutes=0;
 const weekday=Array<number>(7).fill(0),hours=Array<number>(24).fill(0);
 for(const task of tasks){increment(byType,text(task.type)||'other');if(task.done===true)done++;else if(readDate(task.due)&&String(task.due)<today)overdue++;}
 for(const event of events)if(event.event==='save-task')increment(savesPerWeek,week(event.at));
 for(const session of sessions){
  const date=readDate(session.date),m=minutes(session.durationMinutes);
  if(!finite(session.durationMinutes)||session.durationMinutes<0||session.durationMinutes>1440)excluded++;
  totalMinutes+=m;
  if(!date){excluded++;continue;}
  const entry=byDay.get(date)??{n:0,m:0};entry.n++;entry.m+=m;byDay.set(date,entry);
  const index=(new Date(date+'T12:00:00').getDay()+6)%7;weekday[index]=(weekday[index]??0)+1;
 }
 const last30=Array.from({length:30},(_,i)=>{const date=addDays(today,i-29),entry=byDay.get(date);return {date,count:entry?.n??0,minutes:entry?.m??0};});
 const logged=new Map<string,{minutes:number;count:number}>();
 if(state.studyPlans!==undefined&&!isRecord(state.studyPlans))excluded++;
 for(const plan of Object.values(isRecord(state.studyPlans)?state.studyPlans:{})){
  if(!isRecord(plan)){excluded++;continue;}
  for(const block of list(plan.blocks))for(const item of list(block.items)){
   if(item.logged!==true)continue;
   if(!text(item.subjectId)||!finite(item.minutes)||item.minutes<0||item.minutes>1440){excluded++;continue;}
   const id=text(item.subjectId),entry=logged.get(id)??{minutes:0,count:0};entry.minutes+=item.minutes;entry.count++;logged.set(id,entry);loggedMinutes+=item.minutes;
  }
 }
 const deckSummary=decks.map(deck=>{const cards=list(deck.cards),sections=list(deck.sections);cardCount+=cards.length;typedCount+=cards.filter(c=>!!text(c.type)&&c.type!=='term').length;sectionCount+=sections.length;return {subjectId:text(deck.subjectId),cards:cards.length};});
 const subjectRows=subjects.filter(s=>s.active!==false&&!!text(s.id)).map(subject=>{const id=text(subject.id),entry=logged.get(id);const topicRows=[...topics,...classTopics].filter(t=>t.subjectId===id);const subjectDecks=deckSummary.filter(d=>d.subjectId===id);return {id,name:text(subject.name)||'Unknown subject',minutes:entry?.minutes??0,items:entry?.count??0,learning:topicRows.filter(t=>t.status==='learning').length,done:topicRows.filter(t=>t.status==='done').length,tasks:tasks.filter(t=>t.subjectId===id).length,decks:subjectDecks.length,cards:subjectDecks.reduce((sum,d)=>sum+d.cards,0)};});
 const visits:{start:number;end:number}[]=[];
 const visitsByDay=new Map<string,number>(),eventsByDay=new Map<string,number>();
 for(const event of events){increment(eventsByDay,day(event.at));const previous=visits.at(-1);if(previous&&event.at-previous.end<=30*60000)previous.end=event.at;else visits.push({start:event.at,end:event.at});}
 for(const visit of visits){increment(visitsByDay,day(visit.start));const hour=new Date(visit.start).getHours();hours[hour]=(hours[hour]??0)+1;}
 const last14=last30.slice(-14).map(({date})=>({date,visits:visitsByDay.get(date)??0,events:eventsByDay.get(date)??0}));
 const dates=[...byDay.keys()].sort(),first=dates[0],last=dates.at(-1);
 const weeks=first?Math.max(1,Math.ceil((Date.parse(today)-Date.parse(first))/604800000)):0;
 return {excluded,subjects:subjectRows,tasks:{total:tasks.length,done,open:tasks.length-done,overdue,examTasks:list(state.examTasks).length,byType:series(byType),savesPerWeek:series(savesPerWeek).sort((a,b)=>a.label.localeCompare(b.label)).slice(-8)},sessions:{count:sessions.length,minutes:totalMinutes,last30Count:last30.reduce((sum,d)=>sum+d.count,0),last30,weekday,perWeek:weeks?sessions.length/weeks:0,first,last},loggedMinutes,flash:{decks:decks.length,cards:cardCount,typed:typedCount,sections:sectionCount},usage:{events:events.length,visits:visits.length,activeDays:visitsByDay.size,avgVisits:visitsByDay.size?visits.length/visitsByDay.size:0,busiestDay:series(visitsByDay).sort((a,b)=>b.count-a.count)[0]??null,last14,hours}};
}
/** Only explicit recorded percentages; never infer marks from grades. */
export function adminRecordedResults(value:unknown){
 const state=asLegacyStudySnapshot(value);if(!state)return [];
 const subjects=rows(state.subjects),results:{label:string;subject:string;date:string;percent:number}[]=[];
 const append=(label:string,id:unknown,result:unknown,date:string)=>{
  if(!isRecord(result)||!finite(result.percent)||result.percent<0||result.percent>100)return;
  results.push({label,subject:text(subjects.find(s=>s.id===id)?.name)||'Unknown subject',date:readDate(result.recordedDate)??date,percent:result.percent});
 };
 for(const exam of rows(state.exams))for(const sitting of rows(exam.sittings))append(text(exam.name)||text(exam.title)||'Exam',sitting.subjectId??exam.subjectId,sitting.result,readDate(exam.end)??'');
 for(const paper of rows(state.pastPapers))append(String(paper.year??'')+' past paper',paper.subjectId,paper.result,readDate(String(paper.year??'')+'-06-30')??'');
 return results.sort((a,b)=>b.date.localeCompare(a.date));
}
