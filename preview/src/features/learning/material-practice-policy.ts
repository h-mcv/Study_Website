import type {Material,MaterialAttempt,SourceQuestion} from './study-materials.ts';
import {daysTo} from '../exam-prep/prep-model.ts';
const day=(at:number)=>{
 const d=new Date(at);if(!Number.isFinite(d.getTime()))return null;
 return [String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
};
/** Calendar-day practice spacing, not a memory estimate. Repeated questions
 * and AI-estimated marks are not evidence of unseen examination transfer. */
export function materialPracticePolicy(q:SourceQuestion,m:Material,attempts:readonly MaterialAttempt[],date:string){
 const rows=attempts.filter(a=>a.questionId===q.id&&a.at>=q.reviewedAt).sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id));
 const last=rows[0],lastDay=last?day(last.at):null;
 if(last&&(!lastDay||lastDay>date))return {eligible:false,priority:0,intervalDays:null,reason:'future-or-invalid'};
 const byDay=new Map<string,MaterialAttempt>();
 for(const a of rows){
  const key=day(a.at);if(!key||key>date)continue;
  const previous=byDay.get(key);
  if(!previous||a.at<previous.at)byDay.set(key,a);
 }
 const spaced=[...byDay.values()].filter(a=>a.firstInSession&&a.assistance!=='cue').sort((a,b)=>b.at-a.at),previous=spaced[0];
 let good=0;
 for(const a of spaced){if(a.feedback.earned/a.feedback.max<.85)break;good++;}
 const score=previous?previous.feedback.earned/previous.feedback.max:null;
 const teacherScore=q.teacherMarks!==null&&q.maxMarks!==null?q.teacherMarks/q.maxMarks:null;
 const lossRatio=teacherScore===null?0:1-teacherScore;
 const basePriority=score!==null?62+24*(1-score):m.kind==='school-exam'&&teacherScore===1?35:62+18*lossRatio;
 const interval=last?(last.assistance==='cue'||score===null?1:score<.5?1:score<.85?2:good>=3?28:good===2?14:7):null;
 const elapsed=lastDay?daysTo(date,lastDay):Infinity;
 // Even coached or same-session work postpones another prompt until tomorrow.
 const eligible=interval===null||elapsed>=interval;
 return {eligible,priority:basePriority+(eligible&&interval!==null?Math.min(10,Math.max(0,elapsed-interval)):0),intervalDays:interval,reason:previous?'estimated-repeat':teacherScore!==null?'teacher-marked-source':'reviewed-source'};
}
