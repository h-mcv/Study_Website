import {useEffect,useMemo,useRef,useState} from 'react';
import {Button,SelectField,TextInput,TextArea,Segmented} from '../../ui/controls';
import {intervalExercise,chordExercise,cadenceExercise,dictationExercise,toPlaybackEvents,type NoteEvent,type IntervalDirection} from '../../../design-system/subject-models/music';
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]!;
const intervalNames=['Unison','Minor second','Major second','Minor third','Major third','Perfect fourth','Tritone','Perfect fifth','Minor sixth','Major sixth','Minor seventh','Major seventh','Octave'];
const intervalIds=['P1','m2','M2','m3','M3','P4','TT','P5','m6','M6','m7','M7','P8'];
const intervals=intervalIds.map((id,i)=>({id,label:intervalNames[i]!}));
const chords=['major','minor','diminished','augmented','dominant7','major7','minor7'] as const;
const cadences=['perfect','imperfect','plagal','interrupted'] as const;
function AudioExercise({notes,bpm=90}:{notes:readonly NoteEvent[];bpm?:number}){
 const context=useRef<AudioContext|null>(null);
 const [error,setError]=useState(''),[playing,setPlaying]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const stop=()=>{if(timer.current!==null)clearTimeout(timer.current);timer.current=null;const old=context.current;context.current=null;if(old)void old.close().catch(()=>{});};
 useEffect(()=>()=>{stop();},[notes,bpm]);
 async function play(){stop();setError('');setPlaying(false);
  try{const ctx=new AudioContext();context.current=ctx;await ctx.resume();if(context.current!==ctx)return;
   const events=toPlaybackEvents(notes,bpm),start=ctx.currentTime+.07;
   const output=ctx.createGain();output.gain.value=.18;output.connect(ctx.destination);
   for(const event of events){const osc=ctx.createOscillator(),gain=ctx.createGain(),t=start+event.startSeconds,end=t+event.durationSeconds;
    osc.type='sine';osc.frequency.value=event.frequencyHz;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.32,t+.012);gain.gain.setValueAtTime(.32,Math.max(t+.012,end-.035));gain.gain.linearRampToValueAtTime(0,end);osc.connect(gain);gain.connect(output);osc.start(t);osc.stop(end+.01);}
   setPlaying(true);timer.current=setTimeout(()=>{if(context.current===ctx){stop();setPlaying(false);}},Math.max(...events.map(e=>e.startSeconds+e.durationSeconds))*1000+120);
  }catch{stop();setPlaying(false);setError('Audio could not start. Check your browser audio settings.');}}
 return <div className="sl-stack"><div className="sl-row"><Button onClick={()=>void play()}>Play exercise</Button><Button variant="outline" onClick={()=>{stop();setPlaying(false);}}>Stop audio</Button></div>{playing&&<p role="status">Playing generated tones…</p>}{error&&<p role="alert">{error}</p>}</div>;
}
function Recognition({kind}:{kind:'interval'|'chord'|'cadence'}){
 const [direction,setDirection]=useState<IntervalDirection>('ascending'),[exerciseSeed,setSeed]=useState(seed),[answer,setAnswer]=useState(''),[checked,setChecked]=useState(false);
 const [score,setScore]=useState({correct:0,total:0});
 // Stable exercise identity keeps audio alive through answer selection.
 const exercise=useMemo(()=>kind==='interval'?intervalExercise(exerciseSeed,Array.from({length:13},(_,i)=>i),[direction]):kind==='chord'?chordExercise(exerciseSeed,chords):cadenceExercise(exerciseSeed,cadences),[kind,exerciseSeed,direction]);
 const options=kind==='interval'?intervals:(kind==='chord'?chords:cadences).map(id=>({id,label:id.replace('7',' seventh')}));
 const next=()=>{setSeed(seed());setAnswer('');setChecked(false);};
 return <div className="sl-stack">{kind==='interval'&&<SelectField label="Interval direction" options={['ascending','descending','harmonic'].map(id=>({id,label:id}))} value={direction} onChange={v=>{setDirection(v as IntervalDirection);next();}}/>}
 <AudioExercise key={exerciseSeed+':'+direction} notes={exercise.notes}/><SelectField label="Your answer" options={[{id:'',label:'Choose an answer'},...options]} value={answer} onChange={setAnswer} disabled={checked}/>
 <div className="sl-row"><Button disabled={!answer||checked} onClick={()=>{setChecked(true);setScore(s=>({correct:s.correct+Number(answer===exercise.answer),total:s.total+1}));}}>Check answer</Button><Button variant="outline" onClick={next}>Next exercise</Button></div>
 {checked&&<p role="status">{answer===exercise.answer?'Correct!':'Correct answer: '+(options.find(o=>o.id===exercise.answer)?.label??exercise.answer)}</p>}<p>Session score: {score.correct} / {score.total}</p></div>;
}
export function MusicIntervals(){return <><h1>Music interval trainer</h1><p>Identify intervals from original generated tones.</p><Recognition kind="interval"/></>;}
export function MusicChords(){return <><h1>Music chord trainer</h1><p>Identify chord qualities from original generated tones.</p><Recognition kind="chord"/></>;}
function Dictation(){
 const [s,setSeed]=useState(seed),[answer,setAnswer]=useState(''),[show,setShow]=useState(false);
 const exercise=useMemo(()=>dictationExercise(s,1,'easy',60,4),[s]),expected=exercise.notes.map(n=>n.durationBeats).join(' ');
 const correct=answer.trim().split(/[ ,]+/).join(' ')===expected;
 return <div className="sl-stack"><p>Listen to one bar of music in 4/4. Enter each note's length in beats, separated by spaces (for example 1 1 2).</p><AudioExercise key={s} notes={exercise.notes}/><TextInput label="Rhythm in beats" value={answer} onChange={e=>{setAnswer(e.target.value);setShow(false);}}/><Button onClick={()=>setShow(true)} disabled={!answer.trim()}>Check rhythm</Button>{show&&<p role="status">{correct?'Correct!':'Expected durations: '+expected}</p>}<Button variant="outline" onClick={()=>{setSeed(seed());setAnswer('');setShow(false);}}>New rhythm</Button></div>;
}
export function MusicTheory(){const [tab,setTab]=useState('cadence'),[notes,setNotes]=useState('');return <><h1>Music theory trainer</h1><Segmented label="Exercise type" options={[{id:'cadence',label:'Cadences'},{id:'rhythm',label:'Rhythm'},{id:'set',label:'Set works'}]} value={tab} onChange={setTab}/>{tab==='cadence'?<Recognition kind="cadence"/>:tab==='rhythm'?<Dictation/>:<div className="sl-stack"><p>Use your own recording and class notes. Identify the texture, instrumentation, structure and musical devices; write an evidence-based answer.</p><LocalAudio/><TextArea label="Listening analysis" value={notes} onChange={e=>setNotes(e.target.value)} rows={6} showCount/></div>}</>;}
export function LocalAudio(){const [url,setUrl]=useState('');useEffect(()=>()=>{if(url)URL.revokeObjectURL(url);},[url]);return <div className="sl-stack"><TextInput label="Choose your own audio file" type="file" accept="audio/*" onChange={e=>{const file=e.target.files?.[0];setUrl(file?URL.createObjectURL(file):'');}}/>{url&&<audio controls src={url} aria-label="Local audio recording"/>}<p className="sl-help">Your recording stays on this device.</p></div>;}
