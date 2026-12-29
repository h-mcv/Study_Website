import {assistantToolContext,describeAssistantTool,prepareAssistantTool,toolReferencesVisible,type AssistantToolCall} from './assistant-tools';
import {browserLegacyPreviewLink} from '../../ui/legacy-preview-link';
import { useContext, useEffect, useRef, useState } from 'react';
import { Button, Checkbox, TextArea } from '../../ui/controls';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {SparkyDockClose,SparkySetupPhotoRequest} from './SparkyDock';
import sparkyIcon from './sparky-icon.png';
import { type createStudyAiJson } from '../../data/study-ai-json';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot';
import { type PlannerCommand } from '../planner/planner-commands';
import { type PlannerWrite } from '../planner/planner-repository';
import {TimetableImport} from './TimetableImport';
import { buildSparkyRequest, decodeSparkyAnswer, localStudyDate, sparkyContext, sparkyTaskCommand, sparkyCompletionCommand, sparkyRescheduleCommand, sparkyStudyCommand, type SparkyExchange, type SparkyProposal } from './sparky-model';

type Request=ReturnType<typeof createStudyAiJson>;
type Source={snapshot:LegacyStudySnapshot;revision:string;commit:(revision:string,command:PlannerCommand)=>Promise<PlannerWrite>;commitTool?:(revision:string,call:AssistantToolCall,today:string)=>Promise<boolean>;allowCao?:boolean};
const requestErrors:Record<string,string>={blocked:'Sign in to a verified study account first.',cancelled:'Request cancelled.',unavailable:'The AI service is unavailable. Try again later.','rate-limited':'Sparky is busy. Try again later.','invalid-request':'This request is too large or invalid.','invalid-response':'Sparky did not return a valid response. Try again.'};

