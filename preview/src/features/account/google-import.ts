import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {applyPlannerCommand,type EventSeriesDraft} from '../planner/planner-commands.ts';
import {applyAccountProfile} from './account-profile.ts';
import type {GoogleActivity,GoogleProfile,GoogleTask} from './google-integrations.ts';

export type GoogleImport={profile?:GoogleProfile;activities?:GoogleActivity[];subjects?:string[];tasks?:GoogleTask[]};
const rows=(value:unknown)=>Array.isArray(value)?value.filter(isRecord):[];
const normal=(value:unknown)=>typeof value==='string'?value.trim().toLowerCase():'';
function activityEvent(row:GoogleActivity):EventSeriesDraft{
 return {title:row.title,type:'activity',date:row.date,subjectId:'',location:'',notes:'Imported from Google Calendar',inSchool:false,supervised:false,slots:[{start:row.start,end:row.end,days:row.weeklyDays??[]}]};
}
export function applyGoogleImport(snapshot:LegacyStudySnapshot,review:GoogleImport){
 if(['subjects','events','tasks'].some(key=>snapshot[key]!==undefined&&!Array.isArray(snapshot[key])))return {error:'Saved planner data needs review before importing.'} as const;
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
  if(rows(current.tasks).some(row=>normal(row.title)===normal(task.title)&&row.due===task.due&&row.subjectId===subjectId))continue;
  const next=applyPlannerCommand(current,{kind:'save-task',title:task.title,category:'homework',subjectId,due:task.due,minutes:0,notes:'Imported from Google · '+task.source.slice(0,160),online:false});
  if('error' in next)return next;current=next.snapshot;
 }
 return {snapshot:current};
}
