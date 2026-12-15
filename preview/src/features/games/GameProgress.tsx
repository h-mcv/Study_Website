import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {Button} from '../../ui/controls';
import {ParityContext} from '../../parity/presentation';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {applyGameProgressCommand,readGameProgress,scoreGames,validGamePreference,type GameProgressCommand,type GamePreferenceValue,type ProgressGameId} from './game-progress';

export type GameSave=(command:GameProgressCommand)=>Promise<boolean>;
type Pending={score:number;wins:number;levels:string[];preferences:Record<string,GamePreferenceValue>};
const empty=():Pending=>({score:0,wins:0,levels:[],preferences:{}});
type ProgressContext={recordScore:(score:number)=>void;recordWin:()=>void;recordLevel:(id:string)=>void;setPreference:(key:string,value:GamePreferenceValue)=>void;levels:string[];preferences:Readonly<Record<string,unknown>>};
const Progress=createContext<ProgressContext|null>(null);
export function useGameProgress(){return useContext(Progress);}
export function useReportScore(score:number){
 const record=useContext(Progress)?.recordScore;
 useEffect(()=>{if(score>0)record?.(score);},[score,record]);
}
export function useReportWin(won:boolean,roundKey?:unknown){
 const record=useContext(Progress)?.recordWin,reported=useRef({key:roundKey,won:false});
 useEffect(()=>{if(!Object.is(reported.current.key,roundKey))reported.current={key:roundKey,won:false};if(won&&!reported.current.won){reported.current.won=true;record?.();}else if(!won&&roundKey===undefined)reported.current.won=false;},[won,record,roundKey]);
}

