import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {readDeckDiagram,readDiagramDraft,type DeckDiagram} from './deck-diagram.ts';
import {legacyRasterUrl} from './legacy-raster.ts';
import {DeckDiagramImage} from './DeckDiagramImage';
export function DeckDiagramEditor({original,restored,persist,busy,save,cancel}:{original:unknown;restored?:Record<string,string>|undefined;persist:(diagram:DeckDiagram,fields:Record<string,string>)=>void;busy:boolean;save:(diagram:DeckDiagram)=>Promise<boolean>;cancel:()=>void}){
 const [diagram,setDiagram]=useState(()=>restored?.diagram?readDiagramDraft(restored.diagram):readDeckDiagram(original));
 const [x,setX]=useState(restored?.diagramX??'50'),[y,setY]=useState(restored?.diagramY??'50'),[label,setLabel]=useState(restored?.diagramLabel??''),[selected,setSelected]=useState(()=>diagram?.points.some(point=>point.id===restored?.diagramSelected)?restored?.diagramSelected??'':'');
 const [message,setMessage]=useState(''),[loading,setLoading]=useState(false);
 const version=useRef(0);const persistRef=useRef(persist);persistRef.current=persist;
 useEffect(()=>()=>{version.current++;},[]);
 useEffect(()=>{if(diagram)persistRef.current(diagram,{diagramX:x,diagramY:y,diagramLabel:label,diagramSelected:selected});},[diagram,x,y,label,selected]);
 async function pickImage(file:File){
  if(!diagram||busy||loading)return;
  if(file.size>1_000_000){setMessage('Choose a raster image up to 1 MB.');return;}
  if(diagram.points.length&&!window.confirm('Replace the diagram image but retain all existing points at their percentage positions? Review the labels before saving.'))return;
  const request=++version.current;setLoading(true);setMessage('');
  try{
   const reader=new FileReader();const raw=await new Promise(resolve=>{reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(file);});
   const url=legacyRasterUrl(raw);if(!url)throw Error('Invalid image');
   const image=new Image();image.src=url;await image.decode();
   if(request!==version.current)return;
   if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>12_000_000)throw Error('Invalid image size');
   setDiagram(prev=>prev?{...prev,imageDataUrl:url}:prev);
  }catch{if(request===version.current)setMessage('Choose a readable PNG, JPEG, GIF or WebP image with smaller dimensions.');}
  finally{if(request===version.current)setLoading(false);}
 }
 if(!diagram)return <section aria-label="Deck diagram editor"><p>The saved diagram needs recovery. Its original data is retained.</p><NativeButton type="button" onClick={cancel}>Cancel</NativeButton></section>;
 function addPoint(){
  const xx=Number(x),yy=Number(y);if(!diagram?.imageDataUrl||!x.trim()||!y.trim()||!Number.isFinite(xx)||!Number.isFinite(yy)||xx<0||xx>100||yy<0||yy>100||!label.trim()||label.length>500||!selected&&diagram.points.length>=250){setMessage('Enter a label and valid percentage coordinates.');return;}
  const point={id:selected||crypto.randomUUID(),x:xx,y:yy,label:label.trim()};
  setDiagram({...diagram,points:selected?diagram.points.map(p=>p.id===selected?point:p):[...diagram.points,point]});setLabel('');setSelected('');setMessage('');
 }
 return <section className="sl-stack" aria-label="Deck diagram editor"><h3>Deck diagram</h3><p>Click a position on the image or enter its horizontal and vertical percentages. Labels and image remain private until a separate reviewed publication.</p>
  <fieldset className="sl-stack" disabled={busy||loading}>
   <label>Diagram image<NativeInput type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void pickImage(file);}}/></label>
   {diagram.imageDataUrl&&<>
    <DeckDiagramImage diagram={diagram} showNumbers onPick={(xx,yy)=>{setX(String(xx));setY(String(yy));}}/>
    <div className="planner-fields"><label>Horizontal position (%)<NativeInput type="number" min={0} max={100} step={0.1} value={x} onChange={event=>setX(event.currentTarget.value)}/></label><label>Vertical position (%)<NativeInput type="number" min={0} max={100} step={0.1} value={y} onChange={event=>setY(event.currentTarget.value)}/></label></div>
    <label>Point label<NativeInput value={label} maxLength={500} onChange={event=>setLabel(event.currentTarget.value)}/></label>
    <NativeButton type="button" onClick={addPoint}>{selected?'Update point':'Add labelled point'}</NativeButton>
    {!!diagram.points.length&&<ol>{diagram.points.map(p=><li key={p.id}><span>{p.label} ({p.x}%, {p.y}%)</span><NativeButton type="button" aria-label={'Edit point '+p.label} onClick={()=>{setSelected(p.id);setX(String(p.x));setY(String(p.y));setLabel(p.label);}}>Edit</NativeButton><NativeButton type="button" aria-label={'Remove point '+p.label} onClick={()=>{setDiagram({...diagram,points:diagram.points.filter(q=>q.id!==p.id)});if(selected===p.id){setSelected('');setLabel('');}}}>Remove</NativeButton></li>)}</ol>}
   </>}
   <div className="study-actions"><NativeButton type="button" disabled={!diagram.imageDataUrl||!!label.trim()} onClick={()=>void save(diagram).then(ok=>{if(!ok)setMessage('Save not confirmed. Your diagram draft is retained.');}).catch(()=>setMessage('Save not confirmed. Your diagram draft is retained.'))}>Save deck diagram</NativeButton><NativeButton type="button" onClick={()=>{if(window.confirm('Discard this unfinished diagram? Your previously saved diagram remains unchanged.'))cancel();}}>Cancel</NativeButton></div>
  </fieldset>{loading&&<p role="status">Reading image locally…</p>}{message&&<p role="status">{message}</p>}
 </section>;
}
