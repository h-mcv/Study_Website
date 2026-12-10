import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
import {type BankMode} from '../flashcards/adaptive-bank.ts';
import {readObjectiveEvidence} from './evidence-projection.ts';
import {readRubricRepairs} from './rubric-repair.ts';
import {DAY,masteryUpdate,idealDifficulty,uncertainty} from './engine.ts';

type Level=0|1|2;
type Skill={mastery:number;weight:number;count:number;lastAt:number|null;sessions:Set<string>};
const skill=():Skill=>({mastery:.5,weight:0,count:0,lastAt:null,sessions:new Set()});
const ready=(s:Skill)=>s.count>=2&&s.weight>=.15;
export type GenerationFocus={dimension:'recall'|'application';format:'recognition'|'free-recall'|'application';targetSuccess:number;difficulty:number;reason:'repair'|'transfer-probe'|'application-practice'|'recognition-practice';priority:number;repairPoints?:string[]};
export type GenerationGoal=Omit<GenerationFocus,'priority'>&{sourceKey:string};

/** Source-card-level generation guidance, derived from accepted raw observations.
 * Never infer curriculum competence from ambiguous multi-source questions, and
 * never treat generated application questions as authentic exam transfer.
 */
export function generationFocus(snapshot:LegacyStudySnapshot,scope:readonly string[],mode:BankMode,now:number){
 const result=new Map<string,GenerationFocus>();
 const index=buildQuestionIndex(snapshot),projection=readObjectiveEvidence(snapshot,now,index);
 if(projection.status!=='ready')return result;
 const allowed=new Set(scope),groups=new Map<string,Record<Level,Skill>>();
 const repairBySource=new Map<string,{points:string[];strength:number}>();
 for(const repair of readRubricRepairs(snapshot,now,index,projection)){
  const q=index.questions.get(repair.questionId);
  if(!q||!Array.isArray(q.sourceRefs)||q.sourceRefs.length!==1)continue;
  const ref=q.sourceRefs[0];
  if(!isRecord(ref)||typeof ref.deckId!=='string'||typeof ref.cardId!=='string'||!allowed.has(ref.deckId))continue;
  const key=JSON.stringify([ref.deckId,ref.cardId]),r=repairBySource.get(key)??{points:[],strength:0};
  if(!r.points.includes(repair.criterion)&&r.points.length<3)r.points.push(repair.criterion);
  r.strength=Math.max(r.strength,repair.strength);repairBySource.set(key,r);
 }
 for(const event of projection.observations){
  if(event.level>2)continue;
  const question=index.questions.get(event.questionId);
  if(!question||!Array.isArray(question.sourceRefs)||question.sourceRefs.length!==1)continue;
  const ref=question.sourceRefs[0];
  if(!isRecord(ref)||typeof ref.deckId!=='string'||typeof ref.cardId!=='string'||!allowed.has(ref.deckId))continue;
  // Cued recall and diagram recognition are not independent free recall.
  if(event.level===1&&event.format!=='recall')continue;
  const key=JSON.stringify([ref.deckId,ref.cardId]),group=groups.get(key)??{0:skill(),1:skill(),2:skill()};
  groups.set(key,group);
  const state=group[event.level as Level];
  if(state.sessions.has(event.reviewSessionId)||state.lastAt!==null&&event.at-state.lastAt<DAY)continue;
  const weight=event.weight*.75;
  if(weight<=0)continue;
  state.sessions.add(event.reviewSessionId);state.lastAt=event.at;
  state.mastery=masteryUpdate(state.mastery,event.score,weight,event.format);
  state.weight+=weight;state.count++;
 }
 for(const [key,g] of groups){
  let selected:Skill,format:GenerationFocus['format'],dimension:GenerationFocus['dimension'],reason:GenerationFocus['reason'],parameters:{guess:number;slip:number},targetSuccess:number;
  if(mode==='mcq'){
   if(!ready(g[0]))continue;
   selected=g[0];format='recognition';dimension='recall';reason='recognition-practice';parameters={guess:.25,slip:.08};targetSuccess=.85;
  }else if(ready(g[1])&&g[1].mastery>=.70){
   selected=g[2];format='application';dimension='application';reason=ready(selected)?'application-practice':'transfer-probe';parameters={guess:.02,slip:.15};targetSuccess=.70;
  }else if(ready(g[1])){
   selected=g[1];format='free-recall';dimension='recall';reason='repair';parameters={guess:.03,slip:.10};targetSuccess=.80;
  }else if(ready(g[2])){
   selected=g[2];format='application';dimension='application';reason='application-practice';parameters={guess:.02,slip:.15};targetSuccess=.70;
  }else continue;
  const mastery=ready(selected)?selected.mastery:.5;
  const difficulty=Math.round(100*Math.max(-2,Math.min(2,idealDifficulty(mastery,targetSuccess,parameters))))/100;
  const repair=mode==='mcq'?undefined:repairBySource.get(key);
  const priority=Math.min(1,Math.max(0,.9-mastery)*.65+uncertainty(selected.weight)*.35+(repair?.strength??0)*.25);
  result.set(key,{dimension,format,targetSuccess,difficulty,reason,priority,...(repair?.points.length?{repairPoints:repair.points}:{})});
 }
 return result;
}
