import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {type CourseSpec} from '../classes/course-catalogue.ts';
import {type CachedCourseSpec} from '../classes/course-progress.ts';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
import {curriculumBinding,readCurriculumBinding,sameCurriculumBinding,type CurriculumBinding} from './curriculum-binding.ts';
import {readObjectiveEvidence} from './evidence-projection.ts';
import {DAY,masteryUpdate,uncertainty,transferPrior,transferUpdate,type TransferState} from './engine.ts';

type EvidenceLevel=0|1|2;
export type ComponentDimension={estimate:number|null;effectiveN:number;observations:number;questionIds:string[];lastAt:number|null;uncertainty:number;performance:TransferState};
export type ComponentEvidence={id:string;levels:Record<EvidenceLevel,ComponentDimension>;status:'untested'|'limited'|'review'|'developing'|'practical'};
const initial=():ComponentDimension=>({estimate:null,effectiveN:0,observations:0,questionIds:[],lastAt:null,uncertainty:1,performance:transferPrior()});
/** Pool raw accepted observations, not question-level posterior percentages.
 * No retroactive attribution of old answers to newly mapped objectives. */
export function readCurriculumEvidence(snapshot:LegacyStudySnapshot,subjectId:string,spec:CourseSpec,record:CachedCourseSpec,now:number){
 const components=new Map<string,ComponentEvidence>();
 const ambiguous=new Set<string>();
 for(const parent of record.outcomes)for(const sub of parent.subObjectives){
  if(components.has(sub.id)){ambiguous.add(sub.id);continue;}
  components.set(sub.id,{id:sub.id,levels:{0:initial(),1:initial(),2:initial()},status:parent.flashcardSuitability==='non_flashcard'||sub.flashcardSuitability==='non_flashcard'||sub.dimension==='practical'?'practical':'untested'});
 }
 for(const id of ambiguous)components.delete(id);
 const index=buildQuestionIndex(snapshot),projection=readObjectiveEvidence(snapshot,now,index);
 if(projection.status!=='ready')return {status:'unavailable' as const,components};
 const cache=new Map<string,CurriculumBinding|null>(),seen=new Set<string>();
 let linked=0,ignored=0;
 for(const observation of projection.observations){
  if(observation.curriculum===undefined)continue;
  const saved=readCurriculumBinding(observation.curriculum);
  if(!saved){ignored++;continue;}
  if(saved.subjectId!==subjectId||saved.specId!==spec.id||saved.specSha!==spec.sha)continue;
  const target=components.get(saved.objectiveId);
  if(!target||target.status==='practical'||observation.level>2){ignored++;continue;}
  if(!cache.has(observation.questionId))cache.set(observation.questionId,curriculumBinding(snapshot,index.questions.get(observation.questionId)));
  const current=cache.get(observation.questionId);
  if(!current||!sameCurriculumBinding(current,saved)){ignored++;continue;}
  const level=observation.level as EvidenceLevel,model=target.levels[level];
  const pair=JSON.stringify([saved.objectiveId,level,observation.reviewSessionId]);
  if(seen.has(pair)||model.lastAt!==null&&observation.at-model.lastAt<DAY)continue;
  seen.add(pair);
  // AI-supported mappings are not independently audited. Discount again.
  const weight=observation.weight*.75;
  model.estimate=masteryUpdate(model.estimate??.5,observation.score,weight,observation.format);
  model.effectiveN+=weight;model.observations++;model.lastAt=observation.at;
  model.uncertainty=uncertainty(model.effectiveN);
  model.performance=transferUpdate(model.performance,observation.score,weight);
  if(!model.questionIds.includes(observation.questionId))model.questionIds.push(observation.questionId);
  linked++;
 }
 for(const component of components.values()){
  if(component.status==='practical')continue;
  const rows=Object.values(component.levels),eligible=rows.filter(r=>r.observations>=2&&r.effectiveN>=.15&&r.questionIds.length>=2);
  component.status=!rows.some(r=>r.observations)?'untested':!eligible.length?'limited':eligible.some(r=>r.estimate!==null&&r.estimate<.65)?'review':'developing';
 }
 return {status:'ready' as const,components,linked,ignored};
}
