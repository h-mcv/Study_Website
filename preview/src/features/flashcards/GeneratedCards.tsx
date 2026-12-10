import {useEffect,useRef,useState} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import {NativeInput} from '../../ui/native-controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import type {createStudyAiJson,StudyAiImage} from '../../data/study-ai-json';
import {compressMathsPhoto} from '../assistant/maths-photo';
import {folderSubjects} from './folder-commands';
import {editableFlashcardDecks} from './flashcard-commands';
import {applyGeneratedCards,generateReviewedSources,generatedFormats,maximumSourceImages,readNotesPdf,readNotesPdfImages,validateGeneratedCard,type GeneratedCard,type GenerateInput} from './generated-cards.ts';
import type {SaveAccountChange} from './AccountFlashcardEditor';
import {downloadStudyBackup} from '../account/download-study-backup';
type Draft=GeneratedCard&{include:boolean};
export function GeneratedCards({snapshot,revision,save,request,onPendingChange}:{snapshot:LegacyStudySnapshot;revision:string;save:SaveAccountChange;request:ReturnType<typeof createStudyAiJson>;onPendingChange?:((value:boolean)=>void)|undefined}){
 const subjects=folderSubjects(snapshot),decks=editableFlashcardDecks(snapshot).filter(deck=>!deck.raw.communitySig&&!(Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(deck.raw.id)));
 const [subject,setSubject]=useState(''),[deckId,setDeckId]=useState(''),[topic,setTopic]=useState(''),[notes,setNotes]=useState(''),[format,setFormat]=useState<GenerateInput['format']>('mixed'),[count,setCount]=useState('10');
 const [file,setFile]=useState<File|null>(null),[start,setStart]=useState('1'),[end,setEnd]=useState('1'),[images,setImages]=useState<StudyAiImage[]>([]);
 const [cards,setCards]=useState<Draft[]>([]),[outline,setOutline]=useState(''),[notices,setNotices]=useState<string[]>([]),[progress,setProgress]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[preparing,setPreparing]=useState(false),[baseline,setBaseline]=useState('');
 const pending=useRef<AbortController|null>(null),imageEpoch=useRef(0),savePending=useRef(false);
 useEffect(()=>()=>{pending.current?.abort();imageEpoch.current++;},[]);
 const dirty=!!(notes||images.length||file||cards.length||topic||busy||saving||preparing);
 useEffect(()=>{onPendingChange?.(dirty);return()=>onPendingChange?.(false);},[dirty,onPendingChange]);
 const locked=busy||saving||preparing||cards.length>0;
 const selectedSubject=subjects.find(row=>row.id===subject);
 const eligible=decks.filter(deck=>deck.raw.subjectId===subject);
 const selectedDeck=eligible.find(deck=>deck.raw.id===deckId);
 const selectedTopic=selectedDeck?String(selectedDeck.raw.topic??''):topic;
 async function choosePhotos(photos:File[]){
  if(photos.length+images.length>maximumSourceImages){setMessage('Choose up to four source images in total.');return;}
  const epoch=++imageEpoch.current;setPreparing(true);setMessage('');
  try{const prepared:StudyAiImage[]=[];for(const photo of photos){prepared.push(await compressMathsPhoto(photo));if(epoch!==imageEpoch.current)return;}if(epoch===imageEpoch.current)setImages(old=>[...old,...prepared]);}
  catch(e){if(epoch===imageEpoch.current)setMessage(e instanceof Error?e.message:'Could not prepare photos. Existing images are unchanged.');}
  finally{if(epoch===imageEpoch.current)setPreparing(false);}
 }
 async function readPdf(asImages=false){
  if(!file||locked||pending.current)return;
  if(file.size>16*1024*1024||file.size<5){setMessage('Choose a PDF up to 16 MB.');return;}
  if(asImages&&(Number(end)-Number(start)+1+images.length>maximumSourceImages)){setMessage('Choose up to four total prepared image pages.');return;}
  if(!asImages&&notes.trim()&&!window.confirm('Replace the current notes with extracted PDF text?'))return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');setProgress(asImages?'Preparing selected PDF pages locally…':'Extracting PDF text locally…');
  try{const data=new Uint8Array(await file.arrayBuffer());if(controller.signal.aborted)return;
   if(asImages){const prepared=await readNotesPdfImages(data,Number(start),Number(end),controller.signal);if(!controller.signal.aborted){setImages(old=>[...old,...prepared]);setFile(null);setMessage('PDF pages prepared locally. Review them before sending.');}}
   else{const text=await readNotesPdf(data,Number(start),Number(end),controller.signal);if(!controller.signal.aborted){setNotes(text);setFile(null);setMessage('PDF text extracted locally. Review it before sending.');}}
  }catch(e){if(!controller.signal.aborted)setMessage(e instanceof Error?e.message:'PDF could not be read.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);setProgress('');}}
 }
 async function generate(){
  if(!selectedSubject||!selectedTopic.trim()||locked||pending.current||!notes.trim()&&!images.length)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{const result=await generateReviewedSources({subject:selectedSubject.name,topic:selectedTopic,notes,format,maxCards:Number(count)},images,request,controller.signal,setProgress);
   if(controller.signal.aborted||pending.current!==controller)return;
   if(result.status==='ready'){setCards(result.value.cards.map(card=>({...card,include:true})));setOutline(result.value.outline);setNotices(result.value.notices);setBaseline(revision);}
   else setMessage(result.status==='rate-limited'?'The AI service is busy. Try again later.':result.status==='invalid-request'?'Source material or selected options exceed the safe request limit. Shorten the notes.':'No valid card batch was returned. Try clearer or shorter source notes.');
  }catch{if(!controller.signal.aborted)setMessage('Card generation could not be completed.');}finally{if(pending.current===controller){pending.current=null;setBusy(false);setProgress('');}}
 }
 function change(index:number,patch:Partial<Draft>){setCards(old=>old.map((row,i)=>i===index?{...row,...patch}:row));}
 const chosen=cards.filter(row=>row.include);
 async function confirm(){
  if(saving||savePending.current||!selectedSubject||baseline!==revision||!chosen.length||chosen.some(row=>!validateGeneratedCard(row)))return;
  savePending.current=true;setSaving(true);setMessage('');
  try{const ok=await save(baseline,current=>applyGeneratedCards(current,{subjectId:subject,topic:selectedTopic,...(selectedDeck?{deckId:selectedDeck.raw.id}:{})},chosen));
   if(ok){setCards([]);setOutline('');setNotices([]);setNotes('');setImages([]);setFile(null);setTopic('');setDeckId('');setMessage('Selected cards saved. Open your flashcard library to study them.');}
   else setMessage('Save not confirmed. Retain the reviewed cards and check account status.');
  }catch{setMessage('Save could not be completed.');}finally{savePending.current=false;setSaving(false);}
 }
 function clear(){if(savePending.current)return;pending.current?.abort();pending.current=null;imageEpoch.current++;setBusy(false);setPreparing(false);setCards([]);setOutline('');setNotices([]);setNotes('');setImages([]);setFile(null);setTopic('');setDeckId('');setMessage('');}
 return <details className="sl-card sl-stack" open={dirty||!!message||undefined}><summary>AI flashcards from notes, photos or PDF</summary><p>Generate a reviewed batch in a new private deck or append to an existing one. Nothing is saved automatically.</p>
 <SelectField label="AI card subject" options={[{id:'',label:'Choose a subject'},...subjects.map(row=>({id:row.id,label:row.name}))]} value={subject} disabled={locked} onChange={value=>{setSubject(value);setDeckId('');}}/>
 <SelectField label="AI card destination" options={[{id:'',label:'New private deck'},...eligible.map(deck=>({id:deck.raw.id,label:String(deck.raw.topic??'Untitled deck')}))]} value={deckId} disabled={locked} onChange={setDeckId}/>
 {!selectedDeck&&<TextInput label="New AI deck topic" value={topic} maxLength={120} disabled={locked} onChange={event=>setTopic(event.target.value)}/>}
 <SelectField label="Generated card format" options={[{id:'mixed',label:'Mixed types'},{id:'term',label:'Question and answer'},{id:'list',label:'Lists'},{id:'timeline',label:'Timelines'},{id:'info',label:'Information cards'}]} value={format} disabled={locked} onChange={value=>setFormat(value as GenerateInput['format'])}/>
 <SelectField label="Maximum suggestions" options={[5,10,20,30,40].map(n=>({id:String(n),label:String(n)}))} value={count} disabled={locked} onChange={setCount}/>
 <TextArea label="Source notes" value={notes} onChange={event=>setNotes(event.target.value)} maxLength={18000} rows={6} disabled={locked}/>
 <label className="sl-field"><span className="sl-label">Source photos (up to four)</span><NativeInput type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={locked||images.length>=maximumSourceImages} onChange={event=>{const selected=Array.from(event.target.files??[]);event.target.value='';if(selected.length)void choosePhotos(selected);}}/></label>
 {images.map((image,index)=><div className="sl-card sl-stack" key={index}><img src={'data:image/jpeg;base64,'+image.data} alt={'Prepared notes photo '+(index+1)} style={{maxWidth:'100%',maxHeight:220,objectFit:'contain'}}/><Button variant="outline" disabled={locked} onClick={()=>setImages(old=>old.filter((_,i)=>i!==index))}>Remove source image {index+1}</Button></div>)}
 <label className="sl-field"><span className="sl-label">Local PDF notes (text or scanned pages)</span><NativeInput type="file" accept="application/pdf" disabled={locked} onChange={event=>{setFile(event.target.files?.[0]??null);event.target.value='';}}/></label>
 {file&&<><p>{file.name}</p><div className="planner-fields"><TextInput label="First PDF page" type="number" min={1} max={1000} value={start} onChange={event=>setStart(event.target.value)} disabled={locked}/><TextInput label="Last PDF page" type="number" min={1} max={1000} value={end} onChange={event=>setEnd(event.target.value)} disabled={locked}/></div><div className="sl-row"><Button variant="outline" disabled={locked} onClick={()=>void readPdf()}>Extract PDF text locally</Button><Button variant="outline" disabled={locked} onClick={()=>void readPdf(true)}>Prepare PDF pages as images</Button><Button variant="outline" disabled={locked} onClick={()=>setFile(null)}>Remove PDF</Button></div></>}
 <p className="sl-help">Only selected notes and prepared images are sent when you generate cards. Each image is processed separately and checked in a second AI pass where available. Do not include names or private details. Original PDFs stay local. Images and reviewed drafts are not stored automatically.</p>
 <div className="sl-row"><Button disabled={locked||!selectedSubject||!selectedTopic.trim()||!notes.trim()&&!images.length} onClick={()=>void generate()}>Generate flashcards</Button>{busy&&<Button variant="outline" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);setMessage('Request cancelled.');}}>Cancel request</Button>}<Button variant="outline" disabled={!dirty||saving||busy||preparing} onClick={()=>{if(window.confirm('Discard these source notes and reviewed cards?'))clear();}}>Discard generated draft</Button></div>
 {preparing&&<p role="status">Preparing photo locally…</p>}{busy&&<p role="status">{progress||'Processing source material…'}</p>}
 {cards.length>0&&<section className="sl-card sl-stack" aria-label="Review generated flashcards"><h4>Review generated flashcards ({chosen.length} selected)</h4>{outline&&<p style={{whiteSpace:'pre-wrap'}}>{outline}</p>}{notices.map((notice,index)=><p key={index} role="status">{notice}</p>)}{cards.map((card,index)=><article key={index} className="sl-card sl-stack"><Checkbox label={'Include card '+(index+1)} checked={card.include} disabled={saving} onChange={value=>change(index,{include:value})}/><SelectField label={'Format '+(index+1)} options={generatedFormats.map(id=>({id,label:id}))} value={card.format} disabled={saving} onChange={value=>change(index,{format:value as GeneratedCard['format']})}/><TextInput label={'Prompt '+(index+1)} value={card.front} maxLength={2000} disabled={saving} onChange={event=>change(index,{front:event.target.value})}/><TextArea label={'Answer '+(index+1)} value={card.back} maxLength={8000} rows={4} disabled={saving} onChange={event=>change(index,{back:event.target.value})}/>{card.include&&!validateGeneratedCard(card)&&<p role="status">Check the prompt, answer and selected format.</p>}</article>)}
 <Button variant="outline" disabled={saving} onClick={()=>{if(window.confirm('Discard these suggestions but keep the source notes and photo? Export reviewed edits first if needed.')){setCards([]);setOutline('');setNotices([]);setMessage('Source retained. You can generate another batch.');}}}>Return to generation source</Button>
 <Button variant="outline" disabled={saving} onClick={()=>downloadStudyBackup(JSON.stringify({subject:selectedSubject?.name??'',topic:selectedTopic,outline,notices,cards},null,2),'reviewed-flashcards.json')}>Export reviewed card draft</Button>
 {baseline!==revision&&<p role="alert">Account data changed after generation. Copy any reviewed edits before discarding and generating again; older drafts cannot overwrite newer records.</p>}<Button disabled={saving||baseline!==revision||!chosen.length||chosen.some(row=>!validateGeneratedCard(row))} onClick={()=>void confirm()}>Save selected generated cards</Button></section>}
 {message&&<p role="status">{message}</p>}</details>;
}
