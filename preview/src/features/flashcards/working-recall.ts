import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {validateNumericCriterion,numericResponseResult,numericCriterionLabel,type NumericCriterion} from './numeric-recall.ts';
import {validateAlgebraCriterion,algebraResponseResult,algebraCriterionLabel,type AlgebraCriterion} from './algebra-recall.ts';
type Step={label:string;points:number;criterion:{kind:'number';value:NumericCriterion}|{kind:'algebra';value:AlgebraCriterion}};
export type WorkingCriterion={version:1;steps:Step[]};
export type WorkingResult='correct'|'incorrect'|'omitted';
export function validateWorkingCriterion(raw:unknown):WorkingCriterion|null{
 if(!isRecord(raw)||raw.version!==1||!Array.isArray(raw.steps)||raw.steps.length<2||raw.steps.length>6)return null;
 const steps:Step[]=[],seen=new Set<string>();
 for(const step of raw.steps){
  if(!isRecord(step)||typeof step.label!=='string'||!step.label.trim()||step.label.length>100||/[\r\n|]/.test(step.label)||!Number.isInteger(step.points)||typeof step.points!=='number'||step.points<1||step.points>5||!isRecord(step.criterion))return null;
  const label=step.label.trim();if(seen.has(label.toLowerCase()))return null;seen.add(label.toLowerCase());
  if(step.criterion.kind==='number'){
   const value=validateNumericCriterion(step.criterion.value);if(!value)return null;steps.push({label,points:step.points,criterion:{kind:'number',value}});
  }else if(step.criterion.kind==='algebra'){
   const value=validateAlgebraCriterion(step.criterion.value);if(!value)return null;steps.push({label,points:step.points,criterion:{kind:'algebra',value}});
  }else return null;
 }
 return {version:1,steps};
}
export function readWorkingCriterion(data:unknown){return isRecord(data)&&Object.keys(data).length===1?validateWorkingCriterion(data.workingRecallV1):null;}
/** Deliberately bounded, human-editable rows. No generated keys. */
export function parseWorkingRows(text:string):WorkingCriterion|null{
 if(typeof text!=='string'||text.length>3000)return null;
 const steps:unknown[]=[];
 for(const line of text.split(/\r?\n/).filter(l=>l.trim())){
  const [label,points,kind,...args]=line.split('|').map(s=>s.trim());
  if(!points||!/^[1-5]$/.test(points))return null;
  if(kind==='number'&&args.length===3){
   steps.push({label,points:Number(points),criterion:{kind:'number',value:{version:1,value:args[0],absoluteTolerance:args[1],units:args[2]?args[2].split(';').map(s=>s.trim()):[]}}});
  }else if((kind==='expression'||kind==='expanded'||kind==='factorised'||kind==='solutions'||kind==='real-solutions'||kind==='equation')&&args.length===2){
   steps.push({label,points:Number(points),criterion:{kind:'algebra',value:{version:1,variable:args[0],expression:args[1],...(kind==='expression'?{}:{mode:kind})}}});
  }else return null;
 }
 return validateWorkingCriterion({version:1,steps});
}
export function workingRows(c:WorkingCriterion){
 return c.steps.map(s=>s.criterion.kind==='number'?[s.label,s.points,'number',s.criterion.value.value,s.criterion.value.absoluteTolerance,s.criterion.value.units.join(';')].join(' | '):[s.label,s.points,s.criterion.value.mode??'expression',s.criterion.value.variable,s.criterion.value.expression].join(' | ')).join('\n');
}
export function workingStepLabel(s:Step){return s.criterion.kind==='number'?numericCriterionLabel(s.criterion.value):algebraCriterionLabel(s.criterion.value);}
export function readWorkingResponses(text:string,count:number){
 if(typeof text!=='string'||text.length>3000||!Number.isInteger(count)||count<2||count>6)return null;
 const lines=text.split('\n');if(lines.length!==count||lines.some(s=>s.length>300))return null;
 return lines;
}
export function assessWorking(criterion:WorkingCriterion,response:string){
 const c=validateWorkingCriterion(criterion);if(!c)return null;
 const lines=readWorkingResponses(response,c.steps.length);
 if(!lines||!lines.some(s=>s.trim()))return null;
 const results:WorkingResult[]=[];let earned=0,total=0;
 for(const [i,step] of c.steps.entries()){
  total+=step.points;const answer=lines[i]!.trim();
  if(!answer||answer==='?'){results.push('omitted');continue;}
  const result=step.criterion.kind==='number'?numericResponseResult(step.criterion.value,answer):algebraResponseResult(step.criterion.value,answer);
  if(result==='unsupported')return null;
  results.push(result==='correct'?'correct':'incorrect');if(result==='correct')earned+=step.points;
 }
 const first=results.findIndex(r=>r!=='correct');
 return {earned,total,score:earned/total,results,first};
}
export function workingQuestionCriterion(q:Record<string,unknown>,snapshot:LegacyStudySnapshot):WorkingCriterion|null{
 if(q.type!=='short'||q.dimension!=='application'||q.stagedCardRecall!==true||!isRecord(q.taskData)||!Array.isArray(q.sourceRefs)||q.sourceRefs.length!==1||!Array.isArray(snapshot.flashcardDecks))return null;
 const expected=validateWorkingCriterion(q.taskData.workingCriterion),ref=q.sourceRefs[0];
 if(!expected||!isRecord(ref)||typeof ref.deckId!=='string'||typeof ref.cardId!=='string')return null;
 const decks=snapshot.flashcardDecks.filter(d=>isRecord(d)&&d.id===ref.deckId),deck=decks[0];
 if(decks.length!==1||!isRecord(deck)||deck._flashcardCardsMissing||!Array.isArray(deck.cards)||isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,ref.deckId))return null;
 const cards=deck.cards.filter(c=>isRecord(c)&&c.id===ref.cardId),card=cards[0];
 if(cards.length!==1||!isRecord(card)||card.type!=null&&card.type!=='term'||card.backHtml!=null||card.front!==q.question||card.back!==q.answer)return null;
 const actual=readWorkingCriterion(card.data);
 return actual&&JSON.stringify(actual)===JSON.stringify(expected)?actual:null;
}
