import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {parseNumericValue} from './numeric-recall.ts';
type Fraction={n:bigint;d:bigint};
type Polynomial=Fraction[];
export type AlgebraCriterion={version:1;variable:string;expression:string;mode?:'solutions'|'real-solutions'|'expanded'|'factorised'|'equation'};
const MAX_DEGREE=12,MAX_BITS=512;
const zero={n:0n,d:1n},one={n:1n,d:1n};
const abs=(n:bigint)=>n<0n?-n:n;
function gcd(a:bigint,b:bigint){a=abs(a);b=abs(b);while(b){const t=a%b;a=b;b=t;}return a||1n;}
function rational(n:bigint,d:bigint):Fraction{
 if(!d)throw Error('Division by zero');
 const g=gcd(n,d),sign=d<0n?-1n:1n;
 n=n/g*sign;d=abs(d/g);
 if(abs(n).toString(2).length>MAX_BITS||d.toString(2).length>MAX_BITS)throw Error('Coefficient limit');
 return {n,d};
}
const add=(a:Fraction,b:Fraction)=>rational(a.n*b.d+b.n*a.d,a.d*b.d);
const mul=(a:Fraction,b:Fraction)=>rational(a.n*b.n,a.d*b.d);
function trim(p:Polynomial){while(p.length>1&&!p.at(-1)!.n)p.pop();return p;}
function sum(a:Polynomial,b:Polynomial,sign=1n){return trim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>add(a[i]??zero,mul(b[i]??zero,{n:sign,d:1n}))));}
function product(a:Polynomial,b:Polynomial){
 if(a.length+b.length-2>MAX_DEGREE)throw Error('Degree limit');
 const p=Array.from({length:a.length+b.length-1},()=>zero);
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)p[i+j]=add(p[i+j]!,mul(a[i]!,b[j]!));
 return trim(p);
}
function power(a:Polynomial,n:number){
 if(!Number.isInteger(n)||n<0||n>12||n===0&&(a.length!==1||!a[0]!.n))throw Error('Unsupported exponent');
 let p=[one];for(let i=0;i<n;i++)p=product(p,a);return p;
}
/** Restricted polynomial grammar, never eval or point sampling.
 * Division only by syntactically constant nonzero expressions; reject
 * variable-bearing divisors even if they simplify to a constant. */
export function polynomialKey(expression:string,variable:string):string|null{
 if(typeof expression!=='string'||expression.length>300||!expression.trim()||!/^[a-zA-Z]$/.test(variable)||/[\r\n]/.test(expression))return null;
 const s=expression.normalize('NFC').replace(/−/g,'-').replace(/×/g,'*').replace(/·/g,'*').replace(/²/g,'^2').replace(/³/g,'^3');
 const tokens:string[]=[];let pos=0;
 while(pos<s.length){
  const rest=s.slice(pos),space=/^\s+/.exec(rest);
  if(space){pos+=space[0].length;continue;}
  const token=/^(?:\d+(?:\.\d*)?|\.\d+|[A-Za-z]|[()+\-*/^])/.exec(rest)?.[0];
  if(!token||tokens.length>=120)return null;
  tokens.push(token);pos+=token.length;
 }
 let at=0,depth=0;
 const peek=()=>tokens[at],take=()=>tokens[at++];
 type Node={p:Polynomial;variable:boolean};
 function atom():Node{
  const t=take();
  if(t==='('){
   if(++depth>16)throw Error('Nesting limit');
   const node=expr();if(take()!==')')throw Error('Missing close');depth--;return node;
  }
  if(t===variable)return {p:[zero,one],variable:true};
  if(t&&/^(?:\d|\.)/.test(t)){
   const r=parseNumericValue(t);if(r)return {p:[rational(r.n,r.d)],variable:false};
  }
  throw Error('Unsupported token');
 }
 function raised():Node{
  const a=atom();if(peek()!=='^')return a;
  take();const exponent=take();if(!exponent||!/^\d{1,2}$/.test(exponent))throw Error('Unsupported exponent');
  return {p:power(a.p,Number(exponent)),variable:a.variable};
 }
 function unary():Node{
  if(peek()==='+'||peek()==='-'){
   const t=take();if(++depth>16)throw Error('Nesting limit');const a=unary();depth--;
   return t==='-'?{p:a.p.map(c=>({n:-c.n,d:c.d})),variable:a.variable}:a;
  }
  return raised();
 }
 function term():Node{
  let a=unary();
  while(at<tokens.length){
   const t=peek();
   // Only conventional juxtaposition before variable or parentheses.
   // Reject ambiguous x/2x and chained implicit divisions.
   const implicit=t===variable||t==='(';
   if(t!=='*'&&t!=='/'&&!implicit)break;
   if(!implicit)take();
   const b=unary();
   if(t==='/'){
    if(b.variable||b.p.length!==1||!b.p[0]!.n||peek()===variable||peek()==='(')throw Error('Unsupported divisor');
    a={p:a.p.map(c=>rational(c.n*b.p[0]!.d,c.d*b.p[0]!.n)),variable:a.variable};
   }else a={p:product(a.p,b.p),variable:a.variable||b.variable};
  }
  return a;
 }
 function expr():Node{
  let a=term();
  while(peek()==='+'||peek()==='-'){const op=take(),b=term();a={p:sum(a.p,b.p,op==='-'?-1n:1n),variable:a.variable||b.variable};}
  return a;
 }
 try{const a=expr();if(at!==tokens.length)return null;return JSON.stringify(a.p.map(c=>[String(c.n),String(c.d)]));}catch{return null;}
}
/** A linear/quadratic polynomial set equal to zero, with all real roots
 * rational. Prove completeness using degree and the exact discriminant.
 * Irrational, non-real, constant and higher-degree cases are unsupported. */
