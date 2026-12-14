import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeSelect} from '../../ui/native-controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {bankSelection,bankMode,bankModes,bankModeLabels,unseenRecallCards,type AdaptiveScopeKind,type BankMode} from './adaptive-bank.ts';

export type GenerateBank=(deckIds:string[],mode:BankMode,signal:AbortSignal)=>Promise<string>;
export type StartSmartReview=(deckIds:string[],mode:BankMode,subjectId:string|undefined,signal:AbortSignal,scopeKind?:AdaptiveScopeKind)=>Promise<string>;
export type StartBankReview=(deckIds:string[],mode:BankMode,subjectId?:string,localRecall?:boolean)=>Promise<void>|void;

/** Same question-mode controls for deck, subject and all-subject scopes.
 * The verified writer remains the sole owner of persistent mutations. */
export function AdaptivePracticeControls({snapshot,deckIds,subjectId,visible=true,startBankReview,generateBank,startSmartReview}:{snapshot:LegacyStudySnapshot;deckIds:string[];subjectId?:string|undefined;visible?:boolean;startBankReview:StartBankReview;generateBank?:GenerateBank|undefined;startSmartReview?:StartSmartReview|undefined}){
 const [mode,setMode]=useState<BankMode>('mixed'),[asOf,setAsOf]=useState(()=>Date.now());
 const [busy,setBusy]=useState<'start'|'generate'|null>(null),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null);
 function cancel(){pending.current?.abort();pending.current=null;setBusy(null);}
 useEffect(()=>()=>pending.current?.abort(),[]);
 useEffect(()=>{if(!visible){if(busy==='generate')cancel();setMessage('');}},[visible,busy]);
 const count=bankSelection(snapshot,{deckIds,mode},asOf,80).length;
 const unseen=mode==='mixed'?unseenRecallCards(snapshot,deckIds,80).length:0;
 async function run(kind:'start'|'generate',work:(signal:AbortSignal)=>Promise<string>){
  if(pending.current||!visible)return;
  const controller=new AbortController();pending.current=controller;setBusy(kind);setMessage('');
  try{const result=await work(controller.signal);if(!controller.signal.aborted){setMessage(result);setAsOf(Date.now());}}
  catch{if(!controller.signal.aborted)setMessage('Question review could not be completed.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(null);}}
 }
 return <div className="sl-stack"><h4>Adaptive saved review</h4>
  <p>Practise due and unseen questions from your saved question bank. More questions load as you progress; future scheduled questions are not brought forward.</p>
  <label>Question mode<NativeSelect value={mode} disabled={!!busy||!visible} onChange={event=>{const next=event.currentTarget.value;if(bankMode(next)){setMode(next);setMessage('');setAsOf(Date.now());}}}>{bankModes.map(m=><option key={m} value={m}>{bankModeLabels[m]}</option>)}</NativeSelect></label>
  <p>{count===80?'80+':count} eligible saved questions (as of the last refresh).</p>
  <NativeButton type="button" disabled={!!busy||!count||!visible} onClick={()=>void run('start',async()=>{await startBankReview(deckIds,mode,subjectId);return 'Check the review workspace or account status.';})}>Start adaptive saved review</NativeButton>
  {mode==='mixed'&&<><p>{unseen===80?'80+':unseen} additional cards without stored questions. Future scheduled questions stay scheduled.</p><NativeButton type="button" disabled={!!busy||!visible||(!count&&!unseen)} onClick={()=>void run('start',async()=>{await startBankReview(deckIds,mode,subjectId,true);return 'Check the review workspace or account status.';})}>Start due and new card review</NativeButton></>}
  {generateBank&&<><p>Generate new exam-style questions using your selected flashcards as source material. Generated questions may contain mistakes; check the model answer against your cards.</p><div className="study-actions">
   <NativeButton type="button" disabled={!!busy||!visible} onClick={()=>void run('generate',signal=>generateBank(deckIds,mode,signal))}>Generate and save AI questions</NativeButton>
   {startSmartReview&&<NativeButton type="button" disabled={!!busy||!visible} onClick={()=>void run('generate',signal=>startSmartReview(deckIds,mode,subjectId,signal))}>Start continuous AI Smart Test</NativeButton>}
   {busy&&<p role="status">{busy==='start'?'Opening saved review…':'Preparing AI questions…'}</p>}
   {busy==='generate'&&<NativeButton type="button" onClick={()=>{cancel();setMessage('Generation cancelled. A save already submitted may still complete.');}}>Cancel generation</NativeButton>}
  </div></>}
  {message&&<p role="status">{message}</p>}
 </div>;
}
