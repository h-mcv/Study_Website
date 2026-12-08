/** Typed numeric contracts for original public calculators. No DOM or persistence. */
export function numberInput(raw:string):number|null{
 const value=raw.trim();
 if(!value)return null;
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value))throw Error('Enter a valid number.');
 const n=Number(value);if(!Number.isFinite(n))throw Error('Enter a finite number.');return n;
}
export function displayNumber(value:number|null):string{
 if(value===null)return '—';
 if(!Number.isFinite(value))return 'Out of range';
 return String(Number(value.toPrecision(10)));
}
export const unitCategories={
 length:{label:'Length',units:{mm:.001,cm:.01,m:1,km:1000,in:.0254,ft:.3048,yd:.9144,mi:1609.344},pair:['m','ft']},
 mass:{label:'Mass',units:{mg:.000001,g:.001,kg:1,tonne:1000,oz:.0283495,lb:.453592,stone:6.35029},pair:['kg','lb']},
 volume:{label:'Volume',units:{mL:.001,L:1,'m³':1000,ukPint:.568261,ukGallon:4.54609,ukFlOz:.0284131},pair:['L','ukPint']},
 temperature:{label:'Temperature',units:{C:1,F:1,K:1},pair:['C','F']},
 time:{label:'Time',units:{s:1,min:60,hr:3600,day:86400,week:604800},pair:['min','hr']},
 speed:{label:'Speed',units:{'m/s':1,'km/h':1/3.6,mph:.44704,knot:1852/3600},pair:['km/h','mph']}
} as const;
export type UnitCategory=keyof typeof unitCategories;
export function convertUnit(value:number,category:UnitCategory,from:string,to:string){
 const units:Readonly<Record<string,number>>=unitCategories[category].units;
 if(!Number.isFinite(value)||!Object.hasOwn(units,from)||!Object.hasOwn(units,to))throw Error('Choose valid units and a finite number.');
 const c=from==='C'?value:from==='F'?(value-32)*5/9:value-273.15;
 const result=category==='temperature'?(to==='C'?c:to==='F'?c*9/5+32:c+273.15):value*units[from]!/units[to]!;
 if(!Number.isFinite(result))throw Error('Result is outside the supported range.');
 return result;
}
function syllables(word:string){
 let w=word.toLowerCase().replace(/[^a-z]/g,'');if(!w)return 0;if(w.length<=3)return 1;
 w=w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/,'').replace(/^y/,'');
 return w.match(/[aeiouy]{1,2}/g)?.length??1;
}
export function analyzeWriting(text:string){
 if(text.length>100000)throw Error('Use up to 100,000 characters.');
 const trimmed=text.trim();if(!trimmed)return null;
 const words=trimmed.split(/\s+/),wordCount=words.length,charCount=text.length;
 const sentenceCount=Math.max(trimmed.split(/[.!?]+(?:\s|$)/).filter(s=>s.trim()).length,1);
 const paragraphCount=Math.max(trimmed.split(/\n\s*\n/).filter(s=>s.trim()).length,1);
 const average=wordCount/sentenceCount,averageSyllables=words.reduce((sum,w)=>sum+syllables(w),0)/wordCount;
 const flesch=206.835-1.015*average-84.6*averageSyllables;
 return {wordCount,charCount,sentenceCount,paragraphCount,average,flesch,grade:.39*average+11.8*averageSyllables-15.59,reading:wordCount/200,speaking:wordCount/130};
}
export function significantFigures(raw:string,count:number){
 const n=numberInput(raw);if(n===null||!Number.isInteger(count)||count<1||count>15)throw Error('Enter a number and 1–15 significant figures.');
 const [mantissa,exponent]=n.toExponential(count-1).split('e') as [string,string];
 const exp=Number(exponent);const rounded=Number(mantissa+'e'+exponent);
 if(!Number.isFinite(rounded))throw Error('Rounded result is outside the supported range.');
 const places=Math.max(0,count-1-exp);
 return {mantissa,exponent:exp,decimal:places<=100&&Math.abs(rounded)<1e21?rounded.toFixed(places):mantissa+'e'+exponent};
}
export function parseStatistics(raw:string){
 if(raw.length>100000)throw Error('Use up to 100,000 characters.');
 const values=raw.split(/[\s,;]+/).filter(Boolean).map(numberInput);
 if(values.length>10000)throw Error('Use up to 10,000 observations.');
 return values.filter((x):x is number=>x!==null);
}
function median(values:readonly number[]):number|null{
 const n=values.length;return n===0?null:n%2?values[(n-1)/2]!:values[n/2-1]!/2+values[n/2]!/2;
}
export function summarizeStatistics(values:readonly number[]){
 if(!values.length)return null;
 if(values.length>10000||values.some(v=>!Number.isFinite(v)))throw Error('Invalid dataset.');
 const n=values.length,sorted=[...values].sort((a,b)=>a-b),min=sorted[0]!,max=sorted[n-1]!,sum=values.reduce((a,b)=>a+b,0);
 const mean=sum/n,variance=values.reduce((a,b)=>a+(b-mean)**2,0)/n,range=max-min;
 if(![mean,variance,range].every(Number.isFinite))throw Error('Dataset exceeds numeric range.');
 const frequencies=new Map<number,number>();values.forEach(v=>frequencies.set(v,(frequencies.get(v)??0)+1));
 const highest=Math.max(...frequencies.values()),mode=highest===1?[]:[...frequencies].filter(([,count])=>count===highest).map(([v])=>v).sort((a,b)=>a-b);
 const half=Math.floor(n/2),q1=median(sorted.slice(0,half)),q3=median(sorted.slice(n%2?half+1:half)),iqr=q1!==null&&q3!==null?q3-q1:null;
 const outliers=q1!==null&&q3!==null&&iqr!==null?[...new Set(sorted.filter(x=>x<q1-1.5*iqr||x>q3+1.5*iqr))]:[];
 return {n,sum,mean,min,max,range,median:median(sorted)!,mode,variance,stdDev:Math.sqrt(variance),q1,q3,iqr,outliers};
}
export type TriangleInput={opp:number|null;adj:number|null;hyp:number|null;angle:number|null};
export function solveTriangle(vals:TriangleInput){
 let {opp:o,adj:a,hyp:h,angle:t}=vals;
 if(Object.values(vals).filter(v=>v!==null).length!==2)throw Error('Enter exactly two known values.');
 if([o,a,h].some(v=>v!==null&&(!Number.isFinite(v)||v<=0))||t!==null&&(!Number.isFinite(t)||t<=0||t>=90))throw Error('Sides must be positive and the acute angle between 0° and 90°.');
 const rad=(d:number)=>d*Math.PI/180,deg=(r:number)=>r*180/Math.PI;
 if(o!==null&&a!==null){h=Math.hypot(o,a);t=deg(Math.atan2(o,a));}
 else if(o!==null&&h!==null){if(o>=h)throw Error('The hypotenuse must be longer than either side.');a=h*Math.sqrt((1-o/h)*(1+o/h));t=deg(Math.asin(o/h));}
 else if(a!==null&&h!==null){if(a>=h)throw Error('The hypotenuse must be longer than either side.');o=h*Math.sqrt((1-a/h)*(1+a/h));t=deg(Math.acos(a/h));}
 else if(t!==null&&o!==null){h=o/Math.sin(rad(t));a=o/Math.tan(rad(t));}
 else if(t!==null&&a!==null){h=a/Math.cos(rad(t));o=a*Math.tan(rad(t));}
 else if(t!==null&&h!==null){o=h*Math.sin(rad(t));a=h*Math.cos(rad(t));}
 if(o===null||a===null||h===null||t===null||![o,a,h,t].every(Number.isFinite))throw Error('No supported solution.');
 return {opp:o,adj:a,hyp:h,angle:t,otherAngle:90-t};
}
export type PHField='ph'|'poh'|'h'|'oh';
export function acidBase(field:PHField,value:number){
 if(!Number.isFinite(value)||((field==='ph'||field==='poh')?(value<0||value>14):value<=0))throw Error('Use pH/pOH 0–14 or a positive concentration.');
 const ph=field==='ph'?value:field==='poh'?14-value:field==='h'?-Math.log10(value):14+Math.log10(value),poh=14-ph,h=10**(-ph),oh=10**(-poh);
 if(![ph,poh,h,oh].every(Number.isFinite)||h===0||oh===0)throw Error('Concentration is outside the numeric range.');
 return {ph,poh,h,oh};
}
export function solveMolarity(c:number|null,v:number|null,n:number|null){
 if([c,v,n].filter(x=>x!==null).length!==2)throw Error('Enter exactly two known values.');
 if(c===null&&n!==null&&v!==null)c=n/v;else if(v===null&&n!==null&&c!==null)v=n/c;else if(n===null&&c!==null&&v!==null)n=c*v;
 if(c===null||v===null||n===null||![c,v,n].every(Number.isFinite)||c<0||n<0||v<=0)throw Error('Use a positive volume and non-negative moles and concentration. The missing value must be determined.');
 return {c,v,n};
}
export type MotionInput={u:number|null;v:number|null;a:number|null;t:number|null;s:number|null};
type Motion=Record<keyof MotionInput,number>;
export function solveMotion(vals:MotionInput):Motion[]{
 const keys=(['u','v','a','t','s'] as const);
 if(keys.filter(k=>vals[k]!==null).length!==3)throw Error('Enter exactly three known values.');
 if(Object.values(vals).some(v=>v!==null&&!Number.isFinite(v))||vals.t!==null&&vals.t<0)throw Error('Use finite values and non-negative time.');
 const {u,v,a,t,s}=vals;
 const out:Motion[]=[];
 const add=(extra:Partial<Motion>)=>{
  const r={...vals,...extra};
  if(keys.some(k=>r[k]===null||!Number.isFinite(r[k])))return;
  const m=r as Motion;
  if(m.t<0)return;
  const close=(x:number,y:number)=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=1e-8*Math.max(1,Math.abs(x),Math.abs(y));
  if(!close(m.v,m.u+m.a*m.t)||!close(m.s,(m.u+m.v)*m.t/2))return;
  if(!out.some(o=>keys.every(k=>close(o[k],m[k]))))out.push(m);
 };
 const ambiguous=()=>{throw Error('These values do not determine a unique motion. Choose a different known variable.');};
 if(u!==null&&v!==null&&s!==null){
  if(u+v===0){if(s===0)ambiguous();}else{const tt=2*s/(u+v);if(tt===0){if(u===v)ambiguous();}else add({t:tt,a:(v-u)/tt});}
 }else if(u!==null&&v!==null&&t!==null){if(t===0){if(u===v)ambiguous();}else add({a:(v-u)/t,s:(u+v)*t/2});}
 else if(u!==null&&v!==null&&a!==null){if(a===0){if(u===v)ambiguous();}else{const tt=(v-u)/a;add({t:tt,s:(u+v)*tt/2});}}
 else if(u!==null&&a!==null&&t!==null)add({v:u+a*t,s:u*t+a*t*t/2});
 else if(v!==null&&a!==null&&t!==null)add({u:v-a*t,s:v*t-a*t*t/2});
 else if(u!==null&&t!==null&&s!==null){if(t===0){if(s===0)ambiguous();}else{const aa=2*(s-u*t)/(t*t);add({a:aa,v:u+aa*t});}}
 else if(v!==null&&t!==null&&s!==null){if(t===0){if(s===0)ambiguous();}else{const uu=2*s/t-v;add({u:uu,a:(v-uu)/t});}}
 else if(a!==null&&t!==null&&s!==null){if(t===0){if(s===0)ambiguous();}else{const uu=(s-a*t*t/2)/t;add({u:uu,v:uu+a*t});}}
 else if(u!==null&&a!==null&&s!==null){
  if(a===0){if(u===0){if(s===0)ambiguous();}else add({v:u,t:s/u});}
  else {const d=u*u+2*a*s;if(d>=0&&Number.isFinite(d)){const r=Math.sqrt(d);for(const vv of [r,-r])add({v:vv,t:(vv-u)/a});}}
 }else if(v!==null&&a!==null&&s!==null){
  if(a===0){if(v===0){if(s===0)ambiguous();}else add({u:v,t:s/v});}
  else {const d=v*v-2*a*s;if(d>=0&&Number.isFinite(d)){const r=Math.sqrt(d);for(const uu of [r,-r])add({u:uu,t:(v-uu)/a});}}
 }
 if(!out.length)throw Error('No physically valid finite solution for these values.');
 return out.sort((a,b)=>a.t-b.t);
}
