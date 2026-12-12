import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate,type PlannerData} from '../planner/planner-model.ts';
import {daysTo} from '../exam-prep/prep-model.ts';
export type AssessmentTarget={key:string;subjectId:string;date:string;label:string;stamp:string};
export type AssessmentScope={key:string;stamp:string;sectionIds:string[]};
export type AssessmentScopeCommand={kind:'set-assessment-scope';key:string;stamp:string;sectionIds:string[];reviewed:boolean};
const bounded=(v:unknown,n:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=n;
export function assessmentTargets(data:PlannerData):AssessmentTarget[]{
 const targets:AssessmentTarget[]=[];
 for(const t of data.tasks){
  if(t.type!=='test'||t.done||!t.subjectId||!readDate(t.due))continue;
  const key=JSON.stringify(['test',t.id]),date=t.due!;
  targets.push({key,subjectId:t.subjectId,date,label:t.title,stamp:JSON.stringify([key,t.subjectId,date,t.title,t.notes])});
 }
 for(const p of data.exams)for(const s of p.sittings){
  if(!s.subjectId||!readDate(s.date))continue;
  const key=JSON.stringify(['exam',p.id,s.id]);
  targets.push({key,subjectId:s.subjectId,date:s.date,label:s.subject+' · '+p.name,stamp:JSON.stringify([key,s.subjectId,s.date,s.subject,p.name,s.notes,s.start,s.end])});
 }
 const counts=new Map<string,number>();for(const t of targets)counts.set(t.key,(counts.get(t.key)??0)+1);
 return targets.filter(t=>counts.get(t.key)===1&&data.subjects.some(s=>s.id===t.subjectId)&&bounded(t.key,1000)&&bounded(t.stamp,12000));
}
export function readAssessmentScopes(settings:unknown):AssessmentScope[]|null{
 if(!isRecord(settings))return null;
 const raw=settings.assessmentScopesV1;
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>100)return null;
 const result:AssessmentScope[]=[],seen=new Set<string>();
 for(const r of raw){
  if(!isRecord(r)||!bounded(r.key,1000)||seen.has(r.key)||!bounded(r.stamp,12000)||!Array.isArray(r.sectionIds)||r.sectionIds.length<1||r.sectionIds.length>100||!r.sectionIds.every(id=>bounded(id,200))||new Set(r.sectionIds).size!==r.sectionIds.length)return null;
  seen.add(r.key);result.push({key:r.key,stamp:r.stamp,sectionIds:[...r.sectionIds]});
 }
 return result;
}
export function assessmentTargetCurrent(data:PlannerData,target:AssessmentTarget){return assessmentTargets(data).some(t=>t.key===target.key&&t.stamp===target.stamp&&t.subjectId===target.subjectId&&t.date===target.date);}
export function currentAssessmentScope(data:PlannerData,target:AssessmentTarget){
 if(!assessmentTargetCurrent(data,target))return null;
 return scopeForCurrentTarget(data,target);
}
function scopeForCurrentTarget(data:PlannerData,target:AssessmentTarget){
 const scope=data.assessmentScopes?.find(s=>s.key===target.key&&s.stamp===target.stamp);
 const covered=new Set(data.learningCoverage?.chapters.filter(c=>c.subjectId===target.subjectId).flatMap(c=>c.sections.filter(s=>s.status==='covered').map(s=>s.id))??[]);
 return scope&&scope.sectionIds.every(id=>covered.has(id))?scope:null;
}
export function applyAssessmentScope(snapshot:LegacyStudySnapshot,data:PlannerData,command:AssessmentScopeCommand,today:string){
 const scopes=readAssessmentScopes(snapshot.settings),target=assessmentTargets(data).find(t=>t.key===command.key&&t.stamp===command.stamp);
 if(!scopes||!target||target.date<today||command.reviewed!==true||!Array.isArray(command.sectionIds)||command.sectionIds.length>100||new Set(command.sectionIds).size!==command.sectionIds.length)return {error:'Review the current assessment and select its covered scope.'};
 const covered=new Set(data.learningCoverage?.chapters.filter(c=>c.subjectId===target.subjectId).flatMap(c=>c.sections.filter(s=>s.status==='covered').map(s=>s.id))??[]);
 if(command.sectionIds.some(id=>!covered.has(id)))return {error:'Only confirmed covered sections of this subject can be saved.'};
 // Empty selection explicitly clears a saved scope. Remove stale or past
 // entries only on an explicit save, not during projection.
 const active=new Map(assessmentTargets(data).filter(t=>t.date>=today).map(t=>[t.key,t.stamp]));
 const next=scopes.filter(s=>s.key!==target.key&&active.get(s.key)===s.stamp);
 if(command.sectionIds.length)next.push({key:target.key,stamp:target.stamp,sectionIds:[...command.sectionIds]});
 if(next.length>100)return {error:'Too many saved assessment scopes.'};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,assessmentScopesV1:next}}};
}
export function assessmentPracticePriorities(data:PlannerData,date:string){
 const upcoming=assessmentTargets(data).filter(t=>daysTo(t.date,date)>=0&&daysTo(t.date,date)<=14).flatMap(t=>{
  const scope=scopeForCurrentTarget(data,t);return scope?[{target:t,ids:new Set(scope.sectionIds),days:daysTo(t.date,date)}]:[];
 });
 return (subjectId:string,sectionIds:readonly string[])=>{
  if(!sectionIds.length)return null;
  const matches=upcoming.filter(a=>a.target.subjectId===subjectId&&sectionIds.every(id=>a.ids.has(id))).sort((a,b)=>a.days-b.days||a.target.key.localeCompare(b.target.key));
  const nearest=matches[0];
  return nearest?{bonus:Math.round(6+12*(14-nearest.days)/14),days:nearest.days,label:nearest.target.label}:null;
 };
}
