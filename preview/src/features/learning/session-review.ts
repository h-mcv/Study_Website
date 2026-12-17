import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {activityMeasurement,type ActivityLogRow} from './activity-history.ts';
import type {StudyActivity} from './study-activities.ts';
import type {StudyModeSession} from '../planner/study-mode.ts';
import type {PlannerData} from '../planner/planner-model.ts';

export type SessionReviewAnswer={sessionId:string;score:number;correct:boolean};
/** Keep only bounded, unambiguous saved answers. No raw answers or invented ratings. */
export function readSessionReviewAnswers(snapshot:LegacyStudySnapshot):SessionReviewAnswer[]{
 const learning=snapshot.flashcardLearning;
 if(!isRecord(learning)||!Array.isArray(learning.reviewHistory)||learning.reviewHistory.length>20000)return [];
 const counts=new Map<string,number>();
 for(const row of learning.reviewHistory)if(isRecord(row)&&typeof row.id==='string')counts.set(row.id,(counts.get(row.id)??0)+1);
 return learning.reviewHistory.flatMap(row=>isRecord(row)&&typeof row.id==='string'&&counts.get(row.id)===1&&typeof row.sessionId==='string'&&row.sessionId.length>0&&row.sessionId.length<=128&&typeof row.score==='number'&&Number.isFinite(row.score)&&row.score>=0&&row.score<=1&&typeof row.correct==='boolean'?[{sessionId:row.sessionId,score:row.score,correct:row.correct}]:[]);
}
/** A task interrupted by ending the session contributes time, not completion. */
export function finalSessionActivities(rows:ActivityLogRow[],session:StudyModeSession|null,activity:StudyActivity|null,reviewId:string,handled:string[]):ActivityLogRow[]{
 if(session?.phase!=='review'||!session.adaptive||!activity||handled.includes(activity.id)||rows.some(row=>row.measurement?.id===activity.id))return rows;
 const unallocated=Math.max(0,session.taskMs-rows.reduce((sum,row)=>sum+(row.measurement?.observedMs??0),0));
 const measurement=activityMeasurement({...activity,timingLimited:true},unallocated,'skipped');
 return [...rows,{title:activity.title,outcome:'skipped',interrupted:true,...(reviewId?{reviewId}:{}),...(measurement?{measurement}:{})}];
}
export function sessionReviewSummary(data:PlannerData,session:StudyModeSession,rows:ActivityLogRow[],taskIds:string[],topicIds:string[]){
 const reviewIds=new Set(rows.flatMap(row=>row.reviewId?[row.reviewId]:[]));
 const answers=(data.sessionReviewAnswers??[]).filter(row=>reviewIds.has(row.sessionId));
 const material=(data.studyMaterials?.attempts??[]).filter(a=>a.sessionId===session.id&&!a.disputed);
 const tasks=data.tasks.filter(t=>taskIds.includes(t.id)&&t.type!=='test');
 const topics=(data.reviewTopics??[]).filter(t=>topicIds.includes(t.id));
 return {answers:answers.length,correct:answers.filter(a=>a.correct).length,materialAttempts:material.length,earned:material.reduce((n,a)=>n+a.feedback.earned,0),maximum:material.reduce((n,a)=>n+a.feedback.max,0),tasks,topics,taskIds:tasks.filter(t=>!t.done).map(t=>t.id),topicIds:topics.map(t=>t.id)};
}
