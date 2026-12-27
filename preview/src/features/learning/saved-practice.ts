import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';

import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
export type AnswerMode='paper'|'online';
/** Prefer paper for actual calculations, graph construction and drawing, not merely a subject label. */
export function preferredAnswerMode(prompt:string,subject='',type=''):AnswerMode{
 const p=prompt.toLowerCase(),s=subject.toLowerCase();
 if(type==='calculation'||/^(diagram_draw|diagram_complete)$/.test(type)||/\b(draw|sketch|construct|plot|shade|label the diagram|complete the diagram|show your working)\b/.test(p)||/\b(calculate|compute|solve|differentiate|integrate|factorise|factorize|simplify|expand|derive|prove)\b/.test(p)&&!/\b(explain how|describe how|define|outline how)\b/.test(p)||/^(?:graph|evaluate the expression)\b/.test(p))return 'paper';
 if(/\b(explain|describe|define|discuss|compare|state|identify|name|list|outline|translate|write an essay)\b/.test(p)||type==='recall'||type==='definition'||type==='mcq'||type==='timeline'||type==='list')return 'online';
 return /\b(maths|mathematics|applied maths|applied mathematics)\b/.test(s)?'paper':'online';
}
function timelineCorrection(answer:string){try{const rows:unknown=JSON.parse(answer);return Array.isArray(rows)&&rows.every(x=>typeof x==='string')?rows.join(' → '):answer;}catch{return answer;}}
export type SavedPracticeItem={id:string;subjectId:string;prompt:string;correction:string;topic:string;priorCount:number;answerMode?:AnswerMode;smartQuestionId?:string;smartDeckId?:string;maxMarks?:number;due?:string};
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
 const index=buildQuestionIndex(snapshot);
 const decks=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks.filter(isRecord):[];
 for(const row of prep.mistakes){
  if(!isRecord(row)||typeof row.id!=='string'||!row.id||row.id.length>200||counts.get(row.id)!==1||row.resolved!==false||typeof row.subject!=='string'||typeof row.prompt!=='string'||!row.prompt.trim()||row.prompt.length>3000||typeof row.answer!=='string'||row.answer.length>3000||typeof row.topic!=='string'||row.topic.length>150||typeof row.count!=='number'||!Number.isSafeInteger(row.count)||row.count<1)continue;
  const matching=subjects.filter(s=>s.active!==false&&(s.taxonomyId||s.id)===row.subject);
  const subject=matching.length===1?matching[0]:undefined;
  if(!subject||typeof subject.id!=='string'||subjects.filter(s=>s.id===subject.id).length!==1)continue;
  const smart=decks.filter(d=>d.subjectId===subject.id&&typeof d.id==='string'&&isRecord(d.aiQuiz)&&Array.isArray(d.aiQuiz.questions)).flatMap(d=>(isRecord(d.aiQuiz)&&Array.isArray(d.aiQuiz.questions)?d.aiQuiz.questions:[]).flatMap(q=>isRecord(q)&&typeof q.id==='string'&&index.questions.get(q.id)===q&&q.question===row.prompt&&(typeof row.smartQuestionId==='string'?q.id===row.smartQuestionId:row.source!=='marking'&&row.source!=='paper'&&(q.answer===row.answer||q.type==='timeline'&&typeof q.answer==='string'&&timelineCorrection(q.answer)===row.answer))?[{q,deckId:String(d.id)}]:[]));
  const match=smart.length===1?smart[0]:undefined;
  if(!match&&!row.answer.trim())continue;
  const mode=preferredAnswerMode(row.prompt,typeof subject.name==='string'?subject.name:'',match&&typeof match.q.type==='string'?match.q.type:typeof row.type==='string'?row.type:'');
  items.push({id:row.id,...(typeof row.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(row.due)?{due:row.due}:{}),subjectId:subject.id,prompt:row.prompt,correction:row.answer,topic:row.topic,priorCount:row.count,answerMode:mode,...(match?{smartQuestionId:String(match.q.id),smartDeckId:match.deckId}:{}),...(typeof row.maxMarks==='number'&&Number.isInteger(row.maxMarks)&&row.maxMarks>0&&row.maxMarks<=400?{maxMarks:row.maxMarks}:{})});
 }
 return items;
}
/** Only the prompt is presented before an attempt. Previous errors, marks,
 * topic labels and worked answers are feedback, not diagnostic cues. */
export function practicePresentation(item:SavedPracticeItem,submitted:boolean){
 return submitted?{prompt:item.prompt,correction:item.correction}:{prompt:item.prompt};
}
