import {useEffect,useState} from 'react';
import {Button,SelectField,TextInput,TextArea} from '../../ui/controls';
import {languages as originalLanguages} from '../../../../study-prep/content.js';
import {normalise} from './subject-practice-model';
import {LocalAudio} from './MusicPracticeTools';
type Lesson=[string,string,string,string,string,string[],string,string];
const languages=originalLanguages as unknown as Record<string,[string,string,Lesson[]]>;
const options=Object.entries(languages).map(([id,[label]])=>({id,label}));
const pictures=['Cad atá ag tarlú sa chéad phictiúr?','Cad a tharlaíonn ina dhiaidh sin? Cén fáth?','Cad a cheapann tú a tharlóidh anois?'];
function SpeechButton({text,lang}:{text:string;lang:string}){
 const [error,setError]=useState('');
 useEffect(()=>()=>{if('speechSynthesis' in window)window.speechSynthesis.cancel();},[text,lang]);
 function speak(){if(!('speechSynthesis' in window)){setError('Speech playback is unavailable in this browser.');return;}window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang;u.rate=.85;u.onerror=()=>setError('Speech playback unavailable. Check your installed voices.');setError('');window.speechSynthesis.speak(u);}
 return <div className="sl-stack"><div className="sl-row"><Button onClick={speak}>Play speech</Button><Button variant="outline" onClick={()=>{if('speechSynthesis' in window)window.speechSynthesis.cancel();}}>Stop speech</Button></div>{error&&<p role="status">{error}</p>}</div>;
}
export function OralPractice(){
 const [language,setLanguage]=useState('irish'),[index,setIndex]=useState(0),[mode,setMode]=useState('topic'),[answer,setAnswer]=useState('');
 const [,lang,lessons]=languages[language]!,prompts=mode==='pictures'&&language==='irish'?pictures:lessons.map(l=>l[1]),prompt=prompts[index%prompts.length]!;
 return <><h1>Oral practice</h1><p>Practise speaking aloud, then type a response to review your vocabulary and grammar.</p><SelectField label="Language" options={options} value={language} onChange={v=>{setLanguage(v);setIndex(0);setMode('topic');setAnswer('');}}/>{language==='irish'&&<SelectField label="Practice mode" options={[{id:'topic',label:'Conversation topics'},{id:'pictures',label:'Picture sequence'}]} value={mode} onChange={v=>{setMode(v);setIndex(0);setAnswer('');}}/>}<div className="sl-card sl-stack"><h2 lang={lang}>{prompt}</h2><SpeechButton text={prompt} lang={lang}/><TextArea label="My oral response" value={answer} onChange={e=>setAnswer(e.target.value)} rows={6} showCount/><Button variant="outline" onClick={()=>{setIndex(i=>i+1);setAnswer('');}}>Next question</Button></div><p className="sl-help">Responses are not sent to an AI service or saved as grades. AI follow-up and wordbank saving still require the original signed-in workflow.</p></>;
}
export function ListeningPractice(){
 const [language,setLanguage]=useState('spanish'),[index,setIndex]=useState(0),[answer,setAnswer]=useState(''),[checked,setChecked]=useState(false),[reveal,setReveal]=useState(false);
 const [,lang,lessons]=languages[language]!,lesson=lessons[index%lessons.length]!;
 const correct=lesson[5].some(s=>normalise(s)===normalise(answer));
 function reset(){setAnswer('');setChecked(false);setReveal(false);}
 return <><h1>Listening practice</h1><SelectField label="Language" options={options} value={language} onChange={v=>{setLanguage(v);setIndex(0);reset();}}/><div className="sl-card sl-stack"><h2>{lesson[0]}</h2><SpeechButton text={lesson[2]} lang={lang}/><p>{lesson[4]}</p><TextInput label="Your answer" value={answer} onChange={e=>{setAnswer(e.target.value);setChecked(false);}}/><Button disabled={!answer.trim()} onClick={()=>setChecked(true)}>Check answer</Button>{checked&&<p role="status">{correct?'Correct!':'Try again, or reveal the transcript.'}</p>}<div className="sl-row"><Button variant="outline" onClick={()=>setReveal(v=>!v)}>{reveal?'Hide transcript':'Reveal transcript'}</Button><Button variant="outline" onClick={()=>{setIndex(i=>i+1);reset();}}>Next exercise</Button></div>{reveal&&<div className="sl-stack"><p lang={lang}>{lesson[2]}</p><p>{lesson[3]}</p><p>{lesson[6]} — {lesson[7]}</p></div>}</div><h2>Practise with your own recording</h2><LocalAudio/></>;
}
