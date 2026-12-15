import {isRecord} from '../../data/legacy-snapshot.ts';
import {readDate} from '../planner/planner-model.ts';
import {isMaterialSelfCheck,type MaterialSelfCheck} from './material-self-check.ts';
import {isPracticeMethodId} from './subject-practice-methods.ts';

export type DraftIdentity={date:string;sessionId:string;reviewId:string;activityId:string;scope:string;kind:'chapter'|'material'};
export type PracticeDraft={mode:'paper'|'online';response:string;method:string;assistance:'none'|'cue'|'revealed'|'unknown';submitted:boolean;materialCheck?:MaterialSelfCheck|undefined};
export const initialPracticeDraft=(method=''):PracticeDraft=>({mode:'paper',response:'',method,assistance:'none',submitted:false});
const bound=(v:unknown,n:number):v is string=>typeof v==='string'&&v.length<=n;
export function practiceDraftKey(checkpointKey:string){return checkpointKey+':answer-draft-v1';}
function validIdentity(value:unknown):value is DraftIdentity{
 return isRecord(value)&&!!readDate(value.date)&&bound(value.sessionId,128)&&!!value.sessionId&&bound(value.reviewId,100)&&!!value.reviewId&&bound(value.activityId,500)&&!!value.activityId&&bound(value.scope,30000)&&!!value.scope&&(value.kind==='chapter'||value.kind==='material');
}
export function decodePracticeDraft(raw:unknown,expected:DraftIdentity):PracticeDraft|null{
 if(!isRecord(raw)||raw.version!==1||!validIdentity(raw.identity)||!validIdentity(expected))return null;
 const i=raw.identity;
 if(i.date!==expected.date||i.sessionId!==expected.sessionId||i.reviewId!==expected.reviewId||i.activityId!==expected.activityId||i.scope!==expected.scope||i.kind!==expected.kind)return null;
 const d=raw.draft;
 if(!isRecord(d)||!(d.mode==='paper'||d.mode==='online')||!bound(d.response,10000)||!bound(d.method,100)||!(d.assistance==='none'||d.assistance==='cue'||d.assistance==='revealed'||d.assistance==='unknown')||typeof d.submitted!=='boolean')return null;
 if(i.kind==='chapter'&&(!isPracticeMethodId(d.method)||d.assistance!=='none')||i.kind==='material'&&d.method!==''||d.assistance==='revealed'&&!d.submitted)return null;
 if(d.materialCheck!==undefined&&(!isMaterialSelfCheck(d.materialCheck)||i.kind!=='material'||!d.submitted||d.assistance!=='none'))return null;
 return {mode:d.mode,response:d.response,method:d.method,assistance:d.assistance,submitted:d.submitted,...(isMaterialSelfCheck(d.materialCheck)?{materialCheck:d.materialCheck}:{})};
}
export function readPracticeDraft(storage:Pick<Storage,'getItem'>,key:string,identity:DraftIdentity){
 try{const raw=storage.getItem(key);return raw&&raw.length<=100000?decodePracticeDraft(JSON.parse(raw),identity):null;}catch{return null;}
}
export function writePracticeDraft(storage:Pick<Storage,'setItem'>,key:string,identity:DraftIdentity,draft:PracticeDraft){
 try{const envelope={version:1,identity,draft};const verified=decodePracticeDraft(envelope,identity);if(!verified)return false;const raw=JSON.stringify({version:1,identity,draft:verified});if(raw.length>100000)return false;storage.setItem(key,raw);return true;}catch{return false;}
}
export function clearPracticeDraft(storage:Pick<Storage,'removeItem'>,key:string){try{storage.removeItem(key);}catch{/* Browser storage unavailable. */}}
