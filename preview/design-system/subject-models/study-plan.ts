export type StudyKind='recall'|'exam-practice'|'mistake-review'|'diagnostic'|'coursework'|'assigned-task';
export type StudyCandidate={id:string;subject:string;kind:StudyKind;minutes:number;priority:number;evidenceNeed:number;essential:boolean;daysUntilDeadline:number|null};
export type StudyPlanInput={minutes:number;candidates:readonly StudyCandidate[];maxBlockMinutes:number};
type StudyBlock={activityId:string;subject:string;kind:StudyKind;minutes:number;reasons:string[]};
function isArray(v:unknown):boolean{return Array.isArray(v);}
export function planStudy(input:StudyPlanInput){
 const {minutes,candidates,maxBlockMinutes}=input;
 if(!Number.isSafeInteger(minutes)||minutes<0||minutes>720||!Number.isSafeInteger(maxBlockMinutes)||maxBlockMinutes<5||maxBlockMinutes>90||!isArray(candidates)||candidates.length>1000)throw RangeError("Invalid study budget");
 const ids=new Set();
 for(const c of candidates){
  if(typeof c.id!=="string"||!c.id||ids.has(c.id)||typeof c.subject!=="string"||!c.subject||!["recall","exam-practice","mistake-review","diagnostic","coursework","assigned-task"].includes(c.kind)||!Number.isSafeInteger(c.minutes)||c.minutes<1||c.minutes>720||!Number.isFinite(c.priority)||c.priority<0||c.priority>1||typeof c.essential!=="boolean"||!(c.daysUntilDeadline===null||Number.isSafeInteger(c.daysUntilDeadline)&&c.daysUntilDeadline>=-3650&&c.daysUntilDeadline<=3650)||!Number.isFinite(c.evidenceNeed)||c.evidenceNeed<0||c.evidenceNeed>1)throw RangeError("Invalid study activity");
  ids.add(c.id);
 }
 // Input availability is supplied by the existing planner after fixed commitments,
 // breaks and rest. This function never schedules over them or creates work.
 const remaining=candidates.map(c=>({...c,left:c.minutes})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const blocks:StudyBlock[]=[],allocated=new Map<string,number>();
 let budget=minutes;let lastSubject:string|null=null;
 while(budget>0&&remaining.some(c=>c.left>0)){
  const options=remaining.filter(c=>c.left>0).map(c=>{
   const urgency=c.daysUntilDeadline===null?0:c.daysUntilDeadline<=0?1:1/(1+c.daysUntilDeadline/3);
   const score=3*c.priority+3*urgency+2*c.evidenceNeed+(c.essential?4:0)-(c.subject===lastSubject?0.75:0)-(allocated.get(c.id)??0)/maxBlockMinutes*.3;
   return {c,score,urgency};
  }).sort((a,b)=>b.score-a.score||(a.c.id<b.c.id?-1:a.c.id>b.c.id?1:0));
  const {c,urgency}=options[0]!;
  const length=Math.min(budget,maxBlockMinutes,c.left);
  const reasons=[];
  if(c.essential)reasons.push("Essential activity");
  if(urgency>=.5)reasons.push("Deadline approaching or due");
  if(c.evidenceNeed>=.6)reasons.push("Revision or evidence gap supplied by learning engine");
  if(c.priority>=.7)reasons.push("High subject or activity priority");
  if(!reasons.length)reasons.push("Fits available study time");
  blocks.push({activityId:c.id,subject:c.subject,kind:c.kind,minutes:length,reasons});
  c.left-=length;budget-=length;allocated.set(c.id,(allocated.get(c.id)??0)+length);lastSubject=c.subject;
 }
 return {blocks,plannedMinutes:minutes-budget,unallocatedMinutes:budget,unfinished:remaining.filter(c=>c.left>0).map(c=>({id:c.id,minutes:c.left,essential:c.essential})),essentialMinutesUnscheduled:remaining.filter(c=>c.essential).reduce((s,c)=>s+c.left,0),assumption:"Heuristic prioritisation of existing activities; availability must already exclude fixed commitments, rest and breaks."};
}
