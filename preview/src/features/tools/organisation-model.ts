import {readDate,addDays} from '../planner/planner-model.ts';
export function gradeFor(percent:number,scale:'H'|'O'|'jc'){
 if(!Number.isFinite(percent)||percent<0||percent>100||!['H','O','jc'].includes(scale))throw Error('Use a percentage from 0 to 100 and a valid grade scale.');
 if(scale==='jc')return ([[85,'Distinction'],[70,'Higher Merit'],[55,'Merit'],[40,'Achieved'],[20,'Partially Achieved'],[0,'Not Graded']] as const).find(([cutoff])=>percent>=cutoff)![1];
 return scale+(1+[90,80,70,60,50,40,30,0].findIndex(x=>percent>=x));
}
export function lineItems(text:string){if(text.length>20000)throw Error('Keep each list under 20,000 characters.');return text.split('\n').map(s=>s.trim()).filter(Boolean);}
export function catchUpPlan(start:string,end:string,topics:string[],minutes:number,daily:number){
 if(!readDate(start)||!readDate(end)||end<start)throw Error('Choose a valid date range.');
 const days=Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
 if(days>365||!Number.isInteger(minutes)||minutes<5||minutes>180||!Number.isInteger(daily)||daily<5||daily>480||topics.length<1||topics.length>500)throw Error('Use 1–365 days, 1–500 topics and supported study durations.');
 const capacity=Math.floor(daily/minutes);if(!capacity)throw Error('Daily time must fit at least one topic.');
 const count=Math.min(topics.length,days*capacity);
 return {scheduled:topics.slice(0,count).map((topic,i)=>({date:addDays(start,Math.floor(i/capacity)),topic,minutes})),unscheduled:topics.slice(count),days,capacity};
}
export function rankSubjects(raw:string,required:string){
 const rows=lineItems(raw).map(s=>s.split('|').map(v=>v.trim()));const needs=new Set(lineItems(required).map(s=>s.toLowerCase()));
 if(!rows.length||rows.length>100||rows.some(r=>r.length!==3||!r[0]||!(/^[1-5]$/).test(r[1]??'')||!(/^[1-5]$/).test(r[2]??'')))throw Error('Use Subject | interest (1–5) | confidence (1–5).');
 const seen=new Set<string>();const options=rows.map(r=>{const [name,interest,confidence]=r as [string,string,string];const key=name.toLowerCase();if(seen.has(key))throw Error('Remove duplicate subjects.');seen.add(key);return {name,interest:Number(interest),confidence:Number(confidence),required:needs.has(key)};});
 return {rows:options.sort((a,b)=>(20*Number(b.required)+2*b.interest+b.confidence)-(20*Number(a.required)+2*a.interest+a.confidence)),missing:[...needs].filter(n=>!seen.has(n))};
}
export function compareEligibility(raw:string,requirements:string){
 const grades=new Map<string,string>();for(const line of lineItems(raw)){const [name,grade,...rest]=line.split('|').map(s=>s.trim().toUpperCase());if(!name||!grade||rest.length||!(/^[HO][1-8]$/).test(grade)||grades.has(name))throw Error('Use one unique subject | H/O grade per line.');grades.set(name,grade);}
 const rows=lineItems(requirements);if(!rows.length||rows.length>100)throw Error('Enter 1–100 published subject requirements.');
 return rows.map(line=>{const [subject,allowed,...rest]=line.split('|').map(s=>s.trim());const list=(allowed??'').split(',').map(g=>g.trim().toUpperCase());if(!subject||rest.length||list.some(g=>!(/^[HO][1-8]$/).test(g)))throw Error('Use Subject | accepted grades separated by commas.');const grade=grades.get(subject.toUpperCase())??null;return {subject,grade,allowed:list,met:grade!==null&&list.includes(grade)};});
}
export function nextSequence(count:number,previous:number|null,random:number){
 if(!Number.isInteger(count)||count<2||count>30||!Number.isFinite(random)||random<0||random>=1)throw Error('Choose 2–30 sequences.');
 if(previous!==null&&previous>=1&&previous<=count){const value=1+Math.floor(random*(count-1));return value>=previous?value+1:value;}
 return 1+Math.floor(random*count);
}
