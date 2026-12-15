import {EXAM_QUESTION_INDEX} from './exam-question-index.ts';
import {learningTopicKey} from './class-coverage.ts';
import {type SourceQuestion,type Material,type MaterialAttempt} from './study-materials.ts';
import {materialScopeReadiness,practiceScopeKey} from './practice-readiness.ts';

/** Small reviewed pedagogical contrasts, not inferred semantic similarity.
 * Labels match the existing inspected examination index exactly. The pairs
 * describe competing concepts or methods, not prerequisites or mastery. */
export const PRACTICE_CONTRASTS=[
 {id:'optical-process',subject:'physics',a:'Reflection',b:'Refraction'},
 {id:'nuclear-process',subject:'physics',a:'Nuclear fission',b:'Nuclear fusion'},
 {id:'network-objective',subject:'applied-maths',a:'Shortest paths',b:'Minimum spanning trees'},
] as const;
export type PracticeContrast={family:string;side:'a'|'b';sections:string[]};
const norm=learningTopicKey;
const archiveIdentity=(q:SourceQuestion)=>q.archive&&EXAM_QUESTION_INDEX.find(e=>e.paperId===q.archive!.paperId&&e.schemeId===q.archive!.schemeId&&norm(e.reference)===norm(q.reference)&&e.paperPage===q.archive!.paperPage&&e.paperEndPage===q.archive!.paperEndPage&&e.schemePage===q.archive!.schemePage&&e.schemeEndPage===q.archive!.schemeEndPage);

/** The caller supplies only currently covered, reviewed eligible questions.
 * Two recent accepted distinct-day strong scores on precisely the same
 * section set are a cautious readiness signal, not a transfer prediction.
 * The index supplies contrast labels only, not a coverage or mark claim. */
export function practiceContrastIndex(questions:readonly SourceQuestion[],materials:readonly Material[],attempts:readonly MaterialAttempt[],date:string,ready=materialScopeReadiness(questions,materials,attempts,date)){
 const owners=new Map(materials.map(m=>[m.id,m.subjectId]));
 const result=new Map<string,PracticeContrast[]>();
 for(const q of questions){
  const subject=owners.get(q.materialId),entry=archiveIdentity(q);
  if(q.objectiveTask||q.rubric||!subject||!ready.has(practiceScopeKey(subject,q.sectionIds)))continue;
  if(q.practiceIntent?.kind==='contrast'){result.set(q.id,[{family:'reviewed:'+q.practiceIntent.family,side:q.practiceIntent.side,sections:[...q.sectionIds]}]);continue;}
  if(q.practiceIntent||!entry)continue;
  const tags=new Set(entry.topics.map(norm)),matches:PracticeContrast[]=[];
  for(const pair of PRACTICE_CONTRASTS){
   if(q.archive!.subjectKey!==pair.subject)continue;
   const a=tags.has(norm(pair.a)),b=tags.has(norm(pair.b));
   if(a!==b)matches.push({family:pair.id,side:a?'a':'b',sections:[...q.sectionIds]});
  }
  if(matches.length)result.set(q.id,matches);
 }
 return result;
}
export function contrastingPractice(a:readonly PracticeContrast[]|undefined,b:readonly PracticeContrast[]|undefined){
 return !!a?.some(x=>b?.some(y=>x.family===y.family&&x.side!==y.side&&!x.sections.some(id=>y.sections.includes(id))));
}
