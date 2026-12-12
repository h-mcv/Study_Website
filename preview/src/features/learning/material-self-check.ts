import {isRecord} from '../../data/legacy-snapshot.ts';
import {daysTo} from '../exam-prep/prep-model.ts';
export type MaterialSelfCheck='compared'|'retry';
export type MaterialCheck={result:MaterialSelfCheck;reviewedAt:number;scopeKey:string};
export type DatedMaterialCheck=MaterialCheck&{date:string};
export const isMaterialSelfCheck=(v:unknown):v is MaterialSelfCheck=>v==='compared'||v==='retry';
export function decodeMaterialCheck(v:unknown):MaterialCheck|null{
 if(!isRecord(v)||!isMaterialSelfCheck(v.result)||typeof v.reviewedAt!=='number'||!Number.isSafeInteger(v.reviewedAt)||v.reviewedAt<0||v.reviewedAt>8640000000000000||typeof v.scopeKey!=='string'||v.scopeKey.length>26000)return null;
 try{const ids:unknown=JSON.parse(v.scopeKey);if(!Array.isArray(ids)||!ids.length||ids.length>20||!ids.every(id=>typeof id==='string'&&id.trim()&&id.length<=200)||new Set(ids).size!==ids.length||JSON.stringify([...ids].sort())!==v.scopeKey)return null;}catch{return null;}
 return {result:v.result,reviewedAt:v.reviewedAt,scopeKey:v.scopeKey};
}
/** A learner-reported next-step preference, not a measured mark or memory
 * estimate. Only a post-attempt comparison with the same reviewed source and
 * complete scope affects when original-PDF practice is offered again. */
export function materialSelfCheckPolicy(check:DatedMaterialCheck|undefined,reviewedAt:number,scopeKey:string,date:string){
 if(!check||check.reviewedAt!==reviewedAt||check.scopeKey!==scopeKey)return {eligible:true,bonus:0,reason:'No current self-check'};
 const days=daysTo(date,check.date);
 if(!Number.isFinite(days)||days<0)return {eligible:true,bonus:0,reason:'No current self-check'};
 const interval=check.result==='retry'?1:3;
 return {eligible:days>=interval,bonus:days>=interval?check.result==='retry'?12:Math.min(8,days-interval):0,reason:check.result==='retry'?'Student requested another independent attempt':'Previously compared and corrected; spaced revisit'};
}
