import { planStudy, type StudyCandidate } from './study-plan.js';
function checks(){
 let n=0;const eq=(a:unknown,b:unknown)=>{n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};const reject=(f:()=>unknown)=>{n++;let failed=false;try{f()}catch{failed=true}if(!failed)throw Error("Expected rejection")};
 const c=(id:string,patch:Partial<StudyCandidate>={}):StudyCandidate=>({id,subject:"maths",kind:"recall",minutes:20,priority:.5,evidenceNeed:.5,essential:false,daysUntilDeadline:null,...patch});
 const candidates=[c("a"),c("b",{subject:"physics",kind:"coursework",essential:true,daysUntilDeadline:0,minutes:30}),c("c",{subject:"music",priority:.8,evidenceNeed:.9})];
 const base={minutes:40,candidates,maxBlockMinutes:20};
 const p=planStudy(base);eq(p.blocks[0].activityId,"b");eq(p.plannedMinutes,40);eq(p.unallocatedMinutes,0);eq(p.essentialMinutesUnscheduled,0);
 eq(planStudy({...base,minutes:10}).essentialMinutesUnscheduled,20);eq(planStudy({...base,minutes:0}).unfinished.length,3);
 eq(planStudy({...base,minutes:100}).unallocatedMinutes,30);
 eq(JSON.stringify(p),JSON.stringify(planStudy({...base,candidates:[...candidates].reverse()}).blocks.length===p.blocks.length?{...planStudy({...base,candidates:[...candidates].reverse()}),unfinished:p.unfinished}:null));
 const balanced=planStudy({minutes:40,maxBlockMinutes:10,candidates:[c("a"),c("b",{subject:"physics"})]});eq(balanced.blocks.map(b=>b.subject).join(","),"maths,physics,maths,physics");
 reject(()=>planStudy({...base,minutes:-1}));reject(()=>planStudy({...base,candidates:[c("a"),c("a")]}));reject(()=>planStudy({...base,candidates:[c("a",{evidenceNeed:2})]}));
 for(let i=0;i<30;i++){
 const r=planStudy({...base,minutes:i,maxBlockMinutes:5+i%10});
 eq(r.blocks.reduce((s,b)=>s+b.minutes,0),i);eq(r.blocks.every(b=>b.minutes<=5+i%10),true);
 eq(r.unfinished.reduce((s,b)=>s+b.minutes,0)+r.plannedMinutes,70);
 }
 return n;
}
console.log('Study plan assertions:',checks());
