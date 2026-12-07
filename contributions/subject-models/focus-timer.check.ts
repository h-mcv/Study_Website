import { createTimer, transitionTimer, validateTimer, timerProgress, type TimerAction } from './focus-timer.js';
function checks(){
 let n=0;
 const eq=(a: unknown,b: unknown)=>{n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};
 const rejects=(fn: () => unknown)=>{n++;let threw=false;try{fn()}catch{threw=true}if(!threw)throw Error("Expected rejection")};
 const config={focusMs:25000,breakMs:5000};
 let state=createTimer(config,1000);
 const act=(type: Exclude<TimerAction['type'], 'configure'>,now: number)=>{const r=transitionTimer(state,{type},now);state=r.state;return r.completedNow};
 eq(state.status,"ready");eq(timerProgress(state).displaySeconds,25);
 act("start",1000);eq(state.status,"running");act("tick",4500);eq(state.remainingMs,21500);
 act("pause",6000);eq(state.status,"paused");eq(state.remainingMs,20000);
 act("tick",100000);eq(state.remainingMs,20000);act("resume",100000);
 act("tick",115000);eq(state.remainingMs,5000);
 state=validateTimer(JSON.parse(JSON.stringify(state)));
 eq(act("tick",125000),true);eq(state.status,"finished");eq(state.completedFocusCount,1);eq(state.completedFocusMs,25000);
 eq(act("tick",130000),false);eq(state.completedFocusCount,1);
 act("advance",130000);eq(state.phase,"break");eq(state.status,"ready");eq(state.remainingMs,5000);
 act("tick",200000);eq(state.remainingMs,5000);act("start",200000);eq(act("tick",205000),true);eq(state.completedFocusCount,1);
 act("advance",205000);eq(state.phase,"focus");act("start",205000);act("cancel",210000);eq(state.status,"ready");eq(state.completedFocusCount,1);eq(state.remainingMs,25000);
 state=transitionTimer(state,{type:"configure",config:{focusMs:10000,breakMs:2000}},210000).state;
 eq(state.remainingMs,10000);act("start",210000);
 eq(act("pause",220000),true);eq(state.status,"finished");eq(state.completedFocusMs,35000);
 eq(act("cancel",230000),false);eq(state.status,"finished");eq(state.completedFocusCount,2);
 rejects(()=>transitionTimer(state,{type:"tick"},1));rejects(()=>createTimer({focusMs:0,breakMs:5000},0));
 rejects(()=>validateTimer({...state,version:2 as 1}));rejects(()=>validateTimer({...state,remainingMs:1}));rejects(()=>validateTimer({...state,completedFocusMs:0}));
 const running=transitionTimer(createTimer(config,0),{type:"start"},0).state;
 rejects(()=>transitionTimer(running,{type:"configure",config},1));
 const settled=transitionTimer(running,{type:"tick"},86400000);
 eq(settled.state.phase,"focus");eq(settled.state.completedFocusCount,1);eq(settled.completedNow,true);
 for(let i=0;i<20;i++){
  const t=createTimer({focusMs:1000+i*100,breakMs:1000},0);
  const started=transitionTimer(t,{type:"start"},1).state;
  const done=transitionTimer(started,{type:"tick"},1+t.config.focusMs);
  eq(done.state.completedFocusMs,t.config.focusMs);eq(done.state.remainingMs,0);
  eq(transitionTimer(done.state,{type:"tick"},1+t.config.focusMs).completedNow,false);
 }
 return n;
}
console.log('Focus timer checks passed:', checks());
