import { useEffect, useRef, useState } from 'react';
import { Button, TextInput, SelectField } from '../../ui/controls';
import { editableNoteHtml } from './rich-note';
import { legacyRasterUrl } from '../flashcards/legacy-raster';

const tools=[
 ['Bold','bold',''],['Italic','italic',''],['Underline','underline',''],['Strikethrough','strikeThrough',''],
 ['Paragraph','formatBlock','p'],['Heading 1','formatBlock','h1'],['Heading 2','formatBlock','h2'],
 ['Bullets','insertUnorderedList',''],['Numbered list','insertOrderedList',''],['Subscript','subscript',''],['Superscript','superscript',''],
 ['Align left','justifyLeft',''],['Centre','justifyCenter',''],['Align right','justifyRight',''],['Justify','justifyFull',''],
 ['Horizontal line','insertHorizontalRule',''],['Clear formatting','removeFormat',''],['Undo','undo',''],['Redo','redo','']
] as const;
export function RichNoteView({html}:{html:string}){
 if(!editableNoteHtml(html))return null;
 return <div className="sl-note-paper" style={{overflowWrap:'anywhere'}} dangerouslySetInnerHTML={{__html:html||'<p>Empty document</p>'}}/>;
}
export function RichNoteEditor({initial,change,disabled=false,label='Rich document'}:{initial:string;change:(html:string)=>void;disabled?:boolean;label?:string}){
 const ref=useRef<HTMLDivElement>(null),range=useRef<Range|null>(null);
 const [warning,setWarning]=useState('');
 const [font,setFont]=useState('Arial'),[fontSize,setFontSize]=useState('3');
 const [ink,setInk]=useState('#202235'),[highlight,setHighlight]=useState('#fff2a8');
 const [imageMessage,setImageMessage]=useState('');
 const imageVersion=useRef(0),disabledRef=useRef(disabled);
 useEffect(()=>{disabledRef.current=disabled;},[disabled]);
 useEffect(()=>()=>{imageVersion.current++;},[]);
 useEffect(()=>{const node=ref.current;if(node&&editableNoteHtml(initial)){node.innerHTML=initial;range.current=null;}},[initial]);
 function capture(){
  const selection=window.getSelection();
  if(selection&&selection.rangeCount&&ref.current?.contains(selection.anchorNode)&&ref.current.contains(selection.focusNode))range.current=selection.getRangeAt(0).cloneRange();
 }
 useEffect(()=>{document.addEventListener('selectionchange',capture);return ()=>document.removeEventListener('selectionchange',capture);},[]);
 function read(){
  const html=ref.current?.innerHTML??'';
  setWarning(editableNoteHtml(html)?'':'This formatting cannot be saved safely. Undo the change or use the original editor.');
  change(html);capture();
 }
 function format(command:string,value:string){
  const node=ref.current;if(!node||disabled)return;
  capture();node.focus();const selection=window.getSelection();
  if(selection&&range.current&&node.contains(range.current.commonAncestorContainer)){selection.removeAllRanges();selection.addRange(range.current);}
  document.execCommand('styleWithCSS',false,'false');
  document.execCommand(command,false,value||undefined);
  read();
 }
 function insert(html:string){if(editableNoteHtml(html))format('insertHTML',html);}
 async function addImage(file:File){
  const version=++imageVersion.current;
  setImageMessage('');
  if(file.size>400000){setImageMessage('Choose an image up to 400 KB.');return;}
  const reader=new FileReader();
  const raw=await new Promise<unknown>(resolve=>{reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(file);});
  if(version!==imageVersion.current||disabledRef.current)return;
  const url=legacyRasterUrl(raw);
  if(!url){setImageMessage('Choose a valid PNG, JPEG, GIF or WebP image.');return;}
  const image=new Image();image.src=url;
  try{await image.decode();}catch{if(version===imageVersion.current)setImageMessage('The image could not be decoded.');return;}
  if(version!==imageVersion.current||disabledRef.current||!ref.current)return;
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>12000000){setImageMessage('Choose an image with smaller dimensions.');return;}
  const html='<img src="'+url+'" alt="Pasted image" style="max-width:100%;height:auto">';
  if(ref.current.innerHTML.length+html.length>600000){setImageMessage('The document has reached its size limit.');return;}
  insert(html);
 }
 return <div className="sl-stack">
  <div className="sl-row" role="group" aria-label="Document formatting">{tools.map(([name,command,value])=><Button key={name} type="button" size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>format(command,value)}>{name}</Button>)}</div>
  <div className="sl-row">
   <SelectField label="Font" value={font} options={['Aptos','Arial','Calibri','Georgia','Times New Roman','Verdana'].map(id=>({id,label:id}))} onChange={v=>{setFont(v);format('fontName',v);}} disabled={disabled}/>
   <SelectField label="Font size" value={fontSize} options={['10','12','14','18','24','36'].map((label,i)=>({id:String(i+2),label}))} onChange={v=>{setFontSize(v);format('fontSize',v);}} disabled={disabled}/>
   <TextInput label="Text colour" type="color" value={ink} onChange={e=>setInk(e.target.value)} disabled={disabled}/>
   <Button size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>format('foreColor',ink)}>Apply text colour</Button>
   <TextInput label="Highlight colour" type="color" value={highlight} onChange={e=>setHighlight(e.target.value)} disabled={disabled}/>
   <Button size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>format('hiliteColor',highlight)}>Apply highlight</Button>
   <Button size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>insert('<table><tbody><tr><td> </td><td> </td></tr><tr><td> </td><td> </td></tr></tbody></table><p><br></p>')}>Insert table</Button>
   <Button size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>insert('<ul><li>☐ </li><li>☐ </li></ul><p><br></p>')}>Insert checklist</Button>
   <TextInput label="Insert image" type="file" accept="image/png,image/jpeg,image/gif,image/webp" disabled={disabled} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void addImage(file);}}/>
  </div>
  {imageMessage&&<p role="status">{imageMessage}</p>}
  <div ref={ref} className="sl-note-paper" contentEditable={!disabled} role="textbox" aria-label={label} aria-multiline="true" aria-disabled={disabled}
   style={{minHeight:200,overflowWrap:'anywhere',whiteSpace:'pre-wrap',border:'1px solid var(--sl-border)',borderRadius:8,padding:12}}
   onInput={read} onKeyUp={capture} onMouseUp={capture} onSelect={capture}
   onPaste={e=>{e.preventDefault();if(!disabled){const image=Array.from(e.clipboardData.files).find(file=>file.type.startsWith('image/'));if(image){capture();void addImage(image);}else{document.execCommand('insertText',false,e.clipboardData.getData('text/plain').slice(0,100000));read();}}}}
   onDrop={e=>e.preventDefault()}/>
  {warning&&<p role="alert">{warning}</p>}
  <p className="sl-help">Format text, add tables, checklists and inline raster images. Pasting supports text and images; unsupported markup is never saved.</p>
 </div>;
}