function sqrtExact(n:bigint):bigint|null{
 if(n<0n)return null;
 if(n<2n)return n;
 let a=1n<<BigInt(Math.ceil(n.toString(2).length/2));
 while(true){const b=(a+n/a)/2n;if(b>=a)return a*a===n?a:null;a=b;}
}
const div=(a:Fraction,b:Fraction)=>rational(a.n*b.d,a.d*b.n);
const neg=(a:Fraction)=>({n:-a.n,d:a.d});
const fractionKey=(a:Fraction)=>a.n+'/'+a.d;
export function rationalSolutionSet(expression:string,variable:string):string[]|null{
 const key=polynomialKey(expression,variable);if(!key)return null;
 try{
  const p=(JSON.parse(key) as [string,string][]).map(([n,d])=>rational(BigInt(n),BigInt(d)));
  if(p.length===2)return [fractionKey(div(neg(p[0]!),p[1]!))];
  if(p.length!==3)return null;
  const [c,b,a]=p as [Fraction,Fraction,Fraction];
  const discriminant=add(mul(b,b),neg(mul({n:4n,d:1n},mul(a,c))));
  const sn=sqrtExact(discriminant.n),sd=sqrtExact(discriminant.d);
  if(sn===null||sd===null)return null;
  const root=rational(sn,sd),denominator=mul({n:2n,d:1n},a);
  return [...new Set([fractionKey(div(add(neg(b),root),denominator)),fractionKey(div(add(neg(b),neg(root)),denominator))])].sort();
 }catch{return null;}
}
/** A real quadratic root is a + b sqrt(r), r nonnegative rational.
 * The sign and exact square of the radical part canonically identify
 * equivalent surds without factoring large integers or using floating point. */
