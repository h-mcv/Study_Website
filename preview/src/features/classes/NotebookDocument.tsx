import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {useEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {legacyRasterUrl} from '../flashcards/legacy-raster';
import {editableNoteHtml,noteLinkHtml,validNoteEquation} from './rich-note';
import {equationSpan,mountNote,storedNote} from './RichNoteEditor';
import type {NotePageFields} from './note-commands';

const fonts=['Aptos','Arial','Calibri','Georgia','Times New Roman','Verdana'];
const sizes=['10','12','14','18','24','36'];
const paragraphs=[['p','Normal'],['h1','Title'],['h2','Heading 1'],['h3','Heading 2'],['blockquote','Quote'],['pre','Code']];
const table='<table><tbody><tr><td> </td><td> </td></tr><tr><td> </td><td> </td></tr></tbody></table><p></p>';
const checklist='<ul><li>☐ </li><li>☐ </li></ul><p></p>';

export async function readNotebookImage(file:File,maxBytes:number){
 if(file.size>maxBytes)throw Error('Choose a smaller image.');
 const reader=new FileReader();
 const raw=await new Promise<unknown>(resolve=>{reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(file);});
 const src=legacyRasterUrl(raw);
 if(!src)throw Error('Choose a valid PNG, JPEG, GIF or WebP image.');
 const image=new Image();image.src=src;await image.decode();
 if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>12_000_000)throw Error('Choose an image with smaller dimensions.');
 return {src,width:image.naturalWidth,height:image.naturalHeight};
}

