import type {AlgebraRepair} from './algebra-repair.ts';
import type {NumericRepair} from './numeric-repair.ts';
import type {QuestionFormat} from './engine.ts';
import {spacedFirstExposures} from './spaced-exposures.ts';
export type GuidedQuestionType='mcq'|'short'|'definition'|'list'|'timeline'|'diagram_identify'|'diagram_describe'|'diagram_label'|'diagram_complete'|'diagram_draw';
export type QuestionIntentReason='initial-retrieval'|'recognition-bridge'|'uncued-probe'|'repair'|'explanation'|'application-probe'|'application-repair'|'sequence-retrieval'|'diagram-retrieval'|'diagram-repair'|'diagram-application'|'listening'|'numeric-result-check'|'numeric-unit-repair'|'numeric-value-repair'|'algebra-result-check'|'algebra-solutions-check'|'algebra-method-repair'|'algebra-completeness-repair'|'algebra-validation-repair'|'algebra-form-repair'|'algebra-form-check'|'working-check'|'working-repair'|'verified-math-variant';
export type FormatObservation={format:QuestionFormat;score:number;weight:number;at:number;reviewSessionId:string;questionId:string;type?:string};
export type IntentSource={kind:'term'|'info'|'list'|'timeline'|'graph'|'music';exact?:boolean;numeric?:boolean;algebra?:boolean;working?:boolean;mathTemplate?:boolean;workingRepair?:string|undefined;algebraSolutions?:boolean;algebraRequiredForm?:boolean;algebraRepair?:AlgebraRepair|undefined;numericRepair?:NumericRepair|undefined;extract?:boolean;labelCount?:number;removable?:boolean;canDraw?:boolean;sequenceLength?:number};
export type QuestionIntent={reason:QuestionIntentReason;types:GuidedQuestionType[];dimensions:('recall'|'understanding'|'application')[];targetSuccess:number};
function recentIndependent(rows:readonly FormatObservation[],formats:readonly QuestionFormat[]){
 // Projection already excludes ineligible question-level observations.
 // At source level, retain the first comparable response rather than
 // letting a successful later same-day question replace a failed one.
 const exposures=rows.filter(r=>formats.includes(r.format)&&Number.isSafeInteger(r.at)&&r.weight>0&&r.score>=0&&r.score<=1).map(r=>({...r,session:r.reviewSessionId,id:r.questionId,eligible:true}));
 return spacedFirstExposures(exposures).slice(-5).reverse();
}
const strong=(r:readonly FormatObservation[])=>r.length>=2&&r.slice(0,2).every(x=>x.score>=.85)&&r.slice(0,2).reduce((s,x)=>s+x.weight,0)>=.15;
const weak=(r:readonly FormatObservation[])=>r.length>=2&&r.slice(0,2).every(x=>x.score<.65)&&r.slice(0,2).reduce((s,x)=>s+x.weight,0)>=.10;
/** Repeated difficulty must be within a comparable response family,
 * not a mixture of recognition and application marks. */
export function hasRepeatedDifficulty(rows:readonly FormatObservation[]){
 return (['recall','mcq','trueFalse','cued','application','explanation'] as const).some(format=>weak(recentIndependent(rows,[format])));
}
const intent=(reason:QuestionIntentReason,types:GuidedQuestionType[],dimensions:QuestionIntent['dimensions'],targetSuccess:number):QuestionIntent=>({reason,types,dimensions,targetSuccess});
/** Choose from source affordances and spaced, provenance-filtered observations.
 * No global mastery assertion; strong/weak rules are provisional thresholds.
 * A cue or successful recognition never substitutes for unaided recall. */
