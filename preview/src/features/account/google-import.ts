import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {applyPlannerCommand,type EventSeriesDraft} from '../planner/planner-commands.ts';
import {applyAccountProfile} from './account-profile.ts';
import type {GoogleActivity,GoogleProfile,GoogleTask} from './google-integrations.ts';

export type GoogleImport={profile?:GoogleProfile;activities?:GoogleActivity[];subjects?:string[];tasks?:GoogleTask[];reviewedCalendarKeys?:string[]};
const rows=(value:unknown)=>Array.isArray(value)?value.filter(isRecord):[];
const normal=(value:unknown)=>typeof value==='string'?value.trim().toLowerCase():'';
function activityEvent(row:GoogleActivity):EventSeriesDraft{
 return {title:row.title,type:'activity',date:row.date,subjectId:'',location:'',notes:'Imported from Google Calendar',inSchool:false,supervised:false,slots:[{start:row.start,end:row.end,days:row.weeklyDays??[]}]};
}
export function applyGoogleImport(snapshot:LegacyStudySnapshot,review:GoogleImport){
 if(['subjects','events','tasks'].some(key=>snapshot[key]!==undefined&&(!Array.isArray(snapshot[key])||(snapshot[key] as unknown[]).some(row=>!isRecord(row)))))return {error:'Saved planner data needs review before importing.'} as const;
 let current=snapshot;
 if(review.profile&&Object.keys(review.profile).length){
  const next=applyAccountProfile(current,review.profile);if('error' in next)return next;
  current=next.snapshot;
 }
 if((review.activities?.length??0)>40||(review.subjects?.length??0)>30||(review.tasks?.length??0)>100)return {error:'Choose a smaller batch to import.'} as const;
 for(const title of review.subjects??[]){
  if(rows(current.subjects).some(row=>normal(row.name)===normal(title)))continue;
  const next=applyPlannerCommand(current,{kind:'save-subject',title});if('error' in next)return next;current=next.snapshot;
 }
 const events:EventSeriesDraft[]=[];
 const seen=new Set<string>();
 for(const row of review.activities??[]){
  const key=JSON.stringify([row.title,row.date,row.start,row.end,row.weeklyDays]);
  if(seen.has(key)||rows(current.events).some(event=>normal(event.name)===normal(row.title)&&event.date===row.date&&rows(event.slots).some(s=>s.start===row.start&&s.end===row.end&&(!row.weeklyDays||JSON.stringify(s.days)===JSON.stringify(row.weeklyDays)))))continue;
  seen.add(key);events.push(activityEvent(row));
 }
 if(events.length){
  const result=applyPlannerCommand(current,{kind:'import-event-series',events});if('error' in result)return result;current=result.snapshot;
 }
 for(const task of review.tasks??[]){
  const subject=rows(current.subjects).find(row=>normal(row.name)===normal(task.source));
  const subjectId=typeof subject?.id==='string'?subject.id:'';
  const provider=task.provider;
  if(provider!==undefined&&provider!=='tasks'&&provider!=='classroom')return {error:'Unknown Google task source.'} as const;
  if(typeof task.id!=='string'||!task.id||task.id.length>500||task.accountKey!==undefined&&!/^[a-f0-9]{64}$/.test(task.accountKey))return {error:'Invalid Google task identity.'} as const;
  const linked=provider?rows(current.tasks).filter(row=>isRecord(row.googleSource)&&row.googleSource.provider===provider&&row.googleSource.id===task.id&&row.googleSource.accountKey===task.accountKey):[];
  if(linked.length>1)return {error:'Duplicate linked task records need review before importing.'} as const;
  const existing=linked[0];
  const source={provider,id:task.id,title:task.title.trim(),due:task.due,...(task.accountKey?{accountKey:task.accountKey}:{})};
  if(existing&&isRecord(existing.googleSource)){
   const baseline=existing.googleSource;
   if(baseline.title===source.title&&baseline.due===source.due)continue;
   if(existing.title!==baseline.title||existing.due!==baseline.due)return {error:'The linked task "'+String(existing.title)+'" was edited in StudyLC. Review the local task before importing the changed Google deadline or title.'} as const;
   if(typeof existing.id!=='string'||(existing.type!=='homework'&&existing.type!=='project'))return {error:'Linked task needs review.'} as const;
   const update=applyPlannerCommand(current,{kind:'save-task',id:existing.id,title:task.title,category:existing.type,subjectId:typeof existing.subjectId==='string'?existing.subjectId:'',due:task.due,minutes:typeof existing.minutes==='number'?existing.minutes:0,notes:typeof existing.details==='string'?existing.details:'',online:existing.online===true});
   if('error' in update)return update;
   current={...update.snapshot,tasks:rows(update.snapshot.tasks).map(row=>row.id===existing.id?{...row,googleSource:source}:row)};
   continue;
  }
  if(rows(current.tasks).some(row=>normal(row.title)===normal(task.title)&&row.due===task.due&&row.subjectId===subjectId))continue;
  const next=applyPlannerCommand(current,{kind:'save-task',title:task.title,category:'homework',subjectId,due:task.due,minutes:0,notes:'Imported from Google · '+task.source.slice(0,160),online:false});
  if('error' in next)return next;
  const priorIds=new Set(rows(current.tasks).map(row=>row.id));
  current=provider?{...next.snapshot,tasks:rows(next.snapshot.tasks).map(row=>priorIds.has(row.id)?row:{...row,googleSource:source})}:next.snapshot;
 }
 if(review.reviewedCalendarKeys?.length){
  const prior=current.settings.googleBackgroundCalendarReviewed;
  if(prior!==undefined&&(!Array.isArray(prior)||prior.some(key=>typeof key!=='string')))return {error:'Saved calendar review history needs review.'} as const;
  if(review.reviewedCalendarKeys.length>100||review.reviewedCalendarKeys.some(key=>typeof key!=='string'||!key||key.length>1000))return {error:'Invalid calendar review.'} as const;
  const keys=[...new Set([...(Array.isArray(prior)?prior:[]),...review.reviewedCalendarKeys])];
  if(keys.length>5000)return {error:'Calendar review history is full.'} as const;
  current={...current,settings:{...current.settings,googleBackgroundCalendarReviewed:keys}};
 }
 return {snapshot:current};
}