export function NotebookDocument({page,persisted,change,source,print,editable,status}:{page:NotePageFields;persisted:NotePageFields;change:<K extends keyof NotePageFields>(field:K,value:NotePageFields[K])=>void;source:RefObject<HTMLDivElement|null>;print:()=>void;editable:boolean;status:(message:string)=>void}){
 const content=useRef<HTMLDivElement>(null),margin=useRef<HTMLDivElement>(null),image=useRef<HTMLInputElement>(null);
 const active=useRef<HTMLDivElement|null>(null),range=useRef<Range|null>(null),imageVersion=useRef(0);
 const [warning,setWarning]=useState('');
 const safePage=editableNoteHtml(persisted.html),safeMargin=editableNoteHtml(persisted.marginHtml);
 useEffect(()=>{
  if(content.current&&safePage&&editableNoteHtml(page.html)&&storedNote(content.current)!==page.html)mountNote(content.current,page.html);
 },[page.html,safePage]);
 useEffect(()=>{
  if(margin.current&&safeMargin&&editableNoteHtml(page.marginHtml)&&storedNote(margin.current)!==page.marginHtml)mountNote(margin.current,page.marginHtml);
 },[page.marginHtml,page.marginEnabled,safeMargin]);
 useEffect(()=>{
  if(editable)content.current?.focus();
  return ()=>{imageVersion.current++;};
 },[editable]);
 useEffect(()=>{
  function capture(){
   const selected=window.getSelection();
   const target=active.current;
   if(target?.isConnected&&selected?.rangeCount&&target.contains(selected.anchorNode)&&target.contains(selected.focusNode))range.current=selected.getRangeAt(0).cloneRange();
  }
  document.addEventListener('selectionchange',capture);
  return ()=>document.removeEventListener('selectionchange',capture);
 },[]);
 function restore(){
  const target=active.current?.isConnected?active.current:content.current;
  if(!target?.isContentEditable)return null;
  const selection=window.getSelection();
  const live=selection?.rangeCount?selection.getRangeAt(0):null;
  const prior=live&&target.contains(live.commonAncestorContainer)?live.cloneRange():range.current;
  target.focus();
  if(selection&&prior&&target.contains(prior.commonAncestorContainer)){selection.removeAllRanges();selection.addRange(prior);}
  return target;
 }
 function update(target:HTMLDivElement){
  const html=storedNote(target);
  if(html===null||!editableNoteHtml(html)){
   setWarning('This formatting cannot be saved safely. Undo the change before closing.');
   change(target===margin.current?'marginHtml':'html',html??'<unsupported>');
   return;
  }
  setWarning('');
  change(target===margin.current?'marginHtml':'html',html);
 }
 function format(command:string,value?:string){
  const target=restore();if(!target)return;
  document.execCommand('styleWithCSS',false,'false');
  document.execCommand(command,false,value);
  update(target);
 }
 async function addImage(file:File){
  const version=++imageVersion.current,target=active.current??content.current,selection=range.current?.cloneRange()??null;
  try{
   const {src}=await readNotebookImage(file,400_000);
   if(version!==imageVersion.current||!target?.isConnected||!target.isContentEditable)return;
   const html='<img src="'+src+'" alt="Inserted image" style="max-width:100%;height:auto">';
   if((storedNote(target)?.length??600000)+html.length>600_000)throw Error('The document has reached its size limit.');
   active.current=target;range.current=selection;
   format('insertHTML',html);
  }catch(error){if(version===imageVersion.current)status(error instanceof Error?error.message:'Could not open this image.');}
 }
 function insertEquation(){
  const target=restore(),selection=window.getSelection();
  if(!target||!selection||!selection.rangeCount)return;
  const value=window.prompt('Equation (LaTeX):','x^2');
  if(!validNoteEquation(value))return;
  const cursor=selection.getRangeAt(0);
  if(!target.contains(cursor.commonAncestorContainer))return;
  const element=equationSpan(value),space=document.createTextNode(' ');
  cursor.deleteContents();cursor.insertNode(space);cursor.insertNode(element);
  cursor.setStartAfter(space);cursor.collapse(true);selection.removeAllRanges();selection.addRange(cursor);
  update(target);
 }
 function button(command:string,label:ReactNode,title:string){
  return <NativeButton unstyled type="button" disabled={!editable} title={title} aria-label={title} onMouseDown={event=>event.preventDefault()} onClick={()=>format(command)}>{label}</NativeButton>;
 }
 function editableArea(kind:'document'|'margin'){
  const isMargin=kind==='margin';
  return <div ref={isMargin?margin:content} className={isMargin?'notes-red-margin':'notes-document-content'} contentEditable={editable&&(isMargin?safeMargin:safePage)} spellCheck role="textbox"
   aria-label={isMargin?'Margin content':'Document page'} aria-multiline="true"
   onFocus={event=>{if(active.current!==event.currentTarget)range.current=null;active.current=event.currentTarget;}}
   onInput={event=>update(event.currentTarget)}
   onPaste={event=>{
    event.preventDefault();
    if(!event.currentTarget.isContentEditable)return;
    const file=Array.from(event.clipboardData.files).find(value=>value.type.startsWith('image/'));
    if(file){void addImage(file);return;}
    const html=event.clipboardData.getData('text/html');
    if(html&&editableNoteHtml(html)&&!html.includes('<math-field'))format('insertHTML',html);
    else format('insertText',event.clipboardData.getData('text/plain').slice(0,100_000));
   }}
   onDrop={event=>event.preventDefault()}
   onClick={event=>{
    if(!(event.target instanceof Element))return;
    if(event.target.closest('a'))event.preventDefault();
    const equation=event.target.closest<HTMLElement>('[data-note-equation]');
    if(!equation||!event.currentTarget.isContentEditable)return;
    const value=window.prompt('Equation (LaTeX):',equation.dataset.noteEquation);
    if(validNoteEquation(value)){equation.replaceWith(equationSpan(value));update(event.currentTarget);}
   }}/>;
 }
 return <>
  <div className="notes-toolbar" role="toolbar" aria-label="Document formatting">
   <div className="notes-tool-group">
    <NativeSelect unstyled aria-label="Font" defaultValue="Aptos" disabled={!editable} onChange={event=>format('fontName',event.currentTarget.value)}>{fonts.map(font=><option key={font}>{font}</option>)}</NativeSelect>
    <NativeSelect unstyled aria-label="Font size" defaultValue="3" disabled={!editable} onChange={event=>format('fontSize',event.currentTarget.value)}>{sizes.map((size,index)=><option value={index+2} key={size}>{size}</option>)}</NativeSelect>
    <NativeSelect unstyled aria-label="Paragraph style" defaultValue="p" disabled={!editable} onChange={event=>format('formatBlock',event.currentTarget.value)}>{paragraphs.map(([tag,label])=><option value={tag} key={tag}>{label}</option>)}</NativeSelect>
   </div>
   <div className="notes-tool-group">{button('bold',<b>B</b>,'Bold')}{button('italic',<i>I</i>,'Italic')}{button('underline',<u>U</u>,'Underline')}{button('strikeThrough','S̶','Strikethrough')}{button('subscript','x₂','Subscript')}{button('superscript','x²','Superscript')}</div>
   <div className="notes-tool-group"><NativeInput unstyled type="color" defaultValue="#202235" title="Text colour" aria-label="Text colour" disabled={!editable} onChange={event=>format('foreColor',event.currentTarget.value)}/><NativeInput unstyled type="color" defaultValue="#fff2a8" title="Highlight colour" aria-label="Highlight colour" disabled={!editable} onChange={event=>format('hiliteColor',event.currentTarget.value)}/></div>
   <div className="notes-tool-group">{button('justifyLeft','≡','Align left')}{button('justifyCenter','☷','Centre')}{button('justifyRight','☰','Align right')}{button('justifyFull','▤','Justify')}</div>
   <div className="notes-tool-group">{button('insertUnorderedList','• List','Bulleted list')}{button('insertOrderedList','1. List','Numbered list')}{button('outdent','⇤','Decrease indent')}{button('indent','⇥','Increase indent')}</div>
   <div className="notes-tool-group">{button('undo','↶','Undo')}{button('redo','↷','Redo')}{button('insertHorizontalRule','―','Horizontal line')}
    <NativeButton unstyled type="button" disabled={!editable} onClick={()=>{
     const selected=range.current?.toString()??'';
     const url=window.prompt('Enter a web address:','https://');
     if(!url)return;
     const html=noteLinkHtml(url,selected||url);
     if(html)format('insertHTML',html);else status('Enter a valid HTTP or HTTPS address.');
    }}>Link</NativeButton>
    <NativeButton unstyled type="button" disabled={!editable} onClick={()=>format('insertHTML',table)}>Table</NativeButton>
    <NativeButton unstyled type="button" aria-label="Checklist" disabled={!editable} onClick={()=>format('insertHTML',checklist)}>☑</NativeButton>
    <NativeButton unstyled type="button" disabled={!editable} onClick={()=>image.current?.click()}>＋ Image</NativeButton>
    <NativeButton unstyled type="button" onClick={print}>Print</NativeButton>
   </div>
   <div className="notes-tool-group">
    <NativeButton unstyled type="button" aria-pressed={page.pageStyle==='blank'} className={page.pageStyle==='blank'?'active':''} disabled={!editable} onClick={()=>change('pageStyle','blank')}>Blank page</NativeButton>
    <NativeButton unstyled type="button" aria-pressed={page.pageStyle==='lined'} className={page.pageStyle==='lined'?'active':''} disabled={!editable} onClick={()=>change('pageStyle','lined')}>Ruled</NativeButton>
    <NativeButton unstyled type="button" aria-pressed={page.marginEnabled} className={page.marginEnabled?'active':''} disabled={!editable} onClick={()=>change('marginEnabled',!page.marginEnabled)}>Red margin</NativeButton>
   </div>
   <div className="notes-tool-group"><NativeButton unstyled type="button" disabled={!editable} title="Insert equation" onClick={insertEquation}>∑</NativeButton></div>
  </div>
  {(warning||!safePage||page.marginEnabled&&!safeMargin)&&<p className="notes-workspace-status" role="alert">{warning||'Some saved formatting could not be opened safely. The original source is preserved.'}</p>}
  <div className="notes-editor-scroll">
   <div className={'notes-paper'+(page.pageStyle==='lined'?' lined':'')+(page.marginEnabled?' margin-on':'')} ref={source}>
    {page.marginEnabled&&editableArea('margin')}{editableArea('document')}
   </div>
  </div>
  <NativeInput unstyled ref={image} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void addImage(file);}}/>
 </>;
}
