import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {distinctRecords,readPlannerData} from './backup-planner.ts';
import {calendarSegments} from './planner-calendar.ts';
import {addDays,readDate,weekday} from './planner-model.ts';
import {readSavedStudyPlans} from './saved-study-plans.ts';
import {readReviewSummary} from '../flashcards/review-summary.ts';
import {studyActivityCandidates,chooseStudyActivity,type StudyActivity} from '../learning/study-activities.ts';
import {studyToday} from '../exam-prep/study-signals.ts';
import {topicKey} from '../exam-prep/prep-model.ts';

type Row=Readonly<Record<string,unknown>>;
export type PlanningMode='topics'|'subject'|'custom'|'none';
export function readPlanningMode(settings:LegacyStudySnapshot['settings']):PlanningMode|null{
 if(settings.studyEngineDisabled===true)return 'none';
 const mode=settings.studyPlanningMode??'topics';
 return mode==='topics'||mode==='subject'||mode==='custom'||mode==='none'?mode:null;
}
const str=(v:unknown)=>typeof v==='string'?v:'';
const dayGap=(from:string,to:string)=>Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000);
const rows=(v:unknown)=>Array.isArray(v)?v.filter(isRecord):[];
const bounded=(v:unknown,lo:number,hi:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):lo;
type Candidate={subjectId:string;label:string;minutes:number;kind:string;taskId:string;topicId:string;classTopicId:string;examName:string;score:number;learningActivityId?:string;activity?:StudyActivity};
const key=(r:Row)=>typeof r.learningActivityId==='string'?'learning:'+r.learningActivityId:JSON.stringify([r.kind,r.subjectId,r.taskId||'',r.topicId||'',r.classTopicId||'']);
export function examUrgency(snapshot:LegacyStudySnapshot,subjectId:string,date:string){
 let best={score:0,name:'',ramp:1};
 for(const exam of rows(snapshot.exams)){
  const ramp=['mock','jc','lc'].includes(str(exam.kind))?9:exam.kind==='test'?2:5;
  for(const sitting of rows(exam.sittings)){
   const d=readDate(sitting.date);if(sitting.subjectId!==subjectId||!d||d<date)continue;
   const weeks=Math.round(dayGap(date,d)/7);
   if(weeks>ramp)continue;
   const score=weeks<=0?ramp*0.6:Math.max(0,ramp-weeks);
   if(score>best.score)best={score,name:str(exam.name),ramp};
  }
 }
 return best;
}
export function weakResult(snapshot:LegacyStudySnapshot,subjectId:string,date:string){
 const prefs=isRecord(snapshot.settings.studyPreferences)?snapshot.settings.studyPreferences:{};
 const target=str(prefs.pointsTarget),range=target.match(/(\d+)\D+(\d+)/);
 const mid=target.toLowerCase().startsWith('under')?250:target.startsWith('600')?620:range?(Number(range[1])+Number(range[2]))/2:null;
 const threshold=mid===null?60:mid>=580?80:mid>=480?70:mid>=380?60:50;
 const weak=(r:unknown)=>isRecord(r)&&(typeof r.percent==='number'&&r.percent>=0&&r.percent<=100?r.percent<threshold:r.markingType==='lc'&&typeof r.band==='number'?r.band>=6:r.markingType==='jc'?['achieved','partiallyAchieved','notGraded'].includes(str(r.jcGrade)):r.markingType==='letter'&&['D','E','F'].includes(str(r.letter)));
 const recent=(v:unknown)=>{const d=readDate(v);return !!d&&d<=date&&dayGap(d,date)<=180;};
 return rows(snapshot.exams).some(e=>recent(e.end)&&rows(e.sittings).some(s=>s.subjectId===subjectId&&weak(s.result)))||rows(snapshot.pastPapers).some(p=>p.subjectId===subjectId&&isRecord(p.result)&&recent(p.result.recordedDate)&&weak(p.result));
}
export function due(ct:Row,date:string,boost:number){
 const last=readDate(ct.lastStudied);if(!last)return !ct.lastStudied;
 const base=Math.max(1,(ct.rating==='bad'?2:ct.rating==='good'?9:5)-Math.min(4,Math.round(boost/3)));
 let hash=0;for(const c of str(ct.id))hash=(hash*31+c.charCodeAt(0))>>>0;
 return dayGap(last,date)>=Math.max(1,Math.round(base*(1+((hash%21)-10)/100)));
}
export function previewStudyPlan(snapshot:LegacyStudySnapshot,date:string,today:string){
 const result=generateSavedStudyPlan(snapshot,date,today,false,true);
 if('error' in result)return null;
 return {snapshot:result.snapshot,day:readSavedStudyPlans(result.snapshot.studyPlans)?.find(item=>item.date===date)??null};
}
export function generateSavedStudyPlan(snapshot:LegacyStudySnapshot,date:string,today:string,regenerate=false,projected=false):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!readDate(date)||!readDate(today)||date<today||dayGap(today,date)>365)return {error:'Choose a current or future date within one year.'};
 const mode=readPlanningMode(snapshot.settings);
 if(!mode||mode==='none')return {error:'Automatic planning is disabled or unreadable.'};
 if(['subjects','events','tasks','classTopics','topics','exams'].some(field=>snapshot[field]!==undefined&&!Array.isArray(snapshot[field])))return {error:'The planning source needs recovery.'};
 const plans=snapshot.studyPlans;
 if(plans!==undefined&&!isRecord(plans))return {error:'Saved plans need recovery.'};
 const existing=isRecord(plans)?plans:{},raw=Object.hasOwn(existing,date)?existing[date]:{blocks:[]};
 const decoded=readSavedStudyPlans({[date]:raw})?.[0];
 if(!decoded?.readable||!isRecord(raw)||!Array.isArray(raw.blocks))return {error:'This saved plan needs recovery.'};
 const data=readPlannerData(snapshot),segments=calendarSegments(data,date).filter(s=>s.sourceDate===date&&s.event.type==='study');
 const blocks:(Record<string,unknown>&{items:Record<string,unknown>[]})[]=raw.blocks.filter(isRecord).map(b=>({...b,items:rows(b.items).map(i=>({...i}))}));
 if(regenerate)for(const block of blocks)block.items=block.items.filter(i=>i.logged===true);
 const active:typeof blocks=[],ids=new Set<string>();
 for(const segment of segments){
  const slot=segment.event.slots.find(s=>s.index===segment.slotIndex);
  if(!slot?.id)return {error:'A scheduled study slot lacks a stable ID.'};
  const identity=JSON.stringify([segment.eventId,slot.id]);
  if(ids.has(identity))return {error:'Duplicate study slots need review.'};ids.add(identity);
  const old=blocks.find(b=>b.blockEventId===segment.eventId&&b.blockSlotId===slot.id);
  if(old){if(old.start!==segment.start||old.end!==segment.end){if(!regenerate||old.items.length)return {error:'A saved study block has changed times. Review its logged history before generating.'};old.start=segment.start;old.end=segment.end;}active.push(old);}
  else{const block={blockEventId:segment.eventId,blockSlotId:slot.id,start:segment.start,end:segment.end,items:[]};blocks.push(block);active.push(block);}
 }
 if(!active.length)return {error:'No eligible study blocks are scheduled.'};
 const subjects=distinctRecords(snapshot.subjects).filter(s=>s.active!==false&&str(s.name)),byId=new Map(subjects.map(s=>[s.id,s]));
 const candidates:Candidate[]=[];
 const add=(c:Partial<Candidate>&Pick<Candidate,'subjectId'|'label'|'minutes'|'kind'|'score'>)=>{
  if(!byId.has(c.subjectId)||!c.label||c.label.length>500)return;
  candidates.push({taskId:'',topicId:'',classTopicId:'',examName:'',...c});
 };
 const used=new Set(blocks.flatMap(b=>b.items.map(key)));
 const review=mode==='topics'?readReviewSummary(snapshot,Date.now()):undefined;
 const adaptive=mode==='topics'&&(data.learningCoverage===null||!!data.learningCoverage?.chapters.length||!!data.savedPractice?.length||!!data.studyMaterials?.questions.length||review?.status==='ready'&&review.decks.length>0);
 if(adaptive){
  for(const activity of studyActivityCandidates(data,review,{date,allowUntrackedDecks:true})){
   if(!activity.subjectId||!byId.has(activity.subjectId))continue;
   const kind=activity.kind==='homework'?'homework':activity.kind==='coursework'?'project':activity.classTopicId?'classtopic':'balance';
   // Preserve the established task/topic links as well as the new stable identity.
   const taskId=activity.taskId??'',classTopicId=activity.classTopicId??'';
   const existing=blocks.some(block=>block.items.some(item=>taskId&&item.taskId===taskId||classTopicId&&item.classTopicId===classTopicId));
   if(existing)continue;
   add({subjectId:activity.subjectId,label:activity.title,minutes:activity.minutes,kind,score:activity.priority,taskId,classTopicId,learningActivityId:activity.id,activity});
  }
 }else if(mode!=='custom'){
  for(const task of distinctRecords(snapshot.tasks)){
   const d=readDate(task.due);
   if(task.done===true||!d||d>addDays(date,5)||!str(task.title))continue;
   add({subjectId:str(task.subjectId),label:(task.type==='test'?'Prep: ':task.type==='homework'?'Homework: ':'Project: ')+task.title,minutes:Math.max(15,Math.round(bounded(task.minutes||45,1,1440))),kind:task.type==='homework'?'homework':'project',taskId:task.id,score:(task.type==='test'?6:4)+Math.max(0,5-dayGap(date,d))*2+(task.important===true?2:0)});
  }
  const withTopics=new Set<string>();
  // Marked answers change the plan: retries fall due on their date and weak
  // topics come back even when they were ticked as done.
  const weak=new Map<string,number>();
  for(const item of data.studySignals?.topics??[])if(item.status==='needs-work')weak.set(JSON.stringify([item.subjectId,topicKey(item.topic)]),item.score!);
  for(const item of data.studySignals?studyToday(data.studySignals,date):[]){
   if(item.kind==='follow-up')add({subjectId:item.subjectId,label:item.title,minutes:20,kind:'review',score:9+Math.min(3,(item.priority-100)/10),learningActivityId:item.id});
   // A weak class topic is raised in its own place below.
   else if(item.kind==='weak'&&!(mode==='topics'&&distinctRecords(snapshot.classTopics).some(t=>t.subjectId===item.subjectId&&['learning','done'].includes(str(t.status))&&item.title==='Practise: '+str(t.label))))add({subjectId:item.subjectId,label:item.title,minutes:30,kind:'balance',score:7,learningActivityId:item.id});
  }
  if(mode==='topics'){
   for(const topic of distinctRecords(snapshot.topics)){
    const d=readDate(topic.nextReview),subject=byId.get(str(topic.subjectId));
    if(!d||d>date||!subject||subject.examSubject===false||!str(topic.label))continue;
    add({subjectId:subject.id,label:'Review: '+topic.label,minutes:27,kind:'review',topicId:topic.id,score:5+Math.min(6,dayGap(d,date))});
   }
   for(const topic of distinctRecords(snapshot.classTopics)){
    const subject=byId.get(str(topic.subjectId));
    if(!subject||subject.examSubject===false||!['learning','done'].includes(str(topic.status))||!str(topic.label))continue;
    withTopics.add(subject.id);
    const exam=examUrgency(snapshot,subject.id,date);
    let score=6,label=str(topic.label)+' (currently learning)';
    const marked=weak.get(JSON.stringify([subject.id,topicKey(topic.label)]));
    if(marked!==undefined){
     score=8.5;label='Review: '+topic.label+' (recent marked work '+marked+'%)';
    }else if(topic.status==='done'){
     if(!due(topic,date,exam.score))continue;
     score=topic.rating==='bad'?8:topic.rating==='good'?2:4.5;
     label=topic.rating==='bad'?'Review: '+topic.label+' (needs work)':topic.rating==='good'?'Quick review: '+topic.label:'Review: '+topic.label;
     const last=readDate(topic.lastStudied);score+=last?Math.min(4,Math.max(0,dayGap(last,date))*0.25):3;
    }
    add({subjectId:subject.id,label,minutes:45,kind:'classtopic',classTopicId:topic.id,score:score+exam.score*1.2,examName:exam.name});
   }
  }
  const monday=addDays(date,-weekday(date)),weekly=new Map<string,number>();
  for(let offset=0;offset<7;offset++)for(const segment of calendarSegments(data,addDays(monday,offset)))if(segment.event.type==='study'&&segment.event.subjectId)weekly.set(segment.event.subjectId,(weekly.get(segment.event.subjectId)??0)+segment.end-segment.start);
  for(const subject of subjects){
   if(subject.examSubject===false||mode==='topics'&&withTopics.has(subject.id))continue;
   const last=readDate(subject.lastReview),age=last?Math.max(0,dayGap(last,date)):7,exam=examUrgency(snapshot,subject.id,date);
   add({subjectId:subject.id,label:mode==='subject'?'Study '+subject.name:subject.name+' — No topics created for this subject. Please create one.',minutes:45,kind:'balance',score:Math.max(0,bounded(subject.target,0,10080)-(weekly.get(subject.id)??0))/30+age*0.5+exam.score*1.5+(weakResult(snapshot,subject.id,date)?2:0),examName:exam.name});
  }
 }
 const remaining=candidates.filter(c=>!used.has(key(c))).sort((a,b)=>b.score-a.score);
 const counts=new Map<string,number>();for(const block of blocks)for(const item of block.items)counts.set(str(item.subjectId),(counts.get(str(item.subjectId))??0)+1);
 const preferences=isRecord(snapshot.settings.studyPreferences)?snapshot.settings.studyPreferences:{},long=preferences.sessionLength==='long';
 const template=isRecord(snapshot.settings.customStudyTimetable)&&isRecord(snapshot.settings.customStudyTimetable.slots)?snapshot.settings.customStudyTimetable.slots:null;
 const itemIds=new Set(blocks.flatMap(block=>block.items.map(item=>str(item.id))));
 let added=0,nextId=0;
 function append(block:typeof blocks[number],c:Candidate,minutes:number){
  const {score:_score,activity:_activity,...record}=c;void _score;void _activity;
  let id=projected?'planned-'+date+'-'+nextId++:crypto.randomUUID();
  while(itemIds.has(id))id=projected?'planned-'+date+'-'+nextId++:crypto.randomUUID();
  itemIds.add(id);
  block.items.push({...record,id,minutes,logged:false,loggedLabel:''});counts.set(c.subjectId,(counts.get(c.subjectId)??0)+1);added++;
 }
 for(const block of active){
  const duration=Number(block.end)-Number(block.start);let available=duration-block.items.reduce((n,i)=>n+Number(i.minutes),0);
  if(available<0)return {error:'A saved block is over capacity. Review its items first.'};
  const seen=new Set(block.items.map(i=>str(i.subjectId)));
  if(mode==='custom'){
   if(!template)return {error:'No saved custom study timetable is available.'};
   const entries=template[weekday(date)+'|'+str(block.blockEventId)+'|'+str(block.blockSlotId)];
   if(entries===undefined)continue;
   if(!Array.isArray(entries)||entries.some(e=>!isRecord(e)||!byId.has(str(e.subjectId))||typeof e.minutes!=='number'||!Number.isInteger(e.minutes)||e.minutes<5||e.minutes>duration))return {error:'A saved custom timetable slot needs review.'};
   if(block.items.some(i=>i.logged!==true))continue;
   for(const e of entries.filter(isRecord)){
    const subject=byId.get(str(e.subjectId))!;
    if(seen.has(subject.id)||available<5)continue;
    const minutes=Math.min(Number(e.minutes),available);
    append(block,{subjectId:subject.id,label:'Study '+subject.name,minutes,kind:'balance',taskId:'',topicId:'',classTopicId:'',examName:'',score:0},minutes);seen.add(subject.id);available-=minutes;
   }
   continue;
  }
  if(adaptive){
   // Reserve five minutes of rest per fifty-minute block. Breaks are not
   // recorded as subject activities or used to invent progress.
   available=Math.max(0,available-5*Math.floor(duration/50));
   let previous:StudyActivity|undefined;
   while(available>=5&&remaining.length&&block.items.length<200){
    const pool=remaining.flatMap(c=>c.activity?[c.activity]:[]);
    const next=chooseStudyActivity(pool,available,new Set(),previous);
    if(!next)break;
    const index=remaining.findIndex(c=>c.learningActivityId===next.id);if(index<0)break;
    const candidate=remaining.splice(index,1)[0]!;
    append(block,next.practiceMethod?{...candidate,label:candidate.label+' · '+next.practiceMethod.label}:candidate,next.minutes);available-=next.minutes;previous=next;
   }
   continue;
  }
  const maxItems=Math.max(2,Math.ceil(duration/(long?35:30)));let guard=0;
  while(available>=15&&remaining.length&&block.items.length<maxItems&&guard++<20){
   const unused=remaining.map((c,index)=>({c,index})).filter(({c})=>!seen.has(c.subjectId)).sort((a,b)=>(counts.get(a.c.subjectId)??0)-(counts.get(b.c.subjectId)??0)||b.c.score-a.c.score);
   const index=unused[0]?.index??0,c=remaining.splice(index,1)[0]!;
   const minutes=Math.min(available,long?Math.max(c.minutes,Math.round(available/Math.max(1,maxItems-block.items.length))):c.minutes);
   append(block,c,minutes);seen.add(c.subjectId);available-=minutes;
  }
 }
 if(!added)return {error:'No additional suitable activities fit the saved study blocks.'};
 const next={...raw,blocks:blocks.sort((a,b)=>Number(a.start)-Number(b.start))};
 if(!readSavedStudyPlans({[date]:next})?.[0]?.readable)return {error:'The generated plan exceeds supported limits.'};
 return {snapshot:{...snapshot,studyPlans:{...existing,[date]:next}}};
}
