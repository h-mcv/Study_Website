import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate} from '../planner/planner-model.ts';
export function topicDraftLines(value:string){return value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);}
export function createAssessmentTopics(snapshot:LegacyStudySnapshot,subjectId:string,labels:readonly string[],today:string){
 if(!Array.isArray(labels)||labels.length>30||!readDate(today)||!subjectId||snapshot.classTopics!==undefined&&!Array.isArray(snapshot.classTopics))return {error:'Choose an available subject and valid new topic names.'} as const;
 const existing:unknown[]=Array.isArray(snapshot.classTopics)?snapshot.classTopics:[];
 if(labels.some(x=>typeof x!=='string'||!x.trim()||x.length>160))return {error:'Each new topic needs a name of up to 160 characters.'} as const;
 const seen=new Set(existing.flatMap(t=>isRecord(t)&&t.subjectId===subjectId&&typeof t.label==='string'?[t.label.trim().toLocaleLowerCase()]:[]));
 const created=[];
 for(const raw of labels){const label=raw.trim(),key=label.toLocaleLowerCase();if(seen.has(key))return {error:'A topic already has this name; select it instead.'} as const;seen.add(key);created.push({id:crypto.randomUUID(),subjectId,label,status:'done',rating:null,createdDate:today,pausedDate:null,completedDate:today,lastStudied:null,difficultyRatings:[]});}
 return {topics:[...existing,...created],ids:created.map(t=>t.id)} as const;
}
