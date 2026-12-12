import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
type Rational={n:bigint;d:bigint};
export type NumericCriterion={version:1;value:string;absoluteTolerance:string;units:string[]};
const abs=(n:bigint)=>n<0n?-n:n;
const decimal=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d{1,3})?$/;
const normal=(s:string)=>s.normalize('NFC').trim().replace(/\u2212/g,'-');
function parseDecimal(s:string):Rational|null{
 if(s.length>80||!decimal.test(s))return null;
 const [mantissa,exponent='0']=s.toLowerCase().split('e'),exp=Number(exponent);
 if(Math.abs(exp)>100||!mantissa)return null;
 const negative=mantissa.startsWith('-'),parts=mantissa.replace(/^[+-]/,'').split('.'),whole=parts[0]??'',fraction=parts[1]??'';
 if(whole.length+fraction.length>48)return null;
 const digits=BigInt(whole+fraction),scale=fraction.length-exp;
 return {n:(negative?-digits:digits)*(scale<0?10n**BigInt(-scale):1n),d:scale>0?10n**BigInt(scale):1n};
}
export function parseNumericValue(s:string):Rational|null{
 const value=normal(s);if(value.length>160)return null;
 const fraction=value.split('/');
 if(fraction.length===1)return parseDecimal(value);
 if(fraction.length!==2)return null;
 const a=parseDecimal(fraction[0]!.trim()),b=parseDecimal(fraction[1]!.trim());
 if(!a||!b||b.n===0n)return null;
 return {n:a.n*b.d*(b.n<0n?-1n:1n),d:a.d*abs(b.n)};
}
const unitKey=(s:string)=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
export function validateNumericCriterion(raw:unknown):NumericCriterion|null{
 if(!isRecord(raw)||raw.version!==1||typeof raw.value!=='string'||typeof raw.absoluteTolerance!=='string'||raw.value.length>160||raw.absoluteTolerance.length>160||!Array.isArray(raw.units)||raw.units.length>8||!raw.units.every(u=>typeof u==='string'&&u.trim()&&u.length<=60&&!/[\r\n]/.test(u)&&/^[\p{L}°%µΩ]/u.test(u.trim())))return null;
 const value=normal(raw.value),absoluteTolerance=normal(raw.absoluteTolerance),units=raw.units.map(unitKey);
 const v=parseNumericValue(value),t=parseNumericValue(absoluteTolerance);
 if(!v||!t||t.n<0n||new Set(units).size!==units.length)return null;
 return {version:1,value,absoluteTolerance,units};
}
export function readNumericCriterion(data:unknown){return isRecord(data)?validateNumericCriterion(data.numericRecallV1):null;}
/** Strict, bounded arithmetic only. No evaluation, approximate floats,
 * automatic unit conversion, significant-figure or method-mark claims. */
export type NumericResult='correct'|'wrong-value'|'wrong-unit'|'unsupported';
export function numericResponseResult(criterion:NumericCriterion,response:string):NumericResult{
 const c=validateNumericCriterion(criterion);
 if(!c||typeof response!=='string'||!response.trim()||response.length>300)return 'unsupported';
 if(/[\r\n]/.test(response))return 'unsupported';
 const s=unitKey(normal(response));
 // Units are explicit, case-sensitive aliases with the same scale.
 const candidates=c.units.length?c.units.map(unit=>({unit,value:s.endsWith(unit)?s.slice(0,-unit.length).trim():null})): [{unit:'',value:s}];
 let parsed:Rational|null=null;
 for(const candidate of candidates){if(candidate.value===null)continue;const v=parseNumericValue(candidate.value);if(v){parsed=v;break;}}
 if(!parsed){
  // A parseable quantity in a missing or incorrect unit is a wrong result.
  // An unsupported expression or multiple responses require self-check.
  if(parseNumericValue(s))return 'wrong-unit';
  const m=/^(.+?)\s+([\p{L}°%µΩ][\p{L}\p{N}\p{M}°%µΩ²³^·*/ -]{0,59})$/u.exec(s);
  return m&&parseNumericValue(m[1]!)?'wrong-unit':'unsupported';
 }
 const target=parseNumericValue(c.value)!,tol=parseNumericValue(c.absoluteTolerance)!;
 return abs(parsed.n*target.d-target.n*parsed.d)*tol.d<=tol.n*parsed.d*target.d?'correct':'wrong-value';
}
export function numericResponseScore(criterion:NumericCriterion,response:string):number|null{
 const result=numericResponseResult(criterion,response);return result==='unsupported'?null:Number(result==='correct');
}
export function numericQuestionCriterion(question:Record<string,unknown>,snapshot:LegacyStudySnapshot):NumericCriterion|null{
 if(question.type!=='short'||question.dimension!=='application'||question.stagedCardRecall!==true||!isRecord(question.taskData)||!Array.isArray(question.sourceRefs)||question.sourceRefs.length!==1||!Array.isArray(snapshot.flashcardDecks))return null;
 const expected=validateNumericCriterion(question.taskData.numericCriterion),ref=question.sourceRefs[0];
 if(!expected||!isRecord(ref)||typeof ref.deckId!=='string'||typeof ref.cardId!=='string')return null;
 const decks=snapshot.flashcardDecks.filter(d=>isRecord(d)&&d.id===ref.deckId),deck=decks[0];
 if(decks.length!==1||!isRecord(deck)||deck._flashcardCardsMissing||!Array.isArray(deck.cards)||isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,ref.deckId))return null;
 const cards=deck.cards.filter(c=>isRecord(c)&&c.id===ref.cardId),card=cards[0];
 if(cards.length!==1||!isRecord(card)||card.type!=null&&card.type!=='term'||card.backHtml!=null||card.front!==question.question||card.back!==question.answer)return null;
 if(!isRecord(card.data)||Object.hasOwn(card.data,'exactRecallV1'))return null;
 const actual=readNumericCriterion(card.data);
 return actual&&JSON.stringify(actual)===JSON.stringify(expected)?actual:null;
}
export function numericCriterionLabel(c:NumericCriterion){return c.value+(c.units.length?' '+c.units.join(' or '):'')+'; absolute tolerance ±'+c.absoluteTolerance;}
