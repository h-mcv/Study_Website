import {workloadRatio,newContentFits} from './engine.ts';
import {validResponseMs} from './evidence-contract.ts';
import {type EvidenceProjection} from './evidence-projection.ts';

export type DeckWorkload={dueMinutes:number;next14Minutes:number;classifiedDue:number;evidenceNeed:number;subjectId:string|null};
export type WorkloadDeck={deckId:string;due:number;noSavedDate:number;planning?:DeckWorkload};
export const REVIEW_HORIZON_DAYS=14;
export function estimatedReviewMinutes(type:unknown,dimension:unknown){
 if(type==='mcq')return .5;
 if(type==='definition')return 1;
 if(type==='timeline'||type==='list'||type==='diagram_label'||type==='diagram_identify')return 2;
 if(type==='diagram_draw'||type==='diagram_complete')return 4;
 if(type==='diagram_describe'||dimension==='application'||dimension==='understanding')return 3;
 return 2;
}
/** Personalised duration estimates use accepted first-response observations only.
 * Require at least five samples across three distinct questions. Shrink the
 * median towards the default and cap the adjustment to avoid runaway budgets. */
export function personalReviewMinutes(projection:EvidenceProjection|null){
 const estimates=new Map<string,number>();
 if(projection?.status!=='ready')return estimates;
 const groups=new Map<string,{values:number[];ids:Set<string>}>();
 for(const event of projection.observations){
  if(!validResponseMs(event.responseMs))continue;
  const g=groups.get(event.format)??{values:[],ids:new Set<string>()};
  g.values.push(event.responseMs/60000);g.ids.add(event.questionId);groups.set(event.format,g);
 }
 const defaults:Record<string,number>={mcq:.5,recall:1.5,cued:2,application:3,explanation:3};
 for(const [format,g] of groups){
  if(g.values.length<5||g.ids.size<3||defaults[format]===undefined)continue;
  const sorted=g.values.slice().sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);
  const median=sorted.length%2?sorted[mid]!:(sorted[mid-1]!+sorted[mid]!)/2;
  const prior=defaults[format]!,weight=sorted.length/(sorted.length+10);
  estimates.set(format,Math.max(.5,Math.min(3,median/prior))*weight+(1-weight));
 }
 return estimates;
}
/** Only known scheduled first reviews within the next fourteen days. This
 * deliberately excludes unclassified dates and future reviews not yet scheduled.
 * Costs are format-based planning assumptions, not measured response times. */
export function workloadEstimate(decks:readonly WorkloadDeck[],dailyMinutes:number){
 if(!Number.isFinite(dailyMinutes)||dailyMinutes<=0||dailyMinutes>480)throw new RangeError('Choose a positive review budget of at most 480 minutes.');
 let due=0,upcoming=0,unknown=0,known=true;
 for(const deck of decks){
  unknown+=deck.noSavedDate;
  if(!deck.planning){known=false;due+=deck.due*2;continue;}
  due+=deck.planning.dueMinutes;upcoming+=deck.planning.next14Minutes;
 }
 const load=workloadRatio(due,dailyMinutes);
 const status=load<.75?'normal':load<=1.25?'balance':load<=2?'reduce-new':load<=4?'priority-review':'recovery';
 const horizonBudget=dailyMinutes*REVIEW_HORIZON_DAYS,scheduled=due+upcoming;
 // An intentionally conservative illustrative scenario: three two-minute
 // additional reviews per new question and a 15% budget reserve. This is not
 // a complete FSRS forecast or permission to admit new learning automatically.
 const extraCost=6;
 const scenarioNew=known&&unknown===0&&newContentFits(scheduled,extraCost,horizonBudget)?Math.floor(Math.max(0,.85*horizonBudget-scheduled)/extraCost):0;
 return {dueMinutes:Math.ceil(due),upcomingMinutes:Math.ceil(upcoming),scheduledMinutes:Math.ceil(scheduled),unknownDates:unknown,ratio:load,status,horizonBudget,scenarioNew:known&&unknown===0?scenarioNew:null,forecastComplete:false as const};
}
