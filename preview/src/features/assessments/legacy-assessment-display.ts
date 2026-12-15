import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readAssessments,todayInIreland} from './assessment-model';
import {readDate,readTime} from '../planner/planner-model';
import {validTimetableColor} from '../planner/timetable-layout';

export type Assessment=ReturnType<typeof readAssessments>['assessments'][number];
export type Sitting=Assessment['sittings'][number];

export function assessmentDate(date:string|null,options:Intl.DateTimeFormatOptions={day:'numeric',month:'short'}){
 return date&&readDate(date)?new Intl.DateTimeFormat('en-IE',{...options,timeZone:'UTC'}).format(new Date(date+'T00:00:00Z')):'—';
}

export function assessmentTime(minutes:number){
 const hour=Math.floor(minutes/60)%24;
 return (hour%12||12)+':'+String(minutes%60).padStart(2,'0')+' '+(hour<12?'AM':'PM');
}

export function sittingPassed(sitting:Sitting,now=new Date()){
 const last=sitting.officialSessions.at(-1);
 const date=last?.date??sitting.date;
 if(!date)return false;
 const today=todayInIreland(now);
 const start=readTime(sitting.time);
 const end=readTime(last?.end??sitting.end)??(start===null?0:start+120);
 const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Dublin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
 return date<today||date===today&&end<=(readTime(time)??0);
}

export function assessmentSubject(snapshot:LegacyStudySnapshot,subjectId:string){
 const rows=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(s=>isRecord(s)&&s.id===subjectId):[];
 return rows.length===1&&isRecord(rows[0])?rows[0]:null;
}

export function assessmentSubjectColor(snapshot:LegacyStudySnapshot,subjectId:string){
 const color=assessmentSubject(snapshot,subjectId)?.color;
 return validTimetableColor(color)?color:'#335CFF';
}

export function assessmentContrast(color:string){
 const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 return ((r??0)*299+(g??0)*587+(b??0)*114)/1000>155?'#222':'#fff';
}

export function testConfidence(snapshot:LegacyStudySnapshot,sitting:Sitting,now=new Date()){
 const topics=sitting.topicOutcomes.flatMap(topic=>{
  const matches=Array.isArray(snapshot.classTopics)?snapshot.classTopics.filter(t=>isRecord(t)&&t.id===topic.id&&t.subjectId===sitting.subjectId):[];
  const stored=matches.length===1&&isRecord(matches[0])?matches[0]:null;
  return stored?[{id:topic.id,label:topic.label,studied:readDate(stored.lastStudied),rating:stored.rating}]:[];
 });
 function summary(level:'good'|'ok'|'bad'|'unknown',detail:string){return {level,detail,topics};}
 if(sitting.topicsUnknown||!sitting.topicOutcomes.length){
  const review=readDate(assessmentSubject(snapshot,sitting.subjectId)?.lastReview);
  if(!review)return summary('unknown','Not enough study activity yet to estimate this.');
  const days=Math.round((Date.parse(todayInIreland(now))-Date.parse(review))/86400000);
  if(days<=3)return summary('good','Studied recently ('+assessmentDate(review)+').');
  if(days<=10)return summary('ok','Last studied '+assessmentDate(review)+' — a bit of a gap.');
  return summary('bad',"Hasn't been studied recently — last on "+assessmentDate(review)+'.');
 }
 if(!topics.length)return summary('unknown','No topics tracked for this test.');
 const studied=topics.filter(t=>t.studied).length;
 const bad=topics.filter(t=>t.rating==='bad').length;
 if(!studied)return summary('bad',"None of this test's topics have been studied yet.");
 if(bad||studied<topics.length*.6)return summary('bad',
  (topics.length-studied)+' of '+topics.length+' topic'+(topics.length===1?'':'s')+' not studied yet'+(bad?', '+bad+' still need'+(bad===1?'s':'')+' work':'')+'.');
 if(studied===topics.length&&topics.every(t=>t.rating==='good'))return summary('good','Every topic has been studied and is going well.');
 return summary('ok',studied+' of '+topics.length+' topics studied so far.');
}
