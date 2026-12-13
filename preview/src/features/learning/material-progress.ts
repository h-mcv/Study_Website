import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {dateKey} from '../exam-prep/prep-model.ts';
import {readClassCoverage} from './class-coverage.ts';
import {readStudyMaterials,materialQuestionEligible,independentMaterialAttempt,materialAttemptMatchesScope,type MaterialAttempt,type Material,type SourceQuestion} from './study-materials.ts';
import {materialPracticePolicy} from './material-practice-policy.ts';

export type MaterialProgressRow={question:SourceQuestion;material:Material;attempts:MaterialAttempt[];first:MaterialAttempt|null;latest:MaterialAttempt|null;guided:number;other:number;due:boolean;covered:boolean;intervalDays:number|null};
export function readMaterialProgress(snapshot:LegacyStudySnapshot,now:number){
 const library=readStudyMaterials(snapshot);
 if(!library||!Number.isFinite(now)||!Number.isFinite(new Date(now).getTime()))return {status:'unavailable' as const};
 const date=dateKey(new Date(now)),coverage=readClassCoverage(snapshot),materials=new Map(library.materials.map(m=>[m.id,m]));
 const byQuestion=new Map<string,MaterialAttempt[]>();let future=0;
 for(const a of library.attempts){
  if(a.at>now){future++;continue;}
  const rows=byQuestion.get(a.questionId)??[];rows.push(a);byQuestion.set(a.questionId,rows);
 }
 const rows:MaterialProgressRow[]=library.questions.flatMap(question=>{
  const material=materials.get(question.materialId);if(!material)return [];
  const attempts=(byQuestion.get(question.id)??[]).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
  const distinct=new Map<string,MaterialAttempt>();
  for(const a of attempts){const day=dateKey(new Date(a.at));if(!distinct.has(day))distinct.set(day,a);}
  // Only explicitly unassisted first responses, on distinct days, appear in
  // the comparison. Earlier records still remain visible as practice.
  const comparable=[...distinct.values()].filter(a=>independentMaterialAttempt(a)&&materialAttemptMatchesScope(a,question));
  const covered=materialQuestionEligible(question,material,coverage),policy=materialPracticePolicy(question,material,attempts,date);
  const guided=attempts.filter(a=>a.assistance==='cue').length;
  return [{question,material,attempts,first:comparable[0]??null,latest:comparable.at(-1)??null,guided,other:attempts.length-comparable.length-guided,covered,due:covered&&policy.eligible,intervalDays:policy.intervalDays}];
 }).sort((a,b)=>Number(b.due)-Number(a.due)||(b.attempts.at(-1)?.at??0)-(a.attempts.at(-1)?.at??0)||a.question.id.localeCompare(b.question.id));
 return {status:'ready' as const,rows,future,date};
}


/** Paired descriptive marking error, not independent validation. Include
 * disputed estimates to avoid deleting poor results from this comparison.
 * Original teacher marks on the question are from different responses and
 * are deliberately not included. Weight each paired response equally after
 * normalizing by its maximum marks. Self-selected samples may be biased. */
export function readMaterialMarkComparisons(snapshot:LegacyStudySnapshot,now:number){
 const library=readStudyMaterials(snapshot);
 if(!library||!Number.isSafeInteger(now)||now<0)return {status:'unavailable' as const};
 const questions=new Map(library.questions.map(q=>[q.id,q]));
 const materials=new Map(library.materials.map(m=>[m.id,m]));
 type Group={subjectId:string;count:number;questions:Set<string>;absolute:number;signed:number;withinFive:number;disputed:number};
 const groups=new Map<string,Group>();
 const overall:Group={subjectId:'',count:0,questions:new Set(),absolute:0,signed:0,withinFive:0,disputed:0};
 for(const a of library.attempts){
  const q=questions.get(a.questionId),m=q&&materials.get(q.materialId),pair=a.teacherComparison;
  if(!q||!m||a.marking!=='estimated-ai'||!pair||a.at>now||pair.recordedAt>now||a.feedback.max<=0)continue;
  const error=(a.feedback.earned-pair.earned)/a.feedback.max;
  const group=groups.get(m.subjectId)??{subjectId:m.subjectId,count:0,questions:new Set<string>(),absolute:0,signed:0,withinFive:0,disputed:0};
  for(const g of [group,overall]){g.count++;g.questions.add(q.id);g.absolute+=Math.abs(error);g.signed+=error;g.withinFive+=Number(Math.abs(error)<=.05+1e-10);g.disputed+=Number(a.disputed===true);}
  groups.set(m.subjectId,group);
 }
 const summarize=(g:Group)=>({subjectId:g.subjectId,pairs:g.count,distinctQuestions:g.questions.size,mae:g.count?100*g.absolute/g.count:null,bias:g.count?100*g.signed/g.count:null,withinFive:g.withinFive,disputed:g.disputed});
 return {status:'ready' as const,overall:summarize(overall),subjects:[...groups.values()].map(summarize).sort((a,b)=>b.pairs-a.pairs||a.subjectId.localeCompare(b.subjectId))};
}
