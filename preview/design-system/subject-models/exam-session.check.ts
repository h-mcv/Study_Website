import { createExamSession, transitionExam, sessionSummary, validateExamSession, type ExamSession, type ExamAction } from './exam-session.js';
function checks(){
 let n=0;const eq=(a:unknown,b:unknown)=>{n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};const reject=(f:()=>unknown)=>{n++;let failed=false;try{f()}catch{failed=true}if(!failed)throw Error("Expected rejection")};
 let s=createExamSession("s",["a","b"],100,"strict",0);
 const act=(a:ExamAction,t:number)=>{s=transitionExam(s,a,t)};
 act({type:"start"},5);eq(s.status,"running");eq(s.remaining,100);
 act({type:"answer",id:"a",value:"answer"},25);eq(s.remaining,80);
 act({type:"select",id:"b"},35);eq(s.questions[0].seconds,30);
 act({type:"pause"},45);eq(s.status,"running");eq(s.remaining,60);
 act({type:"flag",id:"b",value:true},55);eq(s.questions[1].seconds,20);
 s=JSON.parse(JSON.stringify(s));
 act({type:"tick"},200);eq(s.status,"expired");eq(s.remaining,0);eq(s.questions[1].seconds,70);
 act({type:"answer",id:"b",value:"late answer"},205);eq(s.questions[1].answer,"late answer");eq(s.questions[1].afterExpiry,true);
 eq(sessionSummary(s).answered,2);eq(sessionSummary(s).flagged.join(","),"b");eq(sessionSummary(s).postExpiryEdits.join(","),"b");
 act({type:"finish"},210);act({type:"answer",id:"a",value:"changed"},220);eq(s.questions[0].answer,"answer");eq(s.status,"submitted");
 reject(()=>transitionExam(s,{type:"tick"},10));reject(()=>transitionExam(s,{type:"select",id:"unknown"},230));reject(()=>createExamSession("s",["a","a"],100,"strict",0));
 s=createExamSession("f",["a","b"],120,"flexible",0);
 act({type:"start"},0);act({type:"pause"},20);act({type:"tick"},500);eq(s.remaining,100);eq(s.status,"paused");act({type:"resume"},500);act({type:"tick"},540);eq(s.remaining,60);eq(sessionSummary(s).elapsed,60);
 for(let i=1;i<=30;i++){
  const initial=createExamSession("x",["a","b"],i,"strict",0);
  const started=transitionExam(initial,{type:"start"},0);
  const switched=transitionExam(started,{type:"select",id:"b"},Math.floor(i/2));
  const ended=transitionExam(switched,{type:"tick"},i+100);
  eq(ended.questions.reduce((sum,q)=>sum+q.seconds,0),i);eq(ended.remaining,0);eq(ended.status,"expired");
 }
 const snapshot:ExamSession={version:1,id:'s',mode:'strict',duration:100,remaining:70,status:'running',observedAt:40,activeQuestion:'a',questions:[{id:'a',answer:'x',flagged:false,seconds:30}],revision:1};
 eq(validateExamSession(snapshot),snapshot);
 for(const patch of [{version:2},{remaining:90},{activeQuestion:'b'},{status:'expired'},{status:'paused'},{revision:-1},{questions:[]},{questions:[{...snapshot.questions[0],seconds:-1}]},{questions:[{...snapshot.questions[0],afterExpiry:true}]}])reject(()=>validateExamSession({...snapshot,...patch} as ExamSession));
 return n;
}
console.log('Exam session assertions:',checks());
