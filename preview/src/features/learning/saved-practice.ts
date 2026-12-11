import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';

export type SavedPracticeItem={id:string;subjectId:string;prompt:string;correction:string;topic:string;priorCount:number};
export type MistakeCategory='not-attempted'|'incorrect'|'forgotten'|'slip'|'unknown';
export type Assistance='none'|'cue'|'structural'|'worked-step'|'revealed';
const assistanceOrder:readonly Assistance[]=['none','cue','structural','worked-step','revealed'];
export function escalateAssistance(previous:Assistance,next:Assistance):Assistance{
 return assistanceOrder[Math.max(assistanceOrder.indexOf(previous),assistanceOrder.indexOf(next))]??'revealed';
}
export function independentAttempt(input:{assistance:Assistance;firstAttempt:boolean;submittedBeforeFeedback:boolean;marking:'verified'|'estimated'|'self'}){
 return input.assistance==='none'&&input.firstAttempt&&input.submittedBeforeFeedback&&input.marking!=='self';
}
/** Existing explicitly saved mistake questions, not a verified archive of school exams.
 * Do not map their topic strings to curriculum coverage automatically. */
export function readSavedPractice(snapshot:LegacyStudySnapshot):SavedPracticeItem[]{
 const prep=snapshot.examPrep;
 if(!isRecord(prep)||!Array.isArray(prep.mistakes)||prep.mistakes.length>600)return [];
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord):[];
 const counts=new Map<string,number>();
 for(const row of prep.mistakes)if(isRecord(row)&&typeof row.id==='string')counts.set(row.id,(counts.get(row.id)??0)+1);
 const items:SavedPracticeItem[]=[];
 for(const row of prep.mistakes){
  if(!isRecord(row)||typeof row.id!=='string'||!row.id||row.id.length>200||counts.get(row.id)!==1||row.resolved!==false||typeof row.subject!=='string'||typeof row.prompt!=='string'||!row.prompt.trim()||row.prompt.length>3000||typeof row.answer!=='string'||row.answer.length>3000||!row.answer.trim()||typeof row.topic!=='string'||row.topic.length>150||typeof row.count!=='number'||!Number.isSafeInteger(row.count)||row.count<1)continue;
  const matching=subjects.filter(s=>s.active!==false&&(s.taxonomyId||s.id)===row.subject);
  const subject=matching.length===1?matching[0]:undefined;
  if(!subject||typeof subject.id!=='string'||subjects.filter(s=>s.id===subject.id).length!==1)continue;
  items.push({id:row.id,subjectId:subject.id,prompt:row.prompt,correction:row.answer,topic:row.topic,priorCount:row.count});
 }
 return items;
}
/** Only the prompt is presented before an attempt. Previous errors, marks,
 * topic labels and worked answers are feedback, not diagnostic cues. */
export function practicePresentation(item:SavedPracticeItem,submitted:boolean){
 return submitted?{prompt:item.prompt,correction:item.correction}:{prompt:item.prompt};
}
