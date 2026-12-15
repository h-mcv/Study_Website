import type {StudyDeck} from './backup-decks.ts';
import type {ReviewedCardIndex} from './reviewed-card-index.ts';
import { isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyCard } from './backup-decks.ts';
import {mathVariantForQuestion} from './math-variants.ts';
import {workingQuestionCriterion,assessWorking} from './working-recall.ts';
import {algebraQuestionCriterion,algebraResponseResult} from './algebra-recall.ts';
import {numericQuestionCriterion,numericResponseResult} from './numeric-recall.ts';
import {exactQuestionAnswers,exactRecallScore} from './exact-recall.ts';
import { scoreList, scoreTimeline } from './card-test-scoring.ts';
import { type ReadySavedReview } from './legacy-review-sessions.ts';

import { readDiagramTask,scoreDiagramLabels,scoreDiagramDrawing } from './stored-diagram-task.ts';

export type StoredQuestion = ReadySavedReview['current'];
export type StudyAnswer =
  | { kind: 'choice'; selected: string }
  | { kind: 'timeline'; order: string[] }
  | { kind: 'text'; value: string; selfScore?: 0 | 0.5 | 1 }
  | {kind:'labels';values:string[]}
  | {kind:'diagram';board:unknown;description:string;selfScore?:0|0.5|1};

export function canStoreStudyCard(card: StudyCard) {
  const { answer } = card;
  if (answer.kind === 'timeline') return answer.events.length >= 2 && answer.events.length <= 50
    && new Set(answer.events.map(event => event.label)).size === answer.events.length;
  if (answer.kind === 'list') return answer.items.length >= 2 && answer.items.length <= 50;
  return (answer.kind === 'term' || answer.kind === 'info') && !!card.back.trim();
}

function strings(items: unknown): items is string[] {
  return Array.isArray(items) && items.length >= 2 && items.length <= 50
    && items.every(item => typeof item === 'string' && item.trim());
}

export function studyQuestion(question: StoredQuestion,snapshot?:LegacyStudySnapshot,index?:ReviewedCardIndex,cards?:ReadonlyMap<string,StudyDeck['cards'][number]>) {
  const { answer, choices, taskData } = question;
  if(typeof question.type==='string'&&question.type.startsWith('diagram_'))return snapshot?readDiagramTask(snapshot,question,cards):null;
  if (question.type === 'timeline' && isRecord(taskData) && strings(taskData.timelineItems)
    && new Set(taskData.timelineItems).size === taskData.timelineItems.length) {
    return { kind: 'timeline', items: taskData.timelineItems } as const;
  }
  if (typeof answer !== 'string' || !answer.trim()) return null;
  if (question.type === 'mcq' && strings(choices) && choices.length <= 12 && new Set(choices).size === choices.length
    && choices.includes(answer)) return { kind: 'choice', answer, choices } as const;
  if (question.type === 'list' && isRecord(taskData) && strings(taskData.items)) {
    return { kind: 'list', answer, items: taskData.items, ordered: taskData.ordered === true } as const;
  }
  if (question.type == null || question.type === 'short' || question.type === 'definition' || question.type === 'list') {
    const variant=snapshot?mathVariantForQuestion(question,snapshot,index):null;
    if(isRecord(taskData)&&Object.hasOwn(taskData,'mathVariantV1')&&!variant)return null;
    const working=variant?.workingCriterion??(snapshot?workingQuestionCriterion(question,snapshot,index):null);
    if(isRecord(taskData)&&Object.hasOwn(taskData,'workingCriterion')&&!working)return null;
    const algebra=variant?.algebraCriterion??(snapshot?algebraQuestionCriterion(question,snapshot,index):null);
    if(isRecord(taskData)&&Object.hasOwn(taskData,'algebraCriterion')&&!algebra)return null;
    const numeric=snapshot?numericQuestionCriterion(question,snapshot,index):null;
    if(isRecord(taskData)&&Object.hasOwn(taskData,'numericCriterion')&&!numeric)return null;
    const exactAnswers=snapshot?exactQuestionAnswers(question,snapshot,index):null;
    if(snapshot&&isRecord(taskData)&&Object.hasOwn(taskData,'exactRecallAnswers')&&!exactAnswers)return null;
    return { kind: 'text', answer, ...(exactAnswers?{exactAnswers}:{}),...(numeric?{numericCriterion:numeric}:{}),...(algebra?{algebraCriterion:algebra}:{}),...(working?{workingCriterion:working}:{}) } as const;
  }
  return null;
}

