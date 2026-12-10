import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {DAY} from './engine.ts';
import {workloadEstimate} from './review-workload.ts';
import type {ReviewSummary} from '../flashcards/review-summary.ts';

export const DEFAULT_GUIDED_REVIEW_BUDGET=20;
export function readGuidedReviewBudget(settings:unknown){
 const value=isRecord(settings)?settings.guidedReviewBudgetV1:undefined;
 return typeof value==='number'&&Number.isInteger(value)&&value>=5&&value<=120?value:DEFAULT_GUIDED_REVIEW_BUDGET;
}
export function changeGuidedReviewBudget(snapshot:LegacyStudySnapshot,minutes:number){
 if(!Number.isInteger(minutes)||minutes<5||minutes>120)return {error:'Choose a daily review budget between 5 and 120 minutes.'};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,guidedReviewBudgetV1:minutes}}};
}
export function isUnseenQuestion(q:Readonly<Record<string,unknown>>){
 return q.dueAt==null&&q.lastReviewed==null&&(q.attempts==null||q.attempts===0);
}
export type GuidedAdmission={budget:number;dueMinutes:number;upcomingMinutes:number;recent:number;remaining:number;reason:'normal'|'backlog'|'reserve'|'daily-limit'|'unknown'};
/** An admission guard, not a complete future workload prediction. Reserve
 * eight minutes per new question as a provisional planning allowance.
 * A rolling 24-hour window avoids resetting a cap at midnight. Older
 * unclassified history contributes conservatively to the count. */
export function guidedAdmission(summary:ReviewSummary|undefined,budget:number,recent:number):GuidedAdmission{
 const base={budget,dueMinutes:0,upcomingMinutes:0,recent,remaining:0,reason:'unknown' as const};
 if(!Number.isInteger(budget)||budget<5||budget>120||!Number.isSafeInteger(recent)||recent<0||summary?.status!=='ready')return base;
 const workload=workloadEstimate(summary.decks,budget);
 const known={...base,dueMinutes:workload.dueMinutes,upcomingMinutes:workload.upcomingMinutes};
 if(summary.historyStatus==='unavailable'||summary.ignoredQuestions>0||summary.ignoredHistory>0||summary.decks.some(d=>!d.planning||d.noSavedDate>(d.readyUnseen??0)))return known;
 if(workload.ratio>=1.25)return {...known,reason:'backlog'};
 const maximum=workload.ratio>=.75?2:6;
 const available=Math.max(0,maximum-recent);
 if(!available)return {...known,reason:'daily-limit'};
 const reserve=Math.max(0,Math.floor((.85*budget*14-workload.scheduledMinutes)/8));
 if(!reserve)return {...known,reason:'reserve'};
 return {...known,remaining:Math.min(available,reserve),reason:'normal'};
}
export function recentIntroductions(snapshot:LegacyStudySnapshot,now:number){
 const learning=snapshot.flashcardLearning;
 if(!Number.isSafeInteger(now)||now<DAY||learning!==undefined&&!isRecord(learning))return -1;
 if(!isRecord(learning)||learning.reviewHistory===undefined)return 0;
 const history=learning.reviewHistory;
 if(!Array.isArray(history)||history.length>20000)return -1;
 const old=new Set<string>(),recent=new Set<string>(),eventIds=new Set<string>();
 for(const row of history){
  if(!isRecord(row)||typeof row.id!=='string'||!row.id||eventIds.has(row.id)||typeof row.questionId!=='string'||!row.questionId||typeof row.at!=='number'||!Number.isSafeInteger(row.at)||row.at<0||row.at>now||row.learningNewQuestion!==undefined&&typeof row.learningNewQuestion!=='boolean')return -1;
  eventIds.add(row.id);
  if(row.at<=now-DAY)old.add(row.questionId);
 }
 for(const row of history){
  if(!isRecord(row)||typeof row.questionId!=='string'||typeof row.at!=='number'||row.at<=now-DAY)continue;
  if(row.learningNewQuestion===true||row.learningNewQuestion===undefined&&!old.has(row.questionId))recent.add(row.questionId);
 }
 return recent.size;
}
