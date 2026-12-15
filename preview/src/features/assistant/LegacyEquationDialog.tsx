import {useEffect,useRef,useState} from 'react';
import type {MathfieldElement} from 'mathlive';
import 'mathlive/fonts.css';
import './legacy-maths-helper.css';
import {NativeButton,NativeTextArea} from '../../ui/native-controls';
import {inspectLatex} from '../../../design-system/subject-models/math-notation';
import {legacyEquationKeys} from './maths-helper-model';

const tabs={structures:'Symbols & structures',functions:'Functions',constants:'Constants'} as const;

export function LegacyEquationDialog({close,insert,initialValue=''}:{close:()=>void;insert:(latex:string)=>boolean;initialValue?:string}){
 const dialog=useRef<HTMLDialogElement>(null),host=useRef<HTMLDivElement>(null),field=useRef<MathfieldElement>(null);
 const [tab,setTab]=useState<keyof typeof tabs>('structures'),[fallback,setFallback]=useState(false);
 const [value,setValue]=useState(initialValue),[error,setError]=useState('');
 useEffect(()=>{
  const surface=dialog.current,container=host.current;
  if(!surface||!container)return;
  surface.showModal();
  let active=true;
  const onInput=()=>setValue(field.current?.value??'');
  void import('mathlive').then(({MathfieldElement})=>{
   if(!active)return;
   MathfieldElement.fontsDirectory=null;
   MathfieldElement.soundsDirectory=null;
   const editor=new MathfieldElement();
   editor.setAttribute('aria-label','Equation');
   editor.setAttribute('placeholder','Start typing an equation…');
   editor.mathVirtualKeyboardPolicy='auto';
   editor.value=initialValue;
   editor.addEventListener('input',onInput);
   field.current=editor;
   container.replaceChildren(editor);
   editor.focus();
  }).catch(()=>{if(active)setFallback(true);});
  return ()=>{
   active=false;
   field.current?.removeEventListener('input',onInput);
   field.current?.remove();
   surface.close();
  };
 },[initialValue]);
 function addSymbol(latex:string){
  setError('');
  if(fallback){setValue(old=>(old+latex.replace(/\\placeholder\{([^{}]*)\}/g,'$1')).slice(0,2000));return;}
  if(field.current){
   field.current.insert(latex,{selectionMode:'placeholder',focus:true});
   setValue(field.current.value);
  }
 }
 function submit(){
  const latex=value.trim(),checked=inspectLatex(latex);
  if(!latex||latex.length>2000||!checked.ok||!checked.balanced){setError('Enter a complete equation of up to 2,000 characters.');return;}
  if(!insert(latex))setError('The equation would exceed the available space in the question.');
 }
 return <dialog ref={dialog} className="parity-dialog mh-equation-dialog mh-live-dialog" aria-label="Equation editor" onKeyDown={event=>{if(event.key==='Escape')event.stopPropagation();}} onCancel={event=>{event.preventDefault();close();}}>
  <header className="mh-equation-head"><div><h2>Equation editor</h2><p className="small">Build nested fractions, roots, powers and functions. Click a placeholder to type inside it.</p></div><NativeButton type="button" className="button ghost" aria-label="Close" onClick={close}>✕</NativeButton></header>
  <div className="mh-equation-field-wrap">
   <div ref={host} id="mh-equation-field" hidden={fallback}/>
   {fallback&&<NativeTextArea aria-label="Equation LaTeX" value={value} onChange={event=>setValue(event.currentTarget.value)} maxLength={2000}/>}
  </div>
  <div className="mh-equation-tabs">{(Object.keys(tabs) as (keyof typeof tabs)[]).map(id=><NativeButton key={id} type="button" className={'button '+(tab===id?'primary':'ghost')} aria-pressed={tab===id} onClick={()=>setTab(id)}>{tabs[id]}</NativeButton>)}</div>
  <div className="mh-equation-grid">{legacyEquationKeys[tab].map(([label,latex])=><NativeButton key={label} type="button" title={label} onClick={()=>addSymbol(latex)}>{label}</NativeButton>)}</div>
  {error&&<p role="status">{error}</p>}
  <footer className="mh-equation-foot">
   <NativeButton type="button" className="button ghost" onClick={()=>{setValue('');setError('');if(field.current){field.current.value='';field.current.focus();}}}>Clear</NativeButton>
   <NativeButton type="button" className="button primary" onClick={submit}>Insert into question</NativeButton>
  </footer>
 </dialog>;
}
