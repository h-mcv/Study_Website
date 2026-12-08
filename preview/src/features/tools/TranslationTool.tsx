import {useEffect,useRef,useState} from 'react';
import {Button,SelectField,TextArea} from '../../ui/controls';
import {TRANSLATE_LANGUAGES,translateText} from './translation-model';
const options=TRANSLATE_LANGUAGES.map(([id,label])=>({id:id!,label:label!}));
export function TranslationTool(){
 const [source,setSource]=useState('en'),[target,setTarget]=useState('es'),[text,setText]=useState(''),[result,setResult]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 function reset(){request.current?.abort();request.current=null;setBusy(false);setResult('');setError('');}
 async function translate(){reset();const controller=new AbortController();request.current=controller;setBusy(true);try{const output=await translateText(text,source,target,controller.signal);if(request.current===controller)setResult(output);}catch{if(request.current===controller)setError('Translation is unavailable. Check your connection or try again.');}finally{if(request.current===controller){request.current=null;setBusy(false);}}}
 return <><h1>Translate</h1><p>Machine translation using the original site's external providers. Selecting Translate sends the entered text to Google Translate and, if necessary, MyMemory. Do not enter private information. Nothing is sent merely by typing.</p>
 <div className="sl-card sl-stack"><SelectField label="From" options={options} value={source} onChange={v=>{reset();setSource(v);}}/><Button variant="outline" onClick={()=>{const old=result;reset();setSource(target);setTarget(source);setText(old||text);}}>Swap languages</Button><SelectField label="To" options={options} value={target} onChange={v=>{reset();setTarget(v);}}/><TextArea label="Text to translate" maxLength={500} rows={6} showCount value={text} onChange={e=>{reset();setText(e.target.value);}}/><div className="sl-row"><Button disabled={!text.trim()||busy} onClick={()=>void translate()}>Translate</Button><Button variant="outline" onClick={()=>{reset();setText('');}}>Clear</Button></div>{busy&&<p role="status">Translating…</p>}{error&&<p role="alert">{error}</p>}<TextArea label="Translation" readOnly rows={6} value={result}/><Button disabled={!result} variant="outline" onClick={()=>void navigator.clipboard.writeText(result).catch(()=>setError('Select and copy the translation manually.'))}>Copy translation</Button></div><p className="sl-help">Check machine translations before submitting schoolwork. Provider availability is not guaranteed.</p></>;
}
