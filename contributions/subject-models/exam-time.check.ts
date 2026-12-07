import { allocateExamTime, timingFeedback, type ExamTimeInput } from './exam-time.js';
function checks(){
 let n=0;
 const eq=(a: unknown,b: unknown)=>{n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};
 const rejects=(fn: () => unknown)=>{n++;let threw=false;try{fn()}catch{threw=true}if(!threw)throw Error("Expected rejection")};
 const base: ExamTimeInput={durationSeconds:600,readingSeconds:30,reviewSeconds:30,questions:[{id:"a",marks:10},{id:"b",marks:20},{id:"c",marks:30}],choices:[]};
 const result=allocateExamTime(base);
 eq(result.workingSeconds,540);eq(result.totalMarks,60);eq(result.secondsPerMark,9);
 eq(result.allocations.map(q=>q.seconds).join(","),"91,180,269");eq(result.allocations[0].startSeconds,30);eq(result.reviewStartsAtSeconds,570);
 const choice=allocateExamTime({...base,choices:[{id:"opt",options:["b","c"],required:1,selected:["b"]}]});
 eq(choice.excludedIds.join(","),"c");eq(choice.totalMarks,30);eq(choice.allocations.length,2);
 eq(choice.allocations.map(q=>q.seconds).join(","),"180,360");
 const preference=allocateExamTime({...base,questions:[{id:"a",marks:20,multiplier:2},{id:"b",marks:20}]});
 eq(preference.allocations.map(q=>q.seconds).join(","),"360,180");
 const ties=allocateExamTime({durationSeconds:5,readingSeconds:0,reviewSeconds:0,questions:[{id:"a",marks:1},{id:"b",marks:1},{id:"c",marks:1}],choices:[]});
 eq(ties.allocations.map(q=>q.seconds).join(","),"2,2,1");
 eq(timingFeedback({seconds:100},120).overBudget,true);eq(timingFeedback({seconds:100},50).remainingSeconds,50);eq(timingFeedback({seconds:100},100).differenceSeconds,0);
 for(let i=0;i<30;i++){
  const q=Array.from({length:5},(_,j)=>({id:String(j),marks:(i+1)*(j+1),multiplier:1+(j%3)/2}));
  const r=allocateExamTime({...base,durationSeconds:101+i,readingSeconds:10,reviewSeconds:10,questions:q});
  eq(r.allocations.reduce((s,x)=>s+x.seconds,0),81+i);
  eq(r.allocations.every(x=>Number.isSafeInteger(x.seconds)&&x.seconds>0),true);
  eq(r.allocations.every((x,j)=>j===0||x.startSeconds===r.allocations[j-1].endSeconds),true);
 }
 rejects(()=>allocateExamTime({...base,readingSeconds:600}));rejects(()=>allocateExamTime({...base,questions:[{id:"a",marks:0}]}));
 rejects(()=>allocateExamTime({...base,choices:[{id:"x",options:["a","b"],required:1,selected:[]}]}));
 rejects(()=>allocateExamTime({...base,choices:[{id:"x",options:["a","b"],required:1,selected:["a"]},{id:"y",options:["b","c"],required:1,selected:["c"]}]}));
 rejects(()=>allocateExamTime({...base,choices:[{id:"x",options:["a","b"],required:1,selected:["c"]}]}));
 rejects(()=>allocateExamTime({...base,questions:[{id:"a",marks:1},{id:"a",marks:2}]}));rejects(()=>allocateExamTime({...base,durationSeconds:62}));rejects(()=>timingFeedback({seconds:100},-1));
 return n;
}
console.log('Exam timing checks passed:', checks());
