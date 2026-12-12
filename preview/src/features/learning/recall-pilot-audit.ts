import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
import {readStudyDecks} from '../flashcards/backup-decks.ts';
import {readRecallPilot,inspectRecallPilotState,type PilotFormat} from './recall-pilot.ts';
export type PilotAuditRow={format:PilotFormat;enabled:boolean;currentStates:number;due:number;retryDates:number;observations:number};
export function readRecallPilotAudit(snapshot:LegacyStudySnapshot,now:number){
 if(!Number.isSafeInteger(now)||now<0)return {status:'unavailable' as const};
 const library=readStudyDecks(snapshot);
 if(library.status!=='ready')return {status:'unavailable' as const};
 const decks=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[];
 let total=0;
 for(const d of decks)if(isRecord(d)&&isRecord(d.aiQuiz)&&Array.isArray(d.aiQuiz.questions))total+=d.aiQuiz.questions.length;
 if(total>20000)return {status:'unavailable' as const};
 const config=readRecallPilot(snapshot.settings);
 const rows:PilotAuditRow[]=[{format:'list',enabled:config?.enabled===true,currentStates:0,due:0,retryDates:0,observations:0},{format:'timeline',enabled:config?.timelineEnabled===true,currentStates:0,due:0,retryDates:0,observations:0},{format:'typed',enabled:config?.typedEnabled===true,currentStates:0,due:0,retryDates:0,observations:0}];
 let savedStates=0,unmatched=0;
 // Count raw persisted states separately so retired, duplicate or disabled
 // records never appear as an active scheduler. Avoid changing any record.
 for(const d of decks)if(isRecord(d)&&isRecord(d.aiQuiz)&&Array.isArray(d.aiQuiz.questions))for(const q of d.aiQuiz.questions)if(isRecord(q)&&q.learningRecallPilot!==undefined)savedStates++;
 const {questions}=buildQuestionIndex(snapshot);
 for(const q of questions.values()){
  if(!q||q.learningRecallPilot===undefined)continue;
  const state=inspectRecallPilotState(snapshot,q,now,library);
  if(!state)continue;
  const row=rows.find(r=>r.format===state.format)!;
  row.currentStates++;row.observations+=state.reviews;row.due+=Number(state.dueAt<=now);row.retryDates+=Number(state.usesRetryDate);
 }
 unmatched=Math.max(0,savedStates-rows.reduce((n,r)=>n+r.currentStates,0));
 return {status:'ready' as const,rows,savedStates,unmatched};
}
