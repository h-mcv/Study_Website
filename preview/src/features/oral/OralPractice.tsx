import {useEffect,useRef,useState} from 'react';
import {Button,Segmented,SelectField,TextArea,TextInput} from '../../ui/controls';
import {site,variant} from '../../site';
import {PracticeLog,useActiveTime,usePracticeStore} from '../practice/practice';
import {Recorder} from './Recorder';
import {findOralLanguage,mixedPrompts,oralLanguages,type OralPrompt} from './oral-model';
import {decodeOralFeedback,MAX_ORAL_ANSWER,oralFeedbackRequest,type OralFeedback} from './oral-feedback';
import '../../ui/tokens.css';
import './oral.css';

const asked=()=>new URLSearchParams(window.location.search).get('subject')??'';
const requested=()=>findOralLanguage(asked())?asked():'irish';
/** A class page may link here for a language that has no questions yet. */
const missing=()=>{const value=asked();return /^[a-z-]{3,40}$/.test(value)&&!findOralLanguage(value)?value.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase()):'';};

/** Speaks only with a voice for the right language. An English voice reading
 * Irish or French would teach the wrong sounds. */
function useVoice(tag:string){
 const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]);
 useEffect(()=>{
  if(!('speechSynthesis' in window))return;
  const read=()=>setVoices(window.speechSynthesis.getVoices());
  read();window.speechSynthesis.addEventListener('voiceschanged',read);
  return()=>{window.speechSynthesis.removeEventListener('voiceschanged',read);window.speechSynthesis.cancel();};
 },[]);
 const prefix=tag.slice(0,2).toLowerCase();
 const voice=voices.find(v=>v.lang.toLowerCase().startsWith(prefix));
 return {voice,speak:(text:string)=>{
  if(!voice)return;
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=.9;
  window.speechSynthesis.speak(utterance);
 }};
}

export function OralPractice(){
 const [languageId,setLanguageId]=useState(requested);
 const language=findOralLanguage(languageId)??oralLanguages[0]!;
 const [partId,setPartId]=useState(''),[topicId,setTopicId]=useState('mixed'),[index,setIndex]=useState(0);
 const part=language.parts.find(p=>p.id===partId)??language.parts[0]!;
 const chosen=part.topics.find(t=>t.id===topicId);
 const prompts=chosen?.prompts??mixedPrompts(part);
 const [followUp,setFollowUp]=useState<OralPrompt|null>(null),[translate,setTranslate]=useState(false),[own,setOwn]=useState('');
 const prompt=followUp??prompts[index%prompts.length]!;
 const [recording,setRecording]=useState(false),[playing,setPlaying]=useState(false);
 const time=useActiveTime(recording||playing);
 const {voice,speak}=useVoice(language.speech);
 const move=(next:number)=>{setFollowUp(null);setTranslate(false);setIndex((next+prompts.length)%prompts.length);};
 const reset=()=>{setFollowUp(null);setTranslate(false);setIndex(0);};
 const material=part.own?own.trim().slice(0,80):'';
 const what=part.label+(material?' · '+material:chosen&&chosen.id!=='all'?' · '+chosen.label:'');

 if(variant==='jc')return <section className="study-panel sl-ui sl-stack"><h2>Oral practice</h2>
  <p>Junior Cycle language oral work is assessed in class by your school, so there is no set exam structure to practise here. Use your class task sheets.</p></section>;

 return <section className="study-panel sl-ui sl-stack oral-practice" onPointerDownCapture={time.touch} onKeyDownCapture={time.touch} onInputCapture={time.touch}>
  <h2>Oral practice</h2>
  {missing()&&<p role="status">There are no {missing()} oral questions here yet. Choose one of these languages.</p>}
  <Segmented label="Language" options={oralLanguages.map(l=>({id:l.id,label:l.label}))} value={language.id} onChange={id=>{if(recording)return;setLanguageId(id);setPartId('');setTopicId('mixed');setOwn('');reset();}}/>
  <details className="sl-disclosure"><summary>How the {language.label} oral is marked</summary>
   <ul>{language.facts.map(fact=><li key={fact}>{fact}</li>)}</ul>
   <p className="sl-help">Check this year’s marking details with your teacher. The practice questions here are not past exam questions.</p>
  </details>
  <Segmented label="Part of the oral" options={language.parts.map(p=>({id:p.id,label:p.label}))} value={part.id} onChange={id=>{if(recording)return;setPartId(id);setTopicId('mixed');setOwn('');reset();}}/>
  <p className="sl-help">{part.detail}</p>
  {part.own&&<TextInput label={part.own} value={own} maxLength={80} onChange={event=>setOwn(event.target.value)}/>}
  {part.topics.length>1&&<SelectField label="Topic" value={chosen?.id??'mixed'} onChange={id=>{if(recording)return;setTopicId(id);reset();}}
   options={[{id:'mixed',label:'Mixed, like the exam'},...part.topics.map(t=>({id:t.id,label:t.label}))]}/>}

  <div className="sl-card sl-stack oral-question" role="group" aria-label="Practice question">
   <span className="sl-help">{followUp?'Follow-up question':prompts.length>1?'Question '+(index%prompts.length+1)+' of '+prompts.length:'Your task'}</span>
   <p className="oral-prompt" lang={language.speech}>{prompt[0]}</p>
   {translate&&prompt[1]&&<p className="sl-help">{prompt[1]}</p>}
   <div className="sl-row">
    {voice&&<Button variant="outline" disabled={recording} onClick={()=>speak(prompt[0])}>Hear it</Button>}
    {prompt[1]&&<Button variant="ghost" aria-pressed={translate} onClick={()=>setTranslate(v=>!v)}>{translate?'Hide English':'Show English'}</Button>}
    <span className="sl-grow"/>
    {(prompts.length>1||followUp)&&<><Button variant="ghost" disabled={recording} onClick={()=>move(followUp?index:index-1)}>Previous</Button>
     <Button variant="secondary" disabled={recording} onClick={()=>move(index+1)}>Next question</Button></>}
   </div>
   {!voice&&<p className="sl-help">This browser has no {language.label} voice, so read the question yourself or ask someone to read it.</p>}
  </div>

  <Recorder language={language.id} languageLabel={language.label} entryKey={language.id+'/'+part.id} label={(material||prompt[0]).slice(0,160)} onRecording={setRecording} onPlaying={setPlaying}/>

  <Feedback key={language.id+'|'+part.id+'|'+prompt[0]} language={language.label} speech={language.speech} part={what} question={prompt[0]}
   onFollowUp={(question,english)=>{setFollowUp([question,english]);setTranslate(false);}}/>

  <PracticeLog key={language.id} kind="oral" entryKey={language.id} time={time} label={language.label+' oral practice'}
   describe={key=>findOralLanguage(key)?.label??key}/>
 </section>;
}

