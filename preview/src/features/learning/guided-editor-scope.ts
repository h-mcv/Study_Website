import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {editableFlashcardDecks,applyFlashcardCommand,type FlashcardCommand} from '../flashcards/flashcard-commands.ts';
import {readClassCoverage,deckCoverageStamp,applyClassCoverage} from './class-coverage.ts';

export type GuidedEditorScope={subjectId:string;kind:'flashcard-create'|'flashcard-audit';deckId?:string;chapterId?:string;sectionId?:string};
export function guidedEditorAllowed(snapshot:LegacyStudySnapshot,scope:GuidedEditorScope){
 if(!Array.isArray(snapshot.subjects)||snapshot.subjects.filter(s=>s&&typeof s==='object'&&'id' in s&&s.id===scope.subjectId).length!==1||!snapshot.subjects.some(s=>s&&typeof s==='object'&&'id' in s&&s.id===scope.subjectId&&(!('active' in s)||s.active!==false)))return false;
 const coverage=readClassCoverage(snapshot);
 if(!coverage)return false;
 if(scope.kind==='flashcard-create'){
  const chapter=coverage.chapters.find(c=>c.id===scope.chapterId&&c.subjectId===scope.subjectId);
  return !!chapter&&chapter.sections.some(s=>s.id===scope.sectionId&&s.status!=='unseen');
 }
 return !!scope.deckId&&editableFlashcardDecks(snapshot).some(d=>d.raw.id===scope.deckId&&d.raw.subjectId===scope.subjectId);
}
export function guidedEditorDecks(snapshot:LegacyStudySnapshot,scope:GuidedEditorScope){
 if(!guidedEditorAllowed(snapshot,scope))return [];
 return editableFlashcardDecks(snapshot).filter(d=>d.raw.subjectId===scope.subjectId&&(scope.kind==='flashcard-create'||d.raw.id===scope.deckId));
}
export function applyGuidedFlashcardCommand(snapshot:LegacyStudySnapshot,scope:GuidedEditorScope,command:FlashcardCommand){
 if(!guidedEditorAllowed(snapshot,scope))return {error:'This study activity is no longer available. Review its current chapter or deck.'};
 if(command.kind==='create-deck'){
  if(scope.kind!=='flashcard-create'||command.subjectId!==scope.subjectId)return {error:'Create the deck in the subject selected for this activity.'};
 }else if(command.kind==='save-card'||command.kind==='import-terms'){
  if(!guidedEditorDecks(snapshot,scope).some(d=>d.raw.id===command.deckId))return {error:'Choose a private deck in this activity’s scope.'};
 }else return {error:'This operation is available in the full flashcard editor, not guided study.'};
 return applyFlashcardCommand(snapshot,command);
}
/** The confirmation refers to the displayed deck version, not a silently
 * changed version from a different tab or an earlier editor receipt. */
export function confirmGuidedDeckScope(snapshot:LegacyStudySnapshot,scope:GuidedEditorScope,input:{deckId:string;chapterId:string;sectionIds:string[];stamp:string;reviewed:boolean}){
 const deck=guidedEditorDecks(snapshot,scope).find(d=>d.raw.id===input.deckId);
 const coverage=readClassCoverage(snapshot),chapter=coverage?.chapters.find(c=>c.id===input.chapterId&&c.subjectId===scope.subjectId);
 if(!deck||!chapter||input.reviewed!==true||deckCoverageStamp(deck.raw)!==input.stamp||!input.sectionIds.length||!input.sectionIds.every(id=>chapter.sections.some(s=>s.id===id)))return {error:'The deck or chapter scope changed. Review the current contents again.'};
 if(scope.kind==='flashcard-create'&&(scope.chapterId!==input.chapterId||!scope.sectionId||!input.sectionIds.includes(scope.sectionId)))return {error:'Include the section you are studying in the complete deck scope.'};
 return applyClassCoverage(snapshot,{kind:'link-learning-deck',deckId:input.deckId,chapterId:input.chapterId,sectionIds:input.sectionIds});
}
