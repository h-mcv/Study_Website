/** Typed migration of the legacy calculator grammar, with bounded input and
 * explicitly allowlisted symbols. Never executes an expression as JavaScript. */
type Token={kind:'number';value:number}|{kind:'id'|'op';value:string};
export type AngleMode='DEG'|'RAD';
const arities:Record<string,[number,number]>={sin:[1,1],cos:[1,1],tan:[1,1],asin:[1,1],acos:[1,1],atan:[1,1],sinh:[1,1],cosh:[1,1],tanh:[1,1],sqrt:[1,1],cbrt:[1,1],abs:[1,1],ln:[1,1],log:[1,2],log10:[1,1],exp:[1,1],floor:[1,1],ceil:[1,1],round:[1,1],ncr:[2,2],npr:[2,2],min:[1,64],max:[1,64],mod:[2,2],root:[2,2],pow:[2,2]};
function tokenize(raw:string){
 if(raw.length>500)throw Error('Use an expression of at most 500 characters.');
 const source=raw.trim().replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/[−–]/g,'-').replace(/π/g,'pi').replace(/√/g,'sqrt').replace(/²/g,'^2').replace(/³/g,'^3');
 const re=/\s*(?:(\d+(?:\.\d*)?|\.\d+)([eE][+-]?\d+)?|([A-Za-z]+)|(\*\*|<=|>=|!=|[()+\-*/^!,%<>|]))/gy;
 const tokens:Token[]=[];let pos=0;
 while(pos<source.length){re.lastIndex=pos;const m=re.exec(source);if(!m)throw Error('Unexpected character at position '+(pos+1)+'.');pos=re.lastIndex;
  if(m[1]){const n=Number(m[1]+(m[2]??''));if(!Number.isFinite(n))throw Error('Number outside calculator range.');tokens.push({kind:'number',value:n});}
  else if(m[3])tokens.push({kind:'id',value:m[3].toLowerCase()});
  else tokens.push({kind:'op',value:m[4]!});
 }
 const out:Token[]=[];
 for(const t of tokens){const p=out.at(-1),end=p&&(p.kind==='number'||p.kind==='id'&&p.value!=='mod'||p.value===')'||p.value==='!'||p.value==='%'),start=t.kind==='number'||t.kind==='id'||t.value==='(';
  if(p&&end&&start&&!(t.kind==='id'&&t.value==='mod')&&!(p.kind==='id'&&Object.hasOwn(arities,p.value)&&t.value==='('))out.push({kind:'op',value:'*'});
  out.push(t);
 }
 return out;
}
function factorial(n:number){if(!Number.isInteger(n)||n<0||n>170)throw Error('Factorial requires a whole number from 0 to 170.');let result=1;for(let i=2;i<=n;i++)result*=i;return result;}
function combination(n:number,r:number){if(!Number.isInteger(n)||!Number.isInteger(r)||n<0||r<0||r>n||n>1000)throw Error('Use whole numbers with 0 ≤ r ≤ n ≤ 1000.');r=Math.min(r,n-r);let v=1;for(let i=1;i<=r;i++)v=v*(n-r+i)/i;return v;}
function permutation(n:number,r:number){if(!Number.isInteger(n)||!Number.isInteger(r)||n<0||r<0||r>n||n>1000)throw Error('Use whole numbers with 0 ≤ r ≤ n ≤ 1000.');let v=1;for(let i=0;i<r;i++)v*=n-i;return v;}
const precedence:Record<string,number>={'+':10,'-':10,'*':20,'/':20,mod:20,'^':30,'**':30,'<':5,'>':5,'<=':5,'>=':5,'!=':5};
export function evaluateScientific(source:string,mode:AngleMode,ans=0):number{
 if(!['DEG','RAD'].includes(mode)||!Number.isFinite(ans))throw Error('Invalid calculator state.');
 const tokens=tokenize(source);let at=0;
 // As on the real calculator, brackets still open at the end are closed for you.
 for(let open=tokens.filter(t=>t.value==='(').length-tokens.filter(t=>t.value===')').length;open>0;open--)tokens.push({kind:'op',value:')'});
 const peek=()=>tokens[at],take=()=>tokens[at++];
 const angle=(x:number)=>mode==='DEG'?x*Math.PI/180:x;
 const inverse=(x:number)=>mode==='DEG'?x*180/Math.PI:x;
 // sin 180° is 0, not the 1.2e-16 left over from an inexact π.
 const snap=(value:number,x:number)=>Math.abs(value)<1e-12&&Math.abs(x)>1e-6?0:value;
 const constants:Record<string,number>={pi:Math.PI,e:Math.E,ans,phi:(1+Math.sqrt(5))/2};
 const functions:Record<string,(...args:number[])=>number>={sin:x=>snap(Math.sin(angle(x)),x),cos:x=>snap(Math.cos(angle(x)),x),tan:x=>{if(!snap(Math.cos(angle(x)),x))throw Error('tan is undefined at this angle.');return snap(Math.tan(angle(x)),x);},asin:x=>inverse(Math.asin(x)),acos:x=>inverse(Math.acos(x)),atan:x=>inverse(Math.atan(x)),sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,sqrt:Math.sqrt,cbrt:Math.cbrt,abs:Math.abs,ln:Math.log,log:(x,b=10)=>Math.log(x)/Math.log(b),log10:Math.log10,exp:Math.exp,floor:Math.floor,ceil:Math.ceil,round:Math.round,ncr:combination,npr:permutation,min:Math.min,max:Math.max,mod:(a,b)=>a%b,root:(n,x)=>{if(n===0||x<0&&(!Number.isInteger(n)||Math.abs(n)%2===0))throw Error('No real root.');return Math.sign(x)*Math.abs(x)**(1/n);},pow:Math.pow};
 function primary():number{
  const t=take();if(!t)throw Error('Incomplete expression.');
  if(t.kind==='number')return t.value;
  if(t.value==='+'||t.value==='-')return (t.value==='-'?-1:1)*expression(25);
  if(t.value==='('||t.value==='|'){const v=expression(0);if(take()?.value!==(t.value==='('?')':'|'))throw Error('Missing closing bracket or modulus bar.');return t.value==='|'?Math.abs(v):v;}
  if(t.kind==='id'){
   if(peek()?.value==='('){
    take();const args:number[]=[];
    if(peek()?.value!==')'){while(true){args.push(expression(0));if(peek()?.value!==',')break;take();if(args.length>=64)throw Error('Too many arguments.');}}
    if(take()?.value!==')')throw Error('Missing closing bracket.');
    if(!Object.hasOwn(functions,t.value)||!Object.hasOwn(arities,t.value))throw Error('Unknown function '+t.value+'.');
    const [min,max]=arities[t.value]!;if(args.length<min||args.length>max)throw Error('Check function arguments.');
    return functions[t.value]!(...args);
   }
   if(Object.hasOwn(constants,t.value))return constants[t.value]!;
   throw Error('Unknown symbol '+t.value+'.');
  }
  throw Error('Unexpected token.');
 }
 function expression(min:number):number{
  let left=primary();
  while(true){const t=peek();if(!t)break;
   if(t.value==='!'){take();left=factorial(left);continue;}
   if(t.value==='%'){take();left/=100;continue;}
   if(typeof t.value!=='string'||!Object.hasOwn(precedence,t.value))break;
   const op=t.value,prec=precedence[op]!;if(prec<min)break;take();
   const right=expression(prec+(op==='^'||op==='**'?0:1));
   switch(op){case '+':left+=right;break;case '-':left-=right;break;case '*':left*=right;break;case '/':if(right===0)throw Error('Cannot divide by zero.');left/=right;break;case 'mod':if(right===0)throw Error('Cannot divide by zero.');left%=right;break;case '^':case '**':left=left**right;break;case '<':left=Number(left<right);break;case '>':left=Number(left>right);break;case '<=':left=Number(left<=right);break;case '>=':left=Number(left>=right);break;case '!=':left=Number(left!==right);break;}
  }
  return left;
 }
 if(!tokens.length)throw Error('Enter a calculation first.');
 const value=expression(0);
 if(at!==tokens.length)throw Error('Unexpected remaining expression.');
 if(!Number.isFinite(value))throw Error('No finite real-number result.');
 return value;
}
/** The expression after a keypad press. x⁻¹ and 10ˣ follow what is already typed, as on the calculator. */
export function pressKey(expr:string,key:string,evaluated:boolean):string{
 const operand=/(?:[\d.)!%]|pi|Ans|e)$/.test(expr);
 if(key==='1/('&&operand)key='^-1';
 if(evaluated&&/^(?:\d|\.|Ans|pi|e|[a-z]+\(|\()/.test(key))return key;
 if(operand&&(key==='10^('||key==='e'&&/[\d.]$/.test(expr)))key='*'+key;
 // A negative answer is one number: its square is positive.
 const base=evaluated&&/^-.*/.test(expr)&&/^(?:\^|!)/.test(key)?'('+expr+')':expr;
 return (base+key).slice(0,500);
}
export function displayScientific(value:number){return Number(value.toPrecision(12)).toString();}