function realRootKey(a:Fraction,b:Fraction,r:Fraction):string{
 if(!b.n||!r.n)return 'r:'+fractionKey(a);
 const sn=sqrtExact(r.n),sd=sqrtExact(r.d);
 if(sn!==null&&sd!==null)return 'r:'+fractionKey(add(a,mul(b,rational(sn,sd))));
 const squared=mul(mul(b,b),r);
 return 's:'+fractionKey(a)+':'+(b.n<0n?'-':'+')+fractionKey(squared);
}
const coefficients=(key:string)=>(JSON.parse(key) as [string,string][]).map(([n,d])=>rational(BigInt(n),BigInt(d)));
const fractionText=(a:Fraction)=>a.d===1n?String(a.n):fractionKey(a);
export function realSolutionSet(expression:string,variable:string):{keys:string[];labels:string[]}|null{
 const key=polynomialKey(expression,variable);if(!key)return null;
 try{
  const p=coefficients(key);
  if(p.length===2){const root=div(neg(p[0]!),p[1]!);return {keys:['r:'+fractionKey(root)],labels:[fractionText(root)]};}
  if(p.length!==3)return null;
  const [c,b,a]=p as [Fraction,Fraction,Fraction];
  const d=add(mul(b,b),neg(mul({n:4n,d:1n},mul(a,c))));
  if(d.n<0n)return {keys:[],labels:[]};
  const denom=mul({n:2n,d:1n},a),center=div(neg(b),denom),scale=div(one,denom);
  const sn=sqrtExact(d.n),sd=sqrtExact(d.d);
  const roots=new Map<string,string>();
  for(const k of [scale,neg(scale)]){
   const key=realRootKey(center,k,d);
   const label=sn!==null&&sd!==null?fractionText(add(center,mul(k,rational(sn,sd)))):fractionText(center)+(k.n<0n?' - ':' + ')+fractionText({n:abs(k.n),d:k.d})+'*sqrt('+fractionText(d)+')';
   roots.set(key,label);
  }
  return {keys:[...roots.keys()].sort(),labels:[...roots.values()]};
 }catch{return null;}
}
/** Accept exact rational arithmetic and a single nonnegative rational
 * radicand per root. Evaluate a polynomial in that radical exactly, then
 * reduce even powers. No variable denominators, nested radicals, arbitrary
 * functions or numerical approximation. Unsupported syntax receives no mark. */
function realResponseKey(raw:string,variable:string):string|null{
 let s=raw.trim().replace(new RegExp('^'+variable+'\\s*=\\s*'),'').replace(/√\s*\(([^()]*)\)/g,'sqrt($1)').replace(/√\s*(\d+(?:\.\d+)?)/g,'sqrt($1)');
 if(!s||/[zZ]/.test(s))return null;
 let radicand:Fraction|undefined,invalid=false;
 s=s.replace(/sqrt\(([^()]*)\)/g,(_,value:string)=>{
  const r=parseNumericValue(value.trim());
  if(!r||r.n<0n){invalid=true;return '';}
  const next=rational(r.n,r.d);
  if(radicand&&fractionKey(radicand)!==fractionKey(next)){invalid=true;return '';}
  radicand=next;return '(z)';
 });
 if(invalid)return null;
 const key=polynomialKey(s,'z');if(!key)return null;
 const p=coefficients(key),r=radicand??zero;
 let a=zero,b=zero,factor=one;
 for(let i=0;i<p.length;i++){
  if(i>1&&i%2===0)factor=mul(factor,r);
  if(i%2===0)a=add(a,mul(p[i]!,factor));else b=add(b,mul(p[i]!,factor));
 }
 return realRootKey(a,b,r);
}
function realResponseSolutions(response:string,variable:string):string[]|null{
 if(typeof response!=='string'||response.length>300||/[\r\n]/.test(response))return null;
 const value=response.trim();
 if(/^no real (?:solutions|roots)$/i.test(value)||value==='∅')return [];
 let parts=value.split(/[,;]/);
 if(parts.length===1&&value.includes('±')){
  if(value.split('±').length!==2)return null;
  parts=[value.replace('±','+'),value.replace('±','-')];
 }
 if(parts.length<1||parts.length>8)return null;
 try{
  const keys=parts.map(part=>realResponseKey(part,variable));
  return keys.every((key):key is string=>key!==null)?[...new Set(keys)].sort():null;
 }catch{return null;}
}
export const isAlgebraSolutionMode=(mode:unknown)=>mode==='solutions'||mode==='real-solutions';
function responseSolutions(response:string,variable:string):string[]|null{
 if(typeof response!=='string'||response.length>300||/[\r\n]/.test(response))return null;
 const parts=response.split(/[,;]/);
 if(parts.length<1||parts.length>8)return null;
 const keys:string[]=[];
 for(let part of parts){
  part=part.trim();
  if(part.startsWith(variable+'='))part=part.slice(2).trim();
  else if(part.startsWith(variable+' ='))part=part.slice(3).trim();
  const value=parseNumericValue(part);
  if(!value)return null;
  try{keys.push(fractionKey(rational(value.n,value.d)));}catch{return null;}
 }
 return [...new Set(keys)].sort();
}
export function polynomialForm(expression:string,variable:string,mode:'expanded'|'factorised'):boolean{
 const key=polynomialKey(expression,variable);if(!key)return false;
 const s=expression.normalize('NFC').replace(/−/g,'-').replace(/[×·]/g,'*').replace(/²/g,'^2').replace(/³/g,'^3').replace(/\s+/g,'');
 const degree=(JSON.parse(key) as [string,string][]).length-1;
 const number='(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
 const coefficient=number+'(?:/'+number+')?';
 if(mode==='expanded'){
  const mono=new RegExp('^(?:('+coefficient+')(?:\\*?('+variable+')(?:\\^(\\d{1,2}))?)?|('+variable+')(?:\\^(\\d{1,2}))?)$');
  const divided=new RegExp('^(?:'+number+'\\*?)?'+variable+'(?:\\^\\d{1,2})?/'+number+'$');
  const groupedCoefficient=new RegExp('^\\([+-]?'+coefficient+'\\)\\*?'+variable+'(?:\\^\\d{1,2})?$');
  const seen=new Set<number>(),terms:string[]=[];let start=0,depth=0;
  for(let i=0;i<s.length;i++){const ch=s[i];if(ch==='(')depth++;else if(ch===')')depth--;else if(i>start&&!depth&&(ch==='+'||ch==='-')){terms.push(s.slice(start,i));start=i;}}
  terms.push(s.slice(start));
  for(const term of terms){
   const body=term.replace(/^[+-]/,''),m=mono.exec(body);
   if(!m&&!divided.test(body)&&!groupedCoefficient.test(body))return false;
   const parsed=polynomialKey(term,variable);if(!parsed)return false;
   const coeffs=JSON.parse(parsed) as [string,string][];
   const exponent=coeffs.length-1,nonzero=coeffs.filter(([n])=>n!=='0').length;
   if(seen.has(exponent)||nonzero>1||nonzero===0&&(terms.length>1||body.includes(variable)))return false;
   if(body.includes(variable)&&exponent===0)return false;
   seen.add(exponent);
  }
  return true;
 }
 if(degree<2)return false;
 let rest=s;const prefix=new RegExp('^[+-]?(?:'+coefficient+')?(?:\\*)?').exec(rest)?.[0]??'';
 if(prefix.endsWith('*')&&!/[0-9]/.test(prefix))return false;
 rest=rest.slice(prefix.length);
 let count=0;
 while(rest){
  let exponent=1;
  if(rest.startsWith('(')){
   const end=rest.indexOf(')');if(end<0)return false;
   const factor=rest.slice(1,end);rest=rest.slice(end+1);
   if(!polynomialForm(factor,variable,'expanded')||JSON.parse(polynomialKey(factor,variable)!).length!==2)return false;
  }else if(rest.startsWith(variable)){rest=rest.slice(1);}
  else return false;
  const powerMatch=/^\^(\d{1,2})/.exec(rest);
  if(powerMatch){exponent=Number(powerMatch[1]);rest=rest.slice(powerMatch[0].length);}
  if(exponent<1||exponent>12)return false;
  count+=exponent;
  if(rest.startsWith('*')){rest=rest.slice(1);if(!rest)return false;}
 }
 return count===degree;
}
/** A polynomial equation checkpoint accepts exactly those equations
 * whose residual polynomial differs by a nonzero constant multiplier.
 * This preserves domain and multiplicity, but deliberately does not
 * identify every equation having the same real solution set. */
