import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {embeddedDeckAllowed} from './class-coverage.ts';
import {guidedBankSelection,guidedGenerationAllowed} from '../flashcards/adaptive-bank.ts';
import {applyGeneratedQuestions,type GenerationPlan,type GeneratedQuestion} from '../flashcards/adaptive-generation.ts';
import {applyStoredStudyCommand} from '../flashcards/stored-study-commands.ts';

export function startGuidedReview(snapshot:LegacyStudySnapshot,scope:{deckId:string;subjectId:string;reviewId:string},batch?:{plan:GenerationPlan;questions:GeneratedQuestion[]}){
 if(!embeddedDeckAllowed(snapshot,scope.deckId,scope.subjectId))return {error:'Deck coverage changed. Confirm its current scope before continuing.'};
 const command={kind:'start-bank' as const,sessionId:scope.reviewId,deckIds:[scope.deckId],subjectId:scope.subjectId,mode:'mixed' as const,aiFeed:true,guidedReview:true};
 if(guidedBankSelection(snapshot,{deckIds:command.deckIds,mode:command.mode},Date.now()).length)return applyStoredStudyCommand(snapshot,command);
 if(!batch)return {error:'No eligible saved questions. Prepare new questions or choose another activity.'};
 if(!guidedGenerationAllowed(snapshot,Date.now())||batch.plan.deckIds.length!==1||batch.plan.deckIds[0]!==scope.deckId||batch.plan.mode!=='mixed')return {error:'The guided review budget or deck scope changed.'};
 const updated=applyGeneratedQuestions(snapshot,batch.plan,batch.questions);
 if('error' in updated)return updated;
 // A single guarded mutation saves both the questions and the starting cursor,
 // or neither. No dates change until a response is marked.
 return applyStoredStudyCommand(updated.snapshot,command);
}
