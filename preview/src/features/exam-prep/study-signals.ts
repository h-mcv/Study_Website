/** What saved results say a student should work on next. A topic the student
 * ticked in class is kept separate from one their marked work has shown. */
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {dateKey,daysTo,mastery,topicKey} from './prep-model.ts';
import {defaultPrepYear,prepSubjects,readExamPrepHistory} from './exam-prep-history.ts';
import {officialExams} from './reference-content.ts';

declare const __STUDY_SITE_VARIANT__:string|undefined;

export type FollowUp={id:string;subjectId:string;subject:string;subjectKey:string;topic:string;prompt:string;due:string;missedOn:string};
export type TopicStatus='needs-work'|'developing'|'demonstrated'|'unproven';
export type TopicEvidence={subjectId:string;subject:string;subjectKey:string;topic:string;score:number|null;answers:number;
 status:TopicStatus;ticked:boolean;classTopicId:string;lastOn:string};
export type StudySignals={followUps:FollowUp[];topics:TopicEvidence[];exams:{subjectId:string;date:string;subject?:string}[]};

export const emptySignals:StudySignals={followUps:[],topics:[],exams:[]};
/** Sustained marked work is needed before a topic counts as demonstrated. */
export function topicStatus(score:number|null,confidence:string):TopicStatus{
 if(score===null)return 'unproven';
 if(score<60)return 'needs-work';
 return score>=80&&confidence!=='Limited'?'demonstrated':'developing';
}
export function readStudySignals(snapshot:LegacyStudySnapshot,now=Date.now(),cycle:'lc'|'jc'=typeof __STUDY_SITE_VARIANT__!=='undefined'&&__STUDY_SITE_VARIANT__==='jc'?'jc':'lc'):StudySignals{
 const year=defaultPrepYear(snapshot),history=readExamPrepHistory(snapshot,year);
 if(!history)return emptySignals;
 const subjects=prepSubjects(snapshot),byKey=new Map(subjects.map(s=>[s.key,s]));
 const followUps=history.mistakes.flatMap((row):FollowUp[]=>{
  const subject=byKey.get(row.subject);
  return subject&&!row.resolved?[{id:row.id,subjectId:subject.id,subject:subject.name,subjectKey:subject.key,topic:row.topic,prompt:row.prompt,due:row.due,missedOn:dateKey(new Date(row.at))}]:[];
 }).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
 const topics=new Map<string,{subject:{id:string;key:string;name:string};topic:string;ticked:boolean;classTopicId:string}>();
 for(const row of Array.isArray(snapshot.classTopics)?snapshot.classTopics:[]){
  if(!isRecord(row)||typeof row.label!=='string'||!topicKey(row.label)||typeof row.id!=='string')continue;
  const subject=subjects.find(s=>s.id===row.subjectId);
  if(subject&&row.status!=='paused')topics.set(JSON.stringify([subject.key,topicKey(row.label)]),{subject,topic:row.label.slice(0,150),ticked:row.status==='done',classTopicId:row.id});
 }
 for(const row of history.attempts){
  const subject=byKey.get(row.subject),key=JSON.stringify([row.subject,topicKey(row.topic)]);
  if(subject&&!topics.has(key))topics.set(key,{subject,topic:row.topic,ticked:false,classTopicId:''});
 }
 const evidence=[...topics.values()].map((row):TopicEvidence=>{
  const value=mastery(history.attempts,row.subject.key,row.topic,year,now);
  return {subjectId:row.subject.id,subject:row.subject.name,subjectKey:row.subject.key,topic:row.topic,score:value.score,answers:value.count,
   status:topicStatus(value.score,value.confidence),ticked:row.ticked,classTopicId:row.classTopicId,lastOn:value.date===null?'':dateKey(new Date(value.date))};
 });
 const exams:StudySignals['exams']=[];
 for(const period of Array.isArray(snapshot.exams)?snapshot.exams:[]){
  if(!isRecord(period)||period.historical===true||!Array.isArray(period.sittings))continue;
  for(const sitting of period.sittings)if(isRecord(sitting)&&typeof sitting.subjectId==='string'&&typeof sitting.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(sitting.date))
   exams.push({subjectId:sitting.subjectId,date:sitting.date,subject:subjects.find(s=>s.id===sitting.subjectId)?.name??(typeof sitting.subjectName==='string'?sitting.subjectName.slice(0,150):'')});
 }
 for(const row of officialExams(cycle,year)){const subject=byKey.get(row.subject);if(subject)exams.push({subjectId:subject.id,date:row.date,subject:subject.name});}
 return {followUps,topics:evidence,exams};
}

