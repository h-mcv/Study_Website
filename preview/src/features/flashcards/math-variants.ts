import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {polynomialKey,rationalSolutionSet,validateAlgebraCriterion,type AlgebraCriterion} from './algebra-recall.ts';
import {validateWorkingCriterion,assessWorking,type WorkingCriterion} from './working-recall.ts';
import {questionSourceVersion,cardContentVersion} from '../learning/question-source-version.ts';

export const mathTemplates={
 'linear-equation':'Linear equations with rational solutions',
 'expand-binomial':'Expand two linear brackets',
 'constant-acceleration':'Constant acceleration from rest (velocity and displacement)'
} as const;
export type MathTemplate=keyof typeof mathTemplates;
export const VARIANT_LIMIT=4;
export function isMathTemplate(v:unknown):v is MathTemplate{return typeof v==='string'&&Object.hasOwn(mathTemplates,v);}
export function readMathTemplate(data:unknown):MathTemplate|null{
 if(!isRecord(data)||Object.keys(data).length!==1||!isRecord(data.mathTemplateV1)||data.mathTemplateV1.version!==1||!isMathTemplate(data.mathTemplateV1.template))return null;
 return data.mathTemplateV1.template;
}
export type MathVariant={question:string;answer:string;algebraCriterion?:AlgebraCriterion;workingCriterion?:WorkingCriterion};
/** All parameters are bounded integers, from versioned deterministic
 * templates. No provider-generated numbers, evaluation or free-form keys.
 * The checker independently verifies the constructed result before admission. */
export function buildMathVariant(template:MathTemplate,variant:number):MathVariant|null{
 if(!isMathTemplate(template)||!Number.isInteger(variant)||variant<0||variant>=VARIANT_LIMIT)return null;
 if(template==='linear-equation'){
  const [a,b,r,d]=[[2,5,3,1],[3,7,-2,2],[4,-3,5,3],[5,4,-3,2]][variant]!;
  // The right side is derived from the chosen rational root r/d.
  const right=a!*r!+b!*d!;
  const expression=a!*d!+'x'+(b!*d!-right>=0?'+':'')+(b!*d!-right);
  // Coefficient is scaled by d so x=r/d exactly.
  const lhs=a!*d!;
  // Use the unscaled equation a*d*x+b*d=right.
  const criterion=validateAlgebraCriterion({version:1,variable:'x',expression,mode:'solutions'});
  const expected=polynomialKey(expression,'x');
  const root=rationalSolutionSet(expression,'x');
  // Independently check the canonical root against a direct substitution.
  if(!criterion||!expected||!root||root.length!==1)return null;
  const [n,den]=root[0]!.split('/').map(BigInt);
  if(n!*BigInt(lhs)+BigInt(b!*d!)*den! !== BigInt(right)*den!||n!*BigInt(d!)!==BigInt(r!)*den!)return null;
  const question='Solve '+lhs+'x'+(b!*d!>=0?' + '+b!*d!:' − '+Math.abs(b!*d!))+' = '+right+'. Give the exact solution.';
  const answer='Subtract '+b!*d!+' from both sides: '+lhs+'x = '+(right-b!*d!)+'. Divide by '+lhs+' to obtain x = '+(den===1n?n:root[0])+'.';
  return {question,answer,algebraCriterion:criterion};
 }
 if(template==='expand-binomial'){
  const [a,b,c,d]=[[2,3,1,1],[3,-2,2,5],[2,-5,3,-2],[4,1,2,-3]][variant]!;
  const factor=(n:number,k:number)=>'('+(n===1?'':n)+'x'+(k>=0?'+':'')+k+')';
  const factored=factor(a!,b!)+factor(c!,d!),mid=a!*d!+b!*c!,constant=b!*d!;
  const expression=(a!*c!)+'x^2'+(mid===0?'':(mid>0?'+':'')+mid+'x')+(constant===0?'':(constant>0?'+':'')+constant);
  const criterion=validateAlgebraCriterion({version:1,variable:'x',expression,mode:'expanded'});
  if(!criterion||polynomialKey(factored,'x')!==polynomialKey(expression,'x'))return null;
  return {question:'Expand and collect like terms: '+factored+'.',answer:'Multiply each term in the first bracket by each term in the second bracket, then collect like powers: '+expression+'.',algebraCriterion:criterion};
 }
 const [a,t]=[[2,3],[4,5],[6,4],[8,7]][variant]!;
 const v=a!*t!,s=a!*t!*t!/2;
 const criterion=validateWorkingCriterion({version:1,steps:[
  {label:'Final velocity',points:2,criterion:{kind:'number',value:{version:1,value:String(v),absoluteTolerance:'0',units:['m/s','m s^-1','m s⁻¹']}}},
  {label:'Displacement',points:3,criterion:{kind:'number',value:{version:1,value:String(s),absoluteTolerance:'0',units:['m']}}}
 ]});
 // Verify with independent average-velocity relationship and the actual scorer.
 if(!criterion||!Number.isInteger(s)||2*s!==v*t!||assessWorking(criterion,String(v)+' m/s\n'+s+' m')?.score!==1)return null;
 return {question:'An object starts from rest and accelerates uniformly at '+a+' m/s² for '+t+' s in a straight line. Calculate its final velocity and displacement.',answer:'v = u + at = '+v+' m/s. Average velocity = (u + v)/2; displacement = average velocity × time = '+s+' m.',workingCriterion:criterion};
}
export function mathVariantDescriptor(q:Record<string,unknown>){
 if(!isRecord(q.taskData)||Object.keys(q.taskData).length!==1||!isRecord(q.taskData.mathVariantV1))return null;
 const v=q.taskData.mathVariantV1;
 return v.version===1&&isMathTemplate(v.template)&&typeof v.variant==='number'&&Number.isInteger(v.variant)&&v.variant>=0&&v.variant<VARIANT_LIMIT?{version:1 as const,template:v.template,variant:v.variant}:null;
}
export function mathVariantForQuestion(q:Record<string,unknown>,snapshot:LegacyStudySnapshot):MathVariant|null{
 if(q.type!=='short'||q.dimension!=='application'||q.stagedCardRecall!==true||q.learningSourceRetired!==undefined||!Array.isArray(q.sourceRefs)||q.sourceRefs.length!==1||!Array.isArray(snapshot.flashcardDecks))return null;
 const descriptor=mathVariantDescriptor(q),ref=q.sourceRefs[0];
 if(!descriptor||!isRecord(ref)||typeof ref.deckId!=='string'||typeof ref.cardId!=='string')return null;
 const decks=snapshot.flashcardDecks.filter(d=>isRecord(d)&&d.id===ref.deckId),deck=decks[0];
 if(decks.length!==1||!isRecord(deck)||deck._flashcardCardsMissing||!Array.isArray(deck.cards)||isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,ref.deckId))return null;
 const cards=deck.cards.filter(c=>isRecord(c)&&c.id===ref.cardId),card=cards[0];
 if(cards.length!==1||!isRecord(card)||card.type!=null&&card.type!=='term'||card.backHtml!=null||readMathTemplate(card.data)!==descriptor.template)return null;
 const version=questionSourceVersion(q,new Map([[JSON.stringify([ref.deckId,ref.cardId]),cardContentVersion(card)]]));
 if(!version||q.learningSourceVersion!==version)return null;
 const model=buildMathVariant(descriptor.template,descriptor.variant);
 return model&&q.question===model.question&&q.answer===model.answer?model:null;
}