export function chooseQuestionIntent(source:IntentSource,observations:readonly FormatObservation[],hasRepair=false):QuestionIntent{
 const recall=recentIndependent(observations,['recall']),recognition=recentIndependent(observations,['mcq','trueFalse']),cue=recentIndependent(observations,['cued']),application=recentIndependent(observations,['application','explanation']);
 if(source.kind==='term'&&source.mathTemplate)return intent('verified-math-variant',['short'],['application'],.8);
 if(source.kind==='term'&&source.working)return source.workingRepair?intent('working-repair',['short'],['understanding'],.8):intent('working-check',['short'],['application'],.8);
 if(source.kind==='term'&&source.algebra){
  const repair=source.algebraRepair;
  if(repair)return intent(repair==='wrong-form'?'algebra-form-repair':repair==='missing-solutions'?'algebra-completeness-repair':repair==='extra-solutions'?'algebra-validation-repair':'algebra-method-repair',['short'],['understanding'],.8);
  return intent(source.algebraSolutions?'algebra-solutions-check':source.algebraRequiredForm?'algebra-form-check':'algebra-result-check',['short'],['application'],.8);
 }
 if(source.kind==='term'&&source.numeric){
  if(source.numericRepair)return intent(source.numericRepair==='wrong-unit'?'numeric-unit-repair':'numeric-value-repair',['short'],['understanding'],.8);
  return intent('numeric-result-check',['short'],['application'],.8);
 }
 if(source.kind==='graph'){
  const labels=(source.labelCount??0)>=2,draw=source.canDraw!==false,complete=source.removable===true;
  const basic:GuidedQuestionType[]=[...(labels?['diagram_label' as const]:[]),'diagram_identify'];
  if(hasRepair||weak(cue)||weak(application))return intent('diagram-repair',[...(complete?['diagram_complete' as const]:[]),...(labels?['diagram_label' as const]:[]),'diagram_describe'],['recall','understanding'],.8);
  if(strong(cue)||strong(application)||strong(recall))return intent('diagram-application',[...(draw?['diagram_draw' as const]:[]),...(complete?['diagram_complete' as const]:[]),'diagram_describe'],['understanding','application'],.75);
  return intent('diagram-retrieval',basic,['recall'],.8);
 }
 if(source.kind==='music'&&source.extract)return intent('listening',['short','definition'],strong(recall)?['understanding','application']:['recall','understanding'],.8);
 if(source.kind==='timeline'){
  if(strong(cue)||strong(recall))return intent('uncued-probe',['short','list'],['recall','understanding'],.8);
  return intent('sequence-retrieval',source.sequenceLength!==undefined&&source.sequenceLength<2?['short']:source.sequenceLength!==undefined&&source.sequenceLength<3?['list','short']:['timeline','list'],['recall'],.8);
 }
 if(hasRepair||weak(application)&&strong(recall))return intent(weak(application)&&strong(recall)?'application-repair':'repair',['short',...(source.kind==='list'?['list' as const]:[])],['recall','understanding','application'],.8);
 if(strong(recall))return intent(strong(application)?'application-probe':weak(application)?'application-repair':'application-probe',['short'],['understanding','application'],.7);
 if(weak(recall)&&!strong(recognition)&&source.kind==='term')return intent('recognition-bridge',['mcq','definition'],['recall'],.85);
 if(strong(recognition))return intent('uncued-probe',source.kind==='list'?['list','short']:['definition','short'],['recall'],.8);
 if(source.kind==='list')return intent('initial-retrieval',['list','short'],['recall'],.8);
 return intent('initial-retrieval',source.kind==='info'||source.kind==='music'?['short','definition']:['definition','short'],['recall'],.8);
}
export const intentDescription:Record<QuestionIntentReason,string>={
 'initial-retrieval':'Establish independent recall of the covered source.',
 'recognition-bridge':'Repeated weak independent recall: use a short recognition bridge or simpler recall; test unaided recall again later.',
 'uncued-probe':'Check independent recall after successful cued or recognition practice.',
 repair:'Target a recurring missing criterion without revealing it before the attempt.',
 explanation:'Check reasoning, not just remembered wording.',
 'application-probe':'Repeated successful recall: test understanding or application in a new supported context.',
 'application-repair':'Revisit the application step that remains weak despite recall.',
 'sequence-retrieval':'Practise the documented order of events or steps.',
 'diagram-retrieval':'Check recognition and labels before asking for full reconstruction.',
 'diagram-repair':'Practise the diagram components or explanations that may need repair.',
 'diagram-application':'Check reconstruction or interpretation after successful component practice.',
 listening:'Use the authorised recording to retrieve or explain supported musical features.',
 'verified-math-variant':'Apply a reviewed covered method to a different set of values. This exercise and its answer are constructed and checked locally; a correct result is not proof of transfer or working.',
 'working-check':'Check several explicitly reviewed mathematical results in sequence, with weighted practice credit; no inference about the reasoning between them.',
 'working-repair':'Two spaced attempts first missed the same reviewed checkpoint. Reconstruct the supported method for that result, without assuming the exact erroneous step.',
 'algebra-form-check':'Produce a mathematically equivalent polynomial in the explicitly requested representation; working is not assessed.',
 'algebra-form-repair':'Repeated equivalent answers in the wrong form: practise interpreting the instruction and choosing a representation.',
 'algebra-method-repair':'Repeated non-equivalent expressions or mixed solution errors: reconstruct the supported method without assuming a specific erroneous step.',
 'algebra-completeness-repair':'Repeated incomplete solution sets: practise how to find all distinct roots.',
 'algebra-validation-repair':'Repeated extra non-solutions: practise checking candidate roots by substitution.',
 'algebra-solutions-check':'Find the complete solution set of a reviewed equation in its specified domain. A correct set does not establish how the student solved it.',
 'algebra-result-check':'Practise a reviewed polynomial result using exact equivalence. Compare working separately; the result does not establish a method or transfer.',
 'numeric-result-check':'Practise a reviewed calculation with a single checkable numerical result. Compare your working separately; a correct result is not proof of method or transfer.',
 'numeric-unit-repair':'Repeated independently checked answers used missing or unaccepted units. Practise the supported unit and scale reasoning; the result alone does not establish a misconception.',
 'numeric-value-repair':'Repeated independently checked numerical values were outside tolerance. Reconstruct the calculation method; the result alone does not identify which step was wrong.'
};

export type QuestionTarget={type:GuidedQuestionType;dimension:QuestionIntent['dimensions'][number]};
/** Choose a form because it serves the current learning purpose. Lack of
 * observations on a format is not a learning deficit. Weak form-specific
 * evidence can guide a repair, but cannot override a recognition bridge or
 * the deliberate transition from recall to application. */
export function chooseQuestionTarget(intent:QuestionIntent,observations:readonly FormatObservation[]):QuestionTarget{
 const repair=intent.reason==='repair'||intent.reason==='diagram-repair';
 const preferred=repair?intent.types.find(type=>weak(recentIndependent(observations.filter(r=>r.type===type),['recall','mcq','trueFalse','cued','application','explanation']))):undefined;
 const type=preferred??intent.types[0]!;
 const dimension=(intent.reason==='application-probe'||intent.reason==='application-repair'||intent.reason==='diagram-application')&&intent.dimensions.includes('application')?'application':intent.dimensions[0]!;
 return {type,dimension};
}
