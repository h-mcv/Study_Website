import type {EvidenceProjection,ModelledObservation} from './evidence-projection.ts';
import {DAY} from './engine.ts';

export const EVIDENCE_DIMENSIONS=[
 {id:'recognition',label:'Recognition (multiple choice)'},
 {id:'cued',label:'Cued recall / ordering'},
 {id:'recall',label:'Recall — prior delay unknown'},
 {id:'retention',label:'Delayed recall (24+ hours)'},
 {id:'understanding',label:'Explanation / understanding'},
 {id:'application',label:'Application practice'},
] as const;
type DimensionId=typeof EVIDENCE_DIMENSIONS[number]['id'];
function category(o:ModelledObservation):DimensionId|null{
 if(o.format==='mcq')return 'recognition';
 if(o.format==='cued')return 'cued';
 if(o.format==='recall')return typeof o.previousExposureAt==='number'&&o.at-o.previousExposureAt>=DAY?'retention':'recall';
 if(o.format==='explanation')return 'understanding';
 if(o.format==='application')return 'application';
 return null;
}
/** Descriptive recent observed performance, not a mastery score. Every
 * current question contributes at most its latest accepted response.
 * A first recall with no recorded prior exposure is not delayed retention.
 * Keep recognition and cued work separate from free recall; do not infer
 * exam performance from flashcard questions. */
export function recentEvidenceDimensions(projection:EvidenceProjection|null,now:number){
 if(projection?.status!=='ready'||projection.asOf!==now)return null;
 const latest=new Map<string,ModelledObservation>();
 for(const o of projection.observations){
  if(o.at<now-30*DAY||o.at>now||!Number.isFinite(o.score)||o.score<0||o.score>1)continue;
  const prior=latest.get(o.questionId);
  if(!prior||o.at>prior.at||o.at===prior.at&&o.id.localeCompare(prior.id)>0)latest.set(o.questionId,o);
 }
 const rows=EVIDENCE_DIMENSIONS.map(d=>({...d,questions:0,matching:0,ai:0,unknown:0,scoreSum:0,lastAt:null as number|null}));
 const byId=new Map(rows.map(r=>[r.id,r]));
 for(const o of latest.values()){
  const id=category(o),row=id&&byId.get(id);
  if(!row)continue;
  row.questions++;row.scoreSum+=o.score;
  if(o.marking==='matching')row.matching++;else if(o.marking==='ai')row.ai++;else row.unknown++;
  row.lastAt=row.lastAt===null?o.at:Math.max(row.lastAt,o.at);
 }
 return rows.map(({scoreSum,...row})=>({...row,mean:row.questions?scoreSum/row.questions:null}));
}