export function scoreStoredQuestion(question: StoredQuestion, answer: StudyAnswer,snapshot?:LegacyStudySnapshot) {
  const model = studyQuestion(question,snapshot);
  if (!model) return null;
  if(model.kind==='labels'&&answer.kind==='labels')return scoreDiagramLabels(model,answer.values);
  if((model.kind==='draw'||model.kind==='complete')&&answer.kind==='diagram')return scoreDiagramDrawing(model,answer.board,answer.description,answer.selfScore);
  if (model.kind === 'choice' && answer.kind === 'choice' && model.choices.includes(answer.selected)) {
    return { score: Number(answer.selected === model.answer), value: answer.selected, missing: [], selected: answer.selected };
  }
  if (model.kind === 'timeline' && answer.kind === 'timeline' && Array.isArray(answer.order)
    && answer.order.length === model.items.length && new Set(answer.order).size === model.items.length
    && answer.order.every(item => model.items.includes(item))) {
    return { score: scoreTimeline(answer.order.map(item => model.items.indexOf(item))) / model.items.length,
      value: '', missing: model.items.filter((item, index) => answer.order[index] !== item) };
  }
  if (answer.kind !== 'text' || typeof answer.value !== 'string' || !answer.value.trim() || answer.value.length > 3000) return null;
  if (model.kind === 'list') return {
    score: scoreList(model.items, answer.value.split('\n'), model.ordered) / model.items.length,
    value: answer.value, missing: []
  };
  if(model.kind==='text'&&model.workingCriterion&&answer.selfScore===undefined){
    const assessed=assessWorking(model.workingCriterion,answer.value);if(!assessed)return null;
    const missing=model.workingCriterion.steps.filter((_,i)=>assessed.results[i]!=='correct').map(s=>s.label);
    const feedback=assessed.earned+' / '+assessed.total+' reviewed checkpoint points. '+(assessed.first<0?'All checkpoint results match.':'First unmatched checkpoint: '+model.workingCriterion.steps[assessed.first]!.label+'.')+' This does not mark your working between checkpoints.';
    return {score:assessed.score,value:answer.value,missing,feedback,workingResult:assessed.results};
  }
  if(model.kind==='text'&&model.algebraCriterion&&answer.selfScore===undefined){
    const result=algebraResponseResult(model.algebraCriterion,answer.value);
    if(result==='unsupported')return null;
    const feedback=result==='correct'?((model.algebraCriterion.mode==='solutions'||model.algebraCriterion.mode==='real-solutions')?'The complete solution set is correct. Compare your working separately.':model.algebraCriterion.mode==='equation'?'The equation is equivalent to the reviewed polynomial equation up to nonzero constant scaling. Compare the remaining working separately.':'The expression is algebraically equivalent to the reviewed polynomial. Compare your working separately.'):result==='wrong-form'?'The expression is equivalent, but does not meet the reviewed required form. Check the instruction and rewrite it.':result==='missing-solutions'?'Your submitted solutions are valid but the set is incomplete. Check whether there is another distinct root.':result==='extra-solutions'?'The complete set is present, but at least one extra value is not a solution. Check each value by substitution.':result==='mixed-solutions'?'The set has missing and incorrect values. Check the solving method and substitute each proposed solution.':model.algebraCriterion.mode==='equation'?'The submitted equation does not match the reviewed equation up to nonzero constant scaling. Check the transformation.':'The polynomial is not equivalent to the reviewed expression. Compare the coefficients and your working.';
    return {score:Number(result==='correct'),value:answer.value,missing:[],feedback,algebraResult:result};
  }
  if(model.kind==='text'&&model.numericCriterion&&answer.selfScore===undefined){
    const result=numericResponseResult(model.numericCriterion,answer.value);
    if(result==='unsupported')return null;
    const feedback=result==='correct'?'The final answer is within the reviewed tolerance and uses an accepted unit. Compare your working separately.':result==='wrong-unit'?'The response has a missing or unaccepted unit. Check the scale and units as well as your calculation.':'The final numerical value is outside the reviewed tolerance. Check your calculation against the worked answer.';
    return {score:Number(result==='correct'),value:answer.value,missing:[],feedback,numericResult:result};
  }
  if(model.kind==='text'&&model.exactAnswers&&answer.selfScore===undefined){const score=exactRecallScore(model.exactAnswers,answer.value);return score===null?null:{score,value:answer.value,missing:[]};}
  if ((model.kind === 'text'||model.kind==='identify'||model.kind==='describe') && (answer.selfScore === 0 || answer.selfScore === 0.5 || answer.selfScore === 1)) {
    return { score: answer.selfScore, value: answer.value, missing: [] };
  }
  return null;
}