function Feedback({language,speech,part,question,onFollowUp}:{language:string;speech:string;part:string;question:string;onFollowUp:(question:string,english:string)=>void}){
 const ai=usePracticeStore()?.ai;
 const [answer,setAnswer]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[result,setResult]=useState<OralFeedback|null>(null);
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 async function ask(){
  if(!ai||pending.current||!answer.trim())return;
  const controller=new AbortController();pending.current=controller;
  setBusy(true);setMessage('');setResult(null);
  const reply=await ai(oralFeedbackRequest(language,part,question,answer),decodeOralFeedback,controller.signal);
  pending.current=null;
  if(controller.signal.aborted)return;
  setBusy(false);
  if(reply.status==='ready')setResult(reply.value);
  else setMessage(reply.status==='rate-limited'?'The free feedback limit has been reached for now. Try again later.'
   :reply.status==='blocked'?'Sign in again to get feedback.'
   :reply.status==='invalid-response'?'The feedback could not be read. Try again.':'Feedback is not available right now. Your answer is still here.');
 }
 return <details className="sl-disclosure"><summary>Type what you said and get feedback</summary><div className="sl-disclosure-body sl-stack">
  <TextArea label="What you said" value={answer} maxLength={MAX_ORAL_ANSWER} showCount lang={speech} onChange={event=>setAnswer(event.target.value)}/>
  {ai?<><p className="sl-help">Only this typed text and the question are sent to an AI service. Your recordings are never sent, so it cannot judge pronunciation.</p>
    <div className="sl-row"><Button disabled={busy||!answer.trim()} onClick={()=>void ask()}>{busy?'Checking…':'Get feedback'}</Button></div></>
   :<p className="sl-help">Sign in to {site.brand} to get written feedback. Recording and playback work without it.</p>}
  {message&&<p role="alert" className="sl-error">{message}</p>}
  {result&&<div className="sl-card sl-stack" role="region" aria-label="Written feedback">
   <p>{result.summary}</p>
   {result.strengths.length>0&&<><h3>What works</h3><ul>{result.strengths.map((item,i)=><li key={i}>{item}</li>)}</ul></>}
   {result.corrections.length>0&&<><h3>To fix</h3><ul>{result.corrections.map((item,i)=><li key={i}><del lang={speech}>{item.said}</del> <strong lang={speech}>{item.better}</strong><br/><span className="sl-help">{item.why}</span></li>)}</ul></>}
   {result.followUp&&<div className="sl-stack"><h3>Follow-up question</h3><p lang={speech}>{result.followUp.question}</p>
    <div className="sl-row"><Button variant="outline" onClick={()=>onFollowUp(result.followUp!.question,result.followUp!.english)}>Practise this question</Button></div></div>}
   <p className="sl-help">AI feedback can be wrong. Check anything important with your teacher.</p>
  </div>}
 </div></details>;
}