export function GameProgress({gameId,snapshot,save,back,children,onPendingChange,legacyHeading}:{gameId:ProgressGameId;snapshot?:LegacyStudySnapshot|undefined;save?:GameSave|undefined;back:()=>void;children:ReactNode;legacyHeading?:ReactNode;onPendingChange?:((pending:boolean)=>void)|undefined}){
 const parity=!!useContext(ParityContext);
 const [baseline,setBaseline]=useState(()=>readGameProgress(snapshot,gameId));
 const [pending,setPending]=useState(empty),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[message,setMessage]=useState(''),[leaving,setLeaving]=useState(false);
 const inflight=useRef(false);
 const enabled=!!save&&!!baseline;
 const recordScore=useCallback((score:number)=>{
  if(!enabled||!Number.isSafeInteger(score)||score<=0||score>2147483647||score<=(baseline?.score??0))return;
  setPending(p=>score>p.score?{...p,score}:p);
 },[enabled,baseline?.score]);
 const recordWin=useCallback(()=>{if(enabled)setPending(p=>p.wins<1000?{...p,wins:p.wins+1}:p);},[enabled]);
 const recordLevel=useCallback((id:string)=>{if(enabled&&gameId==='wordassoc'&&!baseline?.completedLevels.includes(id))setPending(p=>p.levels.includes(id)?p:{...p,levels:[...p.levels,id]});},[enabled,gameId,baseline]);
 const setPreference=useCallback((key:string,value:GamePreferenceValue)=>{
  if(!enabled||!validGamePreference(gameId,key,value))return;
  setPending(p=>{
   const preferences={...p.preferences};
   if(!busy&&value===baseline?.preferences[key])delete preferences[key];else preferences[key]=value;
   return {...p,preferences};
  });
 },[enabled,gameId,baseline,busy]);
 const dirty=!!(pending.score||pending.wins||pending.levels.length||Object.keys(pending.preferences).length);
 const hasPending=dirty||busy||uncertain;
 useEffect(()=>{onPendingChange?.(hasPending);return()=>onPendingChange?.(false);},[hasPending,onPendingChange]);
 useEffect(()=>{if(!hasPending)return;const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[hasPending]);
 async function commit(){
  if(!save||!snapshot||!baseline||!dirty||inflight.current||uncertain)return;
  const sent=pending;
  const command:GameProgressCommand={gameId,
   ...(sent.score?{score:sent.score}:{}),
   ...(sent.wins?{addWins:sent.wins,expectedWins:baseline.wins}:{}),
   ...(sent.levels.length?{completedLevels:sent.levels}:{}),
   ...(Object.keys(sent.preferences).length?{preferences:sent.preferences,expectedPreferences:Object.fromEntries(Object.keys(sent.preferences).map(key=>[key,baseline.preferences[key]??null]))}:{})};
  const projected=applyGameProgressCommand(snapshot,command);
  if('error' in projected){setUncertain(true);setMessage(projected.error+' Review the current account before continuing.');return;}
  inflight.current=true;setBusy(true);setMessage('');
  try{
   if(!await save(command)){setUncertain(true);setMessage('Save not confirmed. Review your account records before submitting another total.');return;}
   const next=readGameProgress(projected.snapshot,gameId);
   if(next)setBaseline(next);
   setPending(p=>{
    const preferences=Object.fromEntries(Object.entries(p.preferences).filter(([key,value])=>sent.preferences[key]!==value));
    return {score:p.score>sent.score?p.score:0,wins:Math.max(0,p.wins-sent.wins),levels:p.levels.filter(id=>!sent.levels.includes(id)),preferences};
   });
   setMessage('Game progress saved.');
  }catch{setUncertain(true);setMessage('Save not confirmed. Review your account records before submitting another total.');}
  finally{inflight.current=false;setBusy(false);}
 }
 const commitLatest=useRef(commit);commitLatest.current=commit;
 const goBack=useRef(back);goBack.current=back;
 useEffect(()=>{
  if(!parity||!enabled||!dirty||busy||uncertain)return;
  // Batch improvements reported during play. Every commit still uses the
  // account writer's scoped revision and waits for a confirmed receipt.
  const timeout=window.setTimeout(()=>void commitLatest.current(),leaving?0:1200);
  return ()=>window.clearTimeout(timeout);
 },[parity,enabled,dirty,pending,busy,uncertain,leaving]);
 useEffect(()=>{if(parity&&leaving&&!hasPending)goBack.current();},[parity,leaving,hasPending]);
 const context={recordScore,recordWin,recordLevel,setPreference,levels:[...new Set([...(baseline?.completedLevels??[]),...pending.levels])],preferences:{...baseline?.preferences,...pending.preferences}};
 return <Progress.Provider value={context}>
  {parity?<><NativeButton type="button" className="subject-page-back" disabled={busy} onClick={()=>hasPending?setLeaving(true):back()}>← Back to Games</NativeButton>
   <div className="page-header">{legacyHeading}{(scoreGames as readonly string[]).includes(gameId)&&<span className="small">Best score: {Math.max(baseline?.score??0,pending.score)}</span>}</div>
  </>:<div className="sl-row"><Button variant="ghost" disabled={busy} onClick={()=>dirty?setLeaving(true):back()}>← All games</Button>{baseline&&<span className="sl-help">{(scoreGames as readonly string[]).includes(gameId)?'Saved best: '+baseline.score:gameId==='wordassoc'?'Saved levels: '+baseline.completedLevels.length:'Saved wins: '+baseline.wins}</span>}</div>}
  {children}
  {parity&&enabled&&<div className="game-save-status" aria-label="Game progress" aria-live="polite">
   {message&&<p role="status">{message}</p>}
   {uncertain&&leaving&&<NativeButton type="button" className="button ghost" onClick={back}>Discard unconfirmed progress and leave</NativeButton>}
  </div>}
  {!parity&&enabled&&<div className="sl-card sl-stack" aria-label="Game progress">
   <p>{dirty?'Unsaved game progress: '+[pending.score?'best '+pending.score:'',pending.wins?pending.wins+' wins':'',pending.levels.length?pending.levels.length+' completed levels':'',Object.keys(pending.preferences).length?'settings':''].filter(Boolean).join(' · '):'No unsaved game progress.'}</p>
   <div className="sl-row"><Button disabled={!dirty||busy||uncertain} onClick={()=>void commit()}>{busy?'Saving…':'Save game progress'}</Button>{leaving&&<><Button variant="danger" disabled={busy} onClick={back}>Discard unsaved progress and leave</Button><Button variant="outline" disabled={busy} onClick={()=>setLeaving(false)}>Keep playing</Button>{!dirty&&<Button variant="outline" disabled={busy} onClick={back}>Return to games</Button>}</>}</div>
   {message&&<p role="status">{message}</p>}
   <p className="sl-help">Personal game records use the verified account writer. Progress is batched explicitly rather than saving on every animation frame. Nothing is published to a leaderboard here.</p>
  </div>}
  {snapshot&&!baseline&&<p role="status">Saved game records need review before editing.</p>}
 </Progress.Provider>;
}
