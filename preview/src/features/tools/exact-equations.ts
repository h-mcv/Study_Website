export type Fraction=Readonly<{n:bigint;d:bigint}>;
const abs=(n:bigint)=>n<0n?-n:n;
function gcd(a:bigint,b:bigint){a=abs(a);b=abs(b);while(b){[a,b]=[b,a%b];}return a||1n;}
function fraction(n:bigint,d=1n):Fraction{
 if(d===0n)throw Error('A denominator cannot be zero.');
 if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return {n:n/g,d:d/g};
}
const add=(a:Fraction,b:Fraction)=>fraction(a.n*b.d+b.n*a.d,a.d*b.d);
const neg=(a:Fraction)=>fraction(-a.n,a.d);
const sub=(a:Fraction,b:Fraction)=>add(a,neg(b));
const mul=(a:Fraction,b:Fraction)=>fraction(a.n*b.n,a.d*b.d);
const div=(a:Fraction,b:Fraction)=>fraction(a.n*b.d,a.d*b.n);
export const fractionText=(a:Fraction)=>a.d===1n?String(a.n):String(a.n)+'/'+String(a.d);
export const fractionNumber=(a:Fraction)=>Number(a.n)/Number(a.d);
function decimal(raw:string){
 const s=raw.trim();const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(s);
 if(!m||s.length>24)throw Error('Use a decimal or a fraction, up to 24 characters per part.');
 const tail=m[3]??m[4]??'',whole=m[2]??'0';
 return fraction((m[1]==='-'?-1n:1n)*BigInt(whole+tail),10n**BigInt(tail.length));
}
export function parseFraction(raw:string):Fraction{
 const parts=raw.split('/');if(parts.length>2)throw Error('Use a single fraction bar.');
 return parts.length===1?decimal(parts[0]!):div(decimal(parts[0]!),decimal(parts[1]!));
}
export type EquationSolution={kind:'all'|'none'}|{kind:'roots';roots:{exact:string;real:number;imaginary:number}[];discriminant:Fraction|null};
function integerSqrt(n:bigint){
 if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));let y=(x+n/x)/2n;while(y<x){x=y;y=(x+n/x)/2n;}return x;
}
function radical(discriminant:Fraction){
 const n=abs(discriminant.n)*discriminant.d;
 let factor=1n,remainder=n;
 const full=integerSqrt(n);
 if(full*full===n){factor=full;remainder=1n;}
 else{
  // Simplify bounded common square factors; the remaining expression is exact even
  // if its radicand has other large square factors.
  for(let p=2n;p<=10000n&&p*p<=remainder;p++)while(remainder%(p*p)===0n){remainder/=p*p;factor*=p;}
  const root=integerSqrt(remainder);if(root*root===remainder){factor*=root;remainder=1n;}
 }
 return {coefficient:fraction(factor,discriminant.d),radicand:remainder};
}
function rootText(real:Fraction,coef:Fraction,radicand:bigint,imaginary:boolean){
 if(!imaginary&&radicand===1n)return fractionText(add(real,coef));
 const magnitude=fraction(abs(coef.n),coef.d),term=(magnitude.n===magnitude.d?'':fractionText(magnitude)+(radicand!==1n?'·':''))+(radicand!==1n?'√'+String(radicand):'')+(imaginary?'i':'');
 return real.n===0n?(coef.n<0n?'−':'')+term:fractionText(real)+(coef.n<0n?' − ':' + ')+term;
}
export function quadratic(a:Fraction,b:Fraction,c:Fraction):EquationSolution{
 if(a.n===0n){
  if(b.n===0n)return {kind:c.n===0n?'all':'none'};
  const r=div(neg(c),b);return {kind:'roots',roots:[{exact:fractionText(r),real:fractionNumber(r),imaginary:0}],discriminant:null};
 }
 const d=sub(mul(b,b),mul(fraction(4n),mul(a,c))),den=mul(fraction(2n),a),center=div(neg(b),den);
 if(d.n===0n)return {kind:'roots',discriminant:d,roots:[{exact:fractionText(center),real:fractionNumber(center),imaginary:0}]};
 const {coefficient,radicand}=radical(d),coef=div(coefficient,den),im=d.n<0n;
 return {kind:'roots',discriminant:d,roots:[coef,neg(coef)].map(k=>{
  const delta=fractionNumber(k)*Math.sqrt(Number(radicand));
  return {exact:rootText(center,k,radicand,im),real:im?fractionNumber(center):fractionNumber(center)+delta,imaginary:im?delta:0};
 })};
}
export function simultaneous(a1:Fraction,b1:Fraction,c1:Fraction,a2:Fraction,b2:Fraction,c2:Fraction){
 if(a1.n===0n&&b1.n===0n&&c1.n!==0n||a2.n===0n&&b2.n===0n&&c2.n!==0n)return {kind:'none'} as const;
 const determinant=sub(mul(a1,b2),mul(a2,b1));
 const x=sub(mul(c1,b2),mul(c2,b1)),y=sub(mul(a1,c2),mul(a2,c1));
 if(determinant.n===0n)return {kind:x.n===0n&&y.n===0n?'all':'none'} as const;
 return {kind:'point',x:div(x,determinant),y:div(y,determinant)} as const;
}
