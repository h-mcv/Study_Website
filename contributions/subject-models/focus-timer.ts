export type TimerConfig = {focusMs: number; breakMs: number};
export type Phase = 'focus' | 'break';
export type Status = 'ready' | 'running' | 'paused' | 'finished';
export type TimerState = {version: 1; config: TimerConfig; phase: Phase; status: Status; remainingMs: number; observedAtMs: number; completedFocusCount: number; completedFocusMs: number};
export type TimerAction = {type: 'tick' | 'start' | 'pause' | 'resume' | 'cancel' | 'advance'} | {type: 'configure'; config: TimerConfig};
function integer(value: number,label: string,min: number,max: number): number {if(!Number.isSafeInteger(value)||value<min||value>max)throw new RangeError(label+" outside supported range");return value}
function validatedConfig(config: TimerConfig): TimerConfig {
 if(!config||typeof config!=="object")throw new RangeError("Invalid timer configuration");
 const focusMs=integer(config.focusMs,"focus duration",1000,4*3600000);
 const breakMs=integer(config.breakMs,"break duration",1000,2*3600000);
 return {focusMs,breakMs};
}
function timestamp(now: number): number {return integer(now,"timestamp",0,Number.MAX_SAFE_INTEGER);}
function duration(config: TimerConfig,phase: Phase): number {return phase==="focus"?config.focusMs:config.breakMs}
export function validateTimer(state: TimerState): TimerState {
 if(!state||typeof state!=="object"||state.version!==1)throw new RangeError("Unsupported timer snapshot");
 const config=validatedConfig(state.config);
 if(state.phase!=="focus"&&state.phase!=="break")throw new RangeError("Unknown timer phase");
 if(!["ready","running","paused","finished"].includes(state.status))throw new RangeError("Unknown timer status");
 const limit=duration(config,state.phase);
 const remainingMs=integer(state.remainingMs,"remaining duration",0,limit);
 if(state.status==="ready"&&remainingMs!==limit||state.status==="finished"&&remainingMs!==0||["running","paused"].includes(state.status)&&remainingMs===0)throw new RangeError("Inconsistent timer snapshot");
 const observedAtMs=timestamp(state.observedAtMs);
 const completedFocusCount=integer(state.completedFocusCount,"completed focus count",0,1000000);
 const completedFocusMs=integer(state.completedFocusMs,"completed focus duration",0,Number.MAX_SAFE_INTEGER);
 if(completedFocusMs<completedFocusCount*1000||completedFocusMs>completedFocusCount*4*3600000)throw new RangeError("Inconsistent focus history");
 return {version:1,config,phase:state.phase,status:state.status,remainingMs,observedAtMs,completedFocusCount,completedFocusMs};
}
export function createTimer(config: TimerConfig,now: number): TimerState {
 return {version:1,config:validatedConfig(config),phase:"focus",status:"ready",remainingMs:config.focusMs,observedAtMs:timestamp(now),completedFocusCount:0,completedFocusMs:0};
}
export function transitionTimer(input: TimerState,action: TimerAction,now: number): {state: TimerState; completedNow: boolean} {
 let state=validateTimer(input);
 timestamp(now);
 if(now<state.observedAtMs)throw new RangeError("Clock moved backwards; use a nondecreasing trusted clock");
 if(!["tick","start","pause","resume","cancel","advance","configure"].includes(action.type))throw new RangeError("Unknown timer action");
 // Settle elapsed running time before processing any action. No automatic break starts.
 let completedNow=false;
 if(state.status==="running"){
   const elapsed=now-state.observedAtMs;
   const remainingMs=Math.max(0,state.remainingMs-elapsed);
   if(remainingMs===0){
     completedNow=true;
     state={...state,status:"finished",remainingMs:0};
     if(state.phase==="focus"){
       state.completedFocusCount=integer(state.completedFocusCount+1,"completed focus count",0,1000000);
       state.completedFocusMs=integer(state.completedFocusMs+state.config.focusMs,"completed focus duration",0,Number.MAX_SAFE_INTEGER);
     }
   }else state={...state,remainingMs};
 }
 state={...state,observedAtMs:now};
 switch(action.type){
  case "tick":break;
  case "start":if(state.status==="ready")state={...state,status:"running"};break;
  case "pause":if(state.status==="running")state={...state,status:"paused"};break;
  case "resume":if(state.status==="paused")state={...state,status:"running"};break;
  case "cancel":
   // Cancelling never reverses a completion already earned before this action.
   if(state.status==="running"||state.status==="paused")state={...state,status:"ready",remainingMs:duration(state.config,state.phase)};
   break;
  case "advance":
   if(state.status==="finished"){
     const phase=state.phase==="focus"?"break":"focus";
     state={...state,phase,status:"ready",remainingMs:duration(state.config,phase)};
   }
   break;
  case "configure":
   if(state.status!=="ready")throw new RangeError("Change duration only when the timer is ready");
   const config=validatedConfig(action.config);
   state={...state,config,remainingMs:duration(config,state.phase)};
   break;
 }
 return {state,completedNow};
}
export function timerProgress(input: TimerState) {
 const state=validateTimer(input);
 const totalMs=duration(state.config,state.phase);
 return {remainingMs:state.remainingMs,elapsedMs:totalMs-state.remainingMs,fraction:1-state.remainingMs/totalMs,displaySeconds:Math.ceil(state.remainingMs/1000)};
}