export function polynomialEquationKey(expression:string,variable:string):string|null{
 if(typeof expression!=='string'||expression.length>300||/[\r\n]/.test(expression))return null;
 const sides=expression.split('=');if(sides.length!==2)return null;
 const left=polynomialKey(sides[0]!,variable),right=polynomialKey(sides[1]!,variable);
 if(left===null||right===null)return null;
 try{
  const residual=sum(coefficients(left),coefficients(right),-1n);
  if(residual.length<2)return null;
  const leading=residual.at(-1)!;
  return JSON.stringify(residual.map(x=>fractionKey(div(x,leading))));
 }catch{return null;}
}
export function algebraCriterionLabel(c:AlgebraCriterion){
 if(c.mode==='real-solutions'){const roots=realSolutionSet(c.expression,c.variable);return roots?roots.labels.length?roots.labels.join(', '):'No real solutions':'Unavailable';}
 if(c.mode!=='solutions')return c.expression;
 const roots=rationalSolutionSet(c.expression,c.variable);
 return roots?roots.map(root=>{const [n,d]=root.split('/');return d==='1'?n:root;}).join(', '):'Unavailable';
}
export function validateAlgebraCriterion(raw:unknown):AlgebraCriterion|null{
 if(!isRecord(raw)||raw.version!==1||typeof raw.variable!=='string'||typeof raw.expression!=='string'||(raw.mode==='equation'?polynomialEquationKey(raw.expression,raw.variable):polynomialKey(raw.expression,raw.variable))===null||raw.mode!==undefined&&raw.mode!=='solutions'&&raw.mode!=='real-solutions'&&raw.mode!=='expanded'&&raw.mode!=='factorised'&&raw.mode!=='equation'||raw.mode==='solutions'&&!rationalSolutionSet(raw.expression,raw.variable)||raw.mode==='real-solutions'&&!realSolutionSet(raw.expression,raw.variable)||(raw.mode==='expanded'||raw.mode==='factorised')&&!polynomialForm(raw.expression,raw.variable,raw.mode))return null;
 return {version:1,variable:raw.variable,expression:raw.expression.trim(),...(raw.mode==='solutions'||raw.mode==='real-solutions'||raw.mode==='expanded'||raw.mode==='factorised'||raw.mode==='equation'?{mode:raw.mode}:{})};
}
export function readAlgebraCriterion(data:unknown){return isRecord(data)&&Object.keys(data).length===1?validateAlgebraCriterion(data.algebraRecallV1):null;}
export type AlgebraResult='correct'|'non-equivalent'|'missing-solutions'|'extra-solutions'|'mixed-solutions'|'wrong-form'|'unsupported';
export function algebraResponseResult(criterion:AlgebraCriterion,response:string):AlgebraResult{
 const c=validateAlgebraCriterion(criterion);if(!c)return 'unsupported';
 if(isAlgebraSolutionMode(c.mode)){
  const actual=c.mode==='real-solutions'?realResponseSolutions(response,c.variable):responseSolutions(response,c.variable),expected=c.mode==='real-solutions'?realSolutionSet(c.expression,c.variable)?.keys:rationalSolutionSet(c.expression,c.variable);
  if(!actual||!expected)return 'unsupported';
  const missing=expected.some(r=>!actual.includes(r)),extra=actual.some(r=>!expected.includes(r));
  return missing&&extra?'mixed-solutions':missing?'missing-solutions':extra?'extra-solutions':'correct';
 }
 if(c.mode==='equation'){
  const actual=polynomialEquationKey(response,c.variable);
  return actual===null?'unsupported':actual===polynomialEquationKey(c.expression,c.variable)?'correct':'non-equivalent';
 }
 const actual=polynomialKey(response,c.variable);
 if(actual===null)return 'unsupported';
 if(actual!==polynomialKey(c.expression,c.variable))return 'non-equivalent';
 if((c.mode==='expanded'||c.mode==='factorised')&&!polynomialForm(response,c.variable,c.mode))return 'wrong-form';
 return 'correct';
}
export function algebraResponseScore(criterion:AlgebraCriterion,response:string):number|null{
 const result=algebraResponseResult(criterion,response);return result==='unsupported'?null:Number(result==='correct');
}
export function algebraQuestionCriterion(q:Record<string,unknown>,snapshot:LegacyStudySnapshot):AlgebraCriterion|null{
 if(q.type!=='short'||q.dimension!=='application'||q.stagedCardRecall!==true||!isRecord(q.taskData)||!Array.isArray(q.sourceRefs)||q.sourceRefs.length!==1||!Array.isArray(snapshot.flashcardDecks))return null;
 const expected=validateAlgebraCriterion(q.taskData.algebraCriterion),ref=q.sourceRefs[0];
 if(!expected||!isRecord(ref)||typeof ref.deckId!=='string'||typeof ref.cardId!=='string')return null;
 const decks=snapshot.flashcardDecks.filter(d=>isRecord(d)&&d.id===ref.deckId),deck=decks[0];
 if(decks.length!==1||!isRecord(deck)||deck._flashcardCardsMissing||!Array.isArray(deck.cards)||isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,ref.deckId))return null;
 const cards=deck.cards.filter(c=>isRecord(c)&&c.id===ref.cardId),card=cards[0];
 if(cards.length!==1||!isRecord(card)||card.type!=null&&card.type!=='term'||card.backHtml!=null||card.front!==q.question||card.back!==q.answer)return null;
 const actual=readAlgebraCriterion(card.data);
 return actual&&JSON.stringify(actual)===JSON.stringify(expected)?actual:null;
}
