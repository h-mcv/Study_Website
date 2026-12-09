export type AppliedMode='collision'|'pulley'|'euler';
const finite=(v:number,min:number,max:number)=>Number.isFinite(v)&&v>=min&&v<=max;
export function collision(m1:number,m2:number,u1:number,u2:number,e:number){
 if(!finite(m1,.001,1000)||!finite(m2,.001,1000)||!finite(u1,-100,100)||!finite(u2,-100,100)||!finite(e,0,1)||u1<=u2)throw Error('Use positive masses, restitution 0–1, and a faster trailing particle.');
 const momentum=m1*u1+m2*u2,relative=e*(u1-u2),v1=(momentum-m2*relative)/(m1+m2),v2=v1+relative;
 return {v1,v2,momentum,energyLoss:Math.max(0,(m1*(u1*u1-v1*v1)+m2*(u2*u2-v2*v2))/2)};
}
export function pulley(m1:number,m2:number,g=9.81){
 if(!finite(m1,.001,1000)||!finite(m2,.001,1000)||!finite(g,1,25))throw Error('Use positive masses and gravity.');
 const acceleration=g*(m1-m2)/(m1+m2);return {acceleration,tension:m1*(g-acceleration),displacement:2*acceleration};
}
export function eulerDecay(initial:number,rate:number,step:number){
 if(!finite(initial,.1,100)||!finite(rate,.01,10)||!finite(step,.001,2)||rate*step>1)throw Error('Choose a positive initial value, decay rate and time step with rate × step ≤ 1.');
 const points=Array.from({length:21},(_,i)=>({x:i*step,euler:initial*(1-rate*step)**i,exact:initial*Math.exp(-rate*step*i)}));
 return {points,error:Math.abs(points[20]!.euler-points[20]!.exact)};
}
export const transactions=[
 ['Owner brings cash into the business','Cash','Capital'],['Paid rent in cash','Rent Expense','Cash'],
 ['Bought equipment on credit','Equipment','Trade Payables'],['Paid a supplier in cash','Trade Payables','Cash'],
 ['Made a cash sale','Cash','Sales'],['Sold goods on credit','Trade Receivables','Sales'],
 ['Customer settled an invoice by bank transfer','Bank','Trade Receivables'],['Paid wages by bank transfer','Wages Expense','Bank']
] as const;
export function accountingPractice(count:number,seed:number){
 if(!Number.isInteger(count)||count<1||count>20||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Choose 1–20 transactions.');
 let x=seed>>>0;const random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
 return Array.from({length:count},(_,i)=>{const [description,debit,credit]=transactions[Math.floor(random()*transactions.length)]!;return {id:i+1,description,debit,credit,amount:(10+Math.floor(random()*190))*5};});
}
export const diagrams={
 cell:{label:'Plant cell',labels:['Cell wall','Nucleus','Vacuole','Chloroplast']},
 dna:{label:'DNA base pairing',labels:['Sugar phosphate backbone','Base pair','Hydrogen bonds']},
 osmosis:{label:'Osmosis experiment',labels:['Water','Partially permeable membrane','Sugar solution','Capillary tube']},
 cross:{label:'Monohybrid cross (Aa × Aa)',labels:['AA','Aa','Aa','aa']}
} as const;
export type DiagramId=keyof typeof diagrams;
export function normalise(value:string){return value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
export function checkDiagram(id:DiagramId,answers:readonly string[]){
 const d=diagrams[id];if(!d||answers.length!==d.labels.length)throw Error('Complete every label.');
 const aliases:Record<string,string[]>={'partially permeable membrane':['semi permeable membrane','semipermeable membrane','selectively permeable membrane'],'sugar phosphate backbone':['sugar and phosphate backbone','backbone'],'chloroplast':['chloroplasts'],'hydrogen bonds':['hydrogen bond']};
 return d.labels.map((answer,i)=>({answer,correct:id==='cross'?answers[i]!.trim()===answer||answer==='Aa'&&answers[i]!.trim()==='aA':[normalise(answer),...(aliases[normalise(answer)]??[])].includes(normalise(answers[i]!))}));
}