export type StudySuggestion={id:string;kind:'follow-up'|'weak'|'unproven'|'exam';subjectId:string;subject:string;title:string;minutes:number;reasons:string[];href:string;priority:number;days:number|null};
const ago=(from:string,today:string)=>{const days=daysTo(today,from);return days<=0?'today':days===1?'yesterday':days+' days ago';};
const practiceLink=(subject:string,topic:string)=>'/past-papers?section=questions&subject='+encodeURIComponent(subject)+'&topic='+encodeURIComponent(topic);

/** Ranked suggestions for one date, each saying why it is there. */
export function studyToday(signals:StudySignals,date:string,subjectIds?:ReadonlySet<string>):StudySuggestion[]{
 const examIn=(subjectId:string)=>{
  const days=signals.exams.filter(e=>e.subjectId===subjectId&&e.date>date).map(e=>daysTo(e.date,date));
  return days.length?Math.min(...days):null;
 };
 const soon=(days:number|null)=>days!==null&&days<=60;
 const boost=(days:number|null)=>soon(days)?(60-days!)/2:0;
 const examReason=(days:number|null)=>soon(days)?['Exam in '+days+' day'+(days===1?'':'s')]:[];
 const out:StudySuggestion[]=[];
 const followed=new Set<string>();
 for(const item of signals.followUps){
  if(item.due>date)continue;
  const key=JSON.stringify([item.subjectKey,topicKey(item.topic)]);followed.add(key);
  const overdue=daysTo(date,item.due),days=examIn(item.subjectId);
  out.push({id:'follow-up:'+item.id,kind:'follow-up',subjectId:item.subjectId,subject:item.subject,title:'Retry: '+item.topic,minutes:15,
   reasons:['You lost marks on this '+ago(item.missedOn,date),overdue>0?'Follow-up is '+overdue+' day'+(overdue===1?'':'s')+' overdue':'Follow-up is due',...examReason(days)],
   href:'/study?section=mistakes',priority:100+Math.min(10,overdue)+boost(days),days});
 }
 for(const topic of signals.topics){
  const key=JSON.stringify([topic.subjectKey,topicKey(topic.topic)]);
  if(followed.has(key))continue;
  const days=examIn(topic.subjectId),base={subjectId:topic.subjectId,subject:topic.subject,href:practiceLink(topic.subjectKey,topic.topic),days};
  const marked=topic.score===null?'':'Recent marked work: '+topic.score+'% from '+topic.answers+' answer'+(topic.answers===1?'':'s');
  if(topic.status==='needs-work')out.push({...base,id:'weak:'+key,kind:'weak',title:'Practise: '+topic.topic,minutes:25,
   reasons:[marked,...(topic.ticked?['You ticked this as done, but your answers do not show it yet']:[]),...examReason(days)],priority:80+(60-topic.score!)/6+boost(days)});
  else if(topic.ticked&&topic.status!=='demonstrated')out.push({...base,id:'unproven:'+key,kind:'unproven',title:'Check: '+topic.topic,minutes:15,
   reasons:['You ticked this as done',topic.score===null?'No marked answer shows it yet':marked+', not yet enough to count as shown',...examReason(days)],priority:40+boost(days)});
 }
 const covered=new Set(signals.topics.filter(t=>t.score!==null).map(t=>t.subjectId));
 for(const exam of signals.exams){
  const days=examIn(exam.subjectId);
  if(!soon(days)||covered.has(exam.subjectId)||out.some(s=>s.id==='exam:'+exam.subjectId))continue;
  const name=exam.subject??'';
  out.push({id:'exam:'+exam.subjectId,kind:'exam',subjectId:exam.subjectId,subject:name,title:'Try a past paper question'+(name?' in '+name:''),minutes:25,
   reasons:[...examReason(days),'No marked work for this subject yet'],href:'/past-papers',priority:60+boost(days),days});
 }
 return out.filter(s=>!subjectIds||subjectIds.has(s.subjectId)).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
/** A short list that does not spend the whole day on one kind or subject. */
export function topSuggestions(all:readonly StudySuggestion[],limit=4):StudySuggestion[]{
 const picked:StudySuggestion[]=[];
 const room=(s:StudySuggestion)=>picked.filter(p=>p.subjectId===s.subjectId).length<2&&picked.filter(p=>p.kind===s.kind).length<(s.kind==='unproven'?1:3);
 for(const item of all)if(picked.length<limit&&room(item))picked.push(item);
 for(const item of all)if(picked.length<limit&&!picked.includes(item))picked.push(item);
 return picked;
}
