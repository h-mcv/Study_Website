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
