/** Shared points table migrated from the original application. Confirm the
 * applicable admission-year rules before using a scenario. */
export const caoPoints:Readonly<Record<string,number>>={H1:100,H2:88,H3:77,H4:66,H5:56,H6:46,H7:37,H8:0,O1:56,O2:46,O3:37,O4:28,O5:20,O6:12,O7:0,O8:0};
export const lcvpPoints:Readonly<Record<string,number>>={D:66,M:46,P:28};
export function gradePoints(grade:string,maths=false){
 if(!Object.hasOwn(caoPoints,grade)&&!Object.hasOwn(lcvpPoints,grade))throw Error('Unknown grade.');
 return (caoPoints[grade]??lcvpPoints[grade]!)+(maths&&/^H[1-6]$/.test(grade)?25:0);
}
export function bestSix(rows:readonly {id:string;grade:string;maths:boolean}[]){
 if(rows.length>10||new Set(rows.map(r=>r.id)).size!==rows.length||rows.filter(r=>r.maths).length>1||rows.filter(r=>Object.hasOwn(lcvpPoints,r.grade)).length>1||rows.some(r=>r.maths&&!Object.hasOwn(caoPoints,r.grade)))throw Error('Use unique subjects, at most one Mathematics result and one LCVP result.');
 const sorted=rows.map((r,i)=>({...r,points:gradePoints(r.grade,r.maths),index:i})).sort((a,b)=>b.points-a.points||a.index-b.index);
 return {total:sorted.slice(0,6).reduce((s,r)=>s+r.points,0),counted:new Set(sorted.slice(0,6).map(r=>r.id)),rows:sorted.sort((a,b)=>a.index-b.index)};
}
export function targetCombinations(target:number,bonusAllowed:boolean){
 if(!Number.isInteger(target)||target<0||target>625)throw Error('Enter a whole-number target from 0 to 625.');
 const grades=['H1','H2','H3','H4','H5','H6','H7','H8'],counts=Array<number>(8).fill(0);
 const totals=new Map<number,{counts:number[];bonus:boolean}>();
 function add(total:number,bonus:boolean){if(total<target)return;const prior=totals.get(total);if(!prior||prior.bonus&&!bonus)totals.set(total,{counts:[...counts],bonus});}
 function walk(i:number,left:number,total:number){
  if(i===7){counts[i]=left;const sum=total+left*gradePoints(grades[i]!);add(sum,false);if(bonusAllowed&&counts.slice(0,6).some(n=>n>0))add(sum+25,true);return;}
  for(let n=left;n>=0;n--){counts[i]=n;walk(i+1,left-n,total+n*gradePoints(grades[i]!));}
 }
 walk(0,6,0);
 return [...totals].sort((a,b)=>a[0]-b[0]).slice(0,5).map(([total,r])=>({total,label:grades.map((g,i)=>r.counts[i]!>0?r.counts[i]+'×'+g:'').filter(Boolean).join(' + ')+(r.bonus?' (+25 eligible HL Maths bonus)':'')}));
}
