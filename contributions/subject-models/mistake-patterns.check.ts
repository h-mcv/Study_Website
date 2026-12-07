import { mistakePatterns, type MistakeRecord } from './mistake-patterns.js';
function checks(){
 let n=0;const eq=(a:unknown,b:unknown)=>{n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};const reject=(f:()=>unknown)=>{n++;let failed=false;try{f()}catch{failed=true}if(!failed)throw Error("Expected rejection")};
 const day=86400000,now=100*day;
 const r=(id:string,patch:Partial<MistakeRecord>={}):MistakeRecord=>({id,subject:"physics",topic:"mechanics",skill:"suvat",category:"formula-selection",classification:"verified",status:"open",activityId:"a"+id,questionId:"q"+id,at:now-day,...patch});
 const records=[r("1"),r("2",{at:now-2*day}),r("3"),r("4",{classification:"suggested"}),r("5",{status:"resolved"}),r("6",{at:now-61*day}),r("7",{topic:"optics"})];
 const result=mistakePatterns(records,now);
 eq(result.length,1);eq(result[0].distinctActivities,3);eq(result[0].distinctQuestions,3);eq(result[0].distinctDays,2);eq(result[0].evidence,"repeated");eq(result[0].recommendedAction,"worked-example-then-transfer");eq(result[0].mistakeIds.join(","),"1,2,3");
 eq(mistakePatterns([r("1"),r("2")],now)[0].evidence,"emerging");
 eq(mistakePatterns([r("1"),r("2",{questionId:"q1"})],now).length,0);
 eq(mistakePatterns([r("1"),r("2",{activityId:"a1"})],now).length,0);
 eq(mistakePatterns([r("1"),r("2",{classification:"student"})],now).length,1);
 eq(mistakePatterns([r("1"),r("2",{classification:"suggested"})],now).length,0);
 eq(mistakePatterns([],now).length,0);
 eq(mistakePatterns([r("1",{category:"units"}),r("2",{category:"units"})],now)[0].recommendedAction,"targeted-skill-practice");
 reject(()=>mistakePatterns([r("1"),r("1")],now));reject(()=>mistakePatterns([r("1",{at:now+1})],now));
 return n;
}
console.log('Mistake pattern assertions:',checks());
