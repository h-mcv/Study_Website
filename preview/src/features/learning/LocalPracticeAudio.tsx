import {useEffect,useRef,useState} from 'react';
import {Button,Checkbox} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import {LOCAL_AUDIO_ACCEPT,validateLocalAudio} from './local-practice-audio';

export function LocalPracticeAudio({locked,review,onChange}:{locked:boolean;review:boolean;onChange:()=>void}){
 const [file,setFile]=useState<File|null>(null),[url,setUrl]=useState(''),[confirmed,setConfirmed]=useState(false),[error,setError]=useState('');
 const player=useRef<HTMLAudioElement>(null);
 useEffect(()=>{
  if(!file){setUrl('');return;}
  const next=URL.createObjectURL(file);setUrl(next);
  return ()=>URL.revokeObjectURL(next);
 },[file]);
 useEffect(()=>{if(review)player.current?.pause();},[review]);
 return <section className="sl-card sl-stack" aria-label="Local listening recording">
 <h5>Listening recording</h5>
 <p className="sl-help">Optional: select an audio file you are authorised to use and which belongs to this covered section. It stays in this browser session; it is not uploaded, sent to AI or saved to your account.</p>
 {!locked&&<><Checkbox label="I confirm the recording is appropriate for this covered section and I can use it" checked={confirmed} onChange={value=>{setConfirmed(value);if(!value){player.current?.pause();setFile(null);setError('');onChange();}}}/>
 <label className="sl-field"><span className="sl-label">Choose local audio recording</span><NativeInput type="file" accept={LOCAL_AUDIO_ACCEPT} disabled={!confirmed} onChange={e=>{const selected=e.target.files?.[0];e.target.value='';if(!selected)return;const invalid=validateLocalAudio(selected);setError(invalid??'');if(invalid)return;player.current?.pause();setFile(selected);onChange();}}/></label>
 {file&&<Button variant="outline" onClick={()=>{player.current?.pause();setFile(null);setError('');onChange();}}>Remove recording</Button>}</>}
 {file&&url&&<><p>{file.name}</p><audio ref={player} src={url} controls preload="metadata" onError={()=>setError('This browser could not play the recording. Try another supported audio format or listen using your own player.')} style={{width:'100%'}}/><p className="sl-help">{review?'Replay the difficult passage while checking your response.':'Listen and answer before looking at your transcript, score or notes.'}</p></>}
 {error&&<p role="status">{error}</p>}
 {!file&&<p className="sl-help">You can also listen using your own audio player or teacher-provided materials.</p>}
 </section>;
}