export default function Sparky({request,source,originalUrl,onPendingChange,onUsed}:{request?:Request;source?:Source;originalUrl:string;onPendingChange?:((pending:boolean)=>void)|undefined;onUsed?:(()=>void)|undefined}){
 const fallback=browserLegacyPreviewLink(originalUrl);
 const closeDock=useContext(SparkyDockClose),photoRequest=useContext(SparkySetupPhotoRequest),scroll=useRef<HTMLDivElement>(null);
 const [question,setQuestion]=useState(''),[history,setHistory]=useState<SparkyExchange[]>([]),[share,setShare]=useState(false);
 const [photoHintAfter,setPhotoHintAfter]=useState<SparkyExchange|null|undefined>(undefined),lastPhotoRequest=useRef(0);
 const [busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const [importPending,setImportPending]=useState(false);
 const [proposal,setProposal]=useState<{revision:string;task:SparkyProposal}|null>(null);
 const [toolProposal,setToolProposal]=useState<{revision:string;call:AssistantToolCall;label:string;today:string}|null>(null);
 const pending=useRef<AbortController|null>(null),writePending=useRef(false),alive=useRef(true);
 const sourceRef=useRef(source);sourceRef.current=source;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;pending.current?.abort();pending.current=null;};},[]);
 useEffect(()=>{onPendingChange?.(busy||saving||!!proposal||!!toolProposal||importPending);return()=>onPendingChange?.(false);},[busy,saving,proposal,toolProposal,importPending,onPendingChange]);
 useEffect(()=>{
  if(!photoRequest||lastPhotoRequest.current===photoRequest)return;
  lastPhotoRequest.current=photoRequest;
  setPhotoHintAfter(history.at(-1)??null);
 },[photoRequest,history]);
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight;},[history,busy,photoHintAfter]);
 // The privacy panel sits below the card, so scrolling to the end can hide what needs confirming.
 useEffect(()=>{if(toolProposal&&scroll.current)scroll.current.querySelector('[aria-label="Proposed assistant action"]')?.scrollIntoView({block:'start'});},[toolProposal]);
 function cancel(){pending.current?.abort();pending.current=null;setBusy(false);}
 function clear(){cancel();setHistory([]);setPhotoHintAfter(undefined);setQuestion('');setProposal(null);setToolProposal(null);setError('');setMessage('');}
 async function send(){
  if(importPending||!request||pending.current||writePending.current||!question.trim())return;
  const text=question.trim(),revision=source?.revision,today=localStudyDate(),sharedContext=!!(share&&source);
  let input:ReturnType<typeof buildSparkyRequest>,context:ReturnType<typeof sparkyContext>|undefined,tools:ReturnType<typeof assistantToolContext>|undefined;
  try{context=share&&source?sparkyContext(source.snapshot,today):undefined;tools=share&&source?.commitTool?assistantToolContext(source.snapshot,text):undefined;input=buildSparkyRequest(text,today,history,context,!!source,tools,source?.allowCao!==false);}
  catch(e){setError(e instanceof Error?e.message:'Could not prepare this request.');return;}
  const controller=new AbortController();pending.current=controller;setBusy(true);setError('');setMessage('');setProposal(null);setToolProposal(null);
  try{
   const result=await request(input,decodeSparkyAnswer,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status!=='ready'){setError(requestErrors[result.status]??requestErrors.unavailable!);return;}
   const answer=result.value;
   try{onUsed?.();}catch{/* Activity cannot block the reply. */}
   setHistory(old=>[...old,{question:text,answer,sharedContext}].slice(-30));setQuestion('');
   if(answer.tool){
    if(!tools||!source?.commitTool||revision===undefined||sourceRef.current?.revision!==revision||!toolReferencesVisible(answer.tool,tools)){
     setMessage('This action needs current shared study context. Enable it and ask again.');return;
    }
    const prepared=prepareAssistantTool(answer.tool,source.snapshot,today,source.allowCao!==false);
    if(!prepared){setMessage('This action or its target is not available. No changes were made.');return;}
    // Rehearse on a copy so a change that cannot work is explained now, not after Confirm.
    const trial=prepared.change(structuredClone(source.snapshot));
    if('error' in trial){setMessage(trial.error+' No changes were made.');return;}
    setToolProposal({revision,call:answer.tool,label:prepared.label,today});return;
   }
   const action=answer.proposal;
   if(action&&revision!==undefined){
    if(action.kind==='schedule-study'){if(context)setProposal({revision,task:action});else setMessage('Select study context before requesting a scheduled session.');}
    else if(action.kind==='create-task'||context?.tasks.some(task=>task.title.trim()===action.title&&task.subject.trim()===action.subject&&task.due===action.due&&(task.category==='homework'||task.category==='project')))setProposal({revision,task:action});
    else setMessage((action.kind==='reschedule-task'?'Deadline changes':'Completion')+' require'+(action.kind==='reschedule-task'?'':'s')+' an exact unfinished homework or project from the shared planner summary.');
   }else if(action)setMessage('No account changes are available without verified planner data.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setError(requestErrors.unavailable!);}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 const command=proposal&&source&&source.revision===proposal.revision?(proposal.task.kind==='schedule-study'?sparkyStudyCommand(proposal.task,source.snapshot):proposal.task.kind==='create-task'?sparkyTaskCommand(proposal.task,source.snapshot):proposal.task.kind==='reschedule-task'?sparkyRescheduleCommand(proposal.task,source.snapshot):sparkyCompletionCommand(proposal.task,source.snapshot)):null;
 async function confirm(){
  if(!proposal||!source||sourceRef.current!==source||source.revision!==proposal.revision||!command||writePending.current||pending.current)return;
  writePending.current=true;setSaving(true);setProposal(null);setToolProposal(null);setError('');setMessage('');
  try{
   const result=await source.commit(proposal.revision,command);
   if(!alive.current)return;
   if(result.status==='saved')setMessage(command.kind==='save-event'?'Study session saved. Open Timetable to review it.':command.kind==='complete-task'?'Task marked complete in your study account. Open Tasks to review it.':command.kind==='reschedule-task'?'Task deadline updated in your study account. Open Tasks to review it.':'Task saved to your study account. Open Tasks to review it.');
   else if(result.status==='rejected')setError(result.message);
   else if(result.status==='conflict'||result.status==='unconfirmed')setError('The account changed or the save could not be confirmed. Refresh and check your tasks before trying again.');
   else setError('The task was not confirmed as saved. Check your study session.');
  }catch{if(alive.current)setError('The task was not confirmed as saved. Check your tasks before retrying.');}
  finally{writePending.current=false;if(alive.current)setSaving(false);}
 }
 async function confirmTool(){
  if(!toolProposal||!source?.commitTool||sourceRef.current!==source||source.revision!==toolProposal.revision||toolProposal.today!==localStudyDate()||writePending.current||pending.current)return;
  writePending.current=true;setSaving(true);setToolProposal(null);setError('');setMessage('');
  try{
   const saved=await source.commitTool(toolProposal.revision,toolProposal.call,toolProposal.today);
   if(alive.current){if(saved)setMessage('Confirmed and saved to your study account.');else setError('The change was not confirmed. Review the account status before retrying.');}
  }catch{if(alive.current)setError('The change was not confirmed. Refresh and review your account before retrying.');}
  finally{writePending.current=false;if(alive.current)setSaving(false);}
 }
 const toolCard=toolProposal&&<section className="sl-card sl-stack" aria-label="Proposed assistant action">
  <h3>Review assistant action</h3><strong>{toolProposal.label}</strong>
  <dl>{describeAssistantTool(toolProposal.call).map(([name,value])=><div key={name}><dt>{name}</dt><dd style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{value}</dd></div>)}</dl>
  <p className="sl-help">Only this action will be saved. If the account changes, ask again.</p>
  <div className="sl-row"><Button disabled={!source?.commitTool||source.revision!==toolProposal.revision||toolProposal.today!==localStudyDate()||busy||saving} onClick={()=>void confirmTool()}>Confirm action</Button><Button variant="outline" disabled={saving} onClick={()=>setToolProposal(null)}>Discard proposal</Button></div>
 </section>;
 const contextChoice=source&&<Checkbox label="Include a limited summary of my study data" description="Shares a bounded summary of subjects, tasks, exam sittings and timetable, plus reminder text, deck, folder, notebook and topic names and CAO choices when tools are available. Does not send account IDs, note bodies, existing card contents or full settings." checked={share} onChange={setShare} disabled={busy||saving||importPending}/>;
 const proposalCard=proposal&&<section className="sl-card sl-stack" aria-label="Proposed task">
   <h3>{proposal.task.kind==='schedule-study'?'Review study session':proposal.task.kind==='complete-task'?'Review task completion':proposal.task.kind==='reschedule-task'?'Review deadline change':'Review task before saving'}</h3>
   <dl><dt>Title</dt><dd>{proposal.task.title}</dd>{proposal.task.kind==='create-task'&&<><dt>Type</dt><dd>{proposal.task.category==='homework'?'Homework':'Project'}</dd></>}<dt>Subject</dt><dd>{proposal.task.subject||'No subject'}</dd>{proposal.task.kind==='schedule-study'?<><dt>Date</dt><dd>{proposal.task.date}</dd><dt>Time</dt><dd>{proposal.task.start}–{proposal.task.end}</dd>{proposal.task.notes&&<><dt>Notes</dt><dd>{proposal.task.notes}</dd></>}</>:<><dt>Deadline</dt><dd>{proposal.task.due??'No deadline'}</dd></>}{proposal.task.kind==='reschedule-task'&&<><dt>New deadline</dt><dd>{proposal.task.newDue}</dd></>}{proposal.task.kind==='create-task'&&<><dt>Estimated minutes</dt><dd>{proposal.task.minutes||'Not estimated'}</dd><dt>Online task</dt><dd>{proposal.task.online?'Yes':'No'}</dd>{proposal.task.notes&&<><dt>Notes</dt><dd style={{whiteSpace:'pre-wrap'}}>{proposal.task.notes}</dd></>}</>}</dl>
   {!command&&<p role="status">This proposal cannot be saved because the source revision changed, the details are ambiguous, or the requested time is unavailable. Refresh or ask Sparky for a new proposal.</p>}
   <div className="sl-row"><Button disabled={!command||saving||busy} onClick={()=>void confirm()}>{proposal.task.kind==='schedule-study'?'Confirm study session':proposal.task.kind==='complete-task'?'Confirm task completion':proposal.task.kind==='reschedule-task'?'Confirm deadline change':'Confirm task creation'}</Button><Button variant="outline" disabled={saving} onClick={()=>setProposal(null)}>Discard proposal</Button></div>
  </section>;
 const photoHint=<p className="legacy-sparky-message assistant">Tap the 📷 button below, attach your photo, and I'll take it from there.</p>;
 if(closeDock)return <section className="legacy-sparky-content" aria-label="Sparky assistant">
  <header className="legacy-sparky-header"><h3><img src={sparkyIcon} alt=""/>Sparky</h3><div>
   <NativeButton unstyled type="button" aria-label="Clear chat" title="Clear chat" disabled={saving||importPending} onClick={()=>{if(!history.length||window.confirm('Clear this chat? This only clears the conversation — nothing in your planner changes.'))clear();}}>🗑</NativeButton>
   <NativeButton unstyled type="button" aria-label="Close Sparky" disabled={busy||saving||!!proposal||!!toolProposal||importPending} onClick={closeDock}>×</NativeButton>
  </div></header>
  <div ref={scroll} className="legacy-sparky-history" aria-label="Sparky conversation" aria-live="polite">
   {!history.length&&<p className="legacy-sparky-message assistant">Hi, I'm Sparky! Ask me anything about your planner, or attach a photo of a timetable or exam schedule and I'll help you add it.</p>}
   {photoHintAfter!==undefined&&(!photoHintAfter||!history.includes(photoHintAfter))&&photoHint}
   {history.map((exchange,index)=><div className="legacy-sparky-exchange" key={index}><p className="legacy-sparky-message user">{exchange.question}</p><p className="legacy-sparky-message assistant">{exchange.answer.reply}</p>{photoHintAfter===exchange&&photoHint}</div>)}
   {busy&&<p className="legacy-sparky-message assistant" role="status">Sparky is thinking…</p>}
   {proposalCard}{toolCard}
   {saving&&<p role="status">Confirming the task save…</p>}{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
   {request&&<details className="legacy-sparky-context"><summary>Study context and privacy</summary>
     <p className="small">Sparky sends your question and up to two recent exchanges when you press Send. Chat stays in memory in this workspace. Review and confirm any proposed account changes.</p>{contextChoice}
   </details>}
  </div>
  <div className="legacy-sparky-footer">
   {(request||importPending)&&<TimetableImport compact {...(source?{source}:{})} {...(request?{request}:{})} onPendingChange={setImportPending} disabled={busy||saving||!!proposal||!!toolProposal}/>}
   <form className="legacy-sparky-composer" onSubmit={event=>{event.preventDefault();void send();}}>
    <NativeInput unstyled aria-label="Ask Sparky" placeholder="Ask Sparky, or attach a timetable photo..." value={question} onChange={event=>setQuestion(event.target.value)} maxLength={5000} disabled={busy||saving||importPending}/>
    {busy?<NativeButton unstyled type="button" className="legacy-sparky-send" aria-label="Cancel request" onClick={cancel}>×</NativeButton>:<NativeButton unstyled className="legacy-sparky-send" aria-label="Send" disabled={!request||saving||importPending||!question.trim()}>➤</NativeButton>}
   </form>
  </div>
 </section>;
 return <section className="sl-card sl-stack" aria-label="Sparky assistant">
  <h2>Sparky</h2>
  <p>Your study assistant. Ask about revision, organisation, your study plan or a subject you are learning.</p>
  {!request&&<p className="sl-help">AI requests require a verified study account.{fallback&&<> <a href={fallback}>Open the original website</a> for the existing assistant.</>}</p>}
  {request&&<p className="sl-help">Questions and text from up to two recent exchanges are sent to the AI service when you choose Send. Do not enter private information. This chat is kept in memory for your current verified workspace and is not saved to your account or device. Turning off study-data sharing excludes earlier context-grounded exchanges from future requests. No account change is made unless you explicitly confirm it below.</p>}
  {contextChoice}
  {request&&!source&&<p className="sl-help">Verified planner data is unavailable, so Sparky can answer general questions but cannot make account changes.</p>}
  <div className="sl-stack" aria-label="Sparky conversation">
   {!history.length&&<p>What would you like help with today?</p>}
   {history.map((exchange,index)=><article className="sl-card sl-stack" key={index}><h3>You</h3><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{exchange.question}</p><h3>Sparky</h3>{exchange.sharedContext&&<span className="sl-help">Used your selected planner summary</span>}<p className="motion-reply" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{exchange.answer.reply}</p></article>)}
  </div>
  {proposalCard}{toolCard}
  {(request||importPending)&&<TimetableImport {...(source?{source}:{})} {...(request?{request}:{})} onPendingChange={setImportPending} disabled={busy||saving||!!proposal||!!toolProposal}/>}
  <form className="sl-stack" onSubmit={event=>{event.preventDefault();void send();}}>
   <TextArea label="Ask Sparky" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={5000} rows={4} disabled={busy||saving||importPending} showCount/>
   <div className="sl-row"><Button type="submit" disabled={!request||busy||saving||importPending||!question.trim()}>{busy?'Thinking…':'Send'}</Button>{busy&&<Button variant="outline" onClick={cancel}>Cancel request</Button>}<Button variant="outline" disabled={saving} onClick={()=>{if(!history.length||window.confirm('Clear this conversation?'))clear();}}>Clear conversation</Button></div>
  </form>
  {busy&&<p role="status" className="motion-thinking">Sparky is thinking…</p>}{saving&&<p role="status">Confirming the task save…</p>}{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
  <p className="sl-help">With shared study context, Sparky can propose targeted changes to tasks, reminders, timetable, holidays, subjects, exams, study plans, private flashcard decks, notebooks, wordbanks, topics and CAO choices. Review each action before saving. Timetable photo imports remain available.</p>
 </section>;
}
