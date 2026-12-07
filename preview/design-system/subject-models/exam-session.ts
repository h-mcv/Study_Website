export type ExamQuestionState={id:string;answer:string;flagged:boolean;seconds:number;afterExpiry?:boolean};
export type ExamSession={version:1;id:string;mode:'strict'|'flexible';duration:number;remaining:number;status:'ready'|'running'|'paused'|'expired'|'submitted';observedAt:number;activeQuestion:string;questions:ExamQuestionState[];revision:number};
export type ExamAction={type:'start'|'tick'|'pause'|'resume'|'finish'}|{type:'select';id:string}|{type:'answer';id:string;value:string}|{type:'flag';id:string;value:boolean};
export function createExamSession(id:string,questions:readonly string[],duration:number,mode:ExamSession['mode'],now:number):ExamSession{
 if(typeof id!=="string"||!id||id.length>120||!Array.isArray(questions)||!questions.length||questions.length>100||new Set(questions).size!==questions.length||questions.some(q=>typeof q!=="string"||!q||q.length>120)||!Number.isSafeInteger(duration)||duration<1||duration>86400||!["strict","flexible"].includes(mode)||!Number.isSafeInteger(now)||now<0)throw RangeError("Invalid examination session");
 return {version:1,id,mode,duration,remaining:duration,status:"ready",observedAt:now,activeQuestion:questions[0]!,questions:questions.map(id=>({id,answer:"",flagged:false,seconds:0})),revision:0};
}
export function transitionExam(state:ExamSession,action:ExamAction,now:number):ExamSession{
 validateExamSession(state);
 if(!Number.isSafeInteger(now)||now<state.observedAt)throw RangeError("Clock moved backwards");
 if(!["start","tick","pause","resume","select","answer","flag","finish"].includes(action.type))throw RangeError("Unknown action");
 const next:ExamSession={...state,questions:state.questions.map(q=>({...q})),observedAt:now};
 if(state.status==="running"){
  const elapsed=Math.min(state.remaining,now-state.observedAt);
  next.remaining-=elapsed;
  const active=next.questions.find(q=>q.id===next.activeQuestion);
  if(active)active.seconds+=elapsed;
  if(next.remaining===0)next.status="expired";
 }
 const question="id" in action?next.questions.find(q=>q.id===action.id):undefined;
 if(["select","answer","flag"].includes(action.type)&&!question)throw RangeError("Unknown question");
 switch(action.type){
  case "start":if(next.status==="ready")next.status="running";break;
  case "pause":if(next.status==="running"&&next.mode==="flexible")next.status="paused";break;
  case "resume":if(next.status==="paused")next.status="running";break;
  case "select":if(question)next.activeQuestion=question.id;break;
  case "answer":
   if(typeof action.value!=="string"||action.value.length>20000)throw RangeError("Invalid answer");
   // Preserve the student's work even after expiry; flag such edits for review.
   if(question&&next.status!=="submitted"){question.answer=action.value;if(next.status==="expired")question.afterExpiry=true;}
   break;
  case "flag":if(question&&typeof action.value==="boolean")question.flagged=action.value;break;
  case "finish":if(next.status!=="submitted")next.status="submitted";break;
 }
 return {...next,revision:state.revision+1};
}
export function sessionSummary(state:ExamSession){
 const answered=state.questions.filter(q=>q.answer.trim().length>0).length;
 return {answered,unanswered:state.questions.length-answered,flagged:state.questions.filter(q=>q.flagged).map(q=>q.id),elapsed:state.duration-state.remaining,questionSeconds:state.questions.map(q=>({id:q.id,seconds:q.seconds})),postExpiryEdits:state.questions.filter(q=>q.afterExpiry).map(q=>q.id),status:state.status};
}

function isArray(v:unknown):boolean{return Array.isArray(v);}
export function validateExamSession(state:ExamSession):ExamSession{
 if(!state||typeof state!=="object"||state.version!==1||typeof state.id!=="string"||!state.id||state.id.length>120||!["strict","flexible"].includes(state.mode)||!["ready","running","paused","expired","submitted"].includes(state.status))throw RangeError("Invalid examination snapshot");
 const integer=(n:number,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 if(!integer(state.duration,1,86400)||!integer(state.remaining,0,state.duration)||!integer(state.observedAt,0,Number.MAX_SAFE_INTEGER)||!integer(state.revision,0,Number.MAX_SAFE_INTEGER-1)||!isArray(state.questions)||!state.questions.length||state.questions.length>100)throw RangeError("Invalid examination snapshot");
 const ids=new Set();
 let elapsed=0;
 for(const q of state.questions){
  if(!q||typeof q.id!=="string"||!q.id||q.id.length>120||ids.has(q.id)||typeof q.answer!=="string"||q.answer.length>20000||typeof q.flagged!=="boolean"||!integer(q.seconds,0,state.duration)||q.afterExpiry!==undefined&&typeof q.afterExpiry!=="boolean")throw RangeError("Invalid question snapshot");
  ids.add(q.id);elapsed+=q.seconds;
 }
 if(!ids.has(state.activeQuestion)||elapsed!==state.duration-state.remaining||state.status==="ready"&&elapsed!==0||state.status==="expired"&&state.remaining!==0||["running","paused"].includes(state.status)&&state.remaining===0||state.mode==="strict"&&state.status==="paused"||state.questions.some(q=>q.afterExpiry)&&state.remaining!==0)throw RangeError("Inconsistent examination snapshot");
 return state;
}
