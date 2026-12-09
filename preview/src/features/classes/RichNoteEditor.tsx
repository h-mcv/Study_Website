import { useEffect, useRef, useState } from 'react';
import { Button } from '../../ui/controls';
import { editableNoteHtml } from './rich-note';

const tools=[
 ['Bold','bold',''],['Italic','italic',''],['Underline','underline',''],['Strikethrough','strikeThrough',''],
 ['Paragraph','formatBlock','p'],['Heading 1','formatBlock','h1'],['Heading 2','formatBlock','h2'],
 ['Bullets','insertUnorderedList',''],['Numbered list','insertOrderedList',''],['Subscript','subscript',''],['Superscript','superscript',''],
 ['Undo','undo',''],['Redo','redo','']
] as const;
export function RichNoteView({html}:{html:string}){
 if(!editableNoteHtml(html))return null;
 return <div className="sl-note-paper" style={{overflowWrap:'anywhere'}} dangerouslySetInnerHTML={{__html:html||'<p>Empty document</p>'}}/>;
}
export function RichNoteEditor({initial,change,disabled=false,label='Rich document'}:{initial:string;change:(html:string)=>void;disabled?:boolean;label?:string}){
 const ref=useRef<HTMLDivElement>(null),range=useRef<Range|null>(null);
 const [warning,setWarning]=useState('');
 useEffect(()=>{const node=ref.current;if(node&&editableNoteHtml(initial)){node.innerHTML=initial;range.current=null;}},[initial]);
 function capture(){
  const selection=window.getSelection();
  if(selection&&selection.rangeCount&&ref.current?.contains(selection.anchorNode)&&ref.current.contains(selection.focusNode))range.current=selection.getRangeAt(0).cloneRange();
 }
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
 return <div className="sl-stack">
  <div className="sl-row" role="group" aria-label="Document formatting">{tools.map(([name,command,value])=><Button key={name} type="button" size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>format(command,value)}>{name}</Button>)}</div>
  <div ref={ref} className="sl-note-paper" contentEditable={!disabled} role="textbox" aria-label={label} aria-multiline="true" aria-disabled={disabled}
   style={{minHeight:200,overflowWrap:'anywhere',whiteSpace:'pre-wrap',border:'1px solid var(--sl-border)',borderRadius:8,padding:12}}
   onInput={read} onKeyUp={capture} onMouseUp={capture} onSelect={capture}
   onPaste={e=>{e.preventDefault();if(!disabled){document.execCommand('insertText',false,e.clipboardData.getData('text/plain').slice(0,100000));read();}}}
   onDrop={e=>e.preventDefault()}/>
  {warning&&<p role="alert">{warning}</p>}
  <p className="sl-help">Supported formatting includes headings, lists, emphasis and subscript/superscript. Paste inserts text only; embedded assets and unsupported rich formatting stay in the original editor.</p>
 </div>;
}
